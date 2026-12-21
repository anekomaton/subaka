import React, { useMemo, useState } from 'react';
import { RefreshCw, Square, ChevronDown, ChevronUp, Database, Calendar, Tag, HardDrive } from 'lucide-react';
import type { KorpusDoneEvent, KorpusProgress, KorpusResult, KorpusSourceType } from '../types/korpus';

export interface KorpusControlsBarProps {
  isDark: boolean;
  searchedWord: string;
  itemsCount: number;
  allForms: boolean;
  onToggleAllForms: (val: boolean) => void;
  includeSites: boolean;
  onToggleIncludeSites: (val: boolean) => void;
  isSearching: boolean;
  onStop: () => void;
  forms: string[];
  progress: KorpusProgress | null;
  source: KorpusSourceType | null;
  cached?: boolean;
}

interface KorpusResultsViewProps {
  isDark: boolean;
  searchedWord: string;
  isSearching: boolean;
  onLoadMore: () => void;
  onRetry: () => void;
  error: string | null;
  items: KorpusResult[];
  forms: string[];
  done: KorpusDoneEvent | null;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function renderHighlightedSentence(
  sentence: string,
  highlightRegex: RegExp | null,
  isDark: boolean
): React.ReactNode {
  if (!highlightRegex) return sentence;

  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  highlightRegex.lastIndex = 0;
  let safety = 0;

  while ((match = highlightRegex.exec(sentence)) !== null && safety++ < 40) {
    const start = match.index;
    const word = match[0];
    if (start > lastIndex) {
      nodes.push(sentence.slice(lastIndex, start));
    }
    nodes.push(
      <mark
        key={`${start}-${word}`}
        className={`px-0.5 rounded font-semibold ${
          isDark
            ? 'bg-amber-500/25 text-amber-200 border border-amber-500/30'
            : 'bg-amber-200/75 text-amber-950'
        }`}
      >
        {word}
      </mark>
    );
    lastIndex = start + word.length;
    if (word.length === 0) break;
  }

  if (lastIndex < sentence.length) {
    nodes.push(sentence.slice(lastIndex));
  }

  return nodes.length > 0 ? nodes : sentence;
}

export const KorpusControlsBar: React.FC<KorpusControlsBarProps> = ({
  isDark,
  searchedWord,
  itemsCount,
  allForms,
  onToggleAllForms,
  includeSites,
  onToggleIncludeSites,
  isSearching,
  onStop,
  forms,
  progress,
  source,
  cached,
}) => {
  const [showAllFormsList, setShowAllFormsList] = useState(false);

  const percent = progress && progress.totalPages > 0
    ? Math.min(100, Math.round((progress.pagesScanned / progress.totalPages) * 100))
    : 0;

  const visibleForms = showAllFormsList ? forms : forms.slice(0, 10);

  return (
    <div
      className={`pt-2 mt-0.5 border-t flex flex-col gap-1.5 ${
        isDark ? 'border-slate-800/80' : 'border-slate-200/80'
      }`}
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <label
            className={`px-2 py-0.5 text-xs font-semibold rounded-lg border flex items-center gap-1.5 cursor-pointer select-none transition-colors ${
              allForms
                ? isDark
                  ? 'bg-teal-950/60 border-teal-500/50 text-teal-200'
                  : 'bg-teal-50 border-teal-300 text-teal-800'
                : isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-400'
                  : 'bg-white border-slate-200 text-slate-600'
            }`}
          >
            <input
              type="checkbox"
              checked={allForms}
              onChange={(e) => onToggleAllForms(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-teal-600 cursor-pointer"
            />
            <span>Усе словаформы</span>
          </label>

          <label
            className={`px-2 py-0.5 text-xs font-semibold rounded-lg border flex items-center gap-1.5 cursor-pointer select-none transition-colors ${
              includeSites
                ? isDark
                  ? 'bg-sky-950/60 border-sky-500/50 text-sky-200'
                  : 'bg-sky-50 border-sky-300 text-sky-800'
                : isDark
                  ? 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
            }`}
            title="Уключаць у пошук падкорпусы сайтаў (sajty.zviazda.by, sajty.tvr.by, sajty.blr.belta.by, sajty.president.gov.by)"
          >
            <input
              type="checkbox"
              checked={includeSites}
              onChange={(e) => onToggleIncludeSites(e.target.checked)}
              className="w-3.5 h-3.5 rounded accent-sky-600 cursor-pointer"
            />
            <span>укл. сайты</span>
          </label>

          {source === 'offline' && (
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded border ${
                isDark
                  ? 'bg-emerald-950/50 border-emerald-700/50 text-emerald-300'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-700'
              }`}
              title="Лакальны файл resources/korpus.parquet"
            >
              <HardDrive className="w-3 h-3" />
              афлайн
            </span>
          )}

          {cached && (
            <span
              className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                isDark ? 'bg-slate-800 text-slate-400' : 'bg-slate-200/70 text-slate-600'
              }`}
            >
              з кэшу
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className={`text-[10px] hidden sm:inline ${isDark ? 'text-slate-500' : 'text-slate-500'}`}
            title="У датасеце alex73/bnkorpus адсутнічаюць палі «аўтар» і «назва твора» — паказваюцца гады і жанр."
          >
            Без аўтара/назвы — гады і жанр
          </span>
          {searchedWord && (
            <span
              className={`text-[11px] font-medium shrink-0 ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Знойдзена сказаў: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{itemsCount}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Wordforms list */}
      {forms.length > 0 && (
        <div className="flex items-start gap-1.5 flex-wrap text-[11px]">
          <span className={isDark ? 'text-slate-400 shrink-0' : 'text-slate-500 shrink-0'}>
            {allForms ? `Формы (${forms.length}):` : 'Дакладная форма:'}
          </span>
          <div className="flex items-center gap-1 flex-wrap flex-1 min-w-0">
            {visibleForms.map((f) => (
              <span
                key={f}
                className={`px-1.5 py-0.2 rounded border text-[11px] font-mono ${
                  isDark
                    ? 'bg-slate-900 border-slate-800 text-slate-300'
                    : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                {f}
              </span>
            ))}
            {forms.length > 10 && (
              <button
                type="button"
                onClick={() => setShowAllFormsList((v) => !v)}
                className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-teal-500 hover:underline cursor-pointer"
              >
                {showAllFormsList ? (
                  <>
                    Згарнуць <ChevronUp className="w-3 h-3" />
                  </>
                ) : (
                  <>
                    яшчэ {forms.length - 10} <ChevronDown className="w-3 h-3" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Live Progress */}
      {isSearching && (
        <div className="flex flex-col gap-1 pt-0.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-500 shrink-0" />
              <span className={isDark ? 'text-slate-300' : 'text-slate-700'}>
                {progress
                  ? `Прагледжана ${progress.pagesScanned}/${progress.totalPages} блокаў (${formatMb(progress.bytesScanned)}) • знойдзена ${itemsCount}`
                  : 'Падключэнне да alex73/bnkorpus...'}
              </span>
            </div>
            <button
              type="button"
              onClick={onStop}
              className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                isDark
                  ? 'bg-rose-950/50 border-rose-800/60 text-rose-300 hover:bg-rose-900/60'
                  : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
              }`}
            >
              <Square className="w-2.5 h-2.5 fill-current" />
              <span>Спыніць</span>
            </button>
          </div>
          <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-slate-200'}`}>
            <div
              className="h-full bg-teal-500 transition-all duration-200"
              style={{ width: `${Math.max(4, percent)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export const KorpusResultsView: React.FC<KorpusResultsViewProps> = ({
  isDark,
  searchedWord,
  isSearching,
  onLoadMore,
  onRetry,
  error,
  items,
  forms,
  done,
}) => {
  const highlightRegex = useMemo(() => {
    const activeForms = forms.length > 0 ? forms : searchedWord ? [searchedWord] : [];
    if (activeForms.length === 0) return null;
    const sorted = [...activeForms]
      .map((f) => f.replace(/\u0301/g, '').trim())
      .filter(Boolean)
      .sort((a, b) => b.length - a.length);
    if (sorted.length === 0) return null;
    const escaped = sorted.map((f) => escapeRegExp(f).replace(/['’ʼʹʻ`]/g, "['\\u2019\\u02BC\\u02B9\\u02BB`]"));
    try {
      return new RegExp(
        `(?<=^|[^\\p{L}\\p{N}\\u0301'\\u2019\\u02BC\\u02B9\\u02BB\`])(${escaped.join('|')})(?=$|[^\\p{L}\\p{N}\\u0301'\\u2019\\u02BC\\u02B9\\u02BB\`])`,
        'giu'
      );
    } catch {
      return null;
    }
  }, [forms, searchedWord]);

  return (
    <div className="flex flex-col gap-3">

      {/* Error */}
      {error && (
        <div
          className={`p-3.5 rounded-xl border text-center flex flex-col items-center gap-2 ${
            isDark ? 'bg-rose-950/30 border-rose-800/40 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <span className="text-xs sm:text-sm font-semibold">{error}</span>
          <button
            type="button"
            onClick={onRetry}
            className="px-3 py-1 text-xs font-bold rounded-lg bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
          >
            Паспрабаваць зноў
          </button>
        </div>
      )}

      {/* Initial empty state */}
      {!isSearching && !error && !searchedWord && (
        <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
          <Database className={`w-8 h-8 opacity-30 ${isDark ? 'text-slate-400' : 'text-slate-500'}`} />
          <p className={`text-sm font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Увядзіце слова і націсніце «Шукаць», каб убачыць ужыванні з корпуса.
          </p>
        </div>
      )}

      {/* No results after completion */}
      {!isSearching && !error && searchedWord && items.length === 0 && done && (
        <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
          <span className="text-2xl">📚</span>
          <p className={`text-sm font-semibold ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
            {done.stoppedReason === 'timeout'
              ? 'Час пошуку вычарпаны — у прагледжанай частцы нічога не знойдзена'
              : done.stoppedReason === 'aborted'
                ? 'Пошук спынены'
                : `Слова «${searchedWord}» не знойдзена`}
          </p>
          <p className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Прагледжана {done.pagesScanned} з {done.totalPages} блокаў ({formatMb(done.bytesScanned)}).
          </p>
          {done.hasMore && (
            <button
              type="button"
              onClick={onLoadMore}
              className="mt-1 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Шукаць далей
            </button>
          )}
        </div>
      )}

      {/* Results list */}
      {items.length > 0 && (
        <div className="flex flex-col gap-2.5">
          {items.map((item) => {
            const hasYear = Boolean(item.creationTime || item.publicationTime);
            const hasGenres = item.styleGenres && item.styleGenres.length > 0;
            return (
              <div
                key={item.id}
                className={`p-3 rounded-xl border flex flex-col gap-2 transition-colors ${
                  isDark
                    ? 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700'
                    : 'bg-slate-50/70 border-slate-200 hover:border-slate-300'
                }`}
              >
                <p className={`text-xs sm:text-[13px] leading-relaxed break-words ${isDark ? 'text-slate-200' : 'text-slate-800'}`}>
                  {renderHighlightedSentence(item.sentence, highlightRegex, isDark)}
                </p>

                <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                  {hasYear && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-medium ${
                        isDark
                          ? 'bg-indigo-950/60 border-indigo-800/50 text-indigo-300'
                          : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      }`}
                    >
                      <Calendar className="w-3 h-3" />
                      {item.creationTime ? item.creationTime : ''}
                      {item.creationTime && item.publicationTime ? ' · ' : ''}
                      {item.publicationTime ? `выд. ${item.publicationTime}` : ''}
                    </span>
                  )}

                  {hasGenres &&
                    item.styleGenres.map((genre) => (
                      <span
                        key={genre}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                          isDark
                            ? 'bg-slate-900 border-slate-700 text-slate-300'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <Tag className="w-2.5 h-2.5 opacity-70" />
                        {genre}
                      </span>
                    ))}

                  {item.subcorpus && (
                    <span
                      className={`px-2 py-0.5 rounded-md border font-mono text-[10px] ${
                        isDark
                          ? 'bg-slate-900/70 border-slate-800 text-slate-400'
                          : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}
                    >
                      {item.subcorpus}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer status & Load more */}
      {!isSearching && done && items.length > 0 && (
        <div className="flex items-center justify-between gap-2 flex-wrap pt-1 pb-1">
          <span className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Паказана: <strong className={isDark ? 'text-slate-200' : 'text-slate-800'}>{items.length}</strong>
            {' · '}
            блокаў {done.pagesScanned}/{done.totalPages} ({formatMb(done.bytesScanned)})
            {done.stoppedReason === 'timeout' && ' · дасягнуты таймаўт'}
            {done.stoppedReason === 'aborted' && ' · спынена'}
          </span>

          {done.hasMore && (
            <button
              type="button"
              onClick={onLoadMore}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 active:scale-95 text-white text-xs font-bold transition-all cursor-pointer"
            >
              Шукаць далей
            </button>
          )}
        </div>
      )}
    </div>
  );
};
