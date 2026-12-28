import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  Copy,
  Download,
  Film,
  Loader2,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { isRtlLanguage, type Chapter, type DailyProgressMap, type DhikrItem, type LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
import { getDhikrMeaning } from '../data/dhikrMeanings';
import {
  getAudioUiLabels,
  getReciterDisplayName,
  getReciterOfflineHint,
} from '../data/audioLabels';
import { dhikrAudioPlayer, useDhikrAudio } from '../services/dhikrAudioPlayer';
import type { DhikrReciterId, DhikrVoiceProfile } from '../utils/arabicTtsFormatter';
import {
  applyAnalyzedWordTimings,
  buildDhikrWordSegments,
  findWordSyncState,
  hasCalibratedDhikrTrack,
} from '../utils/arabicWordSync';
import {
  loadAmbientScenePreference,
  saveAmbientScenePreference,
  type AmbientSceneId,
} from '../utils/ambientScenes';
import { ChapterIconBadge } from './ChapterIcon';
import { ShapeRippleIcon } from './ShapeRippleIcon';
import { ReciterSelector } from './ReciterSelector';
import { DhikrCinemaFocusModal } from './DhikrCinemaFocusModal';
import { DhikrMediaExportModal } from './DhikrMediaExportModal';
import { useUiStyle } from '../contexts/UiStyleContext';

type CardAudioState = 'idle' | 'loading' | 'playing' | 'paused';

const VOICE_PROFILE_OPTIONS: DhikrVoiceProfile[] = ['warm-calm', 'hushed-reverent', 'clear-measured'];

const TrackedDhikrText: React.FC<{
  item: DhikrItem;
  language: LanguageCode;
  audioState: CardAudioState;
  reciterId: DhikrReciterId;
  chapterId: number;
  mainTextRatio?: number;
  timingsVersion: number;
}> = ({ item, language, audioState, reciterId, chapterId, mainTextRatio, timingsVersion }) => {
  const { segments, wordCount } = useMemo(() => {
    const built = buildDhikrWordSegments(item.text, reciterId, chapterId, item.id);
    const analyzed = dhikrAudioPlayer.getAnalyzedWordTimings(
      chapterId,
      item,
      language,
      reciterId
    );
    return {
      segments: applyAnalyzedWordTimings(built.segments, analyzed),
      wordCount: built.wordCount,
    };
  }, [item, language, reciterId, chapterId, timingsVersion]);
  const [syncState, setSyncState] = useState<{ activeWordIdx: number; readThroughIdx: number }>({
    activeWordIdx: -1,
    readThroughIdx: -1,
  });
  const trackingActive = audioState === 'playing' || audioState === 'paused';

  useEffect(() => {
    if (!trackingActive || wordCount === 0) {
      setSyncState({ activeWordIdx: -1, readThroughIdx: -1 });
      return;
    }

    const syncNow = () => {
      const { currentTime, duration } = dhikrAudioPlayer.getPlaybackProgress();
      const next = findWordSyncState(segments, currentTime, duration, mainTextRatio ?? 1);
      setSyncState((prev) =>
        prev.activeWordIdx === next.activeWordIdx && prev.readThroughIdx === next.readThroughIdx
          ? prev
          : { activeWordIdx: next.activeWordIdx, readThroughIdx: next.readThroughIdx }
      );
    };

    syncNow();

    if (audioState !== 'playing') {
      return;
    }

    let rafId = 0;
    const tick = () => {
      syncNow();
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [trackingActive, audioState, segments, wordCount, mainTextRatio]);

  if (wordCount === 0) {
    return <>{item.text}</>;
  }

  return (
    <>
      {segments.map((seg, i) => {
        if (!seg.isWord) {
          return <React.Fragment key={i}>{seg.text}</React.Fragment>;
        }
        const isCurrent = trackingActive && seg.wordIndex === syncState.activeWordIdx;
        const isRead = trackingActive && seg.wordIndex <= syncState.readThroughIdx;
        return (
          <span
            key={i}
            className={
              isCurrent
                ? 'dhikr-word-token dhikr-word-active'
                : isRead
                ? 'dhikr-word-token dhikr-word-read'
                : 'dhikr-word-token'
            }
          >
            {seg.text}
          </span>
        );
      })}
    </>
  );
};

interface CardAudioLabels {
  listen: string;
  loading: string;
  pause: string;
  resume: string;
  savedOfflineHint: string;
  preparingNextHint: string;
}

interface DhikrCardProps {
  item: DhikrItem;
  idx: number;
  totalItems: number;
  chapterId: number;
  language: LanguageCode;
  timingsVersion: number;
  currentCount: number;
  isFavDhikr: boolean;
  isCopied: boolean;
  audioState: CardAudioState;
  activeReciterId: DhikrReciterId;
  mainTextRatio?: number;
  isCachedOffline: boolean;
  isPrefetching?: boolean;
  audioLabels: CardAudioLabels;
  flashToken?: number;
  burstToken?: number;
  meaning?: string | null;
  isRtl: boolean;
  bookDhikrLabel: string;
  repeatLabel: string;
  copiedToast: string;
  copyText: string;
  meaningLabel: string;
  sourceReference: string;
  completedLabel: string;
  tapToCount: string;
  onRegisterRef: (id: number, el: HTMLDivElement | null) => void;
  onCopy: (id: number, text: string) => void;
  onListen: (item: DhikrItem, idx: number) => void;
  onToggleFavoriteDhikr: (key: string) => void;
  onTapCounter: (dhikrId: number, targetCount: number, itemIndex: number) => void;
  onOpenCinemaFocus: (item: DhikrItem, idx: number, initialRotation?: number) => void;
  onOpenMediaExport: (item: DhikrItem, idx: number) => void;
  focusLabel: string;
  mediaExportLabel: string;
}

const DhikrCard = React.memo<DhikrCardProps>(({
  item,
  idx,
  totalItems,
  chapterId,
  language,
  timingsVersion,
  currentCount,
  isFavDhikr,
  isCopied,
  audioState,
  activeReciterId,
  mainTextRatio,
  isCachedOffline,
  isPrefetching,
  audioLabels,
  flashToken,
  burstToken,
  meaning,
  isRtl,
  bookDhikrLabel,
  repeatLabel,
  copiedToast,
  copyText,
  meaningLabel,
  sourceReference,
  completedLabel,
  tapToCount,
  onRegisterRef,
  onCopy,
  onListen,
  onToggleFavoriteDhikr,
  onTapCounter,
  onOpenCinemaFocus,
  onOpenMediaExport,
  focusLabel,
  mediaExportLabel,
}) => {
  const uiStyle = useUiStyle();
  const isIos = uiStyle === 'ios-glass';
  const isHeritage = uiStyle === 'islamic-heritage';
  const cardPinchRef = useRef<{ startDist: number; startAngle: number; triggered: boolean } | null>(null);
  const articleElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const el = articleElRef.current;
    if (!el) return;
    const onNativeTouchMove = (e: TouchEvent) => {
      if (e.touches.length >= 2) {
        e.preventDefault();
      }
    };
    el.addEventListener('touchmove', onNativeTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchmove', onNativeTouchMove);
    };
  }, []);

  const handleCardTouchStart = useCallback((e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length === 2) {
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const angle = (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;
      cardPinchRef.current = { startDist: Math.max(10, dist), startAngle: angle, triggered: false };
    }
  }, []);

  const handleCardTouchMove = useCallback(
    (e: React.TouchEvent<HTMLElement>) => {
      const p = cardPinchRef.current;
      if (!p || p.triggered || e.touches.length !== 2) return;
      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const spreadRatio = dist / p.startDist;
      if (spreadRatio >= 1.15 || dist - p.startDist >= 26) {
        p.triggered = true;
        const angle = (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;
        let delta = angle - p.startAngle;
        while (delta > 180) delta -= 360;
        while (delta < -180) delta += 360;
        const initRot = delta >= 42 ? 90 : delta <= -42 ? -90 : 0;
        onOpenCinemaFocus(item, idx, initRot);
      }
    },
    [item, idx, onOpenCinemaFocus]
  );

  const handleCardTouchEnd = useCallback((e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length < 2) {
      cardPinchRef.current = null;
    }
  }, []);

  const handleCardWheel = useCallback(
    (e: React.WheelEvent<HTMLElement>) => {
      if ((e.ctrlKey || e.metaKey) && e.deltaY < -6) {
        e.preventDefault();
        onOpenCinemaFocus(item, idx, 0);
      }
    },
    [item, idx, onOpenCinemaFocus]
  );

  const isAudioActive = audioState !== 'idle';
  const listenButtonText =
    audioState === 'loading'
      ? audioLabels.loading
      : audioState === 'playing'
      ? audioLabels.pause
      : audioState === 'paused'
      ? audioLabels.resume
      : audioLabels.listen;
  const key = `${chapterId}:${item.id}`;
  const isCompleted = currentCount >= item.count;
  const remaining = Math.max(0, item.count - currentCount);
  const pct = Math.min(100, (currentCount / item.count) * 100);

  const btnRadius = 32;
  const btnCirc = 2 * Math.PI * btnRadius;
  const btnOffset = btnCirc - (pct / 100) * btnCirc;

  return (
    <article
      ref={(el) => {
        articleElRef.current = el;
        onRegisterRef(item.id, el as HTMLDivElement | null);
      }}
      onTouchStart={handleCardTouchStart}
      onTouchMove={handleCardTouchMove}
      onTouchEnd={handleCardTouchEnd}
      onTouchCancel={handleCardTouchEnd}
      onWheel={handleCardWheel}
      className={`relative overflow-hidden transition-all duration-300 ${
        isHeritage
          ? `px-4 sm:px-6 py-5 sm:py-6 ${idx > 0 ? 'border-t' : ''}`
          : isIos
          ? 'glass-panel rounded-[28px] p-4 sm:p-5'
          : 'glass-panel rounded-2xl p-4 sm:p-5'
      } ${flashToken ? 'dhikr-lightning-card' : ''}`}
      style={
        isHeritage
          ? {
              borderColor: 'rgba(var(--accent-gold-rgb), 0.24)',
              backgroundColor: isAudioActive
                ? 'rgba(var(--accent-gold-rgb), 0.06)'
                : 'transparent',
            }
          : {
              borderColor: isAudioActive
                ? 'var(--accent)'
                : isCompleted
                ? 'rgba(var(--accent-rgb), 0.55)'
                : isIos
                ? 'rgba(255, 255, 255, 0.26)'
                : 'var(--border-subtle)',
              boxShadow:
                (isAudioActive || isCompleted) && !flashToken
                  ? isAudioActive
                    ? 'var(--shadow-deep), 0 0 22px -4px rgba(var(--accent-rgb), 0.36)'
                    : 'var(--shadow-deep), 0 0 16px -4px rgba(var(--accent-rgb), 0.25)'
                  : undefined,
            }
      }
    >
      {isHeritage && idx > 0 && (
        <div
          aria-hidden="true"
          className="flex justify-center -mt-7 mb-4 pointer-events-none"
        >
          <span
            className="px-3 text-xs leading-none"
            style={{
              backgroundColor: 'var(--bg-canvas-2)',
              color: 'var(--accent-gold)',
            }}
          >
            ◆
          </span>
        </div>
      )}
      {flashToken && (
        <div key={flashToken} className="dhikr-lightning-beam" aria-hidden="true" />
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 mb-3">
        <div
          className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium tabular-nums min-w-0"
          style={{ color: 'var(--text-muted)' }}
        >
          {item.bookNumber != null && (
            <>
              <bdi className="shrink-0">#{item.bookNumber}</bdi>
              <span aria-hidden="true" className="opacity-50 shrink-0">·</span>
            </>
          )}
          <bdi dir="ltr" className="shrink-0">
            {String(idx + 1).padStart(2, '0')}/{String(totalItems).padStart(2, '0')}
          </bdi>
          <span aria-hidden="true" className="opacity-50 shrink-0">·</span>
          <span className="whitespace-normal">
            {repeatLabel}: {item.count}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Audio Play/Pause button tailored per UI identity */}
          <button
            type="button"
            onClick={() => onListen(item, idx)}
            className={`relative w-8 h-8 border flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0 ${
              isHeritage ? 'rounded-sm' : 'rounded-full'
            }`}
            style={
              isIos
                ? {
                    background: isAudioActive
                      ? 'linear-gradient(180deg, color-mix(in srgb, var(--accent) 92%, #fff 28%) 0%, var(--accent) 60%, color-mix(in srgb, var(--accent) 78%, #000 26%) 100%)'
                      : 'rgba(255, 255, 255, 0.14)',
                    borderColor: isAudioActive ? 'var(--accent)' : 'rgba(255,255,255,0.32)',
                    color: isAudioActive ? '#FFFFFF' : 'var(--accent)',
                    boxShadow: 'inset 0 1px 0.5px rgba(255,255,255,0.45)',
                  }
                : isHeritage
                ? {
                    backgroundColor: isAudioActive ? 'var(--accent-gold)' : 'rgba(var(--accent-gold-rgb), 0.1)',
                    borderColor: isAudioActive ? 'var(--accent-gold)' : 'rgba(var(--accent-gold-rgb), 0.46)',
                    color: isAudioActive ? 'var(--bg-canvas)' : 'var(--accent-gold)',
                  }
                : {
                    backgroundColor: isAudioActive
                      ? 'var(--accent)'
                      : 'rgba(var(--accent-rgb), 0.1)',
                    borderColor: isAudioActive
                      ? 'var(--accent)'
                      : 'rgba(var(--accent-rgb), 0.25)',
                    color: isAudioActive ? 'var(--accent-contrast)' : 'var(--accent)',
                  }
            }
            title={
              isCachedOffline
                ? `${listenButtonText} · ${audioLabels.savedOfflineHint}`
                : isPrefetching && audioState === 'idle'
                ? `${listenButtonText} · ${audioLabels.preparingNextHint}`
                : listenButtonText
            }
            aria-label={listenButtonText}
          >
            {audioState === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : audioState === 'playing' ? (
              <Pause className="w-3.5 h-3.5 fill-current" />
            ) : audioState === 'paused' ? (
              <Play className="w-3.5 h-3.5 fill-current ms-0.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            {isCachedOffline && audioState === 'idle' && (
              <span
                className="absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full border-2"
                style={{
                  backgroundColor: 'var(--accent)',
                  borderColor: 'var(--bg-surface)',
                }}
                aria-hidden="true"
              />
            )}
            {!isCachedOffline && isPrefetching && audioState === 'idle' && (
              <span
                className="absolute -top-0.5 -end-0.5 w-2.5 h-2.5 rounded-full animate-pulse border-2"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  borderColor: 'var(--bg-surface)',
                }}
                aria-hidden="true"
              />
            )}
          </button>

          {/* Compact Copy icon button */}
          <button
            type="button"
            onClick={() => onCopy(item.id, item.text)}
            className={`w-8 h-8 flex items-center justify-center transition-colors cursor-pointer shrink-0 hover:bg-white/5 ${
              isHeritage ? 'rounded-sm border' : isIos ? 'rounded-full border' : 'rounded-full'
            }`}
            style={{
              backgroundColor: isCopied
                ? 'rgba(var(--accent-rgb), 0.14)'
                : isIos
                ? 'rgba(255,255,255,0.1)'
                : isHeritage
                ? 'transparent'
                : 'var(--bg-surface)',
              borderColor: isHeritage
                ? 'rgba(var(--accent-gold-rgb), 0.34)'
                : isIos
                ? 'rgba(255,255,255,0.24)'
                : undefined,
              color: isCopied ? 'var(--accent)' : isHeritage ? 'var(--accent-gold)' : 'var(--text-muted)',
            }}
            title={isCopied ? copiedToast : copyText}
            aria-label={isCopied ? copiedToast : copyText}
          >
            {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          </button>

          {/* Compact Focus Cinema Expand button */}
          <button
            type="button"
            onClick={() => onOpenCinemaFocus(item, idx, 0)}
            className={`w-8 h-8 flex items-center justify-center transition-colors cursor-pointer shrink-0 hover:bg-white/5 ${
              isHeritage ? 'rounded-sm border' : isIos ? 'rounded-full border' : 'rounded-full'
            }`}
            style={{
              backgroundColor: isIos
                ? 'rgba(255,255,255,0.1)'
                : isHeritage
                ? 'transparent'
                : 'var(--bg-surface)',
              borderColor: isHeritage
                ? 'rgba(var(--accent-gold-rgb), 0.34)'
                : isIos
                ? 'rgba(255,255,255,0.24)'
                : undefined,
              color: isHeritage ? 'var(--accent-gold)' : 'var(--text-muted)',
            }}
            title={focusLabel}
            aria-label={focusLabel}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>

          {/* Compact Save Image / Recitation Video Studio button */}
          <button
            type="button"
            onClick={() => onOpenMediaExport(item, idx)}
            className={`w-8 h-8 flex items-center justify-center transition-colors cursor-pointer shrink-0 hover:bg-white/5 ${
              isHeritage ? 'rounded-sm border' : isIos ? 'rounded-full border' : 'rounded-full'
            }`}
            style={{
              backgroundColor: isIos
                ? 'rgba(255,255,255,0.1)'
                : isHeritage
                ? 'transparent'
                : 'var(--bg-surface)',
              borderColor: isHeritage
                ? 'rgba(var(--accent-gold-rgb), 0.34)'
                : isIos
                ? 'rgba(255,255,255,0.24)'
                : undefined,
              color: isHeritage ? 'var(--accent-gold)' : 'var(--text-muted)',
            }}
            title={mediaExportLabel}
            aria-label={mediaExportLabel}
          >
            <Film className="w-3.5 h-3.5" />
          </button>

          {/* Compact Favorite icon button */}
          <button
            type="button"
            onClick={() => onToggleFavoriteDhikr(key)}
            className={`w-8 h-8 flex items-center justify-center transition-colors cursor-pointer shrink-0 hover:bg-white/5 ${
              isHeritage ? 'rounded-sm border' : isIos ? 'rounded-full border' : 'rounded-full'
            }`}
            style={{
              backgroundColor: isFavDhikr
                ? 'rgba(var(--accent-gold-rgb), 0.14)'
                : isIos
                ? 'rgba(255,255,255,0.1)'
                : isHeritage
                ? 'transparent'
                : 'var(--bg-surface)',
              borderColor: isHeritage
                ? 'rgba(var(--accent-gold-rgb), 0.34)'
                : isIos
                ? 'rgba(255,255,255,0.24)'
                : undefined,
              color: isFavDhikr ? 'var(--accent-gold)' : isHeritage ? 'var(--accent-gold)' : 'var(--text-muted)',
            }}
            aria-label={isFavDhikr ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          >
            <ShapeRippleIcon kind="heart" active={isFavDhikr} className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div
        dir="rtl"
        lang="ar"
        className="font-amiri text-center max-w-4xl mx-auto select-text dhikr-text-scaled"
        style={{ color: 'var(--text-primary)' }}
      >
        <TrackedDhikrText
          item={item}
          language={language}
          audioState={audioState}
          reciterId={activeReciterId}
          chapterId={chapterId}
          mainTextRatio={mainTextRatio}
          timingsVersion={timingsVersion}
        />
      </div>

      {meaning && (
        <p
          dir={isRtl ? 'rtl' : 'ltr'}
          className="mt-2.5 text-xs sm:text-sm leading-relaxed text-center max-w-3xl mx-auto opacity-90"
          style={{ color: 'var(--text-secondary)' }}
        >
          <span className="font-semibold" style={{ color: 'var(--accent)' }}>
            {meaningLabel}:{' '}
          </span>
          {meaning}
        </p>
      )}

      {item.reference && (
        <p
          dir="rtl"
          className="mt-3 pt-2.5 border-t dhikr-ref-scaled text-center max-w-3xl mx-auto"
          style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        >
          <span style={{ color: 'var(--accent-gold)' }}>{sourceReference}: </span>
          {item.reference}
        </p>
      )}

      <div className="mt-4 flex flex-col items-center justify-center gap-1.5">
        <button
          type="button"
          onClick={() => onTapCounter(item.id, item.count, idx)}
          disabled={isCompleted}
          className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-transform duration-150 cursor-pointer focus-visible:outline-none ${
            isCompleted ? 'cursor-default' : 'active:scale-95 hover:scale-[1.03]'
          }`}
          aria-label={`${tapToCount} (${currentCount}/${item.count})`}
        >
          {burstToken && (
            <span key={burstToken} className="tap-burst-ring" aria-hidden="true" />
          )}

          {isCompleted && <span className="ripple-ring" aria-hidden="true" />}

          <svg viewBox="0 0 76 76" className="w-full h-full -rotate-90">
            <defs>
              <linearGradient id={`tapGrad-${item.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="var(--accent)" />
                <stop offset="100%" stopColor="var(--accent-gold)" />
              </linearGradient>
            </defs>
            <circle
              cx="38"
              cy="38"
              r={btnRadius}
              fill="var(--bg-surface-strong)"
              stroke="var(--border-luminous)"
              strokeWidth="3.5"
            />
            <circle
              cx="38"
              cy="38"
              r={btnRadius}
              fill="none"
              stroke={`url(#tapGrad-${item.id})`}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={btnCirc}
              strokeDashoffset={btnOffset}
              style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
          </svg>

          <span
            className={`absolute inset-2 rounded-full flex flex-col items-center justify-center ${
              isCompleted ? 'breathing-active' : ''
            }`}
            style={{
              background: isCompleted
                ? 'linear-gradient(135deg, var(--accent), var(--accent-gold))'
                : 'radial-gradient(circle at 30% 30%, rgba(var(--accent-rgb), 0.24), rgba(var(--accent-gold-rgb), 0.08))',
              color: isCompleted ? 'var(--accent-contrast)' : 'var(--text-primary)',
            }}
          >
            {isCompleted ? (
              <Check className="w-6 h-6" strokeWidth={2.5} />
            ) : (
              <>
                <span className="text-xl font-bold tabular-nums leading-none">
                  {remaining}
                </span>
                <span
                  dir="ltr"
                  className="text-[9px] font-medium tabular-nums mt-0.5 opacity-80"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {currentCount} / {item.count}
                </span>
              </>
            )}
          </span>
        </button>

        <span className="text-[11px] font-medium" style={{ color: isCompleted ? 'var(--accent)' : 'var(--text-muted)' }}>
          {isCompleted ? completedLabel : tapToCount}
        </span>
      </div>
    </article>
  );
});
DhikrCard.displayName = 'DhikrCard';

interface ChapterReaderProps {
  t: Translations;
  language: LanguageCode;
  chapter: Chapter;
  allChapters: Chapter[];
  progress: DailyProgressMap;
  fontSizeStep: number;
  autoAdvance: boolean;
  isChapterFavorite: boolean;
  favoriteDhikrKeys: string[];
  audioJumpTarget?: { chapterId: number; dhikrId: number; token: number } | null;
  onBack: () => void;
  onSelectChapter: (chapter: Chapter) => void;
  onTapDhikr: (chapterId: number, dhikrId: number, targetCount: number) => void;
  onResetChapter: (chapterId: number) => void;
  onToggleFavoriteChapter: (chapterId: number) => void;
  onToggleFavoriteDhikr: (key: string) => void;
  onChangeFontSize: (step: number) => void;
  onToggleAutoAdvance: () => void;
}

export const ChapterReader: React.FC<ChapterReaderProps> = ({
  t,
  language,
  chapter,
  allChapters,
  progress,
  fontSizeStep,
  autoAdvance,
  isChapterFavorite,
  favoriteDhikrKeys,
  audioJumpTarget,
  onBack,
  onSelectChapter,
  onTapDhikr,
  onResetChapter,
  onToggleFavoriteChapter,
  onToggleFavoriteDhikr,
  onChangeFontSize,
  onToggleAutoAdvance,
}) => {
  const uiStyle = useUiStyle();
  const isHeritageReader = uiStyle === 'islamic-heritage';
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [audioPanelOpen, setAudioPanelOpen] = useState(false);
  const [cinemaState, setCinemaState] = useState<{
    chapterId: number;
    index: number;
    initialRotation: number;
  } | null>(null);
  const [mediaExportIndex, setMediaExportIndex] = useState<number | null>(null);
  const [mediaExportMultiOpen, setMediaExportMultiOpen] = useState(false);
  const [ambientScene, setAmbientScene] = useState<AmbientSceneId>(() => loadAmbientScenePreference());
  const [burstIds, setBurstIds] = useState<Record<number, number>>({});
  const [flashIds, setFlashIds] = useState<Record<number, number>>({});
  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const progressCountsRef = useRef(progress.counts);
  progressCountsRef.current = progress.counts;
  const chapterItemsRef = useRef(chapter.items);
  chapterItemsRef.current = chapter.items;

  const audio = useDhikrAudio();
  const audioLabels = useMemo(() => getAudioUiLabels(language), [language]);
  const cardAudioLabels = useMemo<CardAudioLabels>(
    () => ({
      listen: audioLabels.listen,
      loading: audioLabels.loading,
      pause: audioLabels.pause,
      resume: audioLabels.resume,
      savedOfflineHint: audioLabels.savedOfflineHint,
      preparingNextHint: audioLabels.preparingNextHint,
    }),
    [audioLabels]
  );

  const prefsSignature = `${audio.preferences.reciterId}-${audio.preferences.includeCount}-${audio.preferences.includeSource}-${audio.preferences.includeMeaning}-${audio.preferences.voiceProfile}`;

  useEffect(() => {
    void dhikrAudioPlayer.refreshChapterCacheFlags(chapter, language);
  }, [chapter, language, prefsSignature]);

  const pendingCinemaTransitionRef = useRef<{
    targetChapterId: number;
    index: number;
    rotation: number;
  } | null>(null);
  const lastCinemaDisplayRef = useRef<{
    chapter: Chapter;
    index: number;
    rotation: number;
  } | null>(null);
  const audioStatusRef = useRef(audio.status);
  audioStatusRef.current = audio.status;
  const audioActiveTrackRef = useRef(audio.activeTrack);
  audioActiveTrackRef.current = audio.activeTrack;

  useEffect(() => {
    const pending = pendingCinemaTransitionRef.current;
    if (pending && pending.targetChapterId === chapter.id) {
      pendingCinemaTransitionRef.current = null;
      const safeIndex = Math.max(0, Math.min(chapter.items.length - 1, pending.index));
      setCinemaState((prev) =>
        prev &&
        prev.chapterId === chapter.id &&
        prev.index === safeIndex &&
        prev.initialRotation === pending.rotation
          ? prev
          : { chapterId: chapter.id, index: safeIndex, initialRotation: pending.rotation }
      );
      setMediaExportIndex(null);
      return;
    }

    setCinemaState((prev) => {
      if (!prev) return null;
      if (prev.chapterId === chapter.id) return prev;
      const activeTrack = audioActiveTrackRef.current;
      const status = audioStatusRef.current;
      if (
        (status === 'playing' || status === 'loading') &&
        activeTrack?.chapterId === chapter.id
      ) {
        const trackIdx = chapter.items.findIndex((it) => it.id === activeTrack.dhikrId);
        return {
          chapterId: chapter.id,
          index: trackIdx >= 0 ? trackIdx : 0,
          initialRotation: prev.initialRotation,
        };
      }
      return null;
    });
    setMediaExportIndex(null);
  }, [chapter.id, chapter.items.length]);

  // Keep Cinema Focus synchronized when sequential audio moves to the next dhikr inside the same chapter
  useEffect(() => {
    if (
      cinemaState !== null &&
      cinemaState.chapterId === chapter.id &&
      (audio.status === 'playing' || audio.status === 'loading') &&
      audio.activeTrack?.chapterId === chapter.id
    ) {
      const nextIdx = chapter.items.findIndex((it) => it.id === audio.activeTrack?.dhikrId);
      if (nextIdx >= 0 && nextIdx !== cinemaState.index) {
        setCinemaState((prev) =>
          prev && prev.chapterId === chapter.id ? { ...prev, index: nextIdx } : prev
        );
      }
    }
  }, [cinemaState, audio.status, audio.activeTrack?.chapterId, audio.activeTrack?.dhikrId, chapter.id, chapter.items]);

  useEffect(() => {
    if (
      (audio.status === 'playing' || audio.status === 'loading') &&
      audio.activeTrack &&
      audio.activeTrack.chapterId === chapter.id
    ) {
      const targetDhikrId = audio.activeTrack.dhikrId;
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      let cancelled = false;
      let attempts = 0;
      let timer: number | undefined;

      const tryScroll = () => {
        if (cancelled) return;
        const el = cardRefs.current[targetDhikrId];
        if (el) {
          el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' });
        } else if (attempts < 12) {
          attempts += 1;
          timer = window.setTimeout(tryScroll, 60);
        }
      };

      tryScroll();

      return () => {
        cancelled = true;
        if (timer) window.clearTimeout(timer);
      };
    }
  }, [audio.status, audio.activeTrack?.chapterId, audio.activeTrack?.dhikrId, chapter.id]);

  useEffect(() => {
    if (!audioJumpTarget || audioJumpTarget.chapterId !== chapter.id) return;

    const targetId = audioJumpTarget.dhikrId;
    const flashToken = audioJumpTarget.token;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let cancelled = false;
    let attempts = 0;
    let retryTimer = 0;
    let clearFlashTimer = 0;

    const tryJump = () => {
      if (cancelled) return;
      const el = cardRefs.current[targetId];
      if (!el) {
        attempts += 1;
        if (attempts < 12) {
          retryTimer = window.setTimeout(tryJump, 75);
        }
        return;
      }

      el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' });
      setFlashIds((prev) => ({ ...prev, [targetId]: flashToken }));
      clearFlashTimer = window.setTimeout(() => {
        setFlashIds((prev) => {
          if (prev[targetId] !== flashToken) return prev;
          const next = { ...prev };
          delete next[targetId];
          return next;
        });
      }, 900);
    };

    tryJump();

    return () => {
      cancelled = true;
      window.clearTimeout(retryTimer);
      window.clearTimeout(clearFlashTimer);
    };
  }, [audioJumpTarget, chapter.id]);

  const isRtl = isRtlLanguage(language);
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
  const NextIcon = isRtl ? ChevronLeft : ChevronRight;

  const currentIdx = allChapters.findIndex((c) => c.id === chapter.id);
  const prevChapter = currentIdx > 0 ? allChapters[currentIdx - 1] : null;
  const nextChapter =
    currentIdx >= 0 && currentIdx < allChapters.length - 1 ? allChapters[currentIdx + 1] : null;

  const completedItemsCount = chapter.items.filter(
    (item) => (progress.counts[`${chapter.id}:${item.id}`] || 0) >= item.count
  ).length;

  const handleRegisterRef = useCallback((id: number, el: HTMLDivElement | null) => {
    cardRefs.current[id] = el;
  }, []);

  const handleTapCounter = useCallback((dhikrId: number, targetCount: number, itemIndex: number) => {
    const counts = progressCountsRef.current;
    const key = `${chapter.id}:${dhikrId}`;
    const current = counts[key] || 0;
    if (current >= targetCount) return;

    const nextVal = current + 1;
    const isJustCompleted = nextVal >= targetCount;

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(isJustCompleted ? [22, 40, 28] : 14);
    }

    setBurstIds((prev) => ({ ...prev, [dhikrId]: Date.now() }));
    if (isJustCompleted) {
      const token = Date.now();
      setFlashIds((prev) => ({ ...prev, [dhikrId]: token }));
      window.setTimeout(() => {
        setFlashIds((prev) => {
          if (prev[dhikrId] !== token) return prev;
          const next = { ...prev };
          delete next[dhikrId];
          return next;
        });
      }, 750);
    }

    onTapDhikr(chapter.id, dhikrId, targetCount);

    if (isJustCompleted && autoAdvance) {
      const nextIncomplete = chapterItemsRef.current.find((item, idx) => {
        if (idx <= itemIndex) return false;
        const c = counts[`${chapter.id}:${item.id}`] || 0;
        return c < item.count;
      });
      if (nextIncomplete) {
        window.setTimeout(() => {
          const el = cardRefs.current[nextIncomplete.id];
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 300);
      }
    }
  }, [chapter.id, autoAdvance, onTapDhikr]);

  const handleCopy = useCallback(async (id: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore
    }
  }, []);

  const activeReciterId = audio.preferences.reciterId;

  const handleListen = useCallback(
    (item: DhikrItem, idx: number) => {
      const label = getTranslatedChapterTitle(chapter.title, language);
      const isCurrentItem =
        audio.activeTrack?.chapterId === chapter.id &&
        audio.activeTrack?.dhikrId === item.id;
      if (isCurrentItem && audio.sequentialMode) {
        if (audio.status === 'playing') {
          dhikrAudioPlayer.pause();
          return;
        }
        if (audio.status === 'paused') {
          dhikrAudioPlayer.resume();
          return;
        }
        if (audio.status === 'loading') {
          return;
        }
      }
      const upcomingItems = chapter.items.slice(idx + 1);
      void dhikrAudioPlayer.playSingle(chapter.id, item, language, label, upcomingItems);
    },
    [chapter, language, audio.activeTrack, audio.sequentialMode, audio.status]
  );

  const handleOpenCinemaFocus = useCallback(
    (_item: DhikrItem, idx: number, initialRotation = 0) => {
      setCinemaState({ chapterId: chapter.id, index: idx, initialRotation });
    },
    [chapter.id]
  );

  const handleOpenMediaExport = useCallback((_item: DhikrItem, idx: number) => {
    setMediaExportMultiOpen(false);
    setMediaExportIndex(idx);
  }, []);

  const handleChangeAmbientScene = useCallback((nextScene: AmbientSceneId) => {
    saveAmbientScenePreference(nextScene);
    setAmbientScene(nextScene);
  }, []);

  const focusButtonLabel =
    language === 'ar'
      ? 'تكبير الذكر ووضع التركيز'
      : language === 'ur'
      ? 'توجہ موڈ'
      : 'Focus View';

  const mediaExportButtonLabel =
    language === 'ar'
      ? 'تحميل صورة أو فيديو للذكر'
      : language === 'ur'
      ? 'تصویر یا ویڈیو محفوظ کریں'
      : 'Export Image or Video';

  const isThisChapterPlayingSeq =
    audio.sequentialMode && audio.activeTrack?.chapterId === chapter.id;
  const isChapterDownloading =
    audio.downloadState?.active && audio.downloadState.chapterId === chapter.id;
  const downloadableItems = useMemo(
    () =>
      activeReciterId === 'abbad'
        ? chapter.items.filter((item) => hasCalibratedDhikrTrack('abbad', chapter.id, item.id))
        : chapter.items,
    [activeReciterId, chapter.id, chapter.items]
  );
  const cachedItemsInChapter = downloadableItems.filter((item) =>
    audio.cachedKeys.has(`${activeReciterId}:${chapter.id}:${item.id}`)
  ).length;
  const allChapterCached =
    downloadableItems.length > 0 && cachedItemsInChapter === downloadableItems.length;

  const handlePlayChapter = useCallback(() => {
    if (isThisChapterPlayingSeq) {
      if (audio.status === 'playing') {
        dhikrAudioPlayer.pause();
        return;
      }
      if (audio.status === 'paused') {
        dhikrAudioPlayer.resume();
        return;
      }
      if (audio.status === 'loading') {
        dhikrAudioPlayer.stop();
        return;
      }
    }
    void dhikrAudioPlayer.playChapterSequentially(chapter, language, 0);
  }, [isThisChapterPlayingSeq, audio.status, chapter, language]);

  const formattedCacheMb = (audio.cacheStats.totalBytes / (1024 * 1024)).toFixed(1);
  const speedOptions = [0.85, 1, 1.15];
  const hasDockVisible = Boolean(audio.activeTrack || audio.errorMessage);

  return (
    <div
      className={`min-h-[calc(100dvh-195px)] flex flex-col justify-between gap-3 ${
        hasDockVisible ? 'pb-36 sm:pb-24' : 'pb-2'
      }`}
    >
      {/* Compact Sleek Chapter Header */}
      <div className="glass-panel rounded-2xl px-3 py-2.5 space-y-2 shrink-0">
        {/* Line 1: Single crisp non-wrapping row (Back + compact micro controls) */}
        <div className="flex items-center justify-between gap-1.5 flex-nowrap">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 h-9 px-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
            aria-label={t.backToChapters}
            title={t.backToChapters}
          >
            <BackIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">{t.backToChapters}</span>
          </button>

          <div className="flex items-center gap-1 shrink-0 flex-nowrap">
            {/* Font size */}
            <div
              className="inline-flex items-center rounded-xl border h-9 px-0.5"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                disabled={fontSizeStep <= 0}
                onClick={() => onChangeFontSize(Math.max(0, fontSizeStep - 1))}
                className="w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-35 cursor-pointer text-[11px] font-bold"
                style={{ color: 'var(--text-primary)' }}
                title={t.fontSmallerTitle}
              >
                أ↓
              </button>
              <span className="px-0.5 text-[10px] font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {['S', 'M', 'L', 'XL'][fontSizeStep]}
              </span>
              <button
                type="button"
                disabled={fontSizeStep >= 3}
                onClick={() => onChangeFontSize(Math.min(3, fontSizeStep + 1))}
                className="w-7 h-7 rounded-lg flex items-center justify-center disabled:opacity-35 cursor-pointer text-[11px] font-bold"
                style={{ color: 'var(--text-primary)' }}
                title={t.fontLargerTitle}
              >
                أ↑
              </button>
            </div>

            {/* Auto-advance */}
            <button
              type="button"
              onClick={onToggleAutoAdvance}
              title={t.autoAdvanceLabel}
              aria-label={t.autoAdvanceLabel}
              className="h-9 px-2.5 sm:px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: autoAdvance ? 'rgba(var(--accent-rgb), 0.14)' : 'var(--bg-surface)',
                borderColor: autoAdvance ? 'var(--accent)' : 'var(--border-subtle)',
                color: autoAdvance ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <ChevronsDown className={`w-3.5 h-3.5 shrink-0 ${autoAdvance ? 'breathing-active' : ''}`} />
              <span className="hidden sm:inline text-[11px]">{t.autoAdvanceLabel}</span>
            </button>

            {/* Reset */}
            <button
              type="button"
              onClick={() => onResetChapter(chapter.id)}
              className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              title={t.resetChapter}
              aria-label={t.resetChapter}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Favorite Chapter */}
            <button
              type="button"
              onClick={() => onToggleFavoriteChapter(chapter.id)}
              className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
              style={{
                backgroundColor: isChapterFavorite ? 'rgba(var(--accent-gold-rgb), 0.15)' : 'var(--bg-surface)',
                borderColor: isChapterFavorite ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: isChapterFavorite ? 'var(--accent-gold)' : 'var(--text-secondary)',
              }}
              aria-label={isChapterFavorite ? t.removeFromFavorites : t.addToFavorites}
              title={isChapterFavorite ? t.removeFromFavorites : t.addToFavorites}
            >
              <ShapeRippleIcon kind="heart" active={isChapterFavorite} className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Line 2: Chapter Icon + Title + Progress */}
        <div className="flex items-center gap-2.5">
          <ChapterIconBadge
            title={chapter.title}
            sizeClassName="w-9 h-9"
            iconClassName="w-5 h-5"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-[10.5px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              <span>{t.chapterLabel} {chapter.id}</span>
              <span aria-hidden="true" className="opacity-50">·</span>
              <span>
                <bdi dir="ltr">{completedItemsCount}/{chapter.items.length}</bdi> {t.completedLabel}
              </span>
            </div>
            <h1
              className="chapter-title-scaled font-bold leading-snug whitespace-normal break-words"
              dir={isRtl ? 'rtl' : 'ltr'}
              style={{ color: 'var(--text-primary)' }}
            >
              {getTranslatedChapterTitle(chapter.title, language)}
            </h1>
          </div>
        </div>

        {/* Line 3: Chapter Audio Bar */}
        <div
          className="pt-2 border-t flex items-center justify-between gap-2 flex-wrap"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
            <button
              type="button"
              onClick={handlePlayChapter}
              className="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: isThisChapterPlayingSeq
                  ? 'var(--accent)'
                  : 'rgba(var(--accent-rgb), 0.12)',
                borderColor: isThisChapterPlayingSeq
                  ? 'var(--accent)'
                  : 'rgba(var(--accent-rgb), 0.35)',
                color: isThisChapterPlayingSeq ? 'var(--accent-contrast)' : 'var(--accent)',
              }}
            >
              {isThisChapterPlayingSeq && audio.status === 'loading' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : isThisChapterPlayingSeq && audio.status === 'playing' ? (
                <Pause className="w-3.5 h-3.5 fill-current shrink-0" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              )}
              <span>
                {isThisChapterPlayingSeq && audio.status === 'playing'
                  ? audioLabels.pauseChapter
                  : audioLabels.playChapter}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setAudioPanelOpen((prev) => !prev)}
              aria-expanded={audioPanelOpen}
              title={audioLabels.audioSettings}
              aria-label={audioLabels.audioSettings}
              className="h-9 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: audioPanelOpen
                  ? 'rgba(var(--accent-gold-rgb), 0.14)'
                  : 'var(--bg-surface)',
                borderColor: audioPanelOpen
                  ? 'rgba(var(--accent-gold-rgb), 0.5)'
                  : 'var(--border-subtle)',
                color: audioPanelOpen ? 'var(--accent-gold)' : 'var(--text-secondary)',
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>{audioLabels.audioSettings}</span>
            </button>
            {chapter.items.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  setMediaExportMultiOpen(true);
                  setMediaExportIndex(0);
                }}
                title="تحديد وتنزيل عدة أذكار"
                aria-label="تحديد وتنزيل عدة أذكار"
                className="h-9 px-2.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'rgba(var(--accent-gold-rgb), 0.12)',
                  borderColor: 'rgba(var(--accent-gold-rgb), 0.34)',
                  color: 'var(--accent-gold)',
                }}
              >
                <Film className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">تنزيل متعدد</span>
              </button>
            )}
          </div>

          {allChapterCached && !isChapterDownloading && (
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium shrink-0"
              style={{ color: 'var(--accent)' }}
              title={audioLabels.offlineReady}
              aria-label={audioLabels.offlineReady}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">{audioLabels.offlineReady}</span>
            </span>
          )}
        </div>

        {/* Expandable Inline Audio Settings & Offline Download Panel */}
        {audioPanelOpen && (
          <div
            className="rounded-xl border p-3 sm:p-3.5 space-y-3"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <ReciterSelector
              compact
              language={language}
              selectedReciter={activeReciterId}
              onSelect={(reciterId) => {
                dhikrAudioPlayer.setReciter(reciterId);
              }}
            />

            {/* Reciter credit + Speed selector (stacked so text spans full width) */}
            <div
              className="pt-2.5 border-t flex flex-col gap-2.5"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="space-y-0.5 min-w-0">
                <div className="text-xs font-semibold leading-snug" style={{ color: 'var(--accent-gold)' }}>
                  {getReciterDisplayName(audioLabels, activeReciterId)}
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  {getReciterOfflineHint(audioLabels, activeReciterId)}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium shrink-0" style={{ color: 'var(--text-secondary)' }}>
                  {audioLabels.speedTitle}:
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {speedOptions.map((spd) => {
                    const active = Math.abs(audio.preferences.playbackRate - spd) < 0.02;
                    return (
                      <button
                        key={spd}
                        type="button"
                        onClick={() => dhikrAudioPlayer.updatePreferences({ playbackRate: spd })}
                        className="min-h-[34px] min-w-[46px] px-2.5 rounded-xl border text-[11px] font-semibold tabular-nums cursor-pointer transition-colors"
                        dir="ltr"
                        style={{
                          backgroundColor: active
                            ? 'rgba(var(--accent-rgb), 0.16)'
                            : 'var(--bg-surface)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        {spd}x
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {activeReciterId === 'ai' && (
              <div
                className="pt-2.5 border-t space-y-2.5"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {audioLabels.readContentTitle}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { key: 'includeCount', label: audioLabels.includeCount, val: audio.preferences.includeCount },
                        { key: 'includeSource', label: audioLabels.includeSource, val: audio.preferences.includeSource },
                        { key: 'includeMeaning', label: audioLabels.includeMeaning, val: audio.preferences.includeMeaning },
                      ] as const
                    ).map((toggle) => (
                      <button
                        key={toggle.key}
                        type="button"
                        onClick={() =>
                          dhikrAudioPlayer.updatePreferences({
                            [toggle.key]: !toggle.val,
                          })
                        }
                        aria-pressed={toggle.val}
                        className="min-h-[38px] px-3 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                        style={{
                          backgroundColor: toggle.val
                            ? 'rgba(var(--accent-rgb), 0.16)'
                            : 'var(--bg-surface)',
                          borderColor: toggle.val ? 'var(--accent)' : 'var(--border-subtle)',
                          color: toggle.val ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        {toggle.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    {audioLabels.voiceToneTitle}
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {VOICE_PROFILE_OPTIONS.map((vp) => {
                      const active = audio.preferences.voiceProfile === vp;
                      return (
                        <button
                          key={vp}
                          type="button"
                          onClick={() =>
                            dhikrAudioPlayer.updatePreferences({ voiceProfile: vp })
                          }
                          aria-pressed={active}
                          className="min-h-[38px] px-3 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                          style={{
                            backgroundColor: active
                              ? 'rgba(var(--accent-gold-rgb), 0.16)'
                              : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                            color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                          }}
                        >
                          {audioLabels.voiceProfiles[vp]}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* Chapter Offline Download & Cache Management */}
            <div
              className="pt-2.5 border-t flex items-center justify-between gap-2 flex-wrap"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {isChapterDownloading && audio.downloadState ? (
                <div className="flex-1 min-w-[200px] space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-medium" style={{ color: 'var(--accent)' }}>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>
                        {audioLabels.downloadingChapter}{' '}
                        <bdi dir="ltr">
                          ({audio.downloadState.done} / {audio.downloadState.total})
                        </bdi>
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => dhikrAudioPlayer.cancelChapterDownload()}
                      className="min-h-[36px] px-2.5 rounded-lg border text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <X className="w-3 h-3" />
                      <span>{audioLabels.cancelDownload}</span>
                    </button>
                  </div>
                  <div
                    className="h-1.5 w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: 'rgba(var(--accent-rgb), 0.16)' }}
                  >
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.round(
                          (audio.downloadState.done / Math.max(1, audio.downloadState.total)) * 100
                        )}%`,
                        background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                      }}
                    />
                  </div>
                </div>
              ) : downloadableItems.length === 0 ? (
                <span
                  className="text-[11px] leading-relaxed whitespace-normal break-words"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {audioLabels.abbadFallbackNote}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void dhikrAudioPlayer.downloadChapterOffline(chapter, language)}
                  disabled={allChapterCached}
                  className="min-h-[42px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-default transition-colors"
                  style={{
                    backgroundColor: allChapterCached
                      ? 'rgba(var(--accent-rgb), 0.12)'
                      : 'var(--bg-surface)',
                    borderColor: allChapterCached
                      ? 'rgba(var(--accent-rgb), 0.4)'
                      : 'var(--border-subtle)',
                    color: allChapterCached ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  {allChapterCached ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{audioLabels.offlineReady}</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {audioLabels.downloadChapter} ({cachedItemsInChapter}/{downloadableItems.length})
                      </span>
                    </>
                  )}
                </button>
              )}

              {audio.cacheStats.count > 0 && (
                <div className="flex items-center gap-2 text-[11px] flex-wrap">
                  <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {audioLabels.savedCount}:{' '}
                    <bdi dir="ltr">
                      {audio.cacheStats.count} ({formattedCacheMb} MB)
                    </bdi>
                  </span>
                  <button
                    type="button"
                    onClick={() => void dhikrAudioPlayer.clearAllCachedAudio()}
                    className="min-h-[38px] px-2.5 rounded-xl border inline-flex items-center gap-1 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                  >
                    <Trash2 className="w-3 h-3 shrink-0" />
                    <span>{audioLabels.clearCache}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Dhikr Cards Stack (becomes open Mushaf sheet in islamic-heritage mode) */}
      <div
        className={`flex-1 overflow-y-auto my-1 ${
          isHeritageReader
            ? 'glass-panel rounded-md overflow-hidden'
            : 'space-y-3'
        }`}
      >
        {chapter.items.map((item, idx) => {
          const key = `${chapter.id}:${item.id}`;
          const currentCount = Math.min(item.count, progress.counts[key] || 0);
          const isFavDhikr = favoriteDhikrKeys.includes(key);
          const meaning = getDhikrMeaning(item.text, language);
          const isTrackActive =
            audio.activeTrack?.chapterId === chapter.id &&
            audio.activeTrack?.dhikrId === item.id;
          const cardAudioState: CardAudioState = isTrackActive
            ? audio.status === 'loading'
              ? 'loading'
              : audio.status === 'playing'
              ? 'playing'
              : audio.status === 'paused'
              ? 'paused'
              : 'idle'
            : 'idle';
          const isCachedOffline = audio.cachedKeys.has(`${activeReciterId}:${key}`);
          const isPrefetching = audio.prefetchingKeys.has(`${activeReciterId}:${key}`);

          return (
            <DhikrCard
              key={item.id}
              item={item}
              idx={idx}
              totalItems={chapter.items.length}
              chapterId={chapter.id}
              language={language}
              timingsVersion={isTrackActive ? audio.timingsVersion : 0}
              currentCount={currentCount}
              isFavDhikr={isFavDhikr}
              isCopied={copiedId === item.id}
              audioState={cardAudioState}
              activeReciterId={
                isTrackActive && audio.activeTrack?.reciterId
                  ? audio.activeTrack.reciterId
                  : activeReciterId
              }
              mainTextRatio={isTrackActive ? audio.activeTrack?.mainTextRatio : undefined}
              isCachedOffline={isCachedOffline}
              isPrefetching={isPrefetching}
              audioLabels={cardAudioLabels}
              flashToken={flashIds[item.id]}
              burstToken={burstIds[item.id]}
              meaning={meaning}
              isRtl={isRtl}
              bookDhikrLabel={t.bookDhikrLabel}
              repeatLabel={t.repeatLabel}
              copiedToast={t.copiedToast}
              copyText={t.copyText}
              meaningLabel={t.meaningLabel}
              sourceReference={t.sourceReference}
              completedLabel={t.completedLabel}
              tapToCount={t.tapToCount}
              onRegisterRef={handleRegisterRef}
              onCopy={handleCopy}
              onListen={handleListen}
              onToggleFavoriteDhikr={onToggleFavoriteDhikr}
              onTapCounter={handleTapCounter}
              onOpenCinemaFocus={handleOpenCinemaFocus}
              onOpenMediaExport={handleOpenMediaExport}
              focusLabel={focusButtonLabel}
              mediaExportLabel={mediaExportButtonLabel}
            />
          );
        })}
      </div>

      {/* Previous / Next Chapter Footer */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 items-stretch gap-2.5 shrink-0 pt-1">
        {prevChapter ? (
          <button
            type="button"
            onClick={() => {
              onSelectChapter(prevChapter);
            }}
            className="glass-card rounded-2xl px-3 py-2.5 flex items-center gap-2 cursor-pointer text-start h-auto min-h-[52px]"
          >
            <PrevIcon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
            <div className="flex-1 min-w-0">
              <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {t.prevChapter}
              </div>
              <div
                className="whitespace-normal break-words leading-tight text-[11px] font-semibold mt-0.5"
                dir={isRtl ? 'rtl' : 'ltr'}
                style={{ color: 'var(--text-primary)' }}
              >
                {getTranslatedChapterTitle(prevChapter.title, language)}
              </div>
            </div>
          </button>
        ) : (
          <div />
        )}

        {nextChapter && (
          <button
            type="button"
            onClick={() => {
              onSelectChapter(nextChapter);
            }}
            className="glass-card rounded-2xl px-3 py-2.5 flex items-center justify-end gap-2 cursor-pointer text-end h-auto min-h-[52px]"
          >
            <div className="flex-1 min-w-0">
              <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                {t.nextChapter}
              </div>
              <div
                className="whitespace-normal break-words leading-tight text-[11px] font-semibold mt-0.5"
                dir={isRtl ? 'rtl' : 'ltr'}
                style={{ color: 'var(--text-primary)' }}
              >
                {getTranslatedChapterTitle(nextChapter.title, language)}
              </div>
            </div>
            <NextIcon className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          </button>
        )}
      </div>

      {/* Cinematic Full-Screen Pinch-to-Focus Dhikr Reader */}
      {(() => {
        if (!cinemaState) {
          lastCinemaDisplayRef.current = null;
          return null;
        }
        let displayChapter = chapter;
        let displayIndex = Math.max(0, Math.min(Math.max(0, chapter.items.length - 1), cinemaState.index));
        let displayRotation = cinemaState.initialRotation;

        if (cinemaState.chapterId === chapter.id) {
          lastCinemaDisplayRef.current = {
            chapter,
            index: displayIndex,
            rotation: displayRotation,
          };
        } else if (lastCinemaDisplayRef.current && lastCinemaDisplayRef.current.chapter.id !== cinemaState.chapterId) {
          displayChapter = lastCinemaDisplayRef.current.chapter;
          displayIndex = Math.max(
            0,
            Math.min(Math.max(0, displayChapter.items.length - 1), lastCinemaDisplayRef.current.index)
          );
          displayRotation = lastCinemaDisplayRef.current.rotation;
        } else if (pendingCinemaTransitionRef.current?.targetChapterId === chapter.id) {
          displayIndex = Math.max(
            0,
            Math.min(Math.max(0, chapter.items.length - 1), pendingCinemaTransitionRef.current.index)
          );
          displayRotation = pendingCinemaTransitionRef.current.rotation;
        } else {
          displayIndex = 0;
        }

        const displayItem = displayChapter.items[displayIndex];
        if (!displayItem) return null;

        return (
          <DhikrCinemaFocusModal
            isOpen={true}
            onClose={() => {
              lastCinemaDisplayRef.current = null;
              pendingCinemaTransitionRef.current = null;
              setCinemaState(null);
            }}
            chapter={displayChapter}
            item={displayItem}
            itemIndex={displayIndex}
            totalItems={displayChapter.items.length}
            initialRotation={displayRotation}
            language={language}
            t={t}
            currentCount={Math.min(
              displayItem.count,
              progress.counts[`${displayChapter.id}:${displayItem.id}`] || 0
            )}
            onTapCounter={handleTapCounter}
            onListen={handleListen}
            onSelectIndex={(nextIdx) => {
              const clamped = Math.max(0, Math.min(displayChapter.items.length - 1, nextIdx));
              setCinemaState((prev) =>
                prev
                  ? { ...prev, chapterId: displayChapter.id, index: clamped }
                  : { chapterId: displayChapter.id, index: clamped, initialRotation: 0 }
              );
            }}
            prevChapterTitle={prevChapter ? getTranslatedChapterTitle(prevChapter.title, language) : undefined}
            nextChapterTitle={nextChapter ? getTranslatedChapterTitle(nextChapter.title, language) : undefined}
            onNavigatePrevChapter={
              prevChapter
                ? (currentRotation) => {
                    const targetIdx = Math.max(0, prevChapter.items.length - 1);
                    const nextRot = currentRotation ?? cinemaState.initialRotation;
                    pendingCinemaTransitionRef.current = {
                      targetChapterId: prevChapter.id,
                      index: targetIdx,
                      rotation: nextRot,
                    };
                    setCinemaState({
                      chapterId: prevChapter.id,
                      index: targetIdx,
                      initialRotation: nextRot,
                    });
                    setMediaExportIndex(null);
                    onSelectChapter(prevChapter);
                  }
                : undefined
            }
            onNavigateNextChapter={
              nextChapter
                ? (currentRotation) => {
                    const targetIdx = 0;
                    const nextRot = currentRotation ?? cinemaState.initialRotation;
                    pendingCinemaTransitionRef.current = {
                      targetChapterId: nextChapter.id,
                      index: targetIdx,
                      rotation: nextRot,
                    };
                    setCinemaState({
                      chapterId: nextChapter.id,
                      index: targetIdx,
                      initialRotation: nextRot,
                    });
                    setMediaExportIndex(null);
                    onSelectChapter(nextChapter);
                  }
                : undefined
            }
            ambientScene={ambientScene}
            onChangeAmbientScene={handleChangeAmbientScene}
            onOpenMediaExport={() => {
              setMediaExportMultiOpen(false);
              setMediaExportIndex(displayIndex);
            }}
          />
        );
      })()}

      {/* Dhikr Image & Video Recitation Export Studio */}
      {mediaExportIndex !== null && chapter.items[mediaExportIndex] && (
        <DhikrMediaExportModal
          isOpen={mediaExportIndex !== null}
          onClose={() => {
            setMediaExportIndex(null);
            setMediaExportMultiOpen(false);
          }}
          chapter={chapter}
          item={chapter.items[mediaExportIndex]}
          language={language}
          ambientScene={ambientScene}
          onChangeAmbientScene={handleChangeAmbientScene}
          initialMultiSelectOpen={mediaExportMultiOpen}
        />
      )}
    </div>
  );
};
