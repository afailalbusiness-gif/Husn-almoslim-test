import React from 'react';
import { BookOpen, Heart, Trash2 } from 'lucide-react';
import { isRtlLanguage, type Chapter, type DhikrItem, type LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
import { getDhikrMeaning } from '../data/dhikrMeanings';
import { ChapterIcon } from './ChapterIcon';
import { ShapeRippleIcon } from './ShapeRippleIcon';

interface FavoritesViewProps {
  t: Translations;
  language: LanguageCode;
  chapters: Chapter[];
  favoriteChapterIds: number[];
  favoriteDhikrKeys: string[];
  onSelectChapter: (chapter: Chapter) => void;
  onToggleFavoriteChapter: (id: number) => void;
  onToggleFavoriteDhikr: (key: string) => void;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  t,
  language,
  chapters,
  favoriteChapterIds,
  favoriteDhikrKeys,
  onSelectChapter,
  onToggleFavoriteChapter,
  onToggleFavoriteDhikr,
}) => {
  const savedChapters = chapters.filter((ch) => favoriteChapterIds.includes(ch.id));

  const savedAdhkar: { key: string; chapter: Chapter; item: DhikrItem }[] = [];
  for (const key of favoriteDhikrKeys) {
    const [chIdStr, itemIdStr] = key.split(':');
    const ch = chapters.find((c) => c.id === Number(chIdStr));
    const item = ch?.items.find((i) => i.id === Number(itemIdStr));
    if (ch && item) {
      savedAdhkar.push({ key, chapter: ch, item });
    }
  }

  if (savedChapters.length === 0 && savedAdhkar.length === 0) {
    return (
      <div className="glass-panel rounded-3xl p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-4">
        <div
          className="w-16 h-16 rounded-2xl mx-auto flex items-center justify-center border"
          style={{
            backgroundColor: 'rgba(var(--accent-gold-rgb), 0.12)',
            borderColor: 'rgba(var(--accent-gold-rgb), 0.25)',
            color: 'var(--accent-gold)',
          }}
        >
          <Heart className="w-7 h-7" />
        </div>
        <h2 className="text-[clamp(1.1rem,3.8vw,1.35rem)] font-bold" style={{ color: 'var(--text-primary)' }}>
          {t.favoritesEmptyTitle}
        </h2>
        <p className="text-sm leading-relaxed max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
          {t.favoritesEmptySubtitle}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {savedChapters.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-[clamp(1.05rem,3.6vw,1.25rem)] font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.favoriteChaptersTitle} ·{' '}
            <span className="tabular-nums text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
              {savedChapters.length}
            </span>
          </h2>
          <div className="space-y-3 w-full">
            {savedChapters.map((chapter) => (
              <div
                key={chapter.id}
                className="w-full glass-card rounded-2xl p-4 sm:p-4.5 flex items-center justify-between gap-3 border transition-colors hover:border-[var(--accent)]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => onSelectChapter(chapter)}
                  className="min-h-[44px] flex items-center gap-3.5 min-w-0 flex-1 text-start cursor-pointer group"
                >
                  <div
                    className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center border shrink-0 transition-transform group-hover:scale-105"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.1)',
                      borderColor: 'var(--border-luminous)',
                    }}
                  >
                    <ChapterIcon title={chapter.title} className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                  <div className="min-w-0 flex-1 flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3">
                    <h3
                      className="text-sm sm:text-base font-semibold leading-relaxed flex-1 text-start"
                      dir={isRtlLanguage(language) ? 'rtl' : 'ltr'}
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {getTranslatedChapterTitle(chapter.title, language)}
                    </h3>
                    <div
                      className="inline-flex items-center gap-1.5 text-xs tabular-nums shrink-0 whitespace-nowrap self-start sm:self-center px-2.5 py-0.5 rounded-lg border"
                      style={{
                        backgroundColor: 'rgba(var(--accent-rgb), 0.06)',
                        borderColor: 'rgba(var(--accent-rgb), 0.15)',
                        color: 'var(--text-secondary)',
                      }}
                    >
                      <span className="font-bold" style={{ color: 'var(--accent)' }}>
                        {String(chapter.id).padStart(2, '0')}
                      </span>
                      <span>·</span>
                      <span>
                        {chapter.items.length} {t.dhikrCountLabel}
                      </span>
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavoriteChapter(chapter.id)}
                  className="relative min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95"
                  style={{ color: 'var(--accent-gold)' }}
                  aria-label={t.removeFromFavorites}
                >
                  <ShapeRippleIcon kind="heart" active className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {savedAdhkar.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-[clamp(1.05rem,3.6vw,1.25rem)] font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.favoriteAdhkarTitle} ·{' '}
            <span className="tabular-nums text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
              {savedAdhkar.length}
            </span>
          </h2>
          <div className="space-y-4">
            {savedAdhkar.map(({ key, chapter, item }) => {
              const meaning = getDhikrMeaning(item.text, language);
              return (
                <article key={key} className="glass-panel rounded-3xl p-5 sm:p-7 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectChapter(chapter)}
                      className="min-h-[44px] inline-flex items-center gap-2 text-xs font-medium cursor-pointer hover:underline text-start"
                      style={{ color: 'var(--accent)' }}
                    >
                      <BookOpen className="w-3.5 h-3.5 shrink-0" />
                      <span dir={isRtlLanguage(language) ? 'rtl' : 'ltr'}>
                        {getTranslatedChapterTitle(chapter.title, language)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteDhikr(key)}
                      className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center cursor-pointer shrink-0"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={t.removeFromFavorites}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-amiri dhikr-text-scaled text-center"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {item.text}
                  </p>
                  {meaning && (
                    <p
                      dir={isRtlLanguage(language) ? 'rtl' : 'ltr'}
                      className="text-xs sm:text-sm leading-relaxed text-center opacity-90"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                        {t.meaningLabel}:{' '}
                      </span>
                      {meaning}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
