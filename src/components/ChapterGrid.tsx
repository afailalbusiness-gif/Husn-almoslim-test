import React, { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FolderCheck,
  LayoutGrid,
  List,
  Loader2,
  Pause,
  Play,
  Search,
  X,
} from 'lucide-react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  isRtlLanguage,
  type Chapter,
  type ChapterFilter,
  type ChapterLayoutMode,
  type DailyProgressMap,
  type LanguageCode,
} from '../types/hisn';
import type { Translations } from '../data/i18n';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
import { getAudioUiLabels } from '../data/audioLabels';
import { dhikrAudioPlayer, useDhikrAudio } from '../services/dhikrAudioPlayer';
import { expandSearchQuery, stemArabicText } from '../utils/arabicStemmer';
import { ChapterIconBadge } from './ChapterIcon';
import { ShapeRippleIcon } from './ShapeRippleIcon';
import { countSavedMedia, SAVED_MEDIA_CHANGED_EVENT } from '../utils/savedMediaStore';
import { useUiStyle } from '../contexts/UiStyleContext';

const ChapterPeekModal = lazy(() =>
  import('./ChapterPeekModal').then((m) => ({ default: m.ChapterPeekModal }))
);
const SavedMediaLibraryModal = lazy(() =>
  import('./SavedMediaLibraryModal').then((m) => ({ default: m.SavedMediaLibraryModal }))
);

const CHAPTER_LONG_PRESS_DELAY_MS = 80;
const CHAPTER_LONG_PRESS_TOTAL_MS = 700;
const CHAPTER_SCROLL_CANCEL_PX = 8;

const LAYOUT_ORDER: ChapterLayoutMode[] = ['grid-4', 'grid-2', 'list'];
const PINCH_SPREAD_RATIO = 1.18;
const PINCH_CLOSE_RATIO = 0.82;
const PINCH_MIN_DELTA_PX = 42;
const LAYOUT_TOAST_DURATION_MS = 1100;

const LAYOUT_TOAST_LABELS: Record<LanguageCode, Record<ChapterLayoutMode, string>> = {
  ar: {
    'grid-4': 'عرض 4 شبكات',
    'grid-2': 'عرض شبكتين',
    list: 'قائمة عمودية',
  },
  en: {
    'grid-4': '4-column grid',
    'grid-2': '2-column grid',
    list: 'Vertical list',
  },
  fr: {
    'grid-4': 'Grille 4 colonnes',
    'grid-2': 'Grille 2 colonnes',
    list: 'Liste verticale',
  },
  es: {
    'grid-4': 'Cuadrícula de 4',
    'grid-2': 'Cuadrícula de 2',
    list: 'Lista vertical',
  },
  tr: {
    'grid-4': '4 sütunlu ızgara',
    'grid-2': '2 sütunlu ızgara',
    list: 'Dikey liste',
  },
  ur: {
    'grid-4': '4 کالم گرڈ',
    'grid-2': '2 کالم گرڈ',
    list: 'عمودی فہرست',
  },
  id: {
    'grid-4': 'Kisi 4 kolom',
    'grid-2': 'Kisi 2 kolom',
    list: 'Daftar vertikal',
  },
};

function getTouchDistance(t1: Touch, t2: Touch): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

interface ChapterCardSharedProps {
  chapter: Chapter;
  displayTitle: string;
  isRtl: boolean;
  percent: number;
  isFav: boolean;
  isDone: boolean;
  dhikrCountLabel: string;
  completedLabel: string;
  addToFavoritesLabel: string;
  removeFromFavoritesLabel: string;
  onSelectChapter: (chapter: Chapter) => void;
  onToggleFavoriteChapter: (id: number) => void;
  onPressStart: (e: React.PointerEvent<HTMLDivElement>, chapterId: number) => void;
  onPressMove: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPressEnd: () => void;
  shouldSuppressClick: () => boolean;
}

const ChapterListRow = React.memo<ChapterCardSharedProps>(({
  chapter,
  displayTitle,
  isRtl,
  percent,
  isFav,
  isDone,
  dhikrCountLabel,
  completedLabel,
  addToFavoritesLabel,
  removeFromFavoritesLabel,
  onSelectChapter,
  onToggleFavoriteChapter,
  onPressStart,
  onPressMove,
  onPressEnd,
  shouldSuppressClick,
}) => {
  const uiStyle = useUiStyle();
  const isIos = uiStyle === 'ios-glass';
  const isHeritage = uiStyle === 'islamic-heritage';

  return (
    <div
      onClick={() => {
        if (shouldSuppressClick()) return;
        onSelectChapter(chapter);
      }}
      onPointerDown={(e) => onPressStart(e, chapter.id)}
      onPointerMove={onPressMove}
      onPointerUp={onPressEnd}
      onPointerCancel={onPressEnd}
      onContextMenu={(e) => e.preventDefault()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectChapter(chapter);
        }
      }}
      className={`glass-card px-3.5 py-3 flex items-center gap-3 group hover:-translate-y-0.5 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 ${
        isIos ? 'rounded-[22px]' : isHeritage ? 'rounded-md' : 'rounded-2xl'
      }`}
    >
      <span
        className={`text-xs font-semibold tabular-nums w-7 text-center shrink-0 ${
          isHeritage ? 'font-amiri text-sm' : ''
        }`}
        style={{ color: isHeritage ? 'var(--accent-gold)' : 'var(--text-muted)' }}
      >
        {String(chapter.id).padStart(2, '0')}
      </span>

      <ChapterIconBadge
        title={chapter.title}
        sizeClassName="w-10 h-10"
        iconClassName="w-5 h-5"
      />

      <div className="min-w-0 flex-1 space-y-1.5">
        <h3
          className={`leading-snug break-words ${
            isHeritage ? 'font-amiri text-sm sm:text-base font-bold' : 'text-xs sm:text-sm font-semibold'
          }`}
          dir={isRtl ? 'rtl' : 'ltr'}
          style={{ color: 'var(--text-primary)' }}
        >
          {displayTitle}
        </h3>
        <div className="flex items-center gap-2">
          <div
            className="h-1 flex-1 rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${percent}%`,
                background: isHeritage
                  ? 'var(--accent-gold)'
                  : 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
              }}
            />
          </div>
          <span
            className="text-[10px] tabular-nums shrink-0"
            style={{ color: percent > 0 ? (isHeritage ? 'var(--accent-gold)' : 'var(--accent)') : 'var(--text-muted)' }}
          >
            {chapter.items.length} {dhikrCountLabel} · {percent}%
          </span>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {isDone && (
          <span
            className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ color: isHeritage ? 'var(--accent-gold)' : 'var(--accent)' }}
            title={completedLabel}
          >
            <CheckCircle2 className="w-4 h-4" />
          </span>
        )}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavoriteChapter(chapter.id);
          }}
          className="relative min-w-[44px] min-h-[44px] rounded-lg flex items-center justify-center transition-colors cursor-pointer"
          style={{
            color: isFav ? 'var(--accent-gold)' : 'var(--text-muted)',
          }}
          aria-label={isFav ? removeFromFavoritesLabel : addToFavoritesLabel}
        >
          <ShapeRippleIcon kind="heart" active={isFav} className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});
ChapterListRow.displayName = 'ChapterListRow';

interface ChapterGridCardProps extends ChapterCardSharedProps {
  layoutMode: ChapterLayoutMode;
}

const ChapterGridCard = React.memo<ChapterGridCardProps>(({
  chapter,
  displayTitle,
  isRtl,
  layoutMode,
  percent,
  isFav,
  isDone,
  dhikrCountLabel,
  completedLabel,
  addToFavoritesLabel,
  removeFromFavoritesLabel,
  onSelectChapter,
  onToggleFavoriteChapter,
  onPressStart,
  onPressMove,
  onPressEnd,
  shouldSuppressClick,
}) => {
  const uiStyle = useUiStyle();
  const isIos = uiStyle === 'ios-glass';
  const isHeritage = uiStyle === 'islamic-heritage';
  const isFourCol = (layoutMode || 'grid-4') === 'grid-4';
  const isTwoCol = layoutMode === 'grid-2';

  const badgeSize = isFourCol
    ? isHeritage
      ? 'w-9 h-9 sm:w-12 sm:h-12'
      : 'w-8 h-8 sm:w-12 sm:h-12'
    : isTwoCol
      ? 'w-12 h-12 sm:w-14 sm:h-14'
      : 'w-10 h-10 sm:w-12 sm:h-12';

  const iconSize = isFourCol
    ? 'w-4 h-4 sm:w-6 sm:h-6'
    : isTwoCol
      ? 'w-6 h-6 sm:w-7 sm:h-7'
      : 'w-5 h-5 sm:w-6 sm:h-6';

  /* Mini SVG progress ring for iOS App-Library corner indicator */
  const miniR = 7;
  const miniC = 2 * Math.PI * miniR;
  const miniOff = miniC - (percent / 100) * miniC;

  return (
    <div
      onClick={() => {
        if (shouldSuppressClick()) return;
        onSelectChapter(chapter);
      }}
      onPointerDown={(e) => onPressStart(e, chapter.id)}
      onPointerMove={onPressMove}
      onPointerUp={onPressEnd}
      onPointerCancel={onPressEnd}
      onContextMenu={(e) => e.preventDefault()}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectChapter(chapter);
        }
      }}
      className={`h-full glass-card flex flex-col items-center justify-start relative group hover:-translate-y-0.5 cursor-pointer select-none overflow-hidden focus-visible:outline-none focus-visible:ring-2 ${
        isIos
          ? 'rounded-[22px]'
          : isHeritage
          ? 'rounded-md'
          : 'rounded-xl sm:rounded-2xl'
      } ${
        isFourCol
          ? 'p-2 sm:p-3 gap-1.5 sm:gap-2'
          : isTwoCol
            ? 'p-3 sm:p-4 gap-2'
            : 'p-2.5 sm:p-3.5 gap-2'
      }`}
    >
      {/* Subtle ornamental corner ticks for Islamic Heritage cards */}
      {isHeritage && (
        <>
          <span aria-hidden="true" className="pointer-events-none absolute top-1 start-1 w-2 h-2 border-t border-s" style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.5)' }} />
          <span aria-hidden="true" className="pointer-events-none absolute top-1 end-1 w-2 h-2 border-t border-e" style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.5)' }} />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1 start-1 w-2 h-2 border-b border-s" style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.5)' }} />
          <span aria-hidden="true" className="pointer-events-none absolute bottom-1 end-1 w-2 h-2 border-b border-e" style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.5)' }} />
        </>
      )}

      <div
        className={`${
          isFourCol ? 'h-5 sm:h-7' : 'h-6 sm:h-7'
        } flex items-center justify-between gap-1 w-full shrink-0`}
      >
        <span
          className={`${
            isFourCol ? 'text-[9px] sm:text-xs' : 'text-[10px] sm:text-xs'
          } font-semibold tabular-nums ${isHeritage ? 'font-amiri text-[11px] sm:text-sm' : ''}`}
          style={{ color: isHeritage ? 'var(--accent-gold)' : 'var(--text-muted)' }}
        >
          {String(chapter.id).padStart(2, '0')}
        </span>

        <div className="flex items-center gap-0.5">
          {isIos && percent > 0 && !isDone && (
            <svg viewBox="0 0 18 18" className="w-4 h-4 -rotate-90 shrink-0" aria-label={`${percent}%`}>
              <circle cx="9" cy="9" r={miniR} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.2" />
              <circle
                cx="9"
                cy="9"
                r={miniR}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray={miniC}
                strokeDashoffset={miniOff}
              />
            </svg>
          )}
          {isDone && (
            <span
              className={`${
                isFourCol ? 'w-4 h-4 sm:w-6 sm:h-6' : 'w-5 h-5 sm:w-7 sm:h-7'
              } rounded-lg flex items-center justify-center`}
              style={{ color: isHeritage ? 'var(--accent-gold)' : 'var(--accent)' }}
              title={completedLabel}
            >
              <CheckCircle2
                className={`${
                  isFourCol ? 'w-2.5 h-2.5 sm:w-3.5 sm:h-3.5' : 'w-3 h-3 sm:w-3.5 sm:h-3.5'
                }`}
              />
            </span>
          )}
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavoriteChapter(chapter.id);
            }}
            className={`relative ${
              isFourCol ? 'w-5 h-5 sm:w-7 sm:h-7' : 'w-6 h-6 sm:w-7 sm:h-7'
            } rounded-lg flex items-center justify-center transition-colors cursor-pointer`}
            style={{
              color: isFav ? 'var(--accent-gold)' : 'var(--text-muted)',
            }}
            aria-label={isFav ? removeFromFavoritesLabel : addToFavoritesLabel}
          >
            <ShapeRippleIcon
              kind="heart"
              active={isFav}
              className={`${
                isFourCol ? 'w-2.5 h-2.5 sm:w-3.5 sm:h-3.5' : 'w-3 h-3 sm:w-3.5 sm:h-3.5'
              }`}
            />
          </button>
        </div>
      </div>

      {/* Style-Aware Icon Badge (Outlined / 3D Glossy Squircle / Gold Octagram) */}
      <ChapterIconBadge
        title={chapter.title}
        sizeClassName={badgeSize}
        iconClassName={iconSize}
      />

      <div className="flex-1 w-full flex items-start justify-center text-center pt-0.5">
        <h3
          className={`${
            isHeritage
              ? isFourCol
                ? 'font-amiri text-[11.5px] leading-snug font-bold'
                : 'font-amiri text-sm sm:text-base leading-snug font-bold'
              : isFourCol
              ? 'text-[10px] leading-tight font-semibold'
              : isTwoCol
                ? 'text-xs sm:text-sm leading-relaxed font-semibold'
                : 'chapter-grid-title-scaled font-semibold'
          } w-full break-words`}
          dir={isRtl ? 'rtl' : 'ltr'}
          style={{ color: 'var(--text-primary)' }}
        >
          {displayTitle}
        </h3>
      </div>

      {isIos ? (
        /* iOS App Library style: clean badge count instead of flat bottom bar */
        <div
          className="mt-auto text-[9.5px] sm:text-[10.5px] font-semibold tabular-nums pt-0.5"
          style={{ color: percent > 0 ? 'var(--accent)' : 'var(--text-muted)' }}
        >
          {percent > 0 ? `${percent}%` : `${chapter.items.length} ${dhikrCountLabel}`}
        </div>
      ) : (
        <div className="mt-auto w-full space-y-1 pt-1 shrink-0">
          <div
            className={`${
              isFourCol ? 'hidden sm:flex' : isTwoCol ? 'flex' : 'hidden sm:flex'
            } items-center justify-between text-[10px] tabular-nums`}
            style={{ color: 'var(--text-muted)' }}
          >
            <span>
              {chapter.items.length} {dhikrCountLabel}
            </span>
            <span style={{ color: percent > 0 ? (isHeritage ? 'var(--accent-gold)' : 'var(--accent)') : 'var(--text-muted)' }}>
              {percent}%
            </span>
          </div>
          <div
            className="h-1 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${percent}%`,
                background: isHeritage
                  ? 'var(--accent-gold)'
                  : 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
});
ChapterGridCard.displayName = 'ChapterGridCard';

interface ChapterGridProps {
  t: Translations;
  language: LanguageCode;
  layoutMode?: ChapterLayoutMode;
  chapters: Chapter[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  activeFilter: ChapterFilter;
  onFilterChange: (f: ChapterFilter) => void;
  favoriteChapterIds: number[];
  onToggleFavoriteChapter: (id: number) => void;
  onSelectChapter: (chapter: Chapter) => void;
  onTapDhikr?: (chapterId: number, dhikrId: number, targetCount: number) => void;
  onChangeLayoutMode?: (mode: ChapterLayoutMode) => void;
  progress: DailyProgressMap;
  isCompleteDataset: boolean;
}

export const ChapterGrid: React.FC<ChapterGridProps> = ({
  t,
  language,
  layoutMode = 'grid-4',
  chapters,
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange,
  favoriteChapterIds,
  onToggleFavoriteChapter,
  onSelectChapter,
  onTapDhikr,
  onChangeLayoutMode,
  progress,
  isCompleteDataset,
}) => {
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [peekChapterId, setPeekChapterId] = useState<number | null>(null);
  const [isSavedMediaOpen, setIsSavedMediaOpen] = useState(false);
  const [savedMediaCount, setSavedMediaCount] = useState(0);
  const [layoutToast, setLayoutToast] = useState<{ mode: ChapterLayoutMode; key: number } | null>(null);
  const [longPressRing, setLongPressRing] = useState<{
    x: number;
    y: number;
    armed: boolean;
    key: number;
  } | null>(null);

  const searchBoxRef = useRef<HTMLDivElement>(null);
  const chaptersListRef = useRef<HTMLDivElement>(null);
  const layoutModeRef = useRef<ChapterLayoutMode>(layoutMode);
  const layoutToastTimerRef = useRef<number | null>(null);
  const layoutToastKeyRef = useRef(0);
  const pinchRef = useRef<{ startDist: number; handled: boolean } | null>(null);
  const pressRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    chapterId: number;
    active: boolean;
  } | null>(null);
  const showRingTimerRef = useRef<number | null>(null);
  const triggerPeekTimerRef = useRef<number | null>(null);
  const armedClearTimerRef = useRef<number | null>(null);
  const ringKeyRef = useRef(0);
  const suppressClickRef = useRef(false);

  const isElevatedSearch = isSearchFocused || searchQuery.trim().length > 0;
  const audio = useDhikrAudio();
  const audioLabels = useMemo(() => getAudioUiLabels(language), [language]);
  const isPlayingAll = audio.allChaptersMode && Boolean(audio.activeTrack);
  const hasDockVisible = Boolean(audio.activeTrack || audio.errorMessage);

  const clearLongPressTimers = useCallback((hideRing = true) => {
    if (showRingTimerRef.current !== null) {
      window.clearTimeout(showRingTimerRef.current);
      showRingTimerRef.current = null;
    }
    if (triggerPeekTimerRef.current !== null) {
      window.clearTimeout(triggerPeekTimerRef.current);
      triggerPeekTimerRef.current = null;
    }
    if (hideRing) {
      setLongPressRing(null);
    }
  }, []);

  const cancelChapterPress = useCallback(() => {
    pressRef.current = null;
    clearLongPressTimers(true);
  }, [clearLongPressTimers]);

  const handleChapterPressStart = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, chapterId: number) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const target = e.target as HTMLElement;
      if (target.closest('button')) return;

      clearLongPressTimers(true);
      suppressClickRef.current = false;

      const startX = e.clientX;
      const startY = e.clientY;
      pressRef.current = {
        pointerId: e.pointerId,
        startX,
        startY,
        chapterId,
        active: true,
      };

      const ringX = Math.max(40, Math.min(window.innerWidth - 40, startX));
      const ringY = Math.max(44, startY - 68);
      const key = ++ringKeyRef.current;

      showRingTimerRef.current = window.setTimeout(() => {
        showRingTimerRef.current = null;
        if (!pressRef.current || !pressRef.current.active) return;
        setLongPressRing({ x: ringX, y: ringY, armed: false, key });
      }, CHAPTER_LONG_PRESS_DELAY_MS);

      triggerPeekTimerRef.current = window.setTimeout(() => {
        triggerPeekTimerRef.current = null;
        const current = pressRef.current;
        if (!current || !current.active) return;
        current.active = false;
        suppressClickRef.current = true;

        setLongPressRing({ x: ringX, y: ringY, armed: true, key });
        if (armedClearTimerRef.current !== null) {
          window.clearTimeout(armedClearTimerRef.current);
        }
        armedClearTimerRef.current = window.setTimeout(() => {
          armedClearTimerRef.current = null;
          setLongPressRing(null);
        }, 320);

        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(18);
        }

        setPeekChapterId(current.chapterId);
      }, CHAPTER_LONG_PRESS_TOTAL_MS);
    },
    [clearLongPressTimers]
  );

  const handleChapterPressMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const p = pressRef.current;
      if (!p || !p.active || p.pointerId !== e.pointerId) return;
      if (
        Math.hypot(e.clientX - p.startX, e.clientY - p.startY) >
        CHAPTER_SCROLL_CANCEL_PX
      ) {
        cancelChapterPress();
      }
    },
    [cancelChapterPress]
  );

  const handleChapterPressEnd = useCallback(() => {
    if (pressRef.current?.active) {
      pressRef.current = null;
      clearLongPressTimers(true);
    }
    if (suppressClickRef.current) {
      window.setTimeout(() => {
        suppressClickRef.current = false;
      }, 220);
    }
  }, [clearLongPressTimers]);

  const shouldSuppressClick = useCallback(() => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    layoutModeRef.current = layoutMode;
  }, [layoutMode]);

  useEffect(() => {
    let active = true;
    const syncCount = async () => {
      const n = await countSavedMedia();
      if (active) setSavedMediaCount(n);
    };
    void syncCount();
    const onChanged = () => {
      void syncCount();
    };
    window.addEventListener(SAVED_MEDIA_CHANGED_EVENT, onChanged);
    return () => {
      active = false;
      window.removeEventListener(SAVED_MEDIA_CHANGED_EVENT, onChanged);
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      if (pressRef.current?.active) {
        cancelChapterPress();
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    return () => {
      window.removeEventListener('scroll', onScroll, { capture: true });
      clearLongPressTimers(false);
      if (armedClearTimerRef.current !== null) {
        window.clearTimeout(armedClearTimerRef.current);
        armedClearTimerRef.current = null;
      }
      if (layoutToastTimerRef.current !== null) {
        window.clearTimeout(layoutToastTimerRef.current);
        layoutToastTimerRef.current = null;
      }
    };
  }, [cancelChapterPress, clearLongPressTimers]);

  // Two-finger pinch-to-switch-layout (spread: grid-4 -> grid-2 -> list; pinch: reverse)
  useEffect(() => {
    const el = chaptersListRef.current;
    if (!el || !onChangeLayoutMode) return;

    const triggerLayoutStep = (direction: 1 | -1) => {
      const currentIdx = Math.max(0, LAYOUT_ORDER.indexOf(layoutModeRef.current));
      const nextIdx = Math.max(0, Math.min(LAYOUT_ORDER.length - 1, currentIdx + direction));
      if (nextIdx === currentIdx) return;

      const nextMode = LAYOUT_ORDER[nextIdx];
      layoutModeRef.current = nextMode;
      onChangeLayoutMode(nextMode);

      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(14);
      }

      const key = ++layoutToastKeyRef.current;
      setLayoutToast({ mode: nextMode, key });
      if (layoutToastTimerRef.current !== null) {
        window.clearTimeout(layoutToastTimerRef.current);
      }
      layoutToastTimerRef.current = window.setTimeout(() => {
        layoutToastTimerRef.current = null;
        setLayoutToast(null);
      }, LAYOUT_TOAST_DURATION_MS);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (peekChapterId !== null || isSearchFocused) return;
      if (e.touches.length >= 2) {
        cancelChapterPress();
        pinchRef.current = {
          startDist: Math.max(1, getTouchDistance(e.touches[0], e.touches[1])),
          handled: false,
        };
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (peekChapterId !== null || isSearchFocused) return;
      if (e.touches.length !== 2) return;

      cancelChapterPress();
      e.preventDefault();

      const currentDist = getTouchDistance(e.touches[0], e.touches[1]);
      if (!pinchRef.current) {
        pinchRef.current = {
          startDist: Math.max(1, currentDist),
          handled: false,
        };
        return;
      }

      if (pinchRef.current.handled) return;

      const delta = currentDist - pinchRef.current.startDist;
      const ratio = currentDist / pinchRef.current.startDist;

      if (ratio >= PINCH_SPREAD_RATIO || delta >= PINCH_MIN_DELTA_PX) {
        pinchRef.current.handled = true;
        triggerLayoutStep(1);
      } else if (ratio <= PINCH_CLOSE_RATIO || delta <= -PINCH_MIN_DELTA_PX) {
        pinchRef.current.handled = true;
        triggerLayoutStep(-1);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchRef.current = null;
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [onChangeLayoutMode, peekChapterId, isSearchFocused, cancelChapterPress]);

  const handleTogglePlayAllChapters = useCallback(() => {
    if (isPlayingAll) {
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
    void dhikrAudioPlayer.playAllChaptersSequentially(chapters, language, 0);
  }, [isPlayingAll, audio.status, chapters, language]);

  const filters: { id: ChapterFilter; label: string }[] = [
    { id: 'all', label: t.allChapters },
    { id: 'morning-evening', label: t.filterMorningEvening },
    { id: 'prayer', label: t.filterPrayer },
    { id: 'daily-life', label: t.filterDailyLife },
    { id: 'protection', label: t.filterProtection },
  ];

  const expandedQueryTokens = useMemo(() => expandSearchQuery(searchQuery), [searchQuery]);

  const filteredChapters = useMemo(() => {
    return chapters.filter((ch) => {
      if (activeFilter !== 'all' && ch.categoryGroup !== activeFilter) {
        return false;
      }
      if (expandedQueryTokens.length === 0) return true;

      const titleStem = stemArabicText(ch.title);
      const titleTranslated = getTranslatedChapterTitle(ch.title, language).toLowerCase();
      const rawTitle = ch.title.toLowerCase();

      const matchesTitle = expandedQueryTokens.some(
        (tok) =>
          titleStem.includes(tok) ||
          rawTitle.includes(tok) ||
          titleTranslated.includes(tok)
      );
      if (matchesTitle) return true;

      // Check inside dhikr items text
      return ch.items.some((item) => {
        const itemStem = stemArabicText(item.text);
        const itemRaw = item.text.toLowerCase();
        return expandedQueryTokens.some((tok) => itemStem.includes(tok) || itemRaw.includes(tok));
      });
    });
  }, [chapters, activeFilter, expandedQueryTokens, language]);

  // Instant semantic autocomplete suggestions dropdown
  const autocompleteSuggestions = useMemo(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) return [];
    const suggestions: { title: string; chapter: Chapter; matchType: 'title' | 'dhikr' }[] = [];

    for (const ch of chapters) {
      const displayTitle = getTranslatedChapterTitle(ch.title, language);
      const titleStem = stemArabicText(ch.title);
      const isTitleMatch = expandedQueryTokens.some(
        (tok) => titleStem.includes(tok) || displayTitle.toLowerCase().includes(tok)
      );

      if (isTitleMatch) {
        suggestions.push({ title: displayTitle, chapter: ch, matchType: 'title' });
        if (suggestions.length >= 5) break;
        continue;
      }

      // Check items
      const matchedItem = ch.items.find((item) => {
        const s = stemArabicText(item.text);
        return expandedQueryTokens.some((tok) => s.includes(tok));
      });

      if (matchedItem) {
        suggestions.push({ title: `${displayTitle} — (${matchedItem.text.slice(0, 38)}...)`, chapter: ch, matchType: 'dhikr' });
        if (suggestions.length >= 5) break;
      }
    }

    return suggestions;
  }, [chapters, searchQuery, expandedQueryTokens, language]);

  const getChapterCompletion = (ch: Chapter) => {
    if (ch.items.length === 0) return { done: 0, total: 0, percent: 0 };
    let done = 0;
    for (const item of ch.items) {
      const current = progress.counts[`${ch.id}:${item.id}`] || 0;
      if (current >= item.count) done++;
    }
    return {
      done,
      total: ch.items.length,
      percent: Math.round((done / ch.items.length) * 100),
    };
  };

  return (
    <div className={`space-y-6 ${hasDockVisible ? 'pb-28 sm:pb-20' : 'pb-8'}`}>
      {/* Smart Search & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Keyboard-Safe Sticky Semantic Search Input with Autocomplete Suggestions Dropdown */}
        <div
          ref={searchBoxRef}
          className={`flex-1 max-w-xl scroll-mt-16 transition-all duration-200 ${
            isElevatedSearch
              ? 'sticky top-2 z-40 glass-strong rounded-2xl p-2 -m-2 shadow-2xl border'
              : 'relative z-20'
          }`}
          style={{
            borderColor: isElevatedSearch ? 'var(--border-luminous)' : 'transparent',
          }}
        >
          <div className="relative">
            <Search
              className="w-4 h-4 absolute top-4 start-4 pointer-events-none z-10"
              style={{ color: isElevatedSearch ? 'var(--accent)' : 'var(--text-muted)' }}
            />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => {
                setIsSearchFocused(true);
                window.setTimeout(() => {
                  searchBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 90);
              }}
              onBlur={() => {
                window.setTimeout(() => setIsSearchFocused(false), 120);
              }}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full h-12 ps-11 pe-10 rounded-2xl border text-sm transition-colors focus:outline-none focus:ring-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: isElevatedSearch ? 'var(--accent)' : 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onSearchChange('')}
                className="absolute top-2.5 end-2 w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer z-10"
                style={{ color: 'var(--text-muted)' }}
                aria-label={t.clearSearch}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Autocomplete Suggestions Dropdown anchored directly above virtual keyboard */}
          {searchQuery.trim().length >= 2 && autocompleteSuggestions.length > 0 && (
            <div
              className="mt-2 glass-strong rounded-2xl px-2 pt-2 pb-6 shadow-2xl border max-h-[35dvh] overflow-y-auto overscroll-contain space-y-1 scroll-bottom-mist"
              style={{ borderColor: 'var(--border-luminous)' }}
            >
              <div className="px-3 py-1 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                {t.smartSuggestionsTitle}
              </div>
              {autocompleteSuggestions.map((sug, idx) => (
                <button
                  key={`${sug.chapter.id}-${idx}`}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onSelectChapter(sug.chapter);
                    onSearchChange('');
                    setIsSearchFocused(false);
                  }}
                  className="w-full min-h-[44px] text-start px-3 py-2 rounded-xl text-xs sm:text-sm font-medium leading-relaxed cursor-pointer flex items-center justify-between gap-2 group hover-surface"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span className="whitespace-normal break-words leading-snug min-w-0 flex-1" dir={isRtlLanguage(language) ? 'rtl' : 'ltr'}>
                    {sug.title}
                  </span>
                  <span
                    className="text-[10px] shrink-0 opacity-80"
                    style={{ color: 'var(--accent)' }}
                  >
                    {sug.matchType === 'title' ? t.suggestionChapterBadge : t.suggestionDhikrBadge}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category Segmented Filter Tabs with Sliding Glow */}
        <LayoutGroup id="chapter-filters">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
            {filters.map((f) => {
              const active = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => onFilterChange(f.id)}
                  className="relative overflow-hidden min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-colors duration-200 cursor-pointer inline-flex items-center"
                  style={{
                    backgroundColor: active ? 'transparent' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="chapterFilterGlow"
                      transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                      className="absolute inset-0 rounded-xl pointer-events-none"
                      style={{
                        backgroundColor: 'var(--accent)',
                        boxShadow:
                          '0 0 18px 1px rgba(var(--accent-rgb), 0.45), 0 0 8px rgba(var(--accent-gold-rgb), 0.35)',
                      }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{f.label}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>
      </div>

      {/* Compact Single-Row Chapter Count & Play All */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 min-w-0">
          <span className="tabular-nums font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {filteredChapters.length} {t.chaptersCountLabel}
          </span>
          {!isCompleteDataset && (
            <span className="text-[11px] whitespace-normal" style={{ color: 'var(--text-muted)' }}>
              · {t.dataSyncOffline}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsSavedMediaOpen(true)}
            aria-label="المقاطع والصور المحفوظة"
            title="المقاطع والصور المحفوظة"
            className="h-8 px-2.5 sm:px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all active:scale-95 whitespace-nowrap shrink-0"
            style={{
              backgroundColor:
                savedMediaCount > 0
                  ? 'rgba(var(--accent-gold-rgb), 0.14)'
                  : 'var(--bg-surface)',
              borderColor:
                savedMediaCount > 0
                  ? 'rgba(var(--accent-gold-rgb), 0.38)'
                  : 'var(--border-subtle)',
              color:
                savedMediaCount > 0 ? 'var(--accent-gold)' : 'var(--text-secondary)',
            }}
          >
            <FolderCheck className="w-3.5 h-3.5 shrink-0" />
            <span>المحفوظات</span>
            {savedMediaCount > 0 && (
              <span
                className="min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold tabular-nums inline-flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent-gold)',
                  color: '#141008',
                }}
              >
                {savedMediaCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={handleTogglePlayAllChapters}
            disabled={chapters.length === 0}
            aria-label={
              isPlayingAll && audio.status === 'playing'
                ? audioLabels.pauseAllChapters
                : audioLabels.playAllChapters
            }
            title={
              isPlayingAll && audio.status === 'playing'
                ? audioLabels.pauseAllChapters
                : audioLabels.playAllChapters
            }
            className="h-8 px-3 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 transition-all active:scale-95 whitespace-nowrap shrink-0"
            style={{
              backgroundColor: isPlayingAll
                ? 'var(--accent)'
                : 'rgba(var(--accent-rgb), 0.12)',
              borderColor: isPlayingAll
                ? 'var(--accent)'
                : 'rgba(var(--accent-rgb), 0.32)',
              color: isPlayingAll ? 'var(--accent-contrast)' : 'var(--accent)',
            }}
          >
            {isPlayingAll && audio.status === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : isPlayingAll && audio.status === 'playing' ? (
              <Pause className="w-3.5 h-3.5 fill-current shrink-0" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
            )}
            <span className="sm:hidden">
              {isPlayingAll && audio.status === 'playing'
                ? audioLabels.pause
                : audioLabels.playAllShort}
            </span>
            <span className="hidden sm:inline">
              {isPlayingAll && audio.status === 'playing'
                ? audioLabels.pauseAllChapters
                : audioLabels.playAllChapters}
            </span>
          </button>
        </div>
      </div>

      {/* Empty Search State or Chapters Grid / List (pinch anywhere to switch layout) */}
      <div ref={chaptersListRef}>
        {filteredChapters.length === 0 ? (
          <div className="glass-panel rounded-3xl p-10 text-center space-y-4">
            <p className="text-base font-medium" style={{ color: 'var(--text-secondary)' }}>
              {t.noSearchResults}
            </p>
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                onFilterChange('all');
              }}
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              {t.clearSearch}
            </button>
          </div>
        ) : layoutMode === 'list' ? (
          /* Mode 3: Sleek Vertical List */
          <div className="flex flex-col gap-2.5">
            {filteredChapters.map((chapter) => {
              const isFav = favoriteChapterIds.includes(chapter.id);
              const stat = getChapterCompletion(chapter);
              const isDone = stat.percent === 100 && stat.total > 0;
              const displayTitle = getTranslatedChapterTitle(chapter.title, language);

              return (
                <ChapterListRow
                  key={chapter.id}
                  chapter={chapter}
                  displayTitle={displayTitle}
                  isRtl={isRtlLanguage(language)}
                  percent={stat.percent}
                  isFav={isFav}
                  isDone={isDone}
                  dhikrCountLabel={t.dhikrCountLabel}
                  completedLabel={t.completedLabel}
                  addToFavoritesLabel={t.addToFavorites}
                  removeFromFavoritesLabel={t.removeFromFavorites}
                  onSelectChapter={onSelectChapter}
                  onToggleFavoriteChapter={onToggleFavoriteChapter}
                  onPressStart={handleChapterPressStart}
                  onPressMove={handleChapterPressMove}
                  onPressEnd={handleChapterPressEnd}
                  shouldSuppressClick={shouldSuppressClick}
                />
              );
            })}
          </div>
        ) : (
          /* Mode 1 (grid-4) or Mode 2 (grid-2) */
          <div
            className={
              layoutMode === 'grid-2'
                ? 'grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4'
                : 'grid gap-1.5 sm:gap-3 lg:gap-4'
            }
            style={
              layoutMode !== 'grid-2'
                ? { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }
                : undefined
            }
          >
            {filteredChapters.map((chapter) => {
              const isFav = favoriteChapterIds.includes(chapter.id);
              const stat = getChapterCompletion(chapter);
              const isDone = stat.percent === 100 && stat.total > 0;
              const displayTitle = getTranslatedChapterTitle(chapter.title, language);

              return (
                <ChapterGridCard
                  key={chapter.id}
                  chapter={chapter}
                  displayTitle={displayTitle}
                  isRtl={isRtlLanguage(language)}
                  layoutMode={layoutMode}
                  percent={stat.percent}
                  isFav={isFav}
                  isDone={isDone}
                  dhikrCountLabel={t.dhikrCountLabel}
                  completedLabel={t.completedLabel}
                  addToFavoritesLabel={t.addToFavorites}
                  removeFromFavoritesLabel={t.removeFromFavorites}
                  onSelectChapter={onSelectChapter}
                  onToggleFavoriteChapter={onToggleFavoriteChapter}
                  onPressStart={handleChapterPressStart}
                  onPressMove={handleChapterPressMove}
                  onPressEnd={handleChapterPressEnd}
                  shouldSuppressClick={shouldSuppressClick}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Transient Layout Mode Toast Badge on Pinch */}
      <AnimatePresence>
        {layoutToast && (
          <motion.div
            key={layoutToast.key}
            initial={{ opacity: 0, y: -12, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.94 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            dir={isRtlLanguage(language) ? 'rtl' : 'ltr'}
            className="fixed top-[calc(env(safe-area-inset-top,0px)+68px)] left-1/2 -translate-x-1/2 z-50 pointer-events-none"
            role="status"
            aria-live="polite"
          >
            <div
              className="px-4 py-2 rounded-full border shadow-2xl flex items-center gap-2 text-xs font-bold whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface-strong)',
                borderColor: 'var(--border-luminous)',
                color: 'var(--text-primary)',
                boxShadow:
                  '0 14px 32px -10px rgba(0, 0, 0, 0.58), 0 0 18px -6px rgba(var(--accent-rgb), 0.35)',
              }}
            >
              <span style={{ color: 'var(--accent)' }}>
                {layoutToast.mode === 'list' ? (
                  <List className="w-4 h-4" />
                ) : (
                  <LayoutGrid className="w-4 h-4" />
                )}
              </span>
              <span>
                {(LAYOUT_TOAST_LABELS[language] || LAYOUT_TOAST_LABELS.ar)[layoutToast.mode]}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Golden 0.7s Long-Press Filling Ring positioned above the touch point */}
      {longPressRing && (
        <div
          key={longPressRing.key}
          className={`fixed z-50 pointer-events-none ${
            longPressRing.armed ? 'cinema-longpress-armed' : ''
          }`}
          style={{
            left: longPressRing.x,
            top: longPressRing.y,
            width: 64,
            height: 64,
            transform: 'translate(-50%, -50%)',
          }}
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 64 64"
            className="w-full h-full -rotate-90 drop-shadow-[0_0_12px_rgba(251,191,36,0.55)]"
          >
            <circle
              cx="32"
              cy="32"
              r="26"
              fill={
                longPressRing.armed
                  ? 'rgba(var(--accent-gold-rgb), 0.24)'
                  : 'rgba(var(--accent-gold-rgb), 0.08)'
              }
              stroke="rgba(255, 255, 255, 0.22)"
              strokeWidth="3"
            />
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke={longPressRing.armed ? '#FFFFFF' : 'var(--accent-gold)'}
              strokeWidth={longPressRing.armed ? '4' : '3.5'}
              strokeLinecap="round"
              className={longPressRing.armed ? '' : 'cinema-longpress-progress'}
              style={
                longPressRing.armed
                  ? { strokeDasharray: 163.36, strokeDashoffset: 0 }
                  : undefined
              }
            />
          </svg>
        </div>
      )}

      {/* Blurred Quick-Peek Modal for Dhikr, Source, Tap-to-Count & Cross-Chapter Swiping */}
      {peekChapterId !== null && (
        <Suspense fallback={null}>
          <ChapterPeekModal
            isOpen={true}
            chapters={filteredChapters.length > 0 ? filteredChapters : chapters}
            initialChapterId={peekChapterId}
            language={language}
            progress={progress}
            favoriteChapterIds={favoriteChapterIds}
            onToggleFavoriteChapter={onToggleFavoriteChapter}
            onTapDhikr={onTapDhikr}
            onOpenChapter={onSelectChapter}
            onClose={() => setPeekChapterId(null)}
          />
        </Suspense>
      )}

      {/* Standalone Saved Videos & Images Offline Library Modal */}
      {isSavedMediaOpen && (
        <Suspense fallback={null}>
          <SavedMediaLibraryModal
            isOpen={true}
            language={language}
            onClose={() => setIsSavedMediaOpen(false)}
          />
        </Suspense>
      )}
    </div>
  );
};
