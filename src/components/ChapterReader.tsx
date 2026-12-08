import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsDown,
  Copy,
  RotateCcw,
} from 'lucide-react';
import type { Chapter, DailyProgressMap, LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
import { ChapterIcon } from './ChapterIcon';
import { ShapeRippleIcon } from './ShapeRippleIcon';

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
  onBack: () => void;
  onSelectChapter: (chapter: Chapter) => void;
  onTapDhikr: (chapterId: number, dhikrId: number, targetCount: number) => void;
  onResetChapter: (chapterId: number) => void;
  onToggleFavoriteChapter: (chapterId: number) => void;
  onToggleFavoriteDhikr: (key: string) => void;
  onChangeFontSize: (step: number) => void;
  onToggleAutoAdvance: () => void;
}

const FONT_SIZE_CLASSES = [
  'text-lg sm:text-xl leading-[1.8]',
  'text-xl sm:text-2xl leading-[1.9]',
  'text-2xl sm:text-[28px] leading-[2.0]',
  'text-[26px] sm:text-[32px] leading-[2.1]',
];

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
  onBack,
  onSelectChapter,
  onTapDhikr,
  onResetChapter,
  onToggleFavoriteChapter,
  onToggleFavoriteDhikr,
  onChangeFontSize,
  onToggleAutoAdvance,
}) => {
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [burstIds, setBurstIds] = useState<Record<number, number>>({});
  const cardRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const isRtl = language === 'ar';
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

  const handleTapCounter = (dhikrId: number, targetCount: number, itemIndex: number) => {
    const key = `${chapter.id}:${dhikrId}`;
    const current = progress.counts[key] || 0;
    if (current >= targetCount) return;

    const nextVal = current + 1;
    const isJustCompleted = nextVal >= targetCount;

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(isJustCompleted ? [22, 40, 28] : 14);
    }

    setBurstIds((prev) => ({ ...prev, [dhikrId]: Date.now() }));
    onTapDhikr(chapter.id, dhikrId, targetCount);

    if (isJustCompleted && autoAdvance) {
      const nextIncomplete = chapter.items.find((item, idx) => {
        if (idx <= itemIndex) return false;
        const c = progress.counts[`${chapter.id}:${item.id}`] || 0;
        return c < item.count;
      });
      if (nextIncomplete) {
        window.setTimeout(() => {
          const el = cardRefs.current[nextIncomplete.id];
          el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 300);
      }
    }
  };

  const handleCopy = async (id: number, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Ignore
    }
  };

  const fontClass = FONT_SIZE_CLASSES[fontSizeStep] ?? FONT_SIZE_CLASSES[1];

  return (
    <div className="min-h-[calc(100dvh-130px)] flex flex-col justify-between gap-3">
      {/* Compact Two-Line Header */}
      <div className="glass-panel rounded-2xl px-3 py-2 space-y-2 shrink-0">
        {/* Line 1: Back button + compact micro controls */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3 h-8 rounded-lg border text-xs font-medium transition-colors cursor-pointer"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{t.backToChapters}</span>
          </button>

          <div className="flex items-center gap-1.5">
            {/* Font size */}
            <div
              className="inline-flex items-center rounded-lg border h-8 px-1"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                disabled={fontSizeStep <= 0}
                onClick={() => onChangeFontSize(Math.max(0, fontSizeStep - 1))}
                className="px-1.5 h-6 rounded flex items-center justify-center disabled:opacity-35 cursor-pointer text-[11px] font-bold"
                style={{ color: 'var(--text-primary)' }}
                title="تصغير الخط"
              >
                أ↓
              </button>
              <span className="px-1 text-[11px] font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {['S', 'M', 'L', 'XL'][fontSizeStep]}
              </span>
              <button
                type="button"
                disabled={fontSizeStep >= 3}
                onClick={() => onChangeFontSize(Math.min(3, fontSizeStep + 1))}
                className="px-1.5 h-6 rounded flex items-center justify-center disabled:opacity-35 cursor-pointer text-[11px] font-bold"
                style={{ color: 'var(--text-primary)' }}
                title="تكبير الخط"
              >
                أ↑
              </button>
            </div>

            {/* Auto-advance */}
            <button
              type="button"
              onClick={onToggleAutoAdvance}
              title={t.autoAdvanceLabel}
              className="h-8 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: autoAdvance ? 'rgba(var(--accent-rgb), 0.14)' : 'var(--bg-surface)',
                borderColor: autoAdvance ? 'var(--accent)' : 'var(--border-subtle)',
                color: autoAdvance ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              <ChevronsDown className={`w-3.5 h-3.5 ${autoAdvance ? 'breathing-active' : ''}`} />
              <span className="text-[11px]">{t.autoAdvanceLabel}</span>
            </button>

            {/* Reset */}
            <button
              type="button"
              onClick={() => onResetChapter(chapter.id)}
              className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              title={t.resetChapter}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            {/* Favorite Chapter */}
            <button
              type="button"
              onClick={() => onToggleFavoriteChapter(chapter.id)}
              className="w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: isChapterFavorite ? 'rgba(var(--accent-gold-rgb), 0.15)' : 'var(--bg-surface)',
                borderColor: isChapterFavorite ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: isChapterFavorite ? 'var(--accent-gold)' : 'var(--text-secondary)',
              }}
              aria-label={isChapterFavorite ? t.removeFromFavorites : t.addToFavorites}
            >
              <ShapeRippleIcon kind="heart" active={isChapterFavorite} className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Line 2: Chapter Icon + Title + Progress */}
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
            style={{ backgroundColor: 'rgba(var(--accent-rgb), 0.12)', borderColor: 'var(--border-luminous)' }}
          >
            <ChapterIcon title={chapter.title} className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
              <span>{t.chapterLabel} {chapter.id}</span>
              <span aria-hidden="true">·</span>
              <span>
                <bdi dir="ltr">{completedItemsCount} / {chapter.items.length}</bdi> {t.completedLabel}
              </span>
            </div>
            <h1
              className="text-sm sm:text-base font-bold leading-snug truncate"
              dir={isRtl ? 'rtl' : 'ltr'}
              style={{ color: 'var(--text-primary)' }}
            >
              {getTranslatedChapterTitle(chapter.title, language)}
            </h1>
          </div>
        </div>
      </div>

      {/* Dhikr Cards Stack */}
      <div className="flex-1 space-y-3 overflow-y-auto my-1">
        {chapter.items.map((item, idx) => {
          const key = `${chapter.id}:${item.id}`;
          const currentCount = Math.min(item.count, progress.counts[key] || 0);
          const isCompleted = currentCount >= item.count;
          const remaining = Math.max(0, item.count - currentCount);
          const pct = Math.min(100, (currentCount / item.count) * 100);
          const isFavDhikr = favoriteDhikrKeys.includes(key);

          const btnRadius = 32;
          const btnCirc = 2 * Math.PI * btnRadius;
          const btnOffset = btnCirc - (pct / 100) * btnCirc;

          return (
            <article
              key={item.id}
              ref={(el) => {
                cardRefs.current[item.id] = el as HTMLDivElement | null;
              }}
              className="glass-panel rounded-2xl p-4 sm:p-5 transition-all duration-300"
              style={{
                borderColor: isCompleted ? 'rgba(var(--accent-rgb), 0.45)' : 'var(--border-subtle)',
              }}
            >
              {/* Card Top Strip */}
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  <bdi dir="ltr">
                    {String(idx + 1).padStart(2, '0')} / {String(chapter.items.length).padStart(2, '0')}
                  </bdi>{' '}
                  · {t.repeatLabel}: {item.count}
                </span>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.text)}
                    className="h-7 px-2.5 rounded-lg flex items-center gap-1 text-[11px] transition-colors cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-surface)', color: copiedId === item.id ? 'var(--accent)' : 'var(--text-muted)' }}
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>{t.copiedToast}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>{t.copyText}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleFavoriteDhikr(key)}
                    className="w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer"
                    style={{ backgroundColor: 'var(--bg-surface)', color: isFavDhikr ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                  >
                    <ShapeRippleIcon kind="heart" active={isFavDhikr} className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Dhikr Text */}
              <div
                dir="rtl"
                lang="ar"
                className={`font-amiri text-center max-w-4xl mx-auto select-text ${fontClass}`}
                style={{ color: 'var(--text-primary)' }}
              >
                {item.text}
              </div>

              {/* Reference */}
              {item.reference && (
                <p
                  dir="rtl"
                  className="mt-3 pt-2.5 border-t text-[11px] sm:text-xs text-center max-w-3xl mx-auto leading-relaxed"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  <span style={{ color: 'var(--accent-gold)' }}>{t.sourceReference}: </span>
                  {item.reference}
                </p>
              )}

              {/* Medium Circular Tap Counter */}
              <div className="mt-4 flex flex-col items-center justify-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleTapCounter(item.id, item.count, idx)}
                  disabled={isCompleted}
                  className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-transform duration-150 cursor-pointer focus-visible:outline-none ${
                    isCompleted ? 'cursor-default' : 'active:scale-95 hover:scale-[1.03]'
                  }`}
                  aria-label={`${t.tapToCount} (${currentCount}/${item.count})`}
                >
                  {burstIds[item.id] && (
                    <span key={burstIds[item.id]} className="tap-burst-ring" aria-hidden="true" />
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
                  {isCompleted ? t.completedLabel : t.tapToCount}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Previous / Next Chapter Footer */}
      <div className="grid grid-cols-2 items-stretch gap-2.5 shrink-0 pt-1">
        {prevChapter ? (
          <button
            type="button"
            onClick={() => {
              onSelectChapter(prevChapter);
              window.scrollTo({ top: 0, behavior: 'smooth' });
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
              window.scrollTo({ top: 0, behavior: 'smooth' });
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
    </div>
  );
};
