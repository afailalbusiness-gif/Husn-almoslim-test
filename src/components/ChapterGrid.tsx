import React, { useCallback, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Pause, Play, Search, X } from 'lucide-react';
import { LayoutGroup, motion } from 'motion/react';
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
import { useUiStyle } from '../contexts/UiStyleContext';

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
}) => {
  const uiStyle = useUiStyle();
  const isIos = uiStyle === 'ios-glass';
  const isHeritage = uiStyle === 'islamic-heritage';

  return (
    <div
      onClick={() => onSelectChapter(chapter)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectChapter(chapter);
        }
      }}
      className={`glass-card px-3.5 py-3 flex items-center gap-3 group hover:-translate-y-0.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${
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
      onClick={() => onSelectChapter(chapter)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectChapter(chapter);
        }
      }}
      className={`h-full glass-card flex flex-col items-center justify-start relative group hover:-translate-y-0.5 cursor-pointer overflow-hidden focus-visible:outline-none focus-visible:ring-2 ${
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
  progress,
  isCompleteDataset,
}) => {
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const isElevatedSearch = isSearchFocused || searchQuery.trim().length > 0;
  const audio = useDhikrAudio();
  const audioLabels = useMemo(() => getAudioUiLabels(language), [language]);
  const isPlayingAll = audio.allChaptersMode && Boolean(audio.activeTrack);
  const hasDockVisible = Boolean(audio.activeTrack || audio.errorMessage);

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
              className="mt-2 glass-strong rounded-2xl p-2 shadow-2xl border max-h-[35dvh] overflow-y-auto overscroll-contain space-y-1"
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
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="tabular-nums font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {filteredChapters.length} {t.chaptersCountLabel}
          </span>
          {!isCompleteDataset && (
            <span className="truncate text-[11px]" style={{ color: 'var(--text-muted)' }}>
              · {t.dataSyncOffline}
            </span>
          )}
        </div>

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

      {/* Empty Search State */}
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
        <div
          className="flex flex-col gap-2.5"
          style={{ contentVisibility: 'auto' }}
        >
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
          style={{
            contentVisibility: 'auto',
            ...(layoutMode !== 'grid-2'
              ? { gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }
              : {}),
          }}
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
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
