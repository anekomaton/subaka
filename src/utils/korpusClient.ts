/**
 * Client-side facade for Belarusian National Corpus (alex73/bnkorpus) search.
 * - On Web: consumes SSE stream from /api/korpus/search (0 MB on Cloud Run /tmp).
 * - On Tauri Desktop: dynamically loads the shared Parquet engine and reads either
 *   local resources/korpus.parquet (offline) or Hugging Face CDN via HTTP Range (online),
 *   resolving wordforms via native Rust GrammarDB (lookupGrammarWord).
 */

import type { KorpusStreamEvent } from '../types/korpus';
import type { KorpusIndexCache } from './korpusEngine';
import {
  getKorpusOfflineStatus,
  isTauriDesktop,
  lookupGrammarWord,
  readKorpusRangeNative,
} from './tauriBridge';

let desktopKorpusCache: KorpusIndexCache | null = null;
let desktopOfflineChecked = false;
let desktopOfflineAvailable = false;

async function getDesktopKorpusCache(): Promise<KorpusIndexCache> {
  if (desktopKorpusCache) return desktopKorpusCache;

  const { KORPUS_PARQUET_URL, KorpusIndexCache: CacheClass, createHttpRangeSource } = await import(
    './korpusEngine'
  );

  if (!desktopOfflineChecked) {
    desktopOfflineChecked = true;
    const status = await getKorpusOfflineStatus();
    desktopOfflineAvailable = status.available && status.byte_length > 1024;
    if (desktopOfflineAvailable) {
      desktopKorpusCache = new CacheClass('offline', async () => ({
        byteLength: status.byte_length,
        sourceType: 'offline',
        readRange: (start: number, end: number) => readKorpusRangeNative(start, end),
      }));
      return desktopKorpusCache;
    }
  }

  desktopKorpusCache = new CacheClass('online', () => createHttpRangeSource(KORPUS_PARQUET_URL));
  return desktopKorpusCache;
}

export interface RunKorpusClientOptions {
  query: string;
  allForms: boolean;
  includeSites: boolean;
  startCursor?: number;
  maxResults?: number;
  signal: AbortSignal;
  onEvent: (event: KorpusStreamEvent) => void;
}

async function runDesktopKorpusSearch(options: RunKorpusClientOptions): Promise<void> {
  const { query, allForms, includeSites, startCursor = 0, maxResults = 20, signal, onEvent } = options;

  const { flattenFormGroups, parseKorpusQueryTerms, prepareWordforms } = await import('./korpusEngine');
  const terms = parseKorpusQueryTerms(query);
  const formGroups: string[][] = [];

  for (const term of terms) {
    let rawForms: string[] = [];
    if (allForms && !term.includes(' ')) {
      try {
        const dbRes = await lookupGrammarWord(term);
        if (dbRes?.lemma) rawForms.push(dbRes.lemma);
        if (Array.isArray(dbRes?.forms)) {
          for (const f of dbRes.forms) {
            if (f?.word) rawForms.push(f.word);
          }
        }
      } catch (err) {
        console.warn('[KorpusClient] Native GrammarDB lookup failed, falling back to exact form:', err);
      }
    }
    const prepared = prepareWordforms(term, rawForms, allForms && !term.includes(' '));
    if (prepared.length > 0) {
      formGroups.push(prepared);
    }
    if (signal.aborted) return;
  }

  const forms = formGroups.length > 1 ? flattenFormGroups(formGroups) : (formGroups[0] || []);

  if (signal.aborted) return;

  const cache = await getDesktopKorpusCache();
  await cache.search({
    query,
    forms,
    formGroups,
    allForms,
    includeSites,
    startCursor,
    maxResults,
    signal,
    onEvent,
  });
}

async function runWebKorpusSearch(options: RunKorpusClientOptions): Promise<void> {
  const { query, allForms, includeSites, startCursor = 0, maxResults = 20, signal, onEvent } = options;
  const params = new URLSearchParams({
    q: query,
    allForms: allForms ? '1' : '0',
    sites: includeSites ? '1' : '0',
    cursor: String(startCursor),
    limit: String(maxResults),
  });

  const resp = await fetch(`/api/korpus/search?${params.toString()}`, {
    method: 'GET',
    headers: { Accept: 'text/event-stream' },
    signal,
  });

  if (!resp.ok || !resp.body) {
    throw new Error(`Не ўдалося падлучыцца да пошуку ў корпусе (HTTP ${resp.status})`);
  }

  const reader = resp.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      let sepIdx: number;
      while ((sepIdx = buffer.indexOf('\n\n')) !== -1) {
        const chunk = buffer.slice(0, sepIdx);
        buffer = buffer.slice(sepIdx + 2);

        const lines = chunk.split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed.startsWith('data:')) continue;
          const jsonStr = trimmed.slice(5).trim();
          if (!jsonStr) continue;
          try {
            const ev = JSON.parse(jsonStr) as KorpusStreamEvent;
            onEvent(ev);
          } catch {
            // ignore malformed frame
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

export async function runKorpusClientSearch(options: RunKorpusClientOptions): Promise<void> {
  const query = options.query.trim();
  if (!query) {
    options.onEvent({ type: 'error', message: 'Увядзіце слова для пошуку ў корпусе.' });
    return;
  }

  if (isTauriDesktop()) {
    return runDesktopKorpusSearch({ ...options, query });
  }
  return runWebKorpusSearch({ ...options, query });
}
