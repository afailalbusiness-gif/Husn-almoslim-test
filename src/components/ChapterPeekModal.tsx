import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  isRtlLanguage,
  type Chapter,
  type DailyProgressMap,
  type LanguageCode,
} from '../types/hisn';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
import { getAudioUiLabels } from '../data/audioLabels';
import { dhikrAudioPlayer, useDhikrAudio } from '../services/dhikrAudioPlayer';
import { useUiStyle } from '../contexts/UiStyleContext';
import { useBodyScrollLock } from '../utils/scrollLock';
import { ShapeRippleIcon } from './ShapeRippleIcon';

const SWIPE_LOCK_PX = 10;
const SWIPE_COMMIT_PX = 62;
const SWIPE_FLICK_VELOCITY = 0.42;

const PEEK_LABELS: Record<
  LanguageCode,
  {
    openChapter: string;
    source: string;
    repeat: (n: number) => string;
    dhikrLabel: string;
    chapterLabel: string;
    swipeHint: string;
    prev: string;
    next: string;
    close: string;
    addFav: string;
    removeFav: string;
    noItems: string;
    tapToCount: string;
    completed: string;
  }
> = {
  ar: {
    openChapter: 'فتح الباب',
    source: 'المصدر',
    repeat: (n) => (n <= 1 ? 'مرة واحدة' : n === 2 ? 'مرتان' : `${n} مرات`),
    dhikrLabel: 'ذكر',
    chapterLabel: 'باب',
    swipeHint: 'اسحب يميناً أو يساراً للتبديل بين الأذكار والأبواب',
    prev: 'السابق',
    next: 'التالي',
    close: 'إغلاق',
    addFav: 'إضافة للمفضلة',
    removeFav: 'إزالة من المفضلة',
    noItems: 'لا توجد أذكار في هذا الباب',
    tapToCount: 'اضغط للعد',
    completed: 'اكتمل',
  },
  en: {
    openChapter: 'Open chapter',
    source: 'Source',
    repeat: (n) => (n <= 1 ? 'Once' : `${n}×`),
    dhikrLabel: 'Dhikr',
    chapterLabel: 'Chapter',
    swipeHint: 'Swipe left or right to switch dhikrs and chapters',
    prev: 'Previous',
    next: 'Next',
    close: 'Close',
    addFav: 'Add to favorites',
    removeFav: 'Remove from favorites',
    noItems: 'No dhikrs in this chapter',
    tapToCount: 'Tap to count',
    completed: 'Done',
  },
  fr: {
    openChapter: 'Ouvrir le chapitre',
    source: 'Source',
    repeat: (n) => (n <= 1 ? '1 fois' : `${n}×`),
    dhikrLabel: 'Dhikr',
    chapterLabel: 'Chapitre',
    swipeHint: 'Glissez à gauche ou à droite pour changer',
    prev: 'Précédent',
    next: 'Suivant',
    close: 'Fermer',
    addFav: 'Ajouter aux favoris',
    removeFav: 'Retirer des favoris',
    noItems: 'Aucun dhikr dans ce chapitre',
    tapToCount: 'Appuyer pour compter',
    completed: 'Terminé',
  },
  es: {
    openChapter: 'Abrir capítulo',
    source: 'Fuente',
    repeat: (n) => (n <= 1 ? '1 vez' : `${n}×`),
    dhikrLabel: 'Dhikr',
    chapterLabel: 'Capítulo',
    swipeHint: 'Desliza a izquierda o derecha para cambiar',
    prev: 'Anterior',
    next: 'Siguiente',
    close: 'Cerrar',
    addFav: 'Añadir a favoritos',
    removeFav: 'Quitar de favoritos',
    noItems: 'No hay dhikrs en este capítulo',
    tapToCount: 'Toca para contar',
    completed: 'Listo',
  },
  tr: {
    openChapter: 'Bölümü aç',
    source: 'Kaynak',
    repeat: (n) => (n <= 1 ? '1 kez' : `${n}×`),
    dhikrLabel: 'Zikir',
    chapterLabel: 'Bölüm',
    swipeHint: 'Zikir ve bölümler arasında geçmek için kaydırın',
    prev: 'Önceki',
    next: 'Sonraki',
    close: 'Kapat',
    addFav: 'Favorilere ekle',
    removeFav: 'Favorilerden çıkar',
    noItems: 'Bu bölümde zikir yok',
    tapToCount: 'Saymak için dokun',
    completed: 'Tamam',
  },
  ur: {
    openChapter: 'باب کھولیں',
    source: 'ماخذ',
    repeat: (n) => (n <= 1 ? 'ایک مرتبہ' : `${n} مرتبہ`),
    dhikrLabel: 'ذکر',
    chapterLabel: 'باب',
    swipeHint: 'اذکار اور ابواب بدلنے کے لیے دائیں یا بائیں سوائپ کریں',
    prev: 'پچھلا',
    next: 'اگلا',
    close: 'بند کریں',
    addFav: 'پسندیدہ میں شامل کریں',
    removeFav: 'پسندیدہ سے ہٹائیں',
    noItems: 'اس باب میں کوئی ذکر نہیں',
    tapToCount: 'گننے کے لیے دبائیں',
    completed: 'مکمل',
  },
  id: {
    openChapter: 'Buka bab',
    source: 'Sumber',
    repeat: (n) => (n <= 1 ? '1 kali' : `${n}×`),
    dhikrLabel: 'Zikir',
    chapterLabel: 'Bab',
    swipeHint: 'Geser kiri atau kanan untuk berpindah zikir & bab',
    prev: 'Sebelumnya',
    next: 'Berikutnya',
    close: 'Tutup',
    addFav: 'Tambah ke favorit',
    removeFav: 'Hapus dari favorit',
    noItems: 'Tidak ada zikir di bab ini',
    tapToCount: 'Ketuk untuk hitung',
    completed: 'Selesai',
  },
};

interface ChapterPeekModalProps {
  isOpen: boolean;
  chapters: Chapter[];
  initialChapterId: number | null;
  language: LanguageCode;
  progress: DailyProgressMap;
  favoriteChapterIds: number[];
  onToggleFavoriteChapter: (id: number) => void;
  onTapDhikr?: (chapterId: number, dhikrId: number, targetCount: number) => void;
  onOpenChapter: (chapter: Chapter) => void;
  onClose: () => void;
}

export const ChapterPeekModal: React.FC<ChapterPeekModalProps> = ({
  isOpen,
  chapters,
  initialChapterId,
  language,
  progress,
  favoriteChapterIds,
  onToggleFavoriteChapter,
  onTapDhikr,
  onOpenChapter,
  onClose,
}) => {
  const uiStyle = useUiStyle();
  const isHeritage = uiStyle === 'islamic-heritage';
  const isRtl = isRtlLanguage(language);
  const labels = PEEK_LABELS[language] || PEEK_LABELS.ar;
  const audioLabels = useMemo(() => getAudioUiLabels(language), [language]);
  const audio = useDhikrAudio();

  const [chapterIdx, setChapterIdx] = useState(0);
  const [dhikrIdx, setDhikrIdx] = useState(0);
  const [slideDir, setSlideDir] = useState<1 | -1>(1);
  const [dragX, setDragX] = useState(0);
  const [isDraggingX, setIsDraggingX] = useState(false);
  const [tapBurstKey, setTapBurstKey] = useState(0);

  const swipeRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    axis: 'none' | 'x' | 'y';
  } | null>(null);

  const scrollBodyRef = useRef<HTMLDivElement | null>(null);

  // Sync starting chapter whenever modal opens
  useEffect(() => {
    if (!isOpen || initialChapterId === null) return;
    const found = chapters.findIndex((c) => c.id === initialChapterId);
    setChapterIdx(found >= 0 ? found : 0);
    setDhikrIdx(0);
    setSlideDir(1);
    setDragX(0);
    setIsDraggingX(false);
  }, [isOpen, initialChapterId, chapters]);

  // Lock background scroll completely while full-screen peek overlay is visible
  useBodyScrollLock(isOpen);

  // Reset inner scroll when switching item
  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [chapterIdx, dhikrIdx]);

  const safeChapterIdx = Math.max(0, Math.min(Math.max(0, chapters.length - 1), chapterIdx));
  const currentChapter = chapters[safeChapterIdx] || null;
  const items = currentChapter?.items ?? [];
  const safeDhikrIdx = Math.max(0, Math.min(Math.max(0, items.length - 1), dhikrIdx));
  const currentItem = items[safeDhikrIdx] || null;

  const canGoPrev = safeDhikrIdx > 0 || safeChapterIdx > 0;
  const canGoNext =
    safeDhikrIdx < Math.max(0, items.length - 1) ||
    safeChapterIdx < Math.max(0, chapters.length - 1);

  const goNext = useCallback(() => {
    if (!currentChapter) return;
    if (safeDhikrIdx + 1 < currentChapter.items.length) {
      setSlideDir(isRtl ? -1 : 1);
      setDhikrIdx(safeDhikrIdx + 1);
      return;
    }
    if (safeChapterIdx + 1 < chapters.length) {
      setSlideDir(isRtl ? -1 : 1);
      setChapterIdx(safeChapterIdx + 1);
      setDhikrIdx(0);
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(10);
      }
    }
  }, [currentChapter, safeDhikrIdx, safeChapterIdx, chapters.length, isRtl]);

  const goPrev = useCallback(() => {
    if (!currentChapter) return;
    if (safeDhikrIdx > 0) {
      setSlideDir(isRtl ? 1 : -1);
      setDhikrIdx(safeDhikrIdx - 1);
      return;
    }
    if (safeChapterIdx > 0) {
      const prevChapter = chapters[safeChapterIdx - 1];
      setSlideDir(isRtl ? 1 : -1);
      setChapterIdx(safeChapterIdx - 1);
      setDhikrIdx(Math.max(0, prevChapter.items.length - 1));
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(10);
      }
    }
  }, [currentChapter, safeDhikrIdx, safeChapterIdx, chapters, isRtl]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isRtl) goPrev();
        else goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isRtl) goNext();
        else goPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isRtl, goNext, goPrev, onClose]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    swipeRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      axis: 'none',
    };
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const s = swipeRef.current;
      if (!s || s.pointerId !== e.pointerId) return;

      const dx = e.clientX - s.startX;
      const dy = e.clientY - s.startY;

      if (s.axis === 'none') {
        if (Math.hypot(dx, dy) < SWIPE_LOCK_PX) return;
        if (Math.abs(dx) > Math.abs(dy) * 1.15) {
          s.axis = 'x';
          setIsDraggingX(true);
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Ignore
          }
        } else {
          s.axis = 'y';
          return;
        }
      }

      if (s.axis !== 'x') return;

      const movingForward = isRtl ? dx > 0 : dx < 0;
      const movingBackward = isRtl ? dx < 0 : dx > 0;
      const atEdge = (movingForward && !canGoNext) || (movingBackward && !canGoPrev);
      setDragX(atEdge ? dx * 0.28 : dx);
    },
    [isRtl, canGoNext, canGoPrev]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const s = swipeRef.current;
      if (!s || s.pointerId !== e.pointerId) return;
      swipeRef.current = null;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      if (s.axis === 'x') {
        const dx = e.clientX - s.startX;
        const elapsed = Math.max(16, performance.now() - s.startTime);
        const velocity = Math.abs(dx) / elapsed;
        const committed =
          Math.abs(dx) >= SWIPE_COMMIT_PX ||
          (Math.abs(dx) >= 32 && velocity >= SWIPE_FLICK_VELOCITY);

        if (committed) {
          const movingForward = isRtl ? dx > 0 : dx < 0;
          if (movingForward && canGoNext) {
            goNext();
          } else if (!movingForward && canGoPrev) {
            goPrev();
          }
        }
      }

      setDragX(0);
      setIsDraggingX(false);
    },
    [isRtl, canGoNext, canGoPrev, goNext, goPrev]
  );

  const isThisItemPlaying = Boolean(
    currentChapter &&
      currentItem &&
      audio.activeTrack?.chapterId === currentChapter.id &&
      audio.activeTrack?.dhikrId === currentItem.id &&
      audio.status === 'playing'
  );

  const isThisItemLoading = Boolean(
    currentChapter &&
      currentItem &&
      audio.activeTrack?.chapterId === currentChapter.id &&
      audio.activeTrack?.dhikrId === currentItem.id &&
      audio.status === 'loading'
  );

  const handleToggleAudio = useCallback(() => {
    if (!currentChapter || !currentItem) return;
    const isSame =
      audio.activeTrack?.chapterId === currentChapter.id &&
      audio.activeTrack?.dhikrId === currentItem.id;
    if (isSame) {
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
    const label = getTranslatedChapterTitle(currentChapter.title, language);
    const upcoming = currentChapter.items.slice(safeDhikrIdx + 1);
    void dhikrAudioPlayer.playSingle(currentChapter.id, currentItem, language, label, upcoming);
  }, [currentChapter, currentItem, audio.activeTrack, audio.status, language, safeDhikrIdx]);

  const currentCount =
    currentChapter && currentItem
      ? progress.counts[`${currentChapter.id}:${currentItem.id}`] || 0
      : 0;
  const targetCount = currentItem?.count ?? 1;
  const isCompleted = currentCount >= targetCount;
  const countProgress = targetCount > 0 ? Math.min(1, currentCount / targetCount) : 0;

  const handleCountTap = useCallback(() => {
    if (!currentChapter || !currentItem || !onTapDhikr) return;
    if (currentCount >= currentItem.count) return;
    setTapBurstKey((k) => k + 1);
    const willComplete = currentCount + 1 >= currentItem.count;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(willComplete ? [16, 40, 22] : 14);
    }
    onTapDhikr(currentChapter.id, currentItem.id, currentItem.count);
  }, [currentChapter, currentItem, currentCount, onTapDhikr]);

  const displayTitle = currentChapter
    ? getTranslatedChapterTitle(currentChapter.title, language)
    : '';
  const isFav = currentChapter ? favoriteChapterIds.includes(currentChapter.id) : false;

  const contentKey = currentChapter
    ? `${currentChapter.id}-${currentItem?.id ?? 'empty'}`
    : 'none';

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - countProgress);

  return (
    <AnimatePresence>
      {isOpen && currentChapter && (
        <motion.div
          key="chapter-peek-fullscreen"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          dir={isRtl ? 'rtl' : 'ltr'}
          className="fixed inset-0 z-50 flex flex-col w-full h-[100dvh] overflow-hidden select-none"
          style={{
            backgroundColor: 'rgba(6, 10, 18, 0.78)',
            backdropFilter: 'blur(28px) saturate(145%)',
            WebkitBackdropFilter: 'blur(28px) saturate(145%)',
            backgroundImage:
              'radial-gradient(ellipse 80% 42% at 50% 0%, rgba(var(--accent-gold-rgb), 0.14), transparent 72%), radial-gradient(ellipse 75% 40% at 50% 100%, rgba(var(--accent-rgb), 0.12), transparent 72%)',
          }}
          role="dialog"
          aria-modal="true"
          aria-label={displayTitle}
        >
          {/* Top Edge-to-Edge Story Progress & Header (Frameless) */}
          <div className="shrink-0 w-full max-w-2xl mx-auto px-4 sm:px-6 pt-[calc(env(safe-area-inset-top,0px)+14px)] pb-2 space-y-3">
            {/* Story-Style Progress Strip */}
            <div aria-hidden="true">
              {items.length > 0 && items.length <= 14 ? (
                <div className="flex items-center gap-1.5">
                  {items.map((it, idx) => (
                    <div
                      key={it.id}
                      className="h-[3px] flex-1 rounded-full overflow-hidden"
                      style={{ backgroundColor: 'rgba(255, 255, 255, 0.16)' }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-200"
                        style={{
                          width: idx <= safeDhikrIdx ? '100%' : '0%',
                          backgroundColor:
                            idx === safeDhikrIdx
                              ? isHeritage
                                ? 'var(--accent-gold)'
                                : 'var(--accent)'
                              : 'rgba(var(--accent-gold-rgb), 0.52)',
                        }}
                      />
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  className="h-[3px] w-full rounded-full overflow-hidden"
                  style={{ backgroundColor: 'rgba(255, 255, 255, 0.16)' }}
                >
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${
                        items.length > 0 ? ((safeDhikrIdx + 1) / items.length) * 100 : 0
                      }%`,
                      background: isHeritage
                        ? 'var(--accent-gold)'
                        : 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                    }}
                  />
                </div>
              )}
            </div>

            {/* Frameless Chapter Title & Actions */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      isHeritage ? 'font-amiri text-base' : ''
                    }`}
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    {String(currentChapter.id).padStart(2, '0')}
                  </span>
                  <h2
                    className={`leading-snug break-words min-w-0 ${
                      isHeritage
                        ? 'font-amiri text-xl sm:text-2xl font-bold'
                        : 'text-base sm:text-lg font-bold'
                    }`}
                    style={{ color: '#FAFAFA' }}
                  >
                    {displayTitle}
                  </h2>
                </div>

                {/* Unboxed typographic metadata */}
                <div
                  className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums"
                  style={{ color: 'rgba(250, 250, 250, 0.62)' }}
                >
                  <span>
                    {labels.dhikrLabel}{' '}
                    {items.length > 0 ? `${safeDhikrIdx + 1}/${items.length}` : '0/0'}
                  </span>
                  {currentItem && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span style={{ color: 'var(--accent-gold)' }}>
                        {labels.repeat(currentItem.count)}
                      </span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    {labels.chapterLabel} {safeChapterIdx + 1}/{chapters.length}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleFavoriteChapter(currentChapter.id)}
                  className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-white/10"
                  style={{ color: isFav ? 'var(--accent-gold)' : 'rgba(250, 250, 250, 0.68)' }}
                  aria-label={isFav ? labels.removeFav : labels.addFav}
                >
                  <ShapeRippleIcon kind="heart" active={isFav} className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer transition-colors hover:bg-white/10"
                  style={{ color: 'rgba(250, 250, 250, 0.85)' }}
                  aria-label={labels.close}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>

          {/* Full-Screen Frameless Swipeable Reading Stage */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            ref={scrollBodyRef}
            className="flex-1 min-h-0 w-full max-w-3xl mx-auto overflow-y-auto overscroll-contain px-6 sm:px-10 py-6 flex flex-col will-change-transform"
            style={{
              touchAction: 'pan-y',
              transform: isDraggingX
                ? `translate3d(${dragX}px, 0, 0) rotate(${dragX * 0.015}deg)`
                : 'translate3d(0, 0, 0)',
              transition: isDraggingX ? 'none' : 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={contentKey}
                initial={{ opacity: 0, x: slideDir * 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -slideDir * 24 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                className="my-auto w-full space-y-6"
              >
                {currentItem ? (
                  <>
                    <p
                      dir="rtl"
                      className="font-amiri text-center leading-[2.08] whitespace-pre-line break-words select-text"
                      style={{
                        fontSize: 'clamp(1.55rem, 6.2vw, 2.45rem)',
                        color: '#FFFFFF',
                        textShadow: '0 2px 18px rgba(0, 0, 0, 0.45)',
                      }}
                    >
                      {currentItem.text}
                    </p>

                    {currentItem.reference && (
                      <div className="pt-4 flex flex-col items-center text-center gap-2">
                        <span
                          aria-hidden="true"
                          className="w-16 h-px"
                          style={{ backgroundColor: 'rgba(var(--accent-gold-rgb), 0.38)' }}
                        />
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent-gold)' }}>
                          <BookOpen className="w-3.5 h-3.5 shrink-0 opacity-90" />
                          <span>{labels.source}</span>
                        </div>
                        <p
                          dir="rtl"
                          className="font-amiri text-sm sm:text-base leading-relaxed max-w-xl"
                          style={{ color: 'rgba(250, 250, 250, 0.78)' }}
                        >
                          {currentItem.reference}
                        </p>
                      </div>
                    )}
                  </>
                ) : (
                  <p
                    className="text-center text-sm"
                    style={{ color: 'rgba(250, 250, 250, 0.65)' }}
                  >
                    {labels.noItems}
                  </p>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Bottom Thumb Zone: Circular Tap-to-Count Button + Minimal Controls */}
          <div className="shrink-0 w-full max-w-2xl mx-auto px-4 sm:px-6 pt-2 pb-[calc(env(safe-area-inset-bottom,0px)+18px)] flex flex-col items-center gap-4">
            {/* Circular Count Button with live SVG progress ring */}
            {currentItem && onTapDhikr && (
              <div className="relative flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCountTap}
                  aria-label={isCompleted ? labels.completed : labels.tapToCount}
                  className="relative w-[84px] h-[84px] sm:w-[92px] sm:h-[92px] rounded-full flex flex-col items-center justify-center cursor-pointer transition-transform active:scale-92 focus-visible:outline-none"
                  style={{
                    backgroundColor: isCompleted
                      ? 'rgba(16, 185, 129, 0.22)'
                      : 'rgba(255, 255, 255, 0.08)',
                    boxShadow: isCompleted
                      ? '0 0 28px -4px rgba(16, 185, 129, 0.52), inset 0 1px 0 rgba(255,255,255,0.22)'
                      : '0 10px 28px -6px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255,255,255,0.22)',
                  }}
                >
                  {/* Tactile expanding ripple on each tap */}
                  {tapBurstKey > 0 && (
                    <span
                      key={tapBurstKey}
                      aria-hidden="true"
                      className="tap-burst-ring"
                      style={{
                        borderColor: isCompleted ? '#34d399' : 'var(--accent-gold)',
                      }}
                    />
                  )}

                  {/* Circular Progress Ring */}
                  <svg
                    viewBox="0 0 88 88"
                    className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="44"
                      cy="44"
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255, 255, 255, 0.16)"
                      strokeWidth="3.5"
                    />
                    <circle
                      cx="44"
                      cy="44"
                      r={ringRadius}
                      fill="none"
                      stroke={isCompleted ? '#34d399' : 'var(--accent-gold)'}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-[stroke-dashoffset,stroke] duration-200"
                    />
                  </svg>

                  <span
                    className="relative z-10 flex flex-col items-center justify-center leading-none tabular-nums"
                    style={{ color: isCompleted ? '#6ee7b7' : '#FFFFFF' }}
                  >
                    {isCompleted ? (
                      <Check className="w-7 h-7 stroke-[2.6]" />
                    ) : (
                      <>
                        <span className="text-2xl font-bold">{currentCount}</span>
                        <span
                          className="text-[11px] font-medium mt-0.5"
                          style={{ color: 'rgba(250, 250, 250, 0.65)' }}
                        >
                          / {targetCount}
                        </span>
                      </>
                    )}
                  </span>
                </button>
              </div>
            )}

            {/* Minimal Control Row: Prev · Audio · Open Chapter · Next */}
            <div className="w-full flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={goPrev}
                disabled={!canGoPrev}
                className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-28 transition-colors hover:bg-white/10 shrink-0"
                style={{ color: '#FAFAFA' }}
                aria-label={labels.prev}
              >
                {isRtl ? (
                  <ChevronRight className="w-6 h-6" />
                ) : (
                  <ChevronLeft className="w-6 h-6" />
                )}
              </button>

              <div className="flex items-center gap-2.5">
                {currentItem && (
                  <button
                    type="button"
                    onClick={handleToggleAudio}
                    className={`w-11 h-11 flex items-center justify-center cursor-pointer transition-transform active:scale-95 shrink-0 ${
                      isHeritage ? 'rounded-md' : 'rounded-full'
                    }`}
                    style={{
                      backgroundColor: isThisItemPlaying
                        ? 'rgba(var(--accent-rgb), 0.28)'
                        : 'rgba(255, 255, 255, 0.12)',
                      color: isThisItemPlaying ? 'var(--accent)' : '#FAFAFA',
                    }}
                    aria-label={isThisItemPlaying ? audioLabels.pause : audioLabels.listen}
                  >
                    {isThisItemLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isThisItemPlaying ? (
                      <Pause className="w-4 h-4 fill-current" />
                    ) : (
                      <Play className="w-4 h-4 fill-current ms-0.5" />
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenChapter(currentChapter);
                  }}
                  className={`h-11 px-5 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-95 whitespace-nowrap ${
                    isHeritage ? 'rounded-md' : 'rounded-full'
                  }`}
                  style={{
                    backgroundColor: isHeritage ? 'var(--accent-gold)' : 'var(--accent)',
                    color: isHeritage ? 'var(--gold-contrast)' : 'var(--accent-contrast)',
                  }}
                >
                  <span>{labels.openChapter}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0" />
                </button>
              </div>

              <button
                type="button"
                onClick={goNext}
                disabled={!canGoNext}
                className="w-11 h-11 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-28 transition-colors hover:bg-white/10 shrink-0"
                style={{ color: '#FAFAFA' }}
                aria-label={labels.next}
              >
                {isRtl ? (
                  <ChevronLeft className="w-6 h-6" />
                ) : (
                  <ChevronRight className="w-6 h-6" />
                )}
              </button>
            </div>

            <p
              className="text-[11px] font-medium text-center opacity-70 pointer-events-none"
              style={{ color: 'rgba(250, 250, 250, 0.85)' }}
            >
              {labels.swipeHint}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
