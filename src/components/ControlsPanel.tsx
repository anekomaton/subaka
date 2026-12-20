/**
 * @license
 * SPDX-License-Identifier: GPL-3.0 license
 */

import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AudioLines, Sparkles, CheckCircle2, Volume2, Square, RefreshCw, ChevronDown, Trash2, ArrowLeftRight, RotateCcw } from 'lucide-react';
import { SubtitleEntry } from '../types';

interface ControlsPanelProps {
  subtitles: SubtitleEntry[];
  onShiftAll: (seconds: number) => void;
  onResetOriginalTime?: () => void;
  isTranscribing: boolean;
  isAudioProcessing?: boolean;
  selectedVoice: string;
  onVoiceChange: (voice: string) => void;
  translatedCount: number;
  synthesizedCount: number;
  mediaLoadingProgress: number | null;
  mediaFileName: string;
  transcribeProgress?: string | null;
  hasAutoSubtitles?: boolean;
  autoSubtitlesCount?: number;
  onClearSubtitles: () => void;
  onClearMedia?: () => void;
  onClearVoiceover?: () => void;
  onClearAll: () => void;
  isTranslatingAll?: boolean;
  onTranslateAll?: () => void;
  onCancelTranslate?: () => void;
  onProofreadTranslation?: () => void;
  onCancelProofread?: () => void;
  isProofreadingTranslation?: boolean;
  onBatchConvertPhonetics?: () => void;
  onCancelPhonetics?: () => void;
  isConvertingPhoneticsAll?: boolean;
  onOpenTranscribeModal?: () => void;
  onTranscribe?: (engineChoice?: string, modelChoice?: string, targetTrackNum?: number, isExternalTrack?: boolean) => void;
  onCancelTranscribe?: () => void;
  onApplyAutoSubtitles?: () => void;
  isSynthesizingAll?: boolean;
  onSynthesizeAll?: () => Promise<void>;
  onCancelSynthesizeAll?: () => void;
  isMergingFull?: boolean;
  onDownloadFullVoiceover?: () => void;
  theme?: 'dark' | 'light';
}

export default function ControlsPanel({
  subtitles,
  onShiftAll,
  onResetOriginalTime,
  isTranscribing,
  isAudioProcessing = false,
  selectedVoice,
  onVoiceChange,
  translatedCount,
  synthesizedCount,
  mediaLoadingProgress,
  mediaFileName,
  transcribeProgress,
  hasAutoSubtitles = false,
  autoSubtitlesCount,
  onClearSubtitles,
  onClearMedia,
  onClearVoiceover,
  onClearAll,
  isTranslatingAll = false,
  onTranslateAll,
  onCancelTranslate,
  onProofreadTranslation,
  onCancelProofread,
  isProofreadingTranslation = false,
  onBatchConvertPhonetics,
  onCancelPhonetics,
  isConvertingPhoneticsAll = false,
  onOpenTranscribeModal,
  onTranscribe,
  onCancelTranscribe,
  onApplyAutoSubtitles,
  isSynthesizingAll = false,
  onSynthesizeAll,
  onCancelSynthesizeAll,
  isMergingFull = false,
  onDownloadFullVoiceover,
  theme = 'dark',
}: ControlsPanelProps) {
  const [shiftValue, setShiftValue] = useState<string>('0');
  const [isShiftMenuOpen, setIsShiftMenuOpen] = useState(false);
  const shiftButtonRef = useRef<HTMLButtonElement>(null);
  const shiftMenuRef = useRef<HTMLDivElement>(null);
  const [shiftMenuPosition, setShiftMenuPosition] = useState<{ bottom: number; left: number } | null>(null);

  const [isClearMenuOpen, setIsClearMenuOpen] = useState(false);
  const clearButtonRef = useRef<HTMLButtonElement>(null);
  const clearMenuRef = useRef<HTMLDivElement>(null);
  const [menuPosition, setMenuPosition] = useState<{ bottom: number; left: number } | null>(null);

  const [isProcessMenuOpen, setIsProcessMenuOpen] = useState(false);
  const processButtonRef = useRef<HTMLButtonElement>(null);
  const processMenuRef = useRef<HTMLDivElement>(null);
  const [processMenuPosition, setProcessMenuPosition] = useState<{ bottom: number; left: number } | null>(null);

  const [isExtraMenuOpen, setIsExtraMenuOpen] = useState(false);
  const extraButtonRef = useRef<HTMLButtonElement>(null);
  const extraMenuRef = useRef<HTMLDivElement>(null);
  const [extraMenuPosition, setExtraMenuPosition] = useState<{ bottom: number; right: number } | null>(null);

  const toggleShiftMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsClearMenuOpen(false);
    setIsProcessMenuOpen(false);
    setIsExtraMenuOpen(false);
    if (isShiftMenuOpen) {
      setIsShiftMenuOpen(false);
      return;
    }
    if (shiftButtonRef.current) {
      const rect = shiftButtonRef.current.getBoundingClientRect();
      const bottom = Math.max(8, window.innerHeight - rect.top + 6);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - 155));
      setShiftMenuPosition({ bottom, left });
      setIsShiftMenuOpen(true);
    }
  };

  const toggleClearMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsShiftMenuOpen(false);
    setIsProcessMenuOpen(false);
    setIsExtraMenuOpen(false);
    if (isClearMenuOpen) {
      setIsClearMenuOpen(false);
      return;
    }
    if (clearButtonRef.current) {
      const rect = clearButtonRef.current.getBoundingClientRect();
      const bottom = Math.max(8, window.innerHeight - rect.top + 6);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - 175));
      setMenuPosition({ bottom, left });
      setIsClearMenuOpen(true);
    }
  };

  const toggleProcessMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsShiftMenuOpen(false);
    setIsClearMenuOpen(false);
    setIsExtraMenuOpen(false);
    if (isProcessMenuOpen) {
      setIsProcessMenuOpen(false);
      return;
    }
    if (processButtonRef.current) {
      const rect = processButtonRef.current.getBoundingClientRect();
      const bottom = Math.max(8, window.innerHeight - rect.top + 6);
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - 185));
      setProcessMenuPosition({ bottom, left });
      setIsProcessMenuOpen(true);
    }
  };

  const toggleExtraMenu = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsShiftMenuOpen(false);
    setIsClearMenuOpen(false);
    setIsProcessMenuOpen(false);
    if (isExtraMenuOpen) {
      setIsExtraMenuOpen(false);
      return;
    }
    if (extraButtonRef.current) {
      const rect = extraButtonRef.current.getBoundingClientRect();
      const bottom = Math.max(8, window.innerHeight - rect.top + 6);
      const right = Math.max(8, window.innerWidth - rect.right);
      setExtraMenuPosition({ bottom, right });
      setIsExtraMenuOpen(true);
    }
  };

  useEffect(() => {
    if (!isShiftMenuOpen && !isClearMenuOpen && !isProcessMenuOpen && !isExtraMenuOpen) return;

    const handleDocumentClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        (shiftButtonRef.current && shiftButtonRef.current.contains(target)) ||
        (shiftMenuRef.current && shiftMenuRef.current.contains(target)) ||
        (clearButtonRef.current && clearButtonRef.current.contains(target)) ||
        (clearMenuRef.current && clearMenuRef.current.contains(target)) ||
        (processButtonRef.current && processButtonRef.current.contains(target)) ||
        (processMenuRef.current && processMenuRef.current.contains(target)) ||
        (extraButtonRef.current && extraButtonRef.current.contains(target)) ||
        (extraMenuRef.current && extraMenuRef.current.contains(target))
      ) {
        return;
      }
      setIsShiftMenuOpen(false);
      setIsClearMenuOpen(false);
      setIsProcessMenuOpen(false);
      setIsExtraMenuOpen(false);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsShiftMenuOpen(false);
        setIsClearMenuOpen(false);
        setIsProcessMenuOpen(false);
        setIsExtraMenuOpen(false);
      }
    };

    const timer = setTimeout(() => {
      document.addEventListener('click', handleDocumentClick);
      document.addEventListener('keydown', handleKeyDown);
    }, 10);

    return () => {
      clearTimeout(timer);
      document.removeEventListener('click', handleDocumentClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isShiftMenuOpen, isClearMenuOpen, isProcessMenuOpen, isExtraMenuOpen]);

  const handleShiftClick = () => {
    const ms = parseFloat(shiftValue);
    if (isNaN(ms) || ms === 0) return;
    const seconds = ms / 1000;
    onShiftAll(seconds);
  };

  const totalCount = subtitles.length;
  const hasSubtitles = totalCount > 0;
  
  const translatedSubs = subtitles.filter((sub) => (sub.translatedText || '').trim());
  const isAllProofread = translatedSubs.length > 0 && translatedSubs.every((sub) => sub.proofreadIssues !== undefined);

  return (
    <section className="w-full max-w-full px-1 sm:px-2 md:px-4 lg:px-6 py-0.5 md:py-1 shrink-0 relative z-20" id="bottom-render-progress-indicator">
      <div className={`${
        theme === 'dark'
          ? 'bg-slate-900/95 border-slate-800 text-slate-100 shadow-[0_-12px_28px_-6px_rgba(0,0,0,0.8)]'
          : 'bg-white border-slate-200 text-slate-900 shadow-[0_-12px_28px_-6px_rgba(0,0,0,0.15)]'
      } backdrop-blur-md border rounded-xl p-1.5 sm:p-2 md:p-2.5 relative overflow-hidden flex flex-col gap-1.5 sm:gap-2 w-full mx-auto transition-colors duration-200`}>
        
        {/* Decorative background glow projecting UPWARD from footer (both left and right sides) */}
        <div className="absolute inset-0 rounded-xl overflow-hidden pointer-events-none">
          <div className="absolute left-4 -top-10 w-96 h-40 bg-indigo-600/10 dark:bg-indigo-500/15 blur-3xl rounded-full" />
          <div className="absolute right-4 -top-10 w-96 h-40 bg-indigo-600/10 dark:bg-indigo-500/15 blur-3xl rounded-full" />
        </div>

        {/* ROW 1: Controls (3 sections: Left controls, Center status, Right buttons & voice) */}
        <div className="flex flex-wrap items-center justify-between gap-2 relative z-10 w-full">
          
          {/* 1. Left Side: Time shift & editing actions */}
          <div className="flex flex-wrap items-center gap-1 sm:gap-1.5 py-0.5 min-w-0 justify-start max-w-full shrink-0">
            <input
              id="timeshift-input-bottom"
              type="number"
              value={shiftValue}
              onChange={(e) => setShiftValue(e.target.value)}
              step="10"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleShiftClick();
                }
              }}
              disabled={!hasSubtitles}
              placeholder="0"
              className={`w-14 sm:w-16 shrink-0 text-[10px] font-semibold rounded-md py-0.5 text-center outline-none border transition-all disabled:opacity-40 disabled:cursor-not-allowed ${
                theme === 'dark'
                  ? 'bg-slate-950 border-slate-800/60 text-slate-200 focus:border-indigo-500/80'
                  : 'bg-slate-50 border-slate-300 text-slate-900 focus:border-indigo-500'
              }`}
              title="Зрух субцітраў у мс (+ наперад, - назад)"
            />
            <span className={`text-[9px] font-medium shrink-0 mr-0.5 ${theme === 'dark' ? 'text-slate-500' : 'text-slate-600'}`}>мс</span>
            
            {/* Combined Shift & Original Time dropdown button ("зрух") */}
            <div className="relative shrink-0">
              <button
                ref={shiftButtonRef}
                type="button"
                onClick={toggleShiftMenu}
                disabled={!hasSubtitles}
                className={`py-1 px-2 text-[9.5px] font-bold rounded-md border shrink-0 disabled:opacity-40 disabled:cursor-not-allowed transition-all whitespace-nowrap flex items-center gap-1 ${
                  !hasSubtitles
                    ? 'border-transparent text-slate-500 cursor-not-allowed'
                    : theme === 'dark'
                      ? `bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border-indigo-500/30 hover:border-indigo-500/50 cursor-pointer ${isShiftMenuOpen ? 'ring-1 ring-indigo-500/60 bg-indigo-600/30' : ''}`
                      : `bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200 cursor-pointer ${isShiftMenuOpen ? 'ring-1 ring-indigo-400/60 bg-indigo-100' : ''}`
                }`}
                title="Зрушыць субцітры або вярнуць арыгінальны час"
              >
                <ArrowLeftRight className={`h-2.5 w-2.5 shrink-0 ${!hasSubtitles ? 'text-slate-500' : theme === 'dark' ? 'text-indigo-400' : 'text-indigo-700'}`} />
                <span>зрух</span>
                <ChevronDown className={`h-2.5 w-2.5 transition-transform duration-150 ${isShiftMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {isShiftMenuOpen && shiftMenuPosition && createPortal(
                <div
                  ref={shiftMenuRef}
                  style={{
                    position: 'fixed',
                    bottom: `${shiftMenuPosition.bottom}px`,
                    left: `${shiftMenuPosition.left}px`,
                    zIndex: 99999,
                  }}
                  className={`min-w-[140px] rounded-lg shadow-2xl border p-1 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-75 select-none ${
                    theme === 'dark'
                      ? 'bg-slate-900 border-slate-800 text-slate-200 shadow-black/80'
                      : 'bg-white border-slate-200 text-slate-800 shadow-slate-400/50'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsShiftMenuOpen(false);
                      handleShiftClick();
                    }}
                    disabled={!hasSubtitles || parseFloat(shiftValue) === 0 || isNaN(parseFloat(shiftValue))}
                    className={`w-full text-left px-2.5 py-1.5 text-[9.5px] font-bold rounded-md border flex items-center gap-1.5 transition-all whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                      !hasSubtitles || parseFloat(shiftValue) === 0 || isNaN(parseFloat(shiftValue))
                        ? theme === 'dark'
                          ? 'bg-slate-900/50 text-slate-500 border-slate-800/60'
                          : 'bg-slate-50 text-slate-400 border-slate-200'
                        : theme === 'dark'
                          ? 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border-indigo-500/30 hover:border-indigo-500/50 cursor-pointer'
                          : 'bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border-indigo-200 cursor-pointer'
                    }`}
                    title="Зрушыць усе субцітры на зададзеную колькасць мілісекундаў (+ наперад, - назад)"
                  >
                    <ArrowLeftRight className={`h-2.5 w-2.5 shrink-0 ${
                      !hasSubtitles || parseFloat(shiftValue) === 0 || isNaN(parseFloat(shiftValue))
                        ? 'text-slate-500'
                        : theme === 'dark' ? 'text-indigo-400' : 'text-indigo-700'
                    }`} />
                    <span>зрушыць</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsShiftMenuOpen(false);
                      onResetOriginalTime?.();
                    }}
                    disabled={!hasSubtitles}
                    className={`w-full text-left px-2.5 py-1.5 text-[9.5px] font-bold rounded-md border flex items-center gap-1.5 transition-all whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                      theme === 'dark'
                        ? 'bg-slate-800/80 hover:bg-slate-800 text-slate-300 border-slate-700/70 hover:border-slate-600/70 cursor-pointer'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300 cursor-pointer'
                    }`}
                    title="Вярнуць арыгінальны час субцітраў да ссоўвання"
                  >
                    <RotateCcw className={`h-2.5 w-2.5 shrink-0 ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`} />
                    <span>ар.час</span>
                  </button>
                </div>,
                document.body
              )}
            </div>

            {/* Spacer with visual divider */}
            <div className={`w-px h-4 mx-0.5 self-center shrink-0 ${theme === 'dark' ? 'bg-slate-800/80' : 'bg-slate-200'}`} />

            {/* Clear combined button with dropdown choice */}
            <div className="relative shrink-0">
              <button
                ref={clearButtonRef}
                type="button"
                onClick={toggleClearMenu}
                className={`py-1 px-2 text-[9.5px] font-semibold text-red-500 hover:text-red-600 bg-red-500/10 hover:bg-red-500/20 rounded-md border border-red-500/20 transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1 ${
                  isClearMenuOpen ? 'ring-1 ring-red-500/60 bg-red-500/20' : ''
                }`}
                title="Ачысціць субцітры альбо ўсё"
              >
                <Trash2 className="h-2.5 w-2.5 shrink-0" />
                <span>ачысціць</span>
                <ChevronDown className={`h-2.5 w-2.5 transition-transform duration-150 ${isClearMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              {isClearMenuOpen && menuPosition && createPortal(
                <div
                  ref={clearMenuRef}
                  style={{
                    position: 'fixed',
                    bottom: `${menuPosition.bottom}px`,
                    left: `${menuPosition.left}px`,
                    zIndex: 99999,
                  }}
                  className={`min-w-[155px] rounded-lg shadow-2xl border py-1 animate-in fade-in zoom-in-95 duration-75 select-none ${
                    theme === 'dark'
                      ? 'bg-slate-900 border-slate-800 text-slate-200 shadow-black/80'
                      : 'bg-white border-slate-200 text-slate-800 shadow-slate-400/50'
                  }`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setIsClearMenuOpen(false);
                      onClearSubtitles();
                    }}
                    disabled={!hasSubtitles}
                    className={`w-full text-left px-3 py-1.5 text-[10px] font-semibold flex items-center justify-between transition-colors whitespace-nowrap ${
                      !hasSubtitles
                        ? 'opacity-40 cursor-not-allowed text-slate-500'
                        : theme === 'dark'
                          ? 'hover:bg-red-950/50 text-red-400 hover:text-red-300 cursor-pointer'
                          : 'hover:bg-red-50 text-red-600 hover:text-red-700 cursor-pointer'
                    }`}
                    title="Ачысціць усе субцітры з працоўнай вобласці"
                  >
                    <span>ачысціць субцітры</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsClearMenuOpen(false);
                      onClearMedia?.();
                    }}
                    disabled={!mediaFileName}
                    className={`w-full text-left px-3 py-1.5 text-[10px] font-semibold flex items-center justify-between transition-colors whitespace-nowrap ${
                      !mediaFileName
                        ? 'opacity-40 cursor-not-allowed text-slate-500'
                        : theme === 'dark'
                          ? 'hover:bg-red-950/50 text-red-400 hover:text-red-300 cursor-pointer'
                          : 'hover:bg-red-50 text-red-600 hover:text-red-700 cursor-pointer'
                    }`}
                    title="Ачысціць плэер і часовыя медыяфайлы"
                  >
                    <span>ачысціць медыя</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsClearMenuOpen(false);
                      onClearVoiceover?.();
                    }}
                    disabled={synthesizedCount === 0}
                    className={`w-full text-left px-3 py-1.5 text-[10px] font-semibold flex items-center justify-between transition-colors whitespace-nowrap ${
                      synthesizedCount === 0
                        ? 'opacity-40 cursor-not-allowed text-slate-500'
                        : theme === 'dark'
                          ? 'hover:bg-red-950/50 text-red-400 hover:text-red-300 cursor-pointer'
                          : 'hover:bg-red-50 text-red-600 hover:text-red-700 cursor-pointer'
                    }`}
                    title="Ачысціць усю згенераваную агучку субцітраў"
                  >
                    <span>ачысціць агучку</span>
                  </button>

                  <div className={`h-px my-0.5 ${theme === 'dark' ? 'bg-slate-800' : 'bg-slate-100'}`} />

                  <button
                    type="button"
                    onClick={() => {
                      setIsClearMenuOpen(false);
                      onClearAll();
                    }}
                    className={`w-full text-left px-3 py-1.5 text-[10px] font-semibold flex items-center justify-between transition-colors whitespace-nowrap ${
                      theme === 'dark'
                        ? 'hover:bg-red-950/50 text-red-400 hover:text-red-300 cursor-pointer'
                        : 'hover:bg-red-50 text-red-600 hover:text-red-700 cursor-pointer'
                    }`}
                    title="Ачысціць усе часовыя даныя, медыя і субцітры"
                  >
                    <span>ачысціць усё</span>
                  </button>
                </div>,
                document.body
              )}
            </div>

            {/* Process combined button ("апрацаваць") */}
            {isTranslatingAll ? (
              <button
                type="button"
                onClick={onCancelTranslate}
                className={`py-1 px-1.5 text-[9.5px] font-bold rounded-md border transition-all flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap shadow-sm ${
                  theme === 'dark'
                    ? 'bg-red-950/80 hover:bg-red-900 border-red-500/50 text-red-300'
                    : 'bg-red-600 hover:bg-red-700 text-white border-red-700 shadow-md ring-1 ring-red-400/30'
                }`}
                title="Спыніць пакетны пераклад"
              >
                <Square className={`h-2.5 w-2.5 shrink-0 animate-pulse ${theme === 'dark' ? 'text-red-400 fill-red-400' : 'text-white fill-white'}`} />
                спыніць пераклад
              </button>
            ) : isProofreadingTranslation ? (
              <button
                type="button"
                onClick={onCancelProofread}
                className={`py-1 px-1.5 text-[9.5px] font-bold rounded-md border transition-all flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap shadow-sm ${
                  theme === 'dark'
                    ? 'bg-red-950/80 hover:bg-red-900 border-red-500/50 text-red-300'
                    : 'bg-red-600 hover:bg-red-700 text-white border-red-700 shadow-md ring-1 ring-red-400/30'
                }`}
                title="Спыніць праверку перакладу"
              >
                <Square className={`h-2.5 w-2.5 shrink-0 animate-pulse ${theme === 'dark' ? 'text-red-400 fill-red-400' : 'text-white fill-white'}`} />
                спыніць праверку
              </button>
            ) : isConvertingPhoneticsAll ? (
              <button
                type="button"
                onClick={onCancelPhonetics}
                className={`py-1 px-1.5 text-[9.5px] font-bold rounded-md border transition-all flex items-center gap-1 shrink-0 cursor-pointer whitespace-nowrap shadow-sm ${
                  theme === 'dark'
                    ? 'bg-red-950/80 hover:bg-red-900 border-red-500/50 text-red-300'
                    : 'bg-red-600 hover:bg-red-700 text-white border-red-700 shadow-md ring-1 ring-red-400/30'
                }`}
                title="Спыніць фанетычную канвертацыю"
              >
                <Square className={`h-2.5 w-2.5 shrink-0 animate-pulse ${theme === 'dark' ? 'text-red-400 fill-red-400' : 'text-white fill-white'}`} />
                спыніць канвертацыю
              </button>
            ) : (
              <div className="relative shrink-0">
                <button
                  ref={processButtonRef}
                  type="button"
                  onClick={toggleProcessMenu}
                  disabled={!hasSubtitles}
                  className={`py-1 px-2 text-[9.5px] font-bold rounded-md border transition-all flex items-center gap-1 shrink-0 whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed ${
                    !hasSubtitles
                      ? 'border-transparent text-slate-500 cursor-not-allowed'
                      : theme === 'dark'
                        ? `text-purple-300 hover:text-purple-200 bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/30 cursor-pointer ${isProcessMenuOpen ? 'ring-1 ring-purple-500/60 bg-purple-500/25' : ''}`
                        : `text-purple-900 hover:text-purple-950 bg-purple-100 hover:bg-purple-200 border-purple-300 font-bold cursor-pointer ${isProcessMenuOpen ? 'ring-1 ring-purple-400/60 bg-purple-200' : ''}`
                  }`}
                  title="Апрацаваць субцітры: перакласці, праверыць пераклад або канвертаваць у арфаэпію"
                >
                  <Sparkles className={`h-2.5 w-2.5 shrink-0 ${!hasSubtitles ? 'text-slate-500' : 'text-purple-400'}`} />
                  <span>апрацаваць</span>
                  <ChevronDown className={`h-2.5 w-2.5 transition-transform duration-150 ${isProcessMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isProcessMenuOpen && processMenuPosition && createPortal(
                  <div
                    ref={processMenuRef}
                    style={{
                      position: 'fixed',
                      bottom: `${processMenuPosition.bottom}px`,
                      left: `${processMenuPosition.left}px`,
                      zIndex: 99999,
                    }}
                    className={`min-w-[165px] rounded-lg shadow-2xl border p-1 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-75 select-none ${
                      theme === 'dark'
                        ? 'bg-slate-900 border-slate-800 text-slate-200 shadow-black/80'
                        : 'bg-white border-slate-200 text-slate-800 shadow-slate-400/50'
                    }`}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {/* Top item: перакласці ўсё */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsProcessMenuOpen(false);
                        onTranslateAll?.();
                      }}
                      disabled={!hasSubtitles}
                      className={`w-full text-left px-2.5 py-1.5 text-[9.5px] font-bold rounded-md border flex items-center gap-1.5 transition-all whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed ${
                        !hasSubtitles
                          ? 'border-transparent text-slate-500 cursor-not-allowed'
                          : theme === 'dark'
                            ? 'text-purple-300 hover:text-purple-200 bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/30 cursor-pointer'
                            : 'text-purple-900 hover:text-purple-950 bg-purple-100 hover:bg-purple-200 border-purple-300 cursor-pointer'
                      }`}
                      title="Перакласці ўсе субцітры на беларускую мову праз Gemini"
                    >
                      <Sparkles className={`h-2.5 w-2.5 shrink-0 ${!hasSubtitles ? 'text-slate-500' : 'text-purple-400'}`} />
                      <span>перакласці ўсё</span>
                    </button>

                    {/* Middle item: праверыць пераклад */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsProcessMenuOpen(false);
                        onProofreadTranslation?.();
                      }}
                      disabled={!hasSubtitles}
                      className={`w-full text-left px-2.5 py-1.5 text-[9.5px] font-bold rounded-md border flex items-center gap-1.5 transition-all whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed ${
                        isAllProofread
                          ? theme === 'dark'
                            ? 'bg-slate-800/80 text-slate-400 border-slate-700/80 hover:bg-slate-700/80 hover:text-slate-300 cursor-pointer'
                            : 'bg-slate-200/90 text-slate-500 border-slate-300 hover:bg-slate-300 hover:text-slate-700 cursor-pointer'
                          : theme === 'dark'
                            ? 'text-purple-300 hover:text-purple-200 bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/30 cursor-pointer'
                            : 'text-purple-900 hover:text-purple-950 bg-purple-100 hover:bg-purple-200 border-purple-300 cursor-pointer'
                      }`}
                      title={
                        isAllProofread
                          ? "Праверана AI: усе карткі апрацаваны (націсніце, каб пераправерыць)"
                          : "Праверыць беларускі пераклад і выправіць арфаграфію і граматыку AI"
                      }
                    >
                      <Sparkles className={`h-2.5 w-2.5 shrink-0 ${isAllProofread ? 'text-slate-400' : 'text-purple-400'}`} />
                      <span>праверыць пераклад</span>
                    </button>

                    {/* Bottom item: арфаэпія */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsProcessMenuOpen(false);
                        onBatchConvertPhonetics?.();
                      }}
                      disabled={!hasSubtitles || isConvertingPhoneticsAll || isTranscribing}
                      className={`w-full text-left px-2.5 py-1.5 text-[9.5px] font-bold leading-[14.25px] rounded-md border flex items-center gap-1.5 transition-all whitespace-nowrap ${
                        !hasSubtitles
                          ? 'bg-slate-900/50 text-slate-600 border-slate-800/40 cursor-not-allowed opacity-40'
                          : isConvertingPhoneticsAll
                            ? theme === 'dark'
                              ? 'bg-indigo-950/60 border-indigo-800/80 text-indigo-300 opacity-70 cursor-wait'
                              : 'bg-indigo-50 border-indigo-200 text-indigo-600 opacity-60 cursor-wait'
                            : theme === 'dark'
                              ? 'text-indigo-300 hover:text-indigo-200 bg-indigo-500/15 hover:bg-indigo-500/25 border-indigo-500/30 cursor-pointer'
                              : 'text-indigo-900 hover:text-indigo-950 bg-indigo-100 hover:bg-indigo-200 border-indigo-300 cursor-pointer'
                      }`}
                      title={
                        !hasSubtitles
                          ? "Дадайце або загрузіце субцітры для канвертацыі"
                          : "Канвертаваць усе карткі арыгіналу ў школьную транскрыпцыю. Як чуецца - так не пішацца. І як пішацца - так НЯ чуецца."
                      }
                    >
                      {isConvertingPhoneticsAll ? (
                        <RefreshCw className={`h-2.5 w-2.5 animate-spin shrink-0 ${theme === 'dark' ? 'text-indigo-400' : 'text-indigo-600'}`} />
                      ) : (
                        <AudioLines className={`h-2.5 w-2.5 shrink-0 ${!hasSubtitles ? 'text-slate-600' : 'text-indigo-400'}`} />
                      )}
                      <span>арфаэпія</span>
                    </button>
                  </div>,
                  document.body
                )}
              </div>
            )}
          </div>

          {/* 2. Center: Generation Progress Status */}
          {(isTranscribing || hasAutoSubtitles) && (
            <div className="flex items-center justify-center min-w-0 order-last lg:order-none w-full lg:w-auto my-0.5 lg:my-0">
              <div className={`py-1 px-2.5 rounded-md flex items-center justify-center gap-1.5 h-7 border shrink-0 w-full lg:w-auto ${
                theme === 'dark' ? 'bg-slate-950/60 border-slate-800/80' : 'bg-slate-50 border-slate-200'
              }`} title={isTranscribing ? "Генерацыя субцітраў" : "Аўтасубцітры сфарміраваны"}>
                {isTranscribing ? (
                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    <span className={`text-[9.5px] font-bold tracking-wider ${theme === 'dark' ? 'text-slate-400' : 'text-slate-600'}`}>
                      генерацыя:
                    </span>
                    <span className="text-[10.5px] font-bold font-mono text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                      {transcribeProgress === "Апрацоўка Gemini..." ? (
                        <span className="inline-flex items-center gap-1">
                          <Sparkles className="h-3 w-3 text-indigo-500 animate-spin" style={{ animationDuration: '3s' }} />
                          <span className="animate-pulse">Апрацоўка Gemini...</span>
                        </span>
                      ) : (
                        <span className="animate-pulse">{transcribeProgress || 'у працэсе...'}</span>
                      )}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 flex-wrap justify-center">
                    <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1 whitespace-nowrap">
                      <CheckCircle2 className="h-3 w-3 text-emerald-500 shrink-0" />
                      аўтасубцітры гатовыя
                    </span>
                    {onApplyAutoSubtitles && (
                      <button
                        type="button"
                        onClick={onApplyAutoSubtitles}
                        className="px-1.5 py-0.5 text-[9.5px] font-bold rounded bg-emerald-600 hover:bg-emerald-500 text-white transition-all flex items-center gap-0.5 shadow-sm cursor-pointer active:scale-95 whitespace-nowrap"
                        title="Уставіць сфарміраваныя аўтасубцітры ў арыгінал"
                      >
                        ужыць
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. Right Side: Combined Extra Button ("дадаткова") */}
          <div className="flex flex-wrap items-center justify-start lg:justify-end gap-1.5 md:gap-2 shrink-0 max-w-full">
            {(() => {
              const isTranscribeDisabled = isTranscribing || !mediaFileName || isAudioProcessing || (mediaLoadingProgress !== null && mediaLoadingProgress < 100);
              let transcribeTitle = "Стварыць субцітры з медыяфайла";
              if (!mediaFileName) {
                transcribeTitle = "Загрузіце медыяфайл для генерацыі субцітраў";
              } else if (isAudioProcessing || (mediaLoadingProgress !== null && mediaLoadingProgress < 100)) {
                transcribeTitle = "Аўдыядарожка апрацоўваецца...";
              } else {
                transcribeTitle = "Стварыць субцітры з медыяфайла";
              }

              if (isTranscribing) {
                return (
                  <button
                    id="transcribe-btn-bottom"
                    type="button"
                    onClick={onCancelTranscribe}
                    className={`py-1 px-1.5 text-[9.5px] font-bold rounded-md border transition-all flex items-center gap-1 shadow cursor-pointer whitespace-nowrap shrink-0 ${
                      theme === 'dark'
                        ? 'border-red-500/50 bg-red-950/80 hover:bg-red-900 text-red-300'
                        : 'bg-red-600 hover:bg-red-700 text-white border-red-700'
                    }`}
                    title="Спыніць генерацыю субцітраў"
                  >
                    <Square className={`h-2.5 w-2.5 shrink-0 animate-pulse ${theme === 'dark' ? 'text-red-400 fill-red-400' : 'text-white fill-white'}`} />
                    спыніць генерацыю
                  </button>
                );
              }

              if (isSynthesizingAll) {
                return (
                  <button
                    type="button"
                    onClick={onCancelSynthesizeAll}
                    className={`py-1 px-1.5 text-[9.5px] font-bold rounded-md border transition-all flex items-center gap-1 shadow-sm cursor-pointer whitespace-nowrap shrink-0 ${
                      theme === 'dark'
                        ? 'bg-red-950/80 hover:bg-red-900 border-red-500/50 text-red-300'
                        : 'bg-red-600 hover:bg-red-700 text-white border-red-700 shadow-md ring-1 ring-red-400/30'
                    }`}
                    title="Спыніць працэс агучвання"
                  >
                    <Square className={`h-2.5 w-2.5 shrink-0 animate-pulse ${theme === 'dark' ? 'text-red-400 fill-red-400' : 'text-white fill-white'}`} />
                    спыніць агучку
                  </button>
                );
              }

              const isExtraDisabled = isTranscribeDisabled && !hasSubtitles;

              return (
                <div className="relative shrink-0">
                  <button
                    ref={extraButtonRef}
                    type="button"
                    onClick={toggleExtraMenu}
                    disabled={isExtraDisabled}
                    className={`py-1 px-2 text-[9.5px] font-bold rounded-md border transition-all flex items-center gap-1 shrink-0 whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed ${
                      isExtraDisabled
                        ? 'bg-slate-800/40 text-slate-500 border-slate-700/40 cursor-not-allowed opacity-40'
                        : theme === 'dark'
                          ? `text-purple-300 hover:text-purple-200 bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/30 cursor-pointer ${isExtraMenuOpen ? 'ring-1 ring-purple-500/60 bg-purple-500/25' : ''}`
                          : `text-purple-900 hover:text-purple-950 bg-purple-100 hover:bg-purple-200 border-purple-300 font-bold cursor-pointer ${isExtraMenuOpen ? 'ring-1 ring-purple-400/60 bg-purple-200' : ''}`
                    }`}
                    title="Дадатковыя дзеянні: генераваць субцітры або агучыць усе карткі"
                  >
                    {isAudioProcessing ? (
                      <RefreshCw className="h-2.5 w-2.5 shrink-0 text-amber-400 animate-spin" />
                    ) : (
                      <Sparkles className={`h-2.5 w-2.5 shrink-0 ${isExtraDisabled ? 'text-slate-500' : 'text-purple-400'}`} />
                    )}
                    <span>дадаткова</span>
                    <ChevronDown className={`h-2.5 w-2.5 transition-transform duration-150 ${isExtraMenuOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isExtraMenuOpen && extraMenuPosition && createPortal(
                    <div
                      ref={extraMenuRef}
                      style={{
                        position: 'fixed',
                        bottom: `${extraMenuPosition.bottom}px`,
                        right: `${extraMenuPosition.right}px`,
                        zIndex: 99999,
                      }}
                      className={`min-w-[165px] rounded-lg shadow-2xl border p-1 flex flex-col gap-1 animate-in fade-in zoom-in-95 duration-75 select-none ${
                        theme === 'dark'
                          ? 'bg-slate-900 border-slate-800 text-slate-200 shadow-black/80'
                          : 'bg-white border-slate-200 text-slate-800 shadow-slate-400/50'
                      }`}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        id="transcribe-server-btn"
                        type="button"
                        onClick={() => {
                          setIsExtraMenuOpen(false);
                          if (onOpenTranscribeModal) {
                            onOpenTranscribeModal();
                          } else {
                            onTranscribe?.();
                          }
                        }}
                        disabled={isTranscribeDisabled}
                        className={`w-full text-left px-2.5 py-1.5 text-[9.5px] font-bold rounded-md border flex items-center gap-1.5 transition-all whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed ${
                          isTranscribeDisabled
                            ? 'bg-slate-800/40 text-slate-500 border-slate-700/40 cursor-not-allowed opacity-40'
                            : theme === 'dark'
                              ? 'text-purple-300 hover:text-purple-200 bg-purple-500/15 hover:bg-purple-500/25 border-purple-500/30 cursor-pointer'
                              : 'text-purple-900 hover:text-purple-950 bg-purple-100 hover:bg-purple-200 border-purple-300 cursor-pointer'
                        }`}
                        title={transcribeTitle}
                      >
                        {isAudioProcessing ? (
                          <RefreshCw className="h-2.5 w-2.5 shrink-0 text-amber-400 animate-spin" />
                        ) : (
                          <Sparkles className={`h-2.5 w-2.5 shrink-0 ${isTranscribeDisabled ? 'text-slate-500' : 'text-purple-400'}`} />
                        )}
                        <span>{isAudioProcessing ? "Апрацоўка дарожкі..." : "генераваць субцітры"}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsExtraMenuOpen(false);
                          onSynthesizeAll?.();
                        }}
                        disabled={!hasSubtitles}
                        className={`w-full text-left px-2.5 py-1.5 text-[9.5px] font-bold rounded-md border flex items-center gap-1.5 transition-all whitespace-nowrap disabled:opacity-30 disabled:cursor-not-allowed ${
                          !hasSubtitles
                            ? 'border-transparent text-slate-500 cursor-not-allowed'
                            : theme === 'dark'
                              ? 'bg-indigo-600/10 hover:bg-indigo-600/25 border-indigo-500/20 text-indigo-400 hover:text-indigo-300 cursor-pointer'
                              : 'bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700 hover:text-indigo-900 cursor-pointer'
                        }`}
                        title="Агучыць усе перакладзеныя карткі"
                      >
                        <Volume2 className={`h-2.5 w-2.5 shrink-0 ${!hasSubtitles ? 'text-slate-500' : theme === 'dark' ? 'text-indigo-400' : 'text-indigo-700'}`} />
                        <span>агучыць усё</span>
                      </button>
                    </div>,
                    document.body
                  )}
                </div>
              );
            })()}
          </div>

        </div>

      </div>
    </section>
  );
}