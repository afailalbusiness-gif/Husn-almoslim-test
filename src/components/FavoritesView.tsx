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
        <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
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
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.favoriteChaptersTitle} ·{' '}
            <span className="tabular-nums text-sm font-medium" style={{ color: 'var(--text-muted)' }}>
              {savedChapters.length}
            </span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedChapters.map((chapter) => (
              <div
                key={chapter.id}
                className="glass-card rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-4"
              >
                <button
                  type="button"
                  onClick={() => onSelectChapter(chapter)}
                  className="flex items-center gap-3.5 min-w-0 flex-1 text-start cursor-pointer"
                >
                  <div
                    className="w-12 h-12 rounded-2xl flex items-center justify-center border shrink-0"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.1)',
                      borderColor: 'var(--border-luminous)',
                    }}
                  >
                    <ChapterIcon title={chapter.title} className="w-7 h-7" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {String(chapter.id).padStart(2, '0')} · {chapter.items.length} {t.dhikrCountLabel}
                    </div>
                    <h3
                      className="chapter-title-scaled font-semibold leading-relaxed line-clamp-2"
                      dir={isRtlLanguage(language) ? 'rtl' : 'ltr'}
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {getTranslatedChapterTitle(chapter.title, language)}
                    </h3>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavoriteChapter(chapter.id)}
                  className="relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 cursor-pointer"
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
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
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
                      className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer hover:underline"
                      style={{ color: 'var(--accent)' }}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span dir={isRtlLanguage(language) ? 'rtl' : 'ltr'}>
                        {getTranslatedChapterTitle(chapter.title, language)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteDhikr(key)}
                      className="w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer"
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
