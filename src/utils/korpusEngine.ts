/**
 * Shared pure-JS Parquet page-streaming engine for alex73/bnkorpus (korpus.parquet).
 * Works identically in Node.js (Express SSE) and browser/Tauri WebView (online HTTP Range or offline disk seek).
 *
 * Uses hyparquet's page-level primitives + OffsetIndex so each request fetches only ~520 KB pages
 * instead of entire ~125 MB row-group chunks, keeping RAM usage minimal.
 */

import { parquetMetadataAsync } from 'hyparquet';
import { readOffsetIndex } from 'hyparquet/src/indexes.js';
import { parquetHeader, readPage } from 'hyparquet/src/column.js';
import { getSchemaPath } from 'hyparquet/src/schema.js';
import { convert, DEFAULT_PARSERS } from 'hyparquet/src/convert.js';
import { compressors } from 'hyparquet-compressors';
import type {
  AsyncBuffer,
  ColumnChunk,
  DecodedArray,
  FileMetaData,
  OffsetIndex,
} from 'hyparquet';

type ColumnDecoder = Parameters<typeof readPage>[2];
import type {
  KorpusResult,
  KorpusSearchOptions,
  KorpusSourceType,
} from '../types/korpus';

export const KORPUS_PARQUET_URL =
  'https://huggingface.co/datasets/alex73/bnkorpus/resolve/main/korpus.parquet';

const DEFAULT_MAX_RESULTS = 20;
const DEFAULT_TIMEOUT_ONLINE_MS = 45_000;
const DEFAULT_TIMEOUT_OFFLINE_MS = 60_000;
const DEFAULT_CONCURRENCY_ONLINE = 2;
const DEFAULT_CONCURRENCY_OFFLINE = 2;
const ONLINE_MIN_REQUEST_GAP_MS = 180;
const ONLINE_MAX_RETRIES = 3;
const MAX_WORDFORMS = 80;
const SENTENCE_WINDOW_CHARS = 280;

export interface KorpusByteSource {
  byteLength: number;
  sourceType: KorpusSourceType;
  readRange: (start: number, end: number, signal?: AbortSignal) => Promise<ArrayBuffer>;
}

interface PageTask {
  rowGroup: number;
  pageIndex: number;
  offset: number;
  compressedSize: number;
  firstRowIndex: number;
}

interface RowGroupMetadataColumns {
  creationTime: string[];
  publicationTime: string[];
  styleGenres: string[][];
  subcorpus: string[];
}

interface CachedIndex {
  metadata: FileMetaData;
  offsetIndexes: OffsetIndex[];
  pageSchedule: PageTask[];
  nonSitePageSchedule: PageTask[];
  rgSubcorpus: string[][];
  dictionaries: Map<number, DecodedArray | undefined>;
  metaColumns: Map<number, RowGroupMetadataColumns>;
  metaColumnPromises: Map<number, Promise<RowGroupMetadataColumns>>;
}

function isSiteSubcorpus(sub: string | undefined): boolean {
  return Boolean(sub && sub.startsWith('sajty.'));
}

function normalizeApostrophes(input: string): string {
  return input.replace(/[\u2019\u02BC\u02B9\u02BB`]/g, "'");
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const MAX_QUERY_TERMS = 6;

/**
 * Splits a corpus query on "+" into normalized unique terms/phrases.
 * Queries without "+" return a single term (exact existing behavior).
 */
export function parseKorpusQueryTerms(query: string): string[] {
  if (!query) return [];
  const rawParts = query.split('+');
  const seen = new Set<string>();
  const terms: string[] = [];

  for (const part of rawParts) {
    const cleaned = part.replace(/\s+/g, ' ').trim();
    if (!cleaned) continue;
    const key = normalizeApostrophes(cleaned.replace(/\u0301/g, '')).toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    terms.push(cleaned);
    if (terms.length >= MAX_QUERY_TERMS) break;
  }

  return terms;
}

/**
 * Flattens grouped wordforms into a deduplicated array sorted longest-first for highlighting.
 */
export function flattenFormGroups(groups: string[][]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const group of groups) {
    for (const f of group) {
      const clean = normalizeApostrophes(String(f || '').replace(/\u0301/g, '').replace(/\s+/g, ' ').trim()).toLowerCase();
      if (!clean || seen.has(clean)) continue;
      seen.add(clean);
      out.push(clean);
    }
  }
  out.sort((a, b) => b.length - a.length);
  return out;
}

/**
 * Normalizes and deduplicates wordforms for Belarusian Cyrillic matching.
 * Always includes the original query form.
 */
export function prepareWordforms(query: string, rawForms: string[], allForms: boolean): string[] {
  const cleanQuery = normalizeApostrophes(query.replace(/\u0301/g, '').replace(/\s+/g, ' ').trim()).toLowerCase();
  if (!cleanQuery) return [];

  if (!allForms) {
    return [cleanQuery];
  }

  const seen = new Set<string>();
  const forms: string[] = [];

  const pushForm = (f: string) => {
    const clean = normalizeApostrophes(String(f || '').replace(/\u0301/g, '').replace(/\s+/g, ' ').trim()).toLowerCase();
    if (!clean || clean.length < 1 || seen.has(clean)) return;
    seen.add(clean);
    forms.push(clean);
  };

  pushForm(cleanQuery);
  for (const f of rawForms) {
    if (forms.length >= MAX_WORDFORMS) break;
    pushForm(f);
  }

  // Sort longest first so alternation prefers longer matching wordforms
  forms.sort((a, b) => b.length - a.length);
  return forms;
}

/**
 * Builds a Unicode-aware regex with Cyrillic word boundaries (JS \b fails on Cyrillic).
 */
export function buildWordformRegex(forms: string[]): RegExp | null {
  if (!forms.length) return null;
  const escaped = forms.map((f) => escapeRegExp(f).replace(/'/g, "['\\u2019\\u02BC\\u02B9\\u02BB`]"));
  const pattern = `(^|[^\\p{L}\\p{N}\\u0301'\\u2019\\u02BC\\u02B9\\u02BB\`])(${escaped.join('|')})(?=$|[^\\p{L}\\p{N}\\u0301'\\u2019\\u02BC\\u02B9\\u02BB\`])`;
  return new RegExp(pattern, 'iu');
}

/**
 * Builds a global matching regex for UI highlighting (returns non-overlapping matched words).
 */
export function buildWordformHighlightRegex(forms: string[]): RegExp | null {
  if (!forms.length) return null;
  const sorted = [...forms].sort((a, b) => b.length - a.length);
  const escaped = sorted.map((f) => escapeRegExp(f).replace(/'/g, "['\\u2019\\u02BC\\u02B9\\u02BB`]"));
  const pattern = `(?<=^|[^\\p{L}\\p{N}\\u0301'\\u2019\\u02BC\\u02B9\\u02BB\`])(${escaped.join('|')})(?=$|[^\\p{L}\\p{N}\\u0301'\\u2019\\u02BC\\u02B9\\u02BB\`])`;
  return new RegExp(pattern, 'giu');
}

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  laquo: '«',
  raquo: '»',
  mdash: '—',
  ndash: '–',
  hellip: '…',
  copy: '©',
  shy: '',
};

/**
 * Linear-time HTML tag stripper + entity decoder (no vulnerable backtracking regexes).
 */
export function cleanCorpusText(raw: string): string {
  if (!raw) return '';

  let noTags = '';
  let i = 0;
  while (i < raw.length) {
    const open = raw.indexOf('<', i);
    if (open === -1) {
      noTags += raw.slice(i);
      break;
    }
    noTags += raw.slice(i, open);
    const close = raw.indexOf('>', open + 1);
    if (close === -1) {
      break;
    }
    const tagContent = raw.slice(open + 1, close).toLowerCase();
    if (tagContent.startsWith('br') || tagContent.startsWith('p') || tagContent.startsWith('/p')) {
      noTags += ' ';
    }
    i = close + 1;
  }

  const decoded = noTags.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower in NAMED_ENTITIES) return NAMED_ENTITIES[lower];
    if (lower.startsWith('#x')) {
      const code = parseInt(lower.slice(2), 16);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
    } else if (lower.startsWith('#')) {
      const code = parseInt(lower.slice(1), 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
    }
    return full;
  });

  return decoded.replace(/\s+/g, ' ').trim();
}

const ABBREVIATIONS_RE = /(?:^|\s)(?:г|ст|арт|вул|прасп|пл|р|в|н\.э|т\.д|т\.п|т\.зв|і\s+інш|гл|напр|праф|акад|кн|вып|с|з)\.$/i;

/**
 * Splits a Belarusian paragraph into sentences while avoiding common abbreviation splits.
 */
function splitIntoSentences(text: string): string[] {
  if (text.length <= 160) return [text];

  const sentences: string[] = [];
  let start = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch !== '.' && ch !== '!' && ch !== '?' && ch !== '…') continue;

    // Group trailing punctuation / closing quotes / brackets
    let end = i;
    while (end + 1 < text.length && /[.!?…"»”)]/.test(text[end + 1])) {
      end++;
    }

    const nextIdx = end + 1;
    if (nextIdx < text.length && text[nextIdx] !== ' ') {
      i = end;
      continue;
    }

    const candidate = text.slice(start, end + 1).trim();
    // Skip single-letter initials (e.g. "Я. Купала") or known abbreviations
    if (
      ch === '.' &&
      end === i &&
      (ABBREVIATIONS_RE.test(candidate) || /(?:^|\s)[А-ЯЁІЎҐA-Z]\.$/.test(candidate))
    ) {
      i = end;
      continue;
    }

    if (candidate.length >= 2) {
      sentences.push(candidate);
    }
    start = nextIdx + 1;
    i = end;
  }

  const tail = text.slice(start).trim();
  if (tail.length >= 2) {
    sentences.push(tail);
  }

  return sentences.length > 0 ? sentences : [text];
}

/**
 * Trims overly long sentences/blocks around the matched wordform while keeping clean word edges.
 */
function trimAroundSpan(sentence: string, spanStart: number, spanEnd: number): string {
  const spanLen = Math.max(1, spanEnd - spanStart);
  if (sentence.length <= SENTENCE_WINDOW_CHARS + 60) return sentence;

  const targetWindow = Math.max(SENTENCE_WINDOW_CHARS, spanLen + 80);
  const half = Math.floor((targetWindow - spanLen) / 2);
  let sliceStart = Math.max(0, spanStart - half);
  let sliceEnd = Math.min(sentence.length, spanEnd + half);

  if (sliceStart > 0) {
    const spaceIdx = sentence.indexOf(' ', sliceStart);
    if (spaceIdx !== -1 && spaceIdx < spanStart) sliceStart = spaceIdx + 1;
  }
  if (sliceEnd < sentence.length) {
    const spaceIdx = sentence.lastIndexOf(' ', sliceEnd);
    if (spaceIdx !== -1 && spaceIdx > spanEnd) sliceEnd = spaceIdx;
  }

  const prefix = sliceStart > 0 ? '…' : '';
  const suffix = sliceEnd < sentence.length ? '…' : '';
  return `${prefix}${sentence.slice(sliceStart, sliceEnd).trim()}${suffix}`;
}

function matchAllInText(
  text: string,
  regexes: RegExp[]
): { spanStart: number; spanEnd: number; matchedForm: string } | null {
  let spanStart = Infinity;
  let spanEnd = -1;
  let firstMatchedForm = '';

  for (let i = 0; i < regexes.length; i++) {
    const m = regexes[i].exec(text);
    if (!m) return null;
    const matchedForm = m[2];
    const start = m.index + (m[1]?.length || 0);
    const end = start + matchedForm.length;
    if (i === 0) firstMatchedForm = matchedForm;
    if (start < spanStart) spanStart = start;
    if (end > spanEnd) spanEnd = end;
  }

  return { spanStart, spanEnd, matchedForm: firstMatchedForm };
}

function extractMatchingSentence(
  rawParagraph: string,
  regexes: RegExp[]
): { sentence: string; matchedForm: string } | null {
  const cleaned = cleanCorpusText(rawParagraph);
  if (cleaned.length < 3) return null;

  // Quick reject before sentence splitting: every group must appear somewhere in the paragraph
  for (const re of regexes) {
    if (!re.test(cleaned)) return null;
  }

  const sentences = splitIntoSentences(cleaned);
  for (const s of sentences) {
    const hit = matchAllInText(s, regexes);
    if (hit) {
      return {
        sentence: trimAroundSpan(s, hit.spanStart, hit.spanEnd),
        matchedForm: hit.matchedForm,
      };
    }
  }

  // Only allow whole-paragraph fallback for single-term queries; multi-term "+" queries require one sentence
  if (regexes.length === 1) {
    const fallback = matchAllInText(cleaned, regexes);
    if (fallback) {
      return {
        sentence: trimAroundSpan(cleaned, fallback.spanStart, fallback.spanEnd),
        matchedForm: fallback.matchedForm,
      };
    }
  }

  return null;
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) {
    const err = new Error('Aborted');
    err.name = 'AbortError';
    return Promise.reject(err);
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      const err = new Error('Aborted');
      err.name = 'AbortError';
      reject(err);
    };
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }
  });
}

function parseRetryAfterMs(headerVal: string | null, attempt: number): number {
  if (headerVal) {
    const seconds = Number(headerVal);
    if (Number.isFinite(seconds) && seconds > 0) {
      return Math.min(Math.round(seconds * 1000), 15_000);
    }
    const dateMs = Date.parse(headerVal);
    if (Number.isFinite(dateMs)) {
      const diff = dateMs - Date.now();
      if (diff > 0) return Math.min(diff, 15_000);
    }
  }
  // Exponential backoff with small jitter: ~1.5s, ~3.0s, ~6.0s
  const base = 1500 * Math.pow(2, attempt);
  const jitter = Math.floor(Math.random() * 400);
  return Math.min(base + jitter, 12_000);
}

/**
 * Creates an HTTP Range-based byte source for Hugging Face CDN.
 * Resolves redirects once, paces requests to avoid HTTP 429 bursts,
 * and applies shared Retry-After / exponential cooldown across concurrent workers.
 */
export async function createHttpRangeSource(url: string = KORPUS_PARQUET_URL): Promise<KorpusByteSource> {
  const headResp = await fetch(url, { method: 'HEAD', redirect: 'follow' });
  if (!headResp.ok) {
    throw new Error(
      headResp.status === 429
        ? 'Hugging Face часова абмежаваў запыты (429). Пачакайце некалькі секунд і паспрабуйце зноў.'
        : `Не ўдалося злучыцца з Hugging Face (HTTP ${headResp.status})`
    );
  }

  const resolvedUrl = headResp.url || url;
  const contentLen = Number(headResp.headers.get('content-length') || 0);
  if (!contentLen || !Number.isFinite(contentLen)) {
    throw new Error('Сервер не вярнуў памер файла korpus.parquet');
  }

  // Shared pacing & rate-limit cooldown state across all workers using this source
  let nextSlotAt = 0;
  let cooldownUntil = 0;

  const acquireSlot = async (signal?: AbortSignal) => {
    const now = Date.now();
    const target = Math.max(now, nextSlotAt, cooldownUntil);
    nextSlotAt = target + ONLINE_MIN_REQUEST_GAP_MS;
    const waitMs = target - now;
    if (waitMs > 0) {
      await sleepWithAbort(waitMs, signal);
    }
  };

  const readRange = async (start: number, end: number, signal?: AbortSignal): Promise<ArrayBuffer> => {
    const safeEnd = Math.min(end, contentLen);
    if (start >= safeEnd) return new ArrayBuffer(0);

    const headers = { Range: `bytes=${start}-${safeEnd - 1}` };
    let lastErr: unknown;

    for (let attempt = 0; attempt <= ONLINE_MAX_RETRIES; attempt++) {
      await acquireSlot(signal);
      try {
        const resp = await fetch(resolvedUrl, { headers, signal });
        if (resp.status === 429 || resp.status === 503) {
          const waitMs = parseRetryAfterMs(resp.headers.get('retry-after'), attempt);
          cooldownUntil = Math.max(cooldownUntil, Date.now() + waitMs);
          nextSlotAt = Math.max(nextSlotAt, cooldownUntil);
          const rateErr: any = new Error(
            resp.status === 429
              ? 'Hugging Face часова абмежаваў колькасць запытаў (429). Пачакайце некалькі секунд і паспрабуйце зноў.'
              : 'Сервер Hugging Face часова перагружаны (503). Паспрабуйце зноў.'
          );
          rateErr.status = resp.status;
          lastErr = rateErr;
          if (attempt < ONLINE_MAX_RETRIES) {
            await sleepWithAbort(waitMs, signal);
            continue;
          }
          throw rateErr;
        }
        if (!resp.ok && resp.status !== 206) {
          const httpErr: any = new Error(`HTTP ${resp.status} пры чытанні корпуса`);
          httpErr.status = resp.status;
          throw httpErr;
        }
        return await resp.arrayBuffer();
      } catch (err: any) {
        lastErr = err;
        if (signal?.aborted || err?.name === 'AbortError') throw err;
        if (err?.status === 429 || err?.status === 503) throw err;
        if (attempt === 0) {
          await sleepWithAbort(600, signal);
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  };

  return {
    byteLength: contentLen,
    sourceType: 'online',
    readRange,
  };
}

function findColumnChunk(metadata: FileMetaData, rgIndex: number, name: string): ColumnChunk | undefined {
  const rg = metadata.row_groups[rgIndex];
  if (!rg) return undefined;
  return rg.columns.find((c) => c.meta_data?.path_in_schema[0] === name);
}

function buildColumnDecoder(metadata: FileMetaData, chunk: ColumnChunk): ColumnDecoder {
  const meta = chunk.meta_data!;
  const schemaPath = getSchemaPath(metadata.schema, meta.path_in_schema);
  const element = schemaPath[schemaPath.length - 1].element;
  return {
    pathInSchema: meta.path_in_schema,
    type: meta.type,
    element,
    schemaPath,
    codec: meta.codec,
    parsers: DEFAULT_PARSERS,
    compressors,
    utf8: true,
  };
}

/**
 * Loads and caches Parquet metadata + per-row-group OffsetIndexes + interleaved page schedule.
 * Keeps memory footprint minimal (~few hundred KB total).
 */
export class KorpusIndexCache {
  private sourcePromise: Promise<KorpusByteSource> | null = null;
  private indexPromise: Promise<CachedIndex> | null = null;
  private readonly createSource: () => Promise<KorpusByteSource>;
  public readonly sourceType: KorpusSourceType;

  constructor(sourceType: KorpusSourceType, createSource: () => Promise<KorpusByteSource>) {
    this.sourceType = sourceType;
    this.createSource = createSource;
  }

  public async getSource(): Promise<KorpusByteSource> {
    if (!this.sourcePromise) {
      this.sourcePromise = this.createSource().catch((err) => {
        this.sourcePromise = null;
        throw err;
      });
    }
    return this.sourcePromise;
  }

  public async getIndex(): Promise<CachedIndex> {
    if (!this.indexPromise) {
      this.indexPromise = this.loadIndex().catch((err) => {
        this.indexPromise = null;
        throw err;
      });
    }
    return this.indexPromise;
  }

  private async loadIndex(): Promise<CachedIndex> {
    const source = await this.getSource();
    const asyncBuf: AsyncBuffer = {
      byteLength: source.byteLength,
      slice: (start: number, end?: number) => source.readRange(start, end ?? source.byteLength),
    };

    const metadata = await parquetMetadataAsync(asyncBuf);

    // Fetch offset indexes sequentially to avoid a burst of simultaneous HTTP Range requests
    const offsetIndexes: OffsetIndex[] = [];
    for (let rgIdx = 0; rgIdx < metadata.row_groups.length; rgIdx++) {
      const cc = findColumnChunk(metadata, rgIdx, 'paragraphText');
      if (!cc || cc.offset_index_offset == null || cc.offset_index_length == null) {
        throw new Error(`Адсутнічае offset index для блока ${rgIdx} у korpus.parquet`);
      }
      const start = Number(cc.offset_index_offset);
      const end = start + cc.offset_index_length;
      const buf = await source.readRange(start, end);
      offsetIndexes.push(readOffsetIndex({ view: new DataView(buf), offset: 0 }));
    }

    // Read the tiny subcorpus column (~7 KB total for all 4.32M rows) sequentially to skip sajty.* pages when disabled
    const rgSubcorpus: string[][] = [];
    for (let rgIdx = 0; rgIdx < metadata.row_groups.length; rgIdx++) {
      const cc = findColumnChunk(metadata, rgIdx, 'subcorpus');
      if (!cc?.meta_data) {
        rgSubcorpus.push([]);
        continue;
      }
      const meta = cc.meta_data;
      const start = Number(
        meta.dictionary_page_offset != null ? meta.dictionary_page_offset : meta.data_page_offset
      );
      const end = start + Number(meta.total_compressed_size);
      const buf = await source.readRange(start, end);
      const decoder = buildColumnDecoder(metadata, cc);
      const reader = { view: new DataView(buf), offset: 0 };
      const out: string[] = [];
      let dict: DecodedArray | undefined;
      while (reader.offset < reader.view.byteLength - 1) {
        const header = parquetHeader(reader);
        if (header.type === 'DICTIONARY_PAGE') {
          const { data } = readPage(reader, header, decoder, undefined, 0);
          if (data) dict = convert(data, decoder);
          continue;
        }
        const { data } = readPage(reader, header, decoder, dict, 0);
        if (data) {
          for (let i = 0; i < data.length; i++) {
            out.push(data[i] != null ? String(data[i]) : '');
          }
        }
      }
      rgSubcorpus.push(out);
    }

    // Interleave pages round-robin across all row groups so results span diverse eras & genres immediately
    const pageSchedule: PageTask[] = [];
    const nonSitePageSchedule: PageTask[] = [];
    const maxPagesInAnyRg = Math.max(...offsetIndexes.map((oi) => oi.page_locations.length));
    for (let p = 0; p < maxPagesInAnyRg; p++) {
      for (let rgIdx = 0; rgIdx < offsetIndexes.length; rgIdx++) {
        const oi = offsetIndexes[rgIdx];
        const loc = oi.page_locations[p];
        if (!loc) continue;
        const firstRowIndex = Number(loc.first_row_index);
        const task: PageTask = {
          rowGroup: rgIdx,
          pageIndex: p,
          offset: Number(loc.offset),
          compressedSize: loc.compressed_page_size,
          firstRowIndex,
        };
        pageSchedule.push(task);

        const subs = rgSubcorpus[rgIdx];
        if (subs && subs.length > 0) {
          const nextLoc = oi.page_locations[p + 1];
          const endRow = nextLoc ? Number(nextLoc.first_row_index) : subs.length;
          let hasNonSite = false;
          for (let r = firstRowIndex; r < endRow && r < subs.length; r++) {
            if (!isSiteSubcorpus(subs[r])) {
              hasNonSite = true;
              break;
            }
          }
          if (hasNonSite) {
            nonSitePageSchedule.push(task);
          }
        } else {
          nonSitePageSchedule.push(task);
        }
      }
    }

    return {
      metadata,
      offsetIndexes,
      pageSchedule,
      nonSitePageSchedule,
      rgSubcorpus,
      dictionaries: new Map(),
      metaColumns: new Map(),
      metaColumnPromises: new Map(),
    };
  }

  /**
   * Lazily reads dictionary page for a row group if it uses dictionary encoding (only RG0 and RG4, ~550 KB each).
   */
  public async getDictionary(
    index: CachedIndex,
    source: KorpusByteSource,
    rgIdx: number,
    signal?: AbortSignal
  ): Promise<{ dictionary: DecodedArray | undefined; bytesRead: number }> {
    if (index.dictionaries.has(rgIdx)) {
      return { dictionary: index.dictionaries.get(rgIdx), bytesRead: 0 };
    }

    const cc = findColumnChunk(index.metadata, rgIdx, 'paragraphText');
    const meta = cc?.meta_data;
    if (!cc || !meta || meta.dictionary_page_offset == null) {
      index.dictionaries.set(rgIdx, undefined);
      return { dictionary: undefined, bytesRead: 0 };
    }

    const dictStart = Number(meta.dictionary_page_offset);
    const dictEnd = Number(meta.data_page_offset);
    if (dictEnd <= dictStart) {
      index.dictionaries.set(rgIdx, undefined);
      return { dictionary: undefined, bytesRead: 0 };
    }

    const buf = await source.readRange(dictStart, dictEnd, signal);
    const decoder = buildColumnDecoder(index.metadata, cc);
    const reader = { view: new DataView(buf), offset: 0 };
    const header = parquetHeader(reader);
    const { data } = readPage(reader, header, decoder, undefined, 0);
    const converted = data ? convert(data, decoder) : undefined;
    index.dictionaries.set(rgIdx, converted);
    return { dictionary: converted, bytesRead: buf.byteLength };
  }

  /**
   * Lazily reads small metadata columns (~500 KB total per row group) only when a row actually matches.
   */
  public async getRowGroupMetadata(
    index: CachedIndex,
    source: KorpusByteSource,
    rgIdx: number
  ): Promise<RowGroupMetadataColumns> {
    const cached = index.metaColumns.get(rgIdx);
    if (cached) return cached;

    const existingPromise = index.metaColumnPromises.get(rgIdx);
    if (existingPromise) return existingPromise;

    const loadPromise = (async (): Promise<RowGroupMetadataColumns> => {
      const readFlatStringCol = async (colName: string): Promise<string[]> => {
        const cc = findColumnChunk(index.metadata, rgIdx, colName);
        if (!cc?.meta_data) return [];
        const meta = cc.meta_data;
        const start = Number(
          meta.dictionary_page_offset != null ? meta.dictionary_page_offset : meta.data_page_offset
        );
        const end = start + Number(meta.total_compressed_size);
        const buf = await source.readRange(start, end);
        const decoder = buildColumnDecoder(index.metadata, cc);
        const reader = { view: new DataView(buf), offset: 0 };
        const out: string[] = [];
        let dict: DecodedArray | undefined;
        while (reader.offset < reader.view.byteLength - 1) {
          const header = parquetHeader(reader);
          if (header.type === 'DICTIONARY_PAGE') {
            const { data } = readPage(reader, header, decoder, undefined, 0);
            if (data) dict = convert(data, decoder);
            continue;
          }
          const { data } = readPage(reader, header, decoder, dict, 0);
          if (data) {
            for (let i = 0; i < data.length; i++) {
              out.push(data[i] != null ? String(data[i]) : '');
            }
          }
        }
        return out;
      };

      const readStringListCol = async (colName: string): Promise<string[][]> => {
        const cc = findColumnChunk(index.metadata, rgIdx, colName);
        if (!cc?.meta_data) return [];
        const meta = cc.meta_data;
        const start = Number(
          meta.dictionary_page_offset != null ? meta.dictionary_page_offset : meta.data_page_offset
        );
        const end = start + Number(meta.total_compressed_size);
        const buf = await source.readRange(start, end);
        const decoder = buildColumnDecoder(index.metadata, cc);
        const maxDef = decoder.schemaPath.reduce(
          (acc, node) => acc + (node.element.repetition_type && node.element.repetition_type !== 'REQUIRED' ? 1 : 0),
          0
        );
        const reader = { view: new DataView(buf), offset: 0 };
        const rows: string[][] = [];
        let dict: DecodedArray | undefined;
        while (reader.offset < reader.view.byteLength - 1) {
          const header = parquetHeader(reader);
          if (header.type === 'DICTIONARY_PAGE') {
            const { data } = readPage(reader, header, decoder, undefined, 0);
            if (data) dict = convert(data, decoder);
            continue;
          }
          const page = readPage(reader, header, decoder, dict, 0);
          const vals = page.data || [];
          const reps = page.repetitionLevels || [];
          const defs = page.definitionLevels || [];
          let valIdx = 0;
          if (reps.length === 0) {
            for (let i = 0; i < vals.length; i++) {
              rows.push(vals[i] != null ? [String(vals[i])] : []);
            }
          } else {
            for (let i = 0; i < reps.length; i++) {
              if (reps[i] === 0) rows.push([]);
              const def = defs.length > i ? defs[i] : maxDef;
              if (def >= maxDef && valIdx < vals.length) {
                const v = vals[valIdx++];
                if (v != null && String(v).trim() && rows.length > 0) {
                  // Some entries store comma-separated genres in one string
                  const parts = String(v).split(',').map((s) => s.trim()).filter(Boolean);
                  rows[rows.length - 1].push(...parts);
                }
              }
            }
          }
        }
        return rows;
      };

      // Read metadata columns sequentially and reuse already-cached subcorpus column
      const creationTime = await readFlatStringCol('creationTime');
      const publicationTime = await readFlatStringCol('publicationTime');
      const styleGenres = await readStringListCol('styleGenres');
      const subcorpus =
        index.rgSubcorpus[rgIdx] && index.rgSubcorpus[rgIdx].length > 0
          ? index.rgSubcorpus[rgIdx]
          : await readFlatStringCol('subcorpus');

      const cols: RowGroupMetadataColumns = { creationTime, publicationTime, styleGenres, subcorpus };
      index.metaColumns.set(rgIdx, cols);
      index.metaColumnPromises.delete(rgIdx);
      return cols;
    })().catch((err) => {
      index.metaColumnPromises.delete(rgIdx);
      throw err;
    });

    index.metaColumnPromises.set(rgIdx, loadPromise);
    return loadPromise;
  }

  /**
   * Streams matching sentences page-by-page across interleaved row groups.
   */
  public async search(options: KorpusSearchOptions): Promise<void> {
    const startTime = Date.now();
    const {
      query,
      forms: rawForms,
      formGroups: rawFormGroups,
      allForms,
      includeSites = false,
      maxResults = DEFAULT_MAX_RESULTS,
      startCursor = 0,
      signal,
      onEvent,
    } = options;

    const formGroups =
      rawFormGroups && rawFormGroups.length > 0
        ? rawFormGroups.filter((g) => g.length > 0)
        : (() => {
            const single = prepareWordforms(query, rawForms, allForms);
            return single.length > 0 ? [single] : [];
          })();

    const regexes = formGroups
      .map((g) => buildWordformRegex(g))
      .filter((r): r is RegExp => Boolean(r));
    const forms = formGroups.length > 1 ? flattenFormGroups(formGroups) : (formGroups[0] || []);

    if (regexes.length === 0 || forms.length === 0) {
      onEvent({
        type: 'done',
        totalFound: 0,
        pagesScanned: 0,
        totalPages: 0,
        bytesScanned: 0,
        nextCursor: null,
        hasMore: false,
        stoppedReason: 'complete',
        source: this.sourceType,
        elapsedMs: Date.now() - startTime,
      });
      return;
    }

    const source = await this.getSource();
    const index = await this.getIndex();
    const activeSchedule = includeSites ? index.pageSchedule : index.nonSitePageSchedule;
    const totalPages = activeSchedule.length;

    const timeoutMs =
      options.timeoutMs ??
      (source.sourceType === 'offline' ? DEFAULT_TIMEOUT_OFFLINE_MS : DEFAULT_TIMEOUT_ONLINE_MS);
    const concurrency =
      options.concurrency ??
      (source.sourceType === 'offline' ? DEFAULT_CONCURRENCY_OFFLINE : DEFAULT_CONCURRENCY_ONLINE);

    onEvent({
      type: 'meta',
      query: query.trim(),
      forms,
      formGroups,
      allForms,
      includeSites,
      totalPages,
      source: source.sourceType,
    });

    const internalAbort = new AbortController();
    let stoppedReason: 'limit' | 'complete' | 'timeout' | 'aborted' = 'complete';

    const onExternalAbort = () => {
      stoppedReason = 'aborted';
      internalAbort.abort();
    };
    if (signal) {
      if (signal.aborted) {
        onExternalAbort();
      } else {
        signal.addEventListener('abort', onExternalAbort, { once: true });
      }
    }

    const timeoutTimer = setTimeout(() => {
      if (!internalAbort.signal.aborted) {
        stoppedReason = 'timeout';
        internalAbort.abort();
      }
    }, timeoutMs);

    const seenSentences = new Set<string>();
    let foundCount = 0;
    let pagesScanned = 0;
    let bytesScanned = 0;
    let nextTaskIdx = Math.max(0, Math.min(startCursor, totalPages));
    let lastProgressEmit = 0;

    // Pre-build decoders per row group (cheap metadata structs)
    const decoders = index.metadata.row_groups.map((_, rgIdx) => {
      const cc = findColumnChunk(index.metadata, rgIdx, 'paragraphText');
      return cc ? buildColumnDecoder(index.metadata, cc) : null;
    });

    // Track highest contiguous page cursor for "Шукаць далей"
    let maxStartedIdx = nextTaskIdx;

    const emitProgress = (force = false) => {
      const now = Date.now();
      if (!force && now - lastProgressEmit < 220) return;
      lastProgressEmit = now;
      onEvent({
        type: 'progress',
        progress: {
          pagesScanned,
          totalPages,
          bytesScanned,
          foundCount,
          source: source.sourceType,
          elapsedMs: now - startTime,
        },
      });
    };

    const worker = async () => {
      while (!internalAbort.signal.aborted) {
        const currentIdx = nextTaskIdx++;
        if (currentIdx >= totalPages) break;
        if (currentIdx + 1 > maxStartedIdx) maxStartedIdx = currentIdx + 1;

        const task = activeSchedule[currentIdx];
        const decoder = decoders[task.rowGroup];
        if (!decoder) continue;

        try {
          // Ensure dictionary page if needed (RG0, RG4)
          const { dictionary, bytesRead: dictBytes } = await this.getDictionary(
            index,
            source,
            task.rowGroup,
            internalAbort.signal
          );
          bytesScanned += dictBytes;

          if (internalAbort.signal.aborted) break;

          const pageBuf = await source.readRange(
            task.offset,
            task.offset + task.compressedSize,
            internalAbort.signal
          );
          bytesScanned += pageBuf.byteLength;
          pagesScanned++;

          if (internalAbort.signal.aborted) break;

          const reader = { view: new DataView(pageBuf), offset: 0 };
          const header = parquetHeader(reader);
          const { data } = readPage(reader, header, decoder, dictionary, 0);

          if (data && data.length > 0) {
            const subs = index.rgSubcorpus[task.rowGroup];
            const maxPerPage = maxResults >= 8 ? Math.max(3, Math.ceil(maxResults / 5)) : maxResults;
            const pendingMatches: Array<{ rowIndex: number; sentence: string; matchedForm: string }> = [];
            for (let i = 0; i < data.length; i++) {
              if (pendingMatches.length >= maxPerPage) break;
              if (foundCount + pendingMatches.length >= maxResults) break;
              const absRow = task.firstRowIndex + i;
              if (!includeSites && subs && isSiteSubcorpus(subs[absRow])) continue;
              const raw = data[i];
              if (typeof raw !== 'string' || raw.length < 3) continue;
              const hit = extractMatchingSentence(raw, regexes);
              if (!hit) continue;
              const normKey = hit.sentence.toLowerCase();
              if (seenSentences.has(normKey)) continue;
              seenSentences.add(normKey);
              pendingMatches.push({
                rowIndex: absRow,
                sentence: hit.sentence,
                matchedForm: hit.matchedForm,
              });
            }

            if (pendingMatches.length > 0 && !internalAbort.signal.aborted) {
              // Fetch lightweight metadata columns only for row groups that actually had matches
              const rgMeta = await this.getRowGroupMetadata(index, source, task.rowGroup).catch(() => null);

              for (const m of pendingMatches) {
                if (foundCount >= maxResults || internalAbort.signal.aborted) break;
                const item: KorpusResult = {
                  id: `${task.rowGroup}-${task.pageIndex}-${m.rowIndex}`,
                  sentence: m.sentence,
                  matchedForm: m.matchedForm,
                  creationTime: rgMeta?.creationTime[m.rowIndex] || '',
                  publicationTime: rgMeta?.publicationTime[m.rowIndex] || '',
                  styleGenres: rgMeta?.styleGenres[m.rowIndex] || [],
                  subcorpus: rgMeta?.subcorpus[m.rowIndex] || '',
                  rowGroup: task.rowGroup,
                  pageIndex: task.pageIndex,
                  rowIndex: m.rowIndex,
                };
                foundCount++;
                onEvent({ type: 'match', item });
              }

              if (foundCount >= maxResults && !internalAbort.signal.aborted) {
                stoppedReason = 'limit';
                internalAbort.abort();
                break;
              }
            }
          }

          emitProgress(false);
        } catch (err: any) {
          if (internalAbort.signal.aborted || err?.name === 'AbortError') {
            break;
          }
          // Stop immediately on persistent HTTP 429/503 instead of hammering HF further
          if (err?.status === 429 || err?.status === 503) {
            onEvent({
              type: 'error',
              message:
                err.message ||
                'Hugging Face часова абмежаваў колькасць запытаў (429). Пачакайце некалькі секунд і паспрабуйце зноў.',
            });
            stoppedReason = 'aborted';
            internalAbort.abort();
            break;
          }
          // Skip a single transient bad page instead of failing the whole search
          pagesScanned++;
          emitProgress(false);
        }
      }
    };

    try {
      const workers = Array.from({ length: Math.max(1, concurrency) }, () => worker());
      await Promise.allSettled(workers);
    } finally {
      clearTimeout(timeoutTimer);
      if (signal) {
        signal.removeEventListener('abort', onExternalAbort);
      }
    }

    emitProgress(true);

    const hasMore = maxStartedIdx < totalPages;
    onEvent({
      type: 'done',
      totalFound: foundCount,
      pagesScanned,
      totalPages,
      bytesScanned,
      nextCursor: hasMore ? maxStartedIdx : null,
      hasMore,
      stoppedReason,
      source: source.sourceType,
      elapsedMs: Date.now() - startTime,
    });
  }
}
