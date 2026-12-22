/**
 * Shared types for Belarusian National Corpus (alex73/bnkorpus) search.
 * Note: the Hugging Face korpus.parquet dataset does not contain author/title columns;
 * available metadata fields are creationTime, publicationTime, styleGenres, and subcorpus.
 */

export interface KorpusResult {
  id: string;
  sentence: string;
  matchedForm: string;
  creationTime: string;
  publicationTime: string;
  styleGenres: string[];
  subcorpus: string;
  rowGroup: number;
  pageIndex: number;
  rowIndex: number;
}

export type KorpusSourceType = 'online' | 'offline';

export interface KorpusProgress {
  pagesScanned: number;
  totalPages: number;
  bytesScanned: number;
  foundCount: number;
  source: KorpusSourceType;
  elapsedMs: number;
}

export interface KorpusMetaEvent {
  type: 'meta';
  query: string;
  forms: string[];
  formGroups?: string[][];
  allForms: boolean;
  includeSites: boolean;
  totalPages: number;
  source: KorpusSourceType;
  cached?: boolean;
}

export interface KorpusMatchEvent {
  type: 'match';
  item: KorpusResult;
}

export interface KorpusProgressEvent {
  type: 'progress';
  progress: KorpusProgress;
}

export interface KorpusDoneEvent {
  type: 'done';
  totalFound: number;
  pagesScanned: number;
  totalPages: number;
  bytesScanned: number;
  nextCursor: number | null;
  hasMore: boolean;
  stoppedReason: 'limit' | 'complete' | 'timeout' | 'aborted';
  source: KorpusSourceType;
  elapsedMs: number;
}

export interface KorpusErrorEvent {
  type: 'error';
  message: string;
}

export type KorpusStreamEvent =
  | KorpusMetaEvent
  | KorpusMatchEvent
  | KorpusProgressEvent
  | KorpusDoneEvent
  | KorpusErrorEvent;

export interface KorpusSearchOptions {
  query: string;
  forms: string[];
  formGroups?: string[][];
  allForms: boolean;
  includeSites?: boolean;
  maxResults?: number;
  timeoutMs?: number;
  startCursor?: number;
  concurrency?: number;
  signal?: AbortSignal;
  onEvent: (event: KorpusStreamEvent) => void;
}
