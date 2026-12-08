import React, { useMemo } from 'react';
import { CheckCircle2, Heart, Search, X } from 'lucide-react';
import type { Chapter, ChapterFilter, DailyProgressMap, LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
import { expandSearchQuery, stemArabicText } from '../utils/arabicStemmer';
import { ChapterIcon } from './ChapterIcon';
import { ShapeRippleIcon } from './ShapeRippleIcon';

interface ChapterGridProps {
  t: Translations;
  language: LanguageCode;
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
    <div className="space-y-6">
      {/* Smart Search & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Semantic Search Input with Autocomplete Suggestions Dropdown */}
        <div className="relative flex-1 max-w-xl">
          <Search
            className="w-4 h-4 absolute top-4 start-4 pointer-events-none z-10"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full h-12 ps-11 pe-10 rounded-2xl border text-sm transition-colors focus:outline-none focus:ring-2"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute top-2.5 end-2 w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer z-10"
              style={{ color: 'var(--text-muted)' }}
              aria-label={t.clearSearch}
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Autocomplete Suggestions Dropdown */}
          {searchQuery.trim().length >= 2 && autocompleteSuggestions.length > 0 && (
            <div
              className="absolute top-14 inset-x-0 z-50 glass-strong rounded-2xl p-2 shadow-2xl border overflow-hidden space-y-1"
              style={{ borderColor: 'var(--border-luminous)' }}
            >
              <div className="px-3 py-1.5 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                {language === 'ar' ? 'اقتراحات الأبواب والأذكار' : 'Smart Suggestions'}
              </div>
              {autocompleteSuggestions.map((sug, idx) => (
                <button
                  key={`${sug.chapter.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    onSelectChapter(sug.chapter);
                    onSearchChange('');
                  }}
                  className="w-full text-start px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer flex items-center justify-between gap-3 group hover:bg-white/10"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <span className="truncate" dir={language === 'ar' ? 'rtl' : 'ltr'}>
                    {sug.title}
                  </span>
                  <span
                    className="text-[10px] shrink-0 opacity-75"
                    style={{ color: 'var(--accent)' }}
                  >
                    {sug.matchType === 'title' ? (language === 'ar' ? 'باب' : 'Chapter') : (language === 'ar' ? 'ذكر' : 'Dhikr')}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Category Segmented Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
          {filters.map((f) => {
            const active = activeFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => onFilterChange(f.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 border transition-all duration-200 cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--accent)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Subtle Dataset Info Line */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 text-xs"
        style={{ color: 'var(--text-muted)' }}
      >
        <div className="flex items-center gap-2">
          <span className="tabular-nums font-medium" style={{ color: 'var(--text-secondary)' }}>
            {filteredChapters.length} {t.chaptersCountLabel}
          </span>
          <span aria-hidden="true">·</span>
          <span>{isCompleteDataset ? t.dataSyncComplete : t.dataSyncOffline}</span>
        </div>
        {!isCompleteDataset && <span>{t.offlineBanner}</span>}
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
            className="px-5 py-2.5 rounded-xl text-sm font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--accent-contrast)',
            }}
          >
            {t.clearSearch}
          </button>
        </div>
      ) : (
        /* Compact 4-Column Responsive Grid of 132 Chapters */
        <div
          className="grid grid-cols-4 gap-2 sm:gap-3.5 lg:gap-4"
          style={{ contentVisibility: 'auto' }}
        >
          {filteredChapters.map((chapter) => {
            const isFav = favoriteChapterIds.includes(chapter.id);
            const stat = getChapterCompletion(chapter);
            const isDone = stat.percent === 100 && stat.total > 0;
            const displayTitle = getTranslatedChapterTitle(chapter.title, language);

            return (
              <div
                key={chapter.id}
                onClick={() => onSelectChapter(chapter)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectChapter(chapter);
                  }
                }}
                className="h-full glass-card rounded-xl sm:rounded-2xl p-1.5 sm:p-3 lg:p-3.5 flex flex-col items-center justify-start gap-1.5 relative group hover:-translate-y-0.5 cursor-pointer overflow-hidden focus-visible:outline-none focus-visible:ring-2"
              >
                {/* Fixed-height Top corner actions: Number + Favorite Toggle */}
                <div className="h-6 sm:h-7 flex items-center justify-between gap-1 w-full shrink-0">
                  <span
                    className="text-[10px] sm:text-xs font-medium tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {String(chapter.id).padStart(2, '0')}
                  </span>

                  <div className="flex items-center gap-0.5">
                    {isDone && (
                      <span
                        className="w-5 h-5 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center"
                        style={{ color: 'var(--accent)' }}
                        title={t.completedLabel}
                      >
                        <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavoriteChapter(chapter.id);
                      }}
                      className="relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer"
                      style={{
                        color: isFav ? 'var(--accent-gold)' : 'var(--text-muted)',
                      }}
                      aria-label={isFav ? t.removeFromFavorites : t.addToFavorites}
                    >
                      <ShapeRippleIcon
                        kind="heart"
                        active={isFav}
                        className="w-3 h-3 sm:w-3.5 sm:h-3.5"
                      />
                    </button>
                  </div>
                </div>

                {/* Fixed-position Custom Duotone SVG Icon */}
                <div
                  className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl sm:rounded-2xl flex items-center justify-center border shrink-0 transition-transform duration-200 group-hover:scale-105"
                  style={{
                    backgroundColor: 'rgba(var(--accent-rgb), 0.1)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  <ChapterIcon title={chapter.title} className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>

                {/* Full Chapter Title expanding naturally downward without truncation */}
                <div className="flex-1 w-full flex items-start justify-center text-center pt-0.5">
                  <h3
                    className="text-[10px] sm:text-[11px] lg:text-xs font-semibold leading-tight w-full break-words"
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {displayTitle}
                  </h3>
                </div>

                {/* Always-visible thin bottom reading progress bar */}
                <div className="mt-auto w-full space-y-1 pt-1 shrink-0">
                  <div
                    className="hidden sm:flex items-center justify-between text-[10px] tabular-nums"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    <span>
                      {chapter.items.length} {t.dhikrCountLabel}
                    </span>
                    <span style={{ color: stat.percent > 0 ? 'var(--accent)' : 'var(--text-muted)' }}>
                      {stat.percent}%
                    </span>
                  </div>
                  <div
                    className="h-1 w-full rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--border-subtle)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${stat.percent}%`,
                        background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                      }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
