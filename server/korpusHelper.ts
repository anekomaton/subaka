/**
 * Server-side helper for Belarusian National Corpus (alex73/bnkorpus) streaming search.
 * Stores 0 bytes in /tmp on Cloud Run: streams ~520 KB Snappy pages on-demand via HTTP Range
 * and resolves all Belarusian wordforms instantaneously via the existing GrammarDB SQLite index.
 */

import {
  KORPUS_PARQUET_URL,
  KorpusIndexCache,
  createHttpRangeSource,
  flattenFormGroups,
  parseKorpusQueryTerms,
  prepareWordforms,
} from '../src/utils/korpusEngine';
import { getGrammarDbStatus, getExactWordParadigmForms } from './grammarDbHelper';
import type {
  KorpusDoneEvent,
  KorpusResult,
  KorpusStreamEvent,
} from '../src/types/korpus';

const serverKorpusCache = new KorpusIndexCache('online', () =>
  createHttpRangeSource(KORPUS_PARQUET_URL)
);

interface CachedSearchEntry {
  forms: string[];
  formGroups: string[][];
  allForms: boolean;
  includeSites: boolean;
  items: KorpusResult[];
  done: KorpusDoneEvent;
  timestamp: number;
}

const MAX_CACHE_ENTRIES = 40;
const CACHE_TTL_MS = 30 * 60 * 1000;
const searchResultCache = new Map<string, CachedSearchEntry>();

function setCachedResult(key: string, entry: CachedSearchEntry) {
  if (searchResultCache.has(key)) {
    searchResultCache.delete(key);
  }
  searchResultCache.set(key, entry);
  if (searchResultCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = searchResultCache.keys().next().value;
    if (oldestKey) searchResultCache.delete(oldestKey);
  }
}

export function getKorpusServerStatus() {
  return {
    available: true,
    source: 'online' as const,
    url: KORPUS_PARQUET_URL,
    cachedQueries: searchResultCache.size,
  };
}

/**
 * Resolves all paradigm wordforms for a Belarusian query using GrammarDB when ready.
 */
export function resolveKorpusWordforms(query: string, allForms: boolean): string[] {
  const clean = query.trim();
  if (!clean) return [];
  if (!allForms || clean.includes(' ')) return prepareWordforms(clean, [], false);

  try {
    const status = getGrammarDbStatus();
    if (status.ready) {
      const rawForms = getExactWordParadigmForms(clean);
      return prepareWordforms(clean, rawForms, true);
    }
  } catch (err) {
    console.warn('[Korpus] GrammarDB wordform lookup failed, using exact form:', err);
  }

  return prepareWordforms(clean, [], false);
}

export function resolveKorpusFormGroups(
  query: string,
  allForms: boolean
): { terms: string[]; formGroups: string[][]; forms: string[] } {
  const terms = parseKorpusQueryTerms(query);
  if (terms.length === 0) {
    return { terms: [], formGroups: [], forms: [] };
  }
  const formGroups = terms
    .map((term) => resolveKorpusWordforms(term, allForms))
    .filter((g) => g.length > 0);
  const forms = formGroups.length > 1 ? flattenFormGroups(formGroups) : (formGroups[0] || []);
  return { terms, formGroups, forms };
}

export async function runKorpusServerSearch(params: {
  query: string;
  allForms: boolean;
  includeSites: boolean;
  startCursor: number;
  maxResults: number;
  signal: AbortSignal;
  onEvent: (event: KorpusStreamEvent) => void;
}): Promise<void> {
  const query = params.query.trim();
  const maxResults = Math.min(Math.max(params.maxResults || 20, 1), 50);
  const startCursor = Math.max(0, Math.floor(params.startCursor || 0));

  if (!query) {
    params.onEvent({ type: 'error', message: 'Не пазначана слова для пошуку' });
    return;
  }

  const { terms, formGroups, forms } = resolveKorpusFormGroups(query, params.allForms);
  if (terms.length === 0 || formGroups.length === 0) {
    params.onEvent({ type: 'error', message: 'Не пазначана слова для пошуку' });
    return;
  }

  const normalizedKeyQuery = terms.map((t) => t.toLowerCase()).join('+');
  const cacheKey = `${normalizedKeyQuery}|${params.allForms ? '1' : '0'}|${params.includeSites ? '1' : '0'}|${startCursor}|${maxResults}`;
  const cached = searchResultCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    params.onEvent({
      type: 'meta',
      query,
      forms: cached.forms,
      formGroups: cached.formGroups,
      allForms: cached.allForms,
      includeSites: cached.includeSites,
      totalPages: cached.done.totalPages,
      source: 'online',
      cached: true,
    });
    for (const item of cached.items) {
      params.onEvent({ type: 'match', item });
    }
    params.onEvent({ ...cached.done, elapsedMs: 0 });
    return;
  }

  const collectedItems: KorpusResult[] = [];
  let doneEvent: KorpusDoneEvent | null = null;

  await serverKorpusCache.search({
    query,
    forms,
    formGroups,
    allForms: params.allForms,
    includeSites: params.includeSites,
    maxResults,
    startCursor,
    timeoutMs: 45_000,
    concurrency: 2,
    signal: params.signal,
    onEvent: (event) => {
      if (event.type === 'match') {
        collectedItems.push(event.item);
      } else if (event.type === 'done') {
        doneEvent = event;
      }
      params.onEvent(event);
    },
  });

  // Cache completed or limit-reached searches (never cache user-aborted or empty timeout failures)
  if (
    doneEvent &&
    ((doneEvent as KorpusDoneEvent).stoppedReason === 'limit' ||
      (doneEvent as KorpusDoneEvent).stoppedReason === 'complete')
  ) {
    setCachedResult(cacheKey, {
      forms,
      formGroups,
      allForms: params.allForms,
      includeSites: params.includeSites,
      items: collectedItems,
      done: doneEvent,
      timestamp: Date.now(),
    });
  }
}
