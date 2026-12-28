import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Play,
  Moon,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type Chapter, type DhikrItem, type LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
import { dhikrAudioPlayer, useDhikrAudio } from '../services/dhikrAudioPlayer';
import {
  applyAnalyzedWordTimings,
  buildDhikrWordSegments,
  findWordSyncState,
  resolveEffectiveReciterId,
  type DhikrWordSegment,
} from '../utils/arabicWordSync';
import {
  AMBIENT_SCENE_PRESETS,
  loadAmbientScenePreference,
  saveAmbientScenePreference,
  type AmbientSceneId,
} from '../utils/ambientScenes';
import { CinemaAmbientCanvas } from './CinemaAmbientCanvas';
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';

interface CinemaCopy {
  focusLabel: string;
  closeCinema: string;
  sceneButton: string;
  exportMedia: string;
  nextDhikr: string;
  prevDhikr: string;
  nextChapter: string;
  prevChapter: string;
  firstDhikr: string;
  lastDhikr: string;
}

const CINEMA_COPY: Record<LanguageCode, CinemaCopy> = {
  ar: {
    focusLabel: 'تركيز القراءة',
    closeCinema: 'إغلاق',
    sceneButton: 'تغيير الخلفية',
    exportMedia: 'حفظ صورة أو فيديو',
    nextDhikr: 'الذكر التالي',
    prevDhikr: 'الذكر السابق',
    nextChapter: 'الباب التالي',
    prevChapter: 'الباب السابق',
    firstDhikr: 'بداية الأذكار',
    lastDhikr: 'آخر ذكر',
  },
  en: {
    focusLabel: 'Focus View',
    closeCinema: 'Close',
    sceneButton: 'Change background',
    exportMedia: 'Save image or video',
    nextDhikr: 'Next dhikr',
    prevDhikr: 'Previous dhikr',
    nextChapter: 'Next chapter',
    prevChapter: 'Previous chapter',
    firstDhikr: 'First dhikr',
    lastDhikr: 'Last dhikr',
  },
  fr: {
    focusLabel: 'Vue Focus',
    closeCinema: 'Fermer',
    sceneButton: 'Changer le fond',
    exportMedia: 'Enregistrer image ou vidéo',
    nextDhikr: 'Dhikr suivant',
    prevDhikr: 'Dhikr précédent',
    nextChapter: 'Chapitre suivant',
    prevChapter: 'Chapitre précédent',
    firstDhikr: 'Premier dhikr',
    lastDhikr: 'Dernier dhikr',
  },
  es: {
    focusLabel: 'Modo Enfoque',
    closeCinema: 'Cerrar',
    sceneButton: 'Cambiar fondo',
    exportMedia: 'Guardar imagen o vídeo',
    nextDhikr: 'Siguiente dhikr',
    prevDhikr: 'Dhikr anterior',
    nextChapter: 'Siguiente capítulo',
    prevChapter: 'Capítulo anterior',
    firstDhikr: 'Primer dhikr',
    lastDhikr: 'Último dhikr',
  },
  tr: {
    focusLabel: 'Odak Görünümü',
    closeCinema: 'Kapat',
    sceneButton: 'Arka planı değiştir',
    exportMedia: 'Görsel veya video kaydet',
    nextDhikr: 'Sonraki zikir',
    prevDhikr: 'Önceki zikir',
    nextChapter: 'Sonraki bölüm',
    prevChapter: 'Önceki bölüm',
    firstDhikr: 'İlk zikir',
    lastDhikr: 'Son zikir',
  },
  ur: {
    focusLabel: 'توجہ موڈ',
    closeCinema: 'بند کریں',
    sceneButton: 'پس منظر تبدیل کریں',
    exportMedia: 'تصویر یا ویڈیو محفوظ کریں',
    nextDhikr: 'اگلا ذکر',
    prevDhikr: 'پچھلا ذکر',
    nextChapter: 'اگلا باب',
    prevChapter: 'پچھلا باب',
    firstDhikr: 'پہلا ذکر',
    lastDhikr: 'آخری ذکر',
  },
  id: {
    focusLabel: 'Mode Fokus',
    closeCinema: 'Tutup',
    sceneButton: 'Ubah latar',
    exportMedia: 'Simpan gambar atau video',
    nextDhikr: 'Dzikir berikutnya',
    prevDhikr: 'Dzikir sebelumnya',
    nextChapter: 'Bab berikutnya',
    prevChapter: 'Bab sebelumnya',
    firstDhikr: 'Dzikir pertama',
    lastDhikr: 'Dzikir terakhir',
  },
};

const ARABIC_ORDINALS = [
  'الأول',
  'الثاني',
  'الثالث',
  'الرابع',
  'الخامس',
  'السادس',
  'السابع',
  'الثامن',
  'التاسع',
  'العاشر',
];

function toArabicIndicDigits(value: number): string {
  return String(value).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]);
}

function formatDhikrPosition(index: number, total: number, language: LanguageCode): string {
  const safeTotal = Math.max(1, total);
  const current = Math.max(1, Math.min(safeTotal, index + 1));
  if (language === 'ar') {
    const totalAr = toArabicIndicDigits(safeTotal);
    if (safeTotal <= 10 && current <= 10) {
      return `${ARABIC_ORDINALS[current - 1]} من ${totalAr}`;
    }
    return `${toArabicIndicDigits(current)} من ${totalAr}`;
  }
  if (language === 'fr') return `${current} sur ${safeTotal}`;
  if (language === 'es') return `${current} de ${safeTotal}`;
  if (language === 'tr') return `${current} / ${safeTotal}`;
  if (language === 'ur') return `${current} از ${safeTotal}`;
  if (language === 'id') return `${current} dari ${safeTotal}`;
  return `${current} of ${safeTotal}`;
}

const MIN_ZOOM = 0.65;
const MAX_ZOOM = 7.5;
const LONG_PRESS_DURATION_MS = 700;
const LONG_PRESS_RING_DELAY_MS = 80;
const MOVE_CANCEL_THRESHOLD_PX = 10;
const AUTO_FOLLOW_PAUSE_MS = 4000;
const DOUBLE_TAP_WINDOW_MS = 270;
const DOUBLE_TAP_MAX_DIST_PX = 52;

interface WaterRippleItem {
  id: number;
  x: number;
  y: number;
  size: number;
  kind: 'ripple' | 'shimmer';
}

interface DropletBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface LongPressRingState {
  key: number;
  x: number;
  y: number;
  armed: boolean;
}

interface GestureSession {
  source: 'touch' | 'mouse';
  startX: number;
  startY: number;
  lastClientX: number;
  lastClientY: number;
  anchorWordIdx: number | null;
  currentWordIdx: number | null;
  armed: boolean;
  isDrawing: boolean;
  movedBeforeArm: boolean;
  lastShimmerAt: number;
}

interface DhikrCinemaFocusModalProps {
  isOpen: boolean;
  onClose: () => void;
  chapter: Chapter;
  item: DhikrItem;
  itemIndex: number;
  totalItems: number;
  initialRotation?: number;
  language: LanguageCode;
  t: Translations;
  currentCount: number;
  onTapCounter: (dhikrId: number, targetCount: number, itemIndex: number) => void;
  onListen: (item: DhikrItem, idx: number) => void;
  onSelectIndex: (nextIdx: number) => void;
  prevChapterTitle?: string;
  nextChapterTitle?: string;
  onNavigatePrevChapter?: (currentRotation?: number) => void;
  onNavigateNextChapter?: (currentRotation?: number) => void;
  ambientScene?: AmbientSceneId;
  onChangeAmbientScene?: (scene: AmbientSceneId) => void;
  onOpenMediaExport?: () => void;
}

function normalizeDegDelta(deg: number): number {
  let d = deg;
  while (d > 180) d -= 360;
  while (d < -180) d += 360;
  return d;
}

/**
 * Computes an element's vertical offset relative to an ancestor container
 * using the offsetParent chain so it remains exact under CSS rotate(±90deg).
 */
function getOffsetTopRelativeTo(el: HTMLElement, ancestor: HTMLElement): number {
  let top = 0;
  let curr: HTMLElement | null = el;
  while (curr && curr !== ancestor) {
    top += curr.offsetTop;
    curr = curr.offsetParent instanceof HTMLElement ? curr.offsetParent : null;
  }
  return top;
}

export const DhikrCinemaFocusModal: React.FC<DhikrCinemaFocusModalProps> = ({
  isOpen,
  onClose,
  chapter,
  item,
  itemIndex,
  totalItems,
  initialRotation = 0,
  language,
  t,
  onListen,
  onSelectIndex,
  prevChapterTitle,
  nextChapterTitle,
  onNavigatePrevChapter,
  onNavigateNextChapter,
  ambientScene,
  onChangeAmbientScene,
  onOpenMediaExport,
}) => {
  const copy = CINEMA_COPY[language] || CINEMA_COPY.ar;
  const isRtl = isRtlLanguage(language);
  const audio = useDhikrAudio();
  const chapterTitleText = useMemo(
    () => getTranslatedChapterTitle(chapter.title, language),
    [chapter.title, language]
  );
  const safeTotalItems = Math.max(1, totalItems || chapter.items.length);
  const positionLabel = useMemo(
    () => formatDhikrPosition(itemIndex, safeTotalItems, language),
    [itemIndex, safeTotalItems, language]
  );
  const canGoPrev = itemIndex > 0 || Boolean(onNavigatePrevChapter);
  const canGoNext = itemIndex < safeTotalItems - 1 || Boolean(onNavigateNextChapter);

  const [zoomScale, setZoomScale] = useState(1.12);
  const [livePinchRatio, setLivePinchRatio] = useState(1);
  const [rotationDeg, setRotationDeg] = useState<number>(initialRotation);
  const [liveRotDelta, setLiveRotDelta] = useState(0);
  const [isTwoFingerActive, setIsTwoFingerActive] = useState(false);

  const [internalScene, setInternalScene] = useState<AmbientSceneId>(() =>
    loadAmbientScenePreference()
  );
  const [isSceneMenuOpen, setIsSceneMenuOpen] = useState(false);
  const activeAmbientScene = ambientScene ?? internalScene;

  const [drawnRange, setDrawnRange] = useState<{
    startIdx: number;
    endIdx: number;
    isDrawing: boolean;
    isReciting: boolean;
  } | null>(null);
  const [dragTrailPoints, setDragTrailPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [drawnRowLines, setDrawnRowLines] = useState<
    Array<{ left: number; right: number; y: number }>
  >([]);
  const [rangeSyncWordIdx, setRangeSyncWordIdx] = useState<number | null>(null);
  const [manualReadIdx, setManualReadIdx] = useState<number>(-1);
  const [dropletBox, setDropletBox] = useState<DropletBox | null>(null);
  const [ripples, setRipples] = useState<WaterRippleItem[]>([]);
  const [longPressRing, setLongPressRing] = useState<LongPressRingState | null>(null);
  const [toggleBadge, setToggleBadge] = useState<{
    key: number;
    x: number;
    y: number;
    action: 'play' | 'pause';
  } | null>(null);
  const [rangeProgress, setRangeProgress] = useState<{
    currentTime: number;
    duration: number;
    clipStart: number;
    clipEnd: number;
  } | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const textWrapRef = useRef<HTMLDivElement>(null);
  const wordSpanRefs = useRef<Record<number, HTMLSpanElement | null>>({});

  const pinchRef = useRef<{
    startDist: number;
    startAngle: number;
    startZoom: number;
    startRot: number;
    latestZoom: number;
    latestRotDelta: number;
    mode: 'undecided' | 'zoom' | 'rotate';
  } | null>(null);

  const gestureRef = useRef<GestureSession | null>(null);
  const longPressRingTimerRef = useRef<number | null>(null);
  const longPressArmTimerRef = useRef<number | null>(null);
  const longPressRingHideTimerRef = useRef<number | null>(null);
  const edgeScrollRafRef = useRef<number | null>(null);

  const manualScrollPausedUntilRef = useRef<number>(0);
  const resumeAutoFollowTimerRef = useRef<number | null>(null);
  const lastFollowedLineTopRef = useRef<number | null>(null);
  const activeWordIdxRef = useRef<number>(-1);
  const lastQuickTapRef = useRef<{ at: number; x: number; y: number } | null>(null);
  const pendingSingleTapTimerRef = useRef<number | null>(null);
  const toggleBadgeTimerRef = useRef<number | null>(null);

  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [isSwipeDragging, setIsSwipeDragging] = useState(false);
  const [slideEnterDir, setSlideEnterDir] = useState<'next' | 'prev' | null>(null);

  const swipeRef = useRef<{
    startX: number;
    startY: number;
    startedAt: number;
    lastDx: number;
    locked: 'none' | 'horizontal' | 'vertical';
  } | null>(null);

  const rotationRef = useRef(rotationDeg);
  rotationRef.current = rotationDeg;
  const zoomRef = useRef(zoomScale);
  zoomRef.current = zoomScale;
  const liveRotDeltaRef = useRef(liveRotDelta);
  liveRotDeltaRef.current = liveRotDelta;
  const isTwoFingerActiveRef = useRef(isTwoFingerActive);
  isTwoFingerActiveRef.current = isTwoFingerActive;

  const goToNext = useCallback(() => {
    if (itemIndex < safeTotalItems - 1) {
      setSlideEnterDir('next');
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(10);
      }
      onSelectIndex(itemIndex + 1);
      return true;
    }
    if (onNavigateNextChapter) {
      setSlideEnterDir('next');
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(14);
      }
      onNavigateNextChapter(rotationRef.current);
      return true;
    }
    return false;
  }, [itemIndex, safeTotalItems, onSelectIndex, onNavigateNextChapter]);

  const goToPrev = useCallback(() => {
    if (itemIndex > 0) {
      setSlideEnterDir('prev');
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(10);
      }
      onSelectIndex(itemIndex - 1);
      return true;
    }
    if (onNavigatePrevChapter) {
      setSlideEnterDir('prev');
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(14);
      }
      onNavigatePrevChapter(rotationRef.current);
      return true;
    }
    return false;
  }, [itemIndex, onSelectIndex, onNavigatePrevChapter]);

  // Keyboard Left/Right navigation on desktop
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isRtl) goToPrev();
        else goToNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isRtl) goToNext();
        else goToPrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isRtl, goToNext, goToPrev]);

  const clearLongPressTimers = useCallback(() => {
    if (longPressRingTimerRef.current !== null) {
      window.clearTimeout(longPressRingTimerRef.current);
      longPressRingTimerRef.current = null;
    }
    if (longPressArmTimerRef.current !== null) {
      window.clearTimeout(longPressArmTimerRef.current);
      longPressArmTimerRef.current = null;
    }
  }, []);

  const hideLongPressRingSoon = useCallback((delayMs = 0) => {
    if (longPressRingHideTimerRef.current !== null) {
      window.clearTimeout(longPressRingHideTimerRef.current);
      longPressRingHideTimerRef.current = null;
    }
    if (delayMs <= 0) {
      setLongPressRing(null);
      return;
    }
    longPressRingHideTimerRef.current = window.setTimeout(() => {
      longPressRingHideTimerRef.current = null;
      setLongPressRing(null);
    }, delayMs);
  }, []);

  const stopEdgeAutoScroll = useCallback(() => {
    if (edgeScrollRafRef.current !== null) {
      window.cancelAnimationFrame(edgeScrollRafRef.current);
      edgeScrollRafRef.current = null;
    }
  }, []);

  // Scroll the given word's line smoothly to the vertical center of the viewport
  const scrollWordToCenter = useCallback((wordIdx: number, force = false) => {
    if (wordIdx < 0) return;
    const scrollEl = scrollContainerRef.current;
    const wordEl = wordSpanRefs.current[wordIdx];
    if (!scrollEl || !wordEl) return;

    const wordTop = getOffsetTopRelativeTo(wordEl, scrollEl);
    const wordHeight = wordEl.offsetHeight || 32;
    const wordCenterY = wordTop + wordHeight / 2;

    const prevLineTop = lastFollowedLineTopRef.current;
    const lineChanged = prevLineTop === null || Math.abs(wordCenterY - prevLineTop) > 10;

    if (!force && Date.now() < manualScrollPausedUntilRef.current) {
      return;
    }
    if (!force && !lineChanged) {
      return;
    }

    const maxScrollTop = Math.max(0, scrollEl.scrollHeight - scrollEl.clientHeight);
    const targetScrollTop = Math.max(
      0,
      Math.min(maxScrollTop, wordCenterY - scrollEl.clientHeight / 2)
    );
    const delta = Math.abs(targetScrollTop - scrollEl.scrollTop);

    lastFollowedLineTopRef.current = wordCenterY;

    if (force || delta > 14) {
      scrollEl.scrollTo({
        top: targetScrollTop,
        behavior: 'smooth',
      });
    }
  }, []);

  const pauseAutoFollowTemporarily = useCallback(() => {
    manualScrollPausedUntilRef.current = Date.now() + AUTO_FOLLOW_PAUSE_MS;
    if (resumeAutoFollowTimerRef.current !== null) {
      window.clearTimeout(resumeAutoFollowTimerRef.current);
    }
    resumeAutoFollowTimerRef.current = window.setTimeout(() => {
      resumeAutoFollowTimerRef.current = null;
      manualScrollPausedUntilRef.current = 0;
      if (activeWordIdxRef.current >= 0) {
        scrollWordToCenter(activeWordIdxRef.current, true);
      }
    }, AUTO_FOLLOW_PAUSE_MS + 80);
  }, [scrollWordToCenter]);

  const resumeAutoFollowNow = useCallback(() => {
    manualScrollPausedUntilRef.current = 0;
    if (resumeAutoFollowTimerRef.current !== null) {
      window.clearTimeout(resumeAutoFollowTimerRef.current);
      resumeAutoFollowTimerRef.current = null;
    }
  }, []);

  // Prevent browser native pinch-zoom globally inside the overlay AND prevent native scroll only when armed for line-marking
  useEffect(() => {
    if (!isOpen) return;
    const el = overlayRef.current;
    if (!el) return;

    const handleOverlayTouchMove = (e: TouchEvent) => {
      if (
        e.touches.length >= 2 ||
        pinchRef.current !== null ||
        gestureRef.current?.armed ||
        swipeRef.current?.locked === 'horizontal'
      ) {
        if (e.cancelable) e.preventDefault();
      }
    };

    const handleOverlayTouchStart = (e: TouchEvent) => {
      if (e.touches.length >= 2 || pinchRef.current !== null) {
        e.preventDefault();
      }
    };

    el.addEventListener('touchstart', handleOverlayTouchStart, { passive: false });
    el.addEventListener('touchmove', handleOverlayTouchMove, { passive: false });
    return () => {
      el.removeEventListener('touchstart', handleOverlayTouchStart);
      el.removeEventListener('touchmove', handleOverlayTouchMove);
    };
  }, [isOpen]);

  // Clean up timers & RAFs on unmount
  useEffect(() => {
    return () => {
      clearLongPressTimers();
      stopEdgeAutoScroll();
      if (longPressRingHideTimerRef.current !== null) {
        window.clearTimeout(longPressRingHideTimerRef.current);
      }
      if (resumeAutoFollowTimerRef.current !== null) {
        window.clearTimeout(resumeAutoFollowTimerRef.current);
      }
      if (pendingSingleTapTimerRef.current !== null) {
        window.clearTimeout(pendingSingleTapTimerRef.current);
      }
      if (toggleBadgeTimerRef.current !== null) {
        window.clearTimeout(toggleBadgeTimerRef.current);
      }
    };
  }, [clearLongPressTimers, stopEdgeAutoScroll]);

  // Hardware Back / Escape: dismiss scene palette first, then close Cinema Focus
  const handleBackOrEscape = useCallback(() => {
    if (isSceneMenuOpen) {
      setIsSceneMenuOpen(false);
      return;
    }
    onClose();
  }, [isSceneMenuOpen, onClose]);

  useBodyScrollLock(isOpen);
  useBackCloseHandler(isOpen, handleBackOrEscape);

  // Reset per-dhikr word states when switching items
  useEffect(() => {
    clearLongPressTimers();
    stopEdgeAutoScroll();
    hideLongPressRingSoon(0);
    gestureRef.current = null;
    lastQuickTapRef.current = null;
    if (pendingSingleTapTimerRef.current !== null) {
      window.clearTimeout(pendingSingleTapTimerRef.current);
      pendingSingleTapTimerRef.current = null;
    }
    setToggleBadge(null);
    lastFollowedLineTopRef.current = null;
    resumeAutoFollowNow();
    setDrawnRange(null);
    setDragTrailPoints([]);
    setDrawnRowLines([]);
    setRangeSyncWordIdx(null);
    setManualReadIdx(-1);
    setDropletBox(null);
    setRangeProgress(null);
    dhikrAudioPlayer.stopExactWord();
    dhikrAudioPlayer.endFingerSyncSession(true);
    wordSpanRefs.current = {};
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [
    item.id,
    chapter.id,
    clearLongPressTimers,
    stopEdgeAutoScroll,
    hideLongPressRingSoon,
    resumeAutoFollowNow,
  ]);

  const wasOpenRef = useRef(false);

  // Apply initialRotation when opening & clean up range/word audio when closing
  useEffect(() => {
    if (isOpen) {
      const justOpened = !wasOpenRef.current;
      wasOpenRef.current = true;
      setRotationDeg(initialRotation);
      if (justOpened) {
        setLiveRotDelta(0);
        setZoomScale(1.12);
        setLivePinchRatio(1);
        setIsSceneMenuOpen(false);
      }
      lastFollowedLineTopRef.current = null;
      resumeAutoFollowNow();
    } else {
      wasOpenRef.current = false;
      clearLongPressTimers();
      stopEdgeAutoScroll();
      hideLongPressRingSoon(0);
      gestureRef.current = null;
      lastQuickTapRef.current = null;
      if (pendingSingleTapTimerRef.current !== null) {
        window.clearTimeout(pendingSingleTapTimerRef.current);
        pendingSingleTapTimerRef.current = null;
      }
      setToggleBadge(null);
      resumeAutoFollowNow();
      dhikrAudioPlayer.stopExactWord();
      dhikrAudioPlayer.endFingerSyncSession(true);
      setIsSceneMenuOpen(false);
      setDrawnRange(null);
      setDragTrailPoints([]);
      setDrawnRowLines([]);
      setRangeSyncWordIdx(null);
      setRangeProgress(null);
    }
  }, [
    isOpen,
    initialRotation,
    clearLongPressTimers,
    stopEdgeAutoScroll,
    hideLongPressRingSoon,
    resumeAutoFollowNow,
  ]);

  // Silently warm up & acoustically analyze dhikr audio when focus modal is open
  useEffect(() => {
    if (!isOpen) return;
    void dhikrAudioPlayer.preloadForFingerSync(chapter.id, item, language);
    return () => {
      dhikrAudioPlayer.stopExactWord();
      dhikrAudioPlayer.endFingerSyncSession(true);
      setDrawnRange(null);
      setDragTrailPoints([]);
      setRangeSyncWordIdx(null);
      setRangeProgress(null);
    };
  }, [isOpen, chapter.id, item, language, audio.preferences.reciterId]);

  const isTrackActive =
    audio.activeTrack?.chapterId === chapter.id && audio.activeTrack?.dhikrId === item.id;
  const activeReciterId =
    isTrackActive && audio.activeTrack?.reciterId
      ? audio.activeTrack.reciterId
      : resolveEffectiveReciterId(audio.preferences.reciterId, chapter.id, item.id)
          .effectiveReciterId;

  const { segments, wordCount } = useMemo(() => {
    const built = buildDhikrWordSegments(item.text, activeReciterId, chapter.id, item.id);
    const analyzed = dhikrAudioPlayer.getAnalyzedWordTimings(
      chapter.id,
      item,
      language,
      activeReciterId
    );
    return {
      segments: applyAnalyzedWordTimings(built.segments, analyzed),
      wordCount: built.wordCount,
    };
  }, [item, language, activeReciterId, chapter.id, audio.timingsVersion]);

  const wordsOnly = useMemo(
    () => segments.filter((s): s is DhikrWordSegment => s.isWord && s.wordIndex >= 0),
    [segments]
  );

  const getWordTiming = useCallback(
    (wordIdx: number) => {
      const seg = wordsOnly.find((w) => w.wordIndex === wordIdx);
      return {
        startSec: seg?.startSec,
        endSec: seg?.endSec,
        startRatio: seg?.startRatio ?? 0,
        endRatio: seg?.endRatio ?? 1,
      };
    },
    [wordsOnly]
  );

  const playFromWord = useCallback(
    (wordIdx: number) => {
      const timing = getWordTiming(wordIdx);
      const chapterTitle = getTranslatedChapterTitle(chapter.title, language);
      const upcomingItems = chapter.items.slice(itemIndex + 1);
      resumeAutoFollowNow();
      setManualReadIdx(wordIdx - 1);
      void dhikrAudioPlayer.playSingleFromWord(
        chapter.id,
        item,
        language,
        {
          wordIdx,
          startSec: timing.startSec,
          startRatio: timing.startRatio,
        },
        chapterTitle,
        upcomingItems
      );
      window.setTimeout(() => {
        scrollWordToCenter(wordIdx, true);
      }, 60);
    },
    [
      chapter.id,
      chapter.title,
      chapter.items,
      item,
      itemIndex,
      language,
      getWordTiming,
      resumeAutoFollowNow,
      scrollWordToCenter,
    ]
  );

  const handleSelectAmbientScene = useCallback(
    (scene: AmbientSceneId) => {
      saveAmbientScenePreference(scene);
      if (onChangeAmbientScene) {
        onChangeAmbientScene(scene);
      } else {
        setInternalScene(scene);
      }
      setIsSceneMenuOpen(false);
    },
    [onChangeAmbientScene]
  );

  const [audioSyncState, setAudioSyncState] = useState<{
    activeWordIdx: number;
    readThroughIdx: number;
  }>({
    activeWordIdx: -1,
    readThroughIdx: -1,
  });

  const audioTrackingActive =
    isTrackActive && (audio.status === 'playing' || audio.status === 'paused');

  const isRangePlaying = rangeProgress !== null;

  useEffect(() => {
    if (!isOpen || !audioTrackingActive || wordCount === 0) {
      setAudioSyncState({ activeWordIdx: -1, readThroughIdx: -1 });
      return;
    }

    const syncNow = () => {
      const { currentTime, duration } = dhikrAudioPlayer.getPlaybackProgress();
      const next = findWordSyncState(
        segments,
        currentTime,
        duration,
        audio.activeTrack?.mainTextRatio ?? 1
      );
      setAudioSyncState((prev) =>
        prev.activeWordIdx === next.activeWordIdx && prev.readThroughIdx === next.readThroughIdx
          ? prev
          : { activeWordIdx: next.activeWordIdx, readThroughIdx: next.readThroughIdx }
      );
    };

    syncNow();
    if (audio.status !== 'playing') return;

    let rafId = 0;
    const tick = () => {
      syncNow();
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    isOpen,
    audioTrackingActive,
    audio.status,
    audio.activeTrack?.mainTextRatio,
    isRangePlaying,
    segments,
    wordCount,
  ]);

  useEffect(() => {
    if (isTrackActive && audio.status === 'playing' && audioSyncState.activeWordIdx >= 0) {
      setManualReadIdx(-1);
    }
  }, [isTrackActive, audio.status, audioSyncState.activeWordIdx]);

  // Effective displayed active word & read-through index
  const effectiveActiveWordIdx =
    rangeSyncWordIdx !== null
      ? rangeSyncWordIdx
      : drawnRange?.isDrawing
      ? -1
      : audioSyncState.activeWordIdx;

  activeWordIdxRef.current = effectiveActiveWordIdx;

  const effectiveReadThroughIdx =
    rangeSyncWordIdx !== null
      ? Math.max(manualReadIdx, rangeSyncWordIdx - 1)
      : drawnRange?.isDrawing
      ? -1
      : audioSyncState.activeWordIdx >= 0 || audioSyncState.readThroughIdx >= 0
      ? audioSyncState.readThroughIdx
      : manualReadIdx;

  // Measure active word span's unrotated local position for the floating Water-Droplet Lens
  const updateDropletPosition = useCallback(() => {
    if (effectiveActiveWordIdx < 0) {
      setDropletBox(null);
      return;
    }
    const wordEl = wordSpanRefs.current[effectiveActiveWordIdx];
    const wrapEl = textWrapRef.current;
    if (!wordEl || !wrapEl) {
      setDropletBox(null);
      return;
    }
    setDropletBox({
      left: wordEl.offsetLeft,
      top: wordEl.offsetTop,
      width: wordEl.offsetWidth,
      height: wordEl.offsetHeight,
    });
  }, [effectiveActiveWordIdx]);

  // Measure continuous per-row underline bars across drawnRange [startIdx .. endIdx]
  const updateDrawnRowLines = useCallback(() => {
    if (!drawnRange || !textWrapRef.current) {
      setDrawnRowLines([]);
      return;
    }
    const minIdx = Math.min(drawnRange.startIdx, drawnRange.endIdx);
    const maxIdx = Math.max(drawnRange.startIdx, drawnRange.endIdx);
    const rows: Array<{
      left: number;
      right: number;
      top: number;
      bottom: number;
      height: number;
    }> = [];

    for (let w = minIdx; w <= maxIdx; w++) {
      const span = wordSpanRefs.current[w];
      if (!span) continue;
      const sLeft = span.offsetLeft;
      const sRight = sLeft + span.offsetWidth;
      const sTop = span.offsetTop;
      const sHeight = span.offsetHeight || 28;
      const sBottom = sTop + sHeight;

      const lastRow = rows[rows.length - 1];
      if (lastRow && Math.abs(sTop - lastRow.top) <= Math.max(12, lastRow.height * 0.58)) {
        lastRow.left = Math.min(lastRow.left, sLeft);
        lastRow.right = Math.max(lastRow.right, sRight);
        lastRow.bottom = Math.max(lastRow.bottom, sBottom);
        lastRow.height = Math.max(lastRow.height, sHeight);
      } else {
        rows.push({
          left: sLeft,
          right: sRight,
          top: sTop,
          bottom: sBottom,
          height: sHeight,
        });
      }
    }

    setDrawnRowLines(
      rows.map((r) => ({
        left: Math.max(0, r.left - 4),
        right: r.right + 4,
        y: r.bottom - Math.max(2, r.height * 0.12),
      }))
    );
  }, [drawnRange]);

  useEffect(() => {
    updateDropletPosition();
    updateDrawnRowLines();
  }, [updateDropletPosition, updateDrawnRowLines, zoomScale, rotationDeg, item.text]);

  // Smooth auto-follow: keep the active/tracked word's line centered in the viewport
  useEffect(() => {
    if (!isOpen || effectiveActiveWordIdx < 0 || drawnRange?.isDrawing) return;
    scrollWordToCenter(effectiveActiveWordIdx, false);
  }, [isOpen, effectiveActiveWordIdx, drawnRange?.isDrawing, scrollWordToCenter]);

  // Re-center active word & re-measure overlays whenever zoom or rotation settles
  useEffect(() => {
    if (!isOpen) return;
    const id = window.setTimeout(() => {
      updateDropletPosition();
      updateDrawnRowLines();
      if (activeWordIdxRef.current >= 0) {
        scrollWordToCenter(activeWordIdxRef.current, true);
      }
    }, 80);
    return () => window.clearTimeout(id);
  }, [isOpen, zoomScale, rotationDeg, updateDropletPosition, updateDrawnRowLines, scrollWordToCenter]);

  useEffect(() => {
    if (!isOpen) return;
    const onResize = () => {
      updateDropletPosition();
      updateDrawnRowLines();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isOpen, updateDropletPosition, updateDrawnRowLines]);

  // Convert viewport client coordinates into local unrotated stage coordinates
  const clientToStageLocal = useCallback((clientX: number, clientY: number) => {
    const stageEl = stageRef.current;
    if (!stageEl) return { x: clientX, y: clientY };
    const rect = stageEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const totalRotRad = ((rotationRef.current + liveRotDeltaRef.current) * Math.PI) / 180;
    const cos = Math.cos(-totalRotRad);
    const sin = Math.sin(-totalRotRad);
    const localW = stageEl.clientWidth || rect.width;
    const localH = stageEl.clientHeight || rect.height;
    return {
      x: localW / 2 + (dx * cos - dy * sin),
      y: localH / 2 + (dx * sin + dy * cos),
    };
  }, []);

  // Convert viewport client coordinates into unrotated textWrapRef local coordinates
  const clientToTextWrapLocal = useCallback((clientX: number, clientY: number) => {
    const wrapEl = textWrapRef.current;
    if (!wrapEl) return { x: 0, y: 0 };
    const rect = wrapEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const totalRotRad = ((rotationRef.current + liveRotDeltaRef.current) * Math.PI) / 180;
    const cos = Math.cos(-totalRotRad);
    const sin = Math.sin(-totalRotRad);
    const localW = wrapEl.clientWidth || rect.width;
    const localH = wrapEl.clientHeight || rect.height;
    return {
      x: localW / 2 + (dx * cos - dy * sin),
      y: localH / 2 + (dx * sin + dy * cos),
    };
  }, []);

  const spawnWaterEffect = useCallback(
    (clientX: number, clientY: number, kind: 'ripple' | 'shimmer') => {
      if (
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      const { x, y } = clientToStageLocal(clientX, clientY);
      const id = Date.now() + Math.random();
      const size = kind === 'ripple' ? 56 : 16;
      setRipples((prev) => [...prev.slice(-14), { id, x, y, size, kind }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((r) => r.id !== id));
      }, kind === 'ripple' ? 640 : 500);
    },
    [clientToStageLocal]
  );

  // Hit-test word under pointer (works cleanly at 0°, 90°, -90°)
  const findWordIndexAtPoint = useCallback((clientX: number, clientY: number): number | null => {
    if (typeof document === 'undefined') return null;
    const els = document.elementsFromPoint(clientX, clientY);
    for (const el of els) {
      if (el instanceof HTMLElement && el.dataset.wordIndex !== undefined) {
        const idx = Number(el.dataset.wordIndex);
        if (Number.isFinite(idx)) return idx;
      }
    }
    // Nearest word fallback within a forgiving radius when finger slides between words/lines
    let bestIdx: number | null = null;
    let bestDist = 56;
    for (const [k, span] of Object.entries(wordSpanRefs.current)) {
      if (!span) continue;
      const r = span.getBoundingClientRect();
      const clampedX = Math.max(r.left, Math.min(r.right, clientX));
      const clampedY = Math.max(r.top, Math.min(r.bottom, clientY));
      const dist = Math.hypot(clientX - clampedX, clientY - clampedY);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = Number(k);
      }
    }
    return bestIdx;
  }, []);

  // Gentle auto-scroll when dragging a drawn line selection close to the top/bottom edge
  const updateEdgeAutoScroll = useCallback(
    (clientX: number, clientY: number) => {
      const g = gestureRef.current;
      const scrollEl = scrollContainerRef.current;
      if (!g || !g.isDrawing || !scrollEl) {
        stopEdgeAutoScroll();
        return;
      }
      const { y: localY } = clientToStageLocal(clientX, clientY);
      const viewH = scrollEl.clientHeight || 500;
      const edgeZone = 72;
      let speed = 0;

      if (localY < edgeZone + 44) {
        speed = -Math.max(2, ((edgeZone + 44 - localY) / edgeZone) * 7.5);
      } else if (localY > viewH - edgeZone) {
        speed = Math.max(2, ((localY - (viewH - edgeZone)) / edgeZone) * 7.5);
      }

      if (speed === 0) {
        stopEdgeAutoScroll();
        return;
      }

      if (edgeScrollRafRef.current !== null) return;
      const step = () => {
        const activeG = gestureRef.current;
        const sc = scrollContainerRef.current;
        if (!activeG || !activeG.isDrawing || !sc) {
          edgeScrollRafRef.current = null;
          return;
        }
        const { y: curLocalY } = clientToStageLocal(activeG.lastClientX, activeG.lastClientY);
        const curViewH = sc.clientHeight || 500;
        let curSpeed = 0;
        if (curLocalY < edgeZone + 44) {
          curSpeed = -Math.max(2, ((edgeZone + 44 - curLocalY) / edgeZone) * 7.5);
        } else if (curLocalY > curViewH - edgeZone) {
          curSpeed = Math.max(2, ((curLocalY - (curViewH - edgeZone)) / edgeZone) * 7.5);
        }
        if (curSpeed === 0) {
          edgeScrollRafRef.current = null;
          return;
        }
        sc.scrollTop += curSpeed;
        const hit = findWordIndexAtPoint(activeG.lastClientX, activeG.lastClientY);
        if (hit !== null && activeG.anchorWordIdx !== null) {
          activeG.currentWordIdx = hit;
          const sIdx = Math.min(activeG.anchorWordIdx, hit);
          const eIdx = Math.max(activeG.anchorWordIdx, hit);
          setDrawnRange({
            startIdx: sIdx,
            endIdx: eIdx,
            isDrawing: true,
            isReciting: false,
          });
        }
        edgeScrollRafRef.current = window.requestAnimationFrame(step);
      };
      edgeScrollRafRef.current = window.requestAnimationFrame(step);
    },
    [clientToStageLocal, findWordIndexAtPoint, stopEdgeAutoScroll]
  );

  // Recite a drawn line passage [minIdx .. maxIdx] cleanly with live word-droplet tracking
  const reciteDrawnRange = useCallback(
    (rawStartIdx: number, rawEndIdx: number) => {
      const minIdx = Math.max(0, Math.min(rawStartIdx, rawEndIdx));
      const maxIdx = Math.max(minIdx, Math.max(rawStartIdx, rawEndIdx));
      const startTiming = getWordTiming(minIdx);
      const endTiming = getWordTiming(maxIdx);
      const mainRatio = audio.activeTrack?.mainTextRatio ?? 1;

      resumeAutoFollowNow();
      setDrawnRange({
        startIdx: minIdx,
        endIdx: maxIdx,
        isDrawing: false,
        isReciting: true,
      });
      setRangeSyncWordIdx(minIdx);
      setManualReadIdx(minIdx - 1);
      window.setTimeout(() => {
        scrollWordToCenter(minIdx, true);
      }, 60);

      void dhikrAudioPlayer.playExactRange(
        chapter.id,
        item,
        language,
        minIdx,
        maxIdx,
        {
          startSec: startTiming.startSec,
          endSec: endTiming.endSec,
          startRatio: startTiming.startRatio,
          endRatio: endTiming.endRatio,
        },
        (absTime, dur, clipStartSec, clipEndSec) => {
          setRangeProgress({
            currentTime: absTime,
            duration: dur,
            clipStart: clipStartSec,
            clipEnd: clipEndSec,
          });
          const sync = findWordSyncState(segments, absTime, dur, mainRatio);
          if (sync.activeWordIdx >= 0) {
            const clamped = Math.max(minIdx, Math.min(maxIdx, sync.activeWordIdx));
            setRangeSyncWordIdx((prev) => (prev === clamped ? prev : clamped));
            setManualReadIdx((prev) => {
              const target = clamped - 1;
              return prev === target ? prev : target;
            });
          }
        },
        () => {
          setDrawnRange(null);
          setRangeSyncWordIdx(null);
          setRangeProgress(null);
          setManualReadIdx(-1);
        }
      );
    },
    [
      chapter.id,
      item,
      language,
      getWordTiming,
      audio.activeTrack?.mainTextRatio,
      segments,
      resumeAutoFollowNow,
      scrollWordToCenter,
    ]
  );

  // Unified gesture start: starts 1.0s hold timer for line-marking while leaving native scroll unblocked
  const beginWordGesture = useCallback(
    (source: 'touch' | 'mouse', clientX: number, clientY: number) => {
      if (isTwoFingerActiveRef.current || pinchRef.current) return;
      if (isSceneMenuOpen) {
        setIsSceneMenuOpen(false);
      }

      clearLongPressTimers();
      stopEdgeAutoScroll();

      const hitWord = findWordIndexAtPoint(clientX, clientY);
      const stagePt = clientToStageLocal(clientX, clientY);
      const ringKey = Date.now() + Math.random();

      gestureRef.current = {
        source,
        startX: clientX,
        startY: clientY,
        lastClientX: clientX,
        lastClientY: clientY,
        anchorWordIdx: hitWord,
        currentWordIdx: hitWord,
        armed: false,
        isDrawing: false,
        movedBeforeArm: false,
        lastShimmerAt: Date.now(),
      };

      // Delay visual ring by 110ms so instant taps feel crisp without flashing a ring
      longPressRingTimerRef.current = window.setTimeout(() => {
        longPressRingTimerRef.current = null;
        const g = gestureRef.current;
        if (!g || g.source !== source || g.movedBeforeArm || g.armed || pinchRef.current) return;
        setLongPressRing({
          key: ringKey,
          x: stagePt.x,
          y: stagePt.y,
          armed: false,
        });
      }, LONG_PRESS_RING_DELAY_MS);

      // Exact 1.0s long-press activates line-marking/highlighting mode
      longPressArmTimerRef.current = window.setTimeout(() => {
        longPressArmTimerRef.current = null;
        const g = gestureRef.current;
        if (!g || g.source !== source || g.movedBeforeArm || pinchRef.current) return;

        g.armed = true;
        g.isDrawing = true;
        const anchor = g.anchorWordIdx ?? findWordIndexAtPoint(g.lastClientX, g.lastClientY);
        g.anchorWordIdx = anchor;
        g.currentWordIdx = anchor;

        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate([22, 32, 14]);
        }

        setLongPressRing({
          key: ringKey,
          x: stagePt.x,
          y: stagePt.y,
          armed: true,
        });
        hideLongPressRingSoon(340);

        dhikrAudioPlayer.stopExactWord();
        setRangeSyncWordIdx(null);
        setRangeProgress(null);
        setManualReadIdx(-1);

        const localPt = clientToTextWrapLocal(g.lastClientX, g.lastClientY);
        setDragTrailPoints([localPt]);

        if (anchor !== null) {
          setDrawnRange({
            startIdx: anchor,
            endIdx: anchor,
            isDrawing: true,
            isReciting: false,
          });
        }
      }, LONG_PRESS_DURATION_MS);
    },
    [
      isSceneMenuOpen,
      clearLongPressTimers,
      stopEdgeAutoScroll,
      findWordIndexAtPoint,
      clientToStageLocal,
      clientToTextWrapLocal,
      hideLongPressRingSoon,
    ]
  );

  const moveWordGesture = useCallback(
    (source: 'touch' | 'mouse', clientX: number, clientY: number) => {
      const g = gestureRef.current;
      if (!g || g.source !== source || isTwoFingerActiveRef.current || pinchRef.current) return;

      g.lastClientX = clientX;
      g.lastClientY = clientY;

      if (!g.armed) {
        const moved = Math.hypot(clientX - g.startX, clientY - g.startY);
        if (moved > MOVE_CANCEL_THRESHOLD_PX) {
          // User is scrolling: cancel 1s hold timer and let native vertical scroll glide freely
          g.movedBeforeArm = true;
          clearLongPressTimers();
          hideLongPressRingSoon(0);
          pauseAutoFollowTemporarily();
        }
        return;
      }

      // Armed line-marking mode: track finger & highlight words/rows with luminous trail
      const now = Date.now();
      if (now - g.lastShimmerAt > 56) {
        g.lastShimmerAt = now;
        spawnWaterEffect(clientX, clientY, 'shimmer');
      }

      const localPt = clientToTextWrapLocal(clientX, clientY);
      setDragTrailPoints((prev) => {
        const last = prev[prev.length - 1];
        if (!last || Math.hypot(localPt.x - last.x, localPt.y - last.y) >= 4) {
          return [...prev.slice(-139), localPt];
        }
        return prev;
      });

      const hitWord = findWordIndexAtPoint(clientX, clientY);
      if (hitWord !== null) {
        if (g.anchorWordIdx === null) {
          g.anchorWordIdx = hitWord;
        }
        if (hitWord !== g.currentWordIdx) {
          g.currentWordIdx = hitWord;
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(6);
          }
        }
        const startIdx = Math.min(g.anchorWordIdx, hitWord);
        const endIdx = Math.max(g.anchorWordIdx, hitWord);
        setDrawnRange((prev) =>
          prev &&
          prev.isDrawing &&
          prev.startIdx === startIdx &&
          prev.endIdx === endIdx
            ? prev
            : {
                startIdx,
                endIdx,
                isDrawing: true,
                isReciting: false,
              }
        );
      }

      updateEdgeAutoScroll(clientX, clientY);
    },
    [
      clearLongPressTimers,
      hideLongPressRingSoon,
      pauseAutoFollowTemporarily,
      spawnWaterEffect,
      clientToTextWrapLocal,
      findWordIndexAtPoint,
      updateEdgeAutoScroll,
    ]
  );

  const endWordGesture = useCallback(
    (source: 'touch' | 'mouse', clientX: number, clientY: number, cancelled = false) => {
      const g = gestureRef.current;
      if (!g || g.source !== source) return;
      gestureRef.current = null;
      clearLongPressTimers();
      stopEdgeAutoScroll();

      if (g.armed && g.isDrawing) {
        setDragTrailPoints([]);
        if (cancelled) {
          setDrawnRange(null);
          return;
        }
        const endWord = g.currentWordIdx ?? findWordIndexAtPoint(clientX, clientY);
        const startWord = g.anchorWordIdx ?? endWord;
        if (startWord !== null && endWord !== null) {
          reciteDrawnRange(startWord, endWord);
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(12);
          }
        } else {
          setDrawnRange(null);
        }
        return;
      }

      hideLongPressRingSoon(0);
      if (cancelled || g.movedBeforeArm) {
        return;
      }

      // Check for double-tap (Play / Pause toggle) within DOUBLE_TAP_WINDOW_MS
      const now = Date.now();
      const prevTap = lastQuickTapRef.current;
      const isDoubleTap =
        prevTap !== null &&
        now - prevTap.at <= DOUBLE_TAP_WINDOW_MS &&
        Math.hypot(clientX - prevTap.x, clientY - prevTap.y) <= DOUBLE_TAP_MAX_DIST_PX;

      if (isDoubleTap) {
        lastQuickTapRef.current = null;
        if (pendingSingleTapTimerRef.current !== null) {
          window.clearTimeout(pendingSingleTapTimerRef.current);
          pendingSingleTapTimerRef.current = null;
        }

        const stagePt = clientToStageLocal(clientX, clientY);
        let action: 'play' | 'pause' = 'play';

        if (isRangePlaying || drawnRange?.isReciting) {
          dhikrAudioPlayer.stopExactWord();
          setDrawnRange(null);
          setRangeSyncWordIdx(null);
          setRangeProgress(null);
          action = 'pause';
        } else if (isTrackActive && audio.status === 'playing') {
          dhikrAudioPlayer.pause();
          action = 'pause';
        } else if (isTrackActive && audio.status === 'paused') {
          resumeAutoFollowNow();
          dhikrAudioPlayer.resume();
          action = 'play';
        } else {
          resumeAutoFollowNow();
          onListen(item, itemIndex);
          action = 'play';
        }

        if (toggleBadgeTimerRef.current !== null) {
          window.clearTimeout(toggleBadgeTimerRef.current);
        }
        setToggleBadge({
          key: now + Math.random(),
          x: stagePt.x,
          y: stagePt.y,
          action,
        });
        toggleBadgeTimerRef.current = window.setTimeout(() => {
          toggleBadgeTimerRef.current = null;
          setToggleBadge(null);
        }, 560);

        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(14);
        }
        return;
      }

      // First quick tap: wait briefly for a potential second tap before jumping to the word
      lastQuickTapRef.current = { at: now, x: clientX, y: clientY };
      const tappedWord = g.anchorWordIdx ?? findWordIndexAtPoint(clientX, clientY);
      if (pendingSingleTapTimerRef.current !== null) {
        window.clearTimeout(pendingSingleTapTimerRef.current);
      }
      pendingSingleTapTimerRef.current = window.setTimeout(() => {
        pendingSingleTapTimerRef.current = null;
        lastQuickTapRef.current = null;
        if (drawnRange) {
          dhikrAudioPlayer.stopExactWord();
          setDrawnRange(null);
          setRangeSyncWordIdx(null);
          setRangeProgress(null);
        }
        if (tappedWord !== null) {
          playFromWord(tappedWord);
          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(10);
          }
        }
      }, DOUBLE_TAP_WINDOW_MS);

      spawnWaterEffect(clientX, clientY, 'ripple');
    },
    [
      clearLongPressTimers,
      stopEdgeAutoScroll,
      hideLongPressRingSoon,
      findWordIndexAtPoint,
      reciteDrawnRange,
      spawnWaterEffect,
      clientToStageLocal,
      isRangePlaying,
      drawnRange,
      isTrackActive,
      audio.status,
      resumeAutoFollowNow,
      onListen,
      item,
      itemIndex,
      playFromWord,
    ]
  );

  // Two-finger Touch Gestures: Pinch Zoom (up to 4.5×) + Rotation; single-finger horizontal swipe for prev/next dhikr & chapter
  const clientDeltaToStageLocal = useCallback((rawDx: number, rawDy: number) => {
    const totalRotRad = ((rotationRef.current + liveRotDeltaRef.current) * Math.PI) / 180;
    const cos = Math.cos(-totalRotRad);
    const sin = Math.sin(-totalRotRad);
    return {
      dx: rawDx * cos - rawDy * sin,
      dy: rawDx * sin + rawDy * cos,
    };
  }, []);

  const handleOverlayTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length === 2) {
        swipeRef.current = null;
        setIsSwipeDragging(false);
        setSwipeOffsetX(0);
        clearLongPressTimers();
        stopEdgeAutoScroll();
        hideLongPressRingSoon(0);
        if (gestureRef.current?.isDrawing) {
          setDrawnRange(null);
          setDragTrailPoints([]);
        }
        gestureRef.current = null;
        lastQuickTapRef.current = null;
        if (pendingSingleTapTimerRef.current !== null) {
          window.clearTimeout(pendingSingleTapTimerRef.current);
          pendingSingleTapTimerRef.current = null;
        }
        setIsTwoFingerActive(true);

        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        const angle = (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;
        pinchRef.current = {
          startDist: Math.max(10, dist),
          startAngle: angle,
          startZoom: zoomRef.current,
          startRot: rotationRef.current,
          latestZoom: zoomRef.current,
          latestRotDelta: 0,
          mode: 'undecided',
        };
        return;
      }

      if (e.touches.length === 1 && !pinchRef.current && !isSceneMenuOpen) {
        const target = e.target as HTMLElement | null;
        if (target?.closest('button, [data-no-cinema-swipe="true"]')) {
          swipeRef.current = null;
          return;
        }
        const t0 = e.touches[0];
        swipeRef.current = {
          startX: t0.clientX,
          startY: t0.clientY,
          startedAt: Date.now(),
          lastDx: 0,
          locked: 'none',
        };
      }
    },
    [clearLongPressTimers, stopEdgeAutoScroll, hideLongPressRingSoon, isSceneMenuOpen]
  );

  const handleOverlayTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const p = pinchRef.current;
      if (p && e.touches.length === 2) {
        const t0 = e.touches[0];
        const t1 = e.touches[1];
        const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
        const angle = (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;

        const rawScaleRatio = dist / p.startDist;
        const amplifiedRatio =
          rawScaleRatio > 1 ? 1 + (rawScaleRatio - 1) * 1.35 : rawScaleRatio;
        const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, p.startZoom * amplifiedRatio));
        const rawDeltaAngle = normalizeDegDelta(angle - p.startAngle);
        const absAngle = Math.abs(rawDeltaAngle);

        const ROTATE_DEADZONE_DEG = 22;
        const ZOOM_LOCK_RATIO_DELTA = 0.12;

        if (p.mode === 'undecided') {
          if (Math.abs(rawScaleRatio - 1) >= ZOOM_LOCK_RATIO_DELTA && absAngle < ROTATE_DEADZONE_DEG) {
            p.mode = 'zoom';
          } else if (absAngle >= ROTATE_DEADZONE_DEG) {
            p.mode = 'rotate';
          }
        }

        const effectiveRotDelta =
          p.mode === 'rotate'
            ? rawDeltaAngle - Math.sign(rawDeltaAngle) * ROTATE_DEADZONE_DEG
            : 0;

        p.latestZoom = nextZoom;
        p.latestRotDelta = effectiveRotDelta;

        setLivePinchRatio(nextZoom / p.startZoom);
        setLiveRotDelta(effectiveRotDelta);
        return;
      }

      const sw = swipeRef.current;
      if (!sw || e.touches.length !== 1 || gestureRef.current?.armed) {
        return;
      }

      const t0 = e.touches[0];
      const { dx, dy } = clientDeltaToStageLocal(t0.clientX - sw.startX, t0.clientY - sw.startY);
      sw.lastDx = dx;

      if (sw.locked === 'none') {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx) * 1.1) {
          sw.locked = 'vertical';
          return;
        }
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          sw.locked = 'horizontal';
          clearLongPressTimers();
          hideLongPressRingSoon(0);
          if (gestureRef.current) {
            gestureRef.current.movedBeforeArm = true;
          }
          setIsSwipeDragging(true);
        }
      }

      if (sw.locked === 'horizontal') {
        const wantsNext = isRtl ? dx > 0 : dx < 0;
        const canMove = wantsNext ? canGoNext : canGoPrev;
        const damped = canMove ? dx * 0.72 : dx * 0.22;
        setSwipeOffsetX(Math.max(-140, Math.min(140, damped)));
      }
    },
    [clientDeltaToStageLocal, clearLongPressTimers, hideLongPressRingSoon, isRtl, canGoNext, canGoPrev]
  );

  const handleOverlayTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const p = pinchRef.current;
      if (p) {
        if (e.touches.length < 2) {
          pinchRef.current = null;
          setIsTwoFingerActive(false);
          setLivePinchRatio(1);
          setLiveRotDelta(0);

          const settledZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, p.latestZoom));
          setZoomScale(settledZoom);

          // Snap rotation cleanly to Portrait (0°) or Landscape (±90°) only on deliberate rotation
          if (p.mode === 'rotate') {
            const d = p.latestRotDelta;
            if (p.startRot === 0) {
              if (d >= 16) setRotationDeg(90);
              else if (d <= -16) setRotationDeg(-90);
            } else if (p.startRot === 90) {
              if (d <= -16) setRotationDeg(0);
              else if (d >= 90) setRotationDeg(-90);
            } else if (p.startRot === -90) {
              if (d >= 16) setRotationDeg(0);
              else if (d <= -90) setRotationDeg(90);
            }
          }
        }
        return;
      }

      const sw = swipeRef.current;
      swipeRef.current = null;
      if (sw && sw.locked === 'horizontal') {
        const elapsed = Math.max(1, Date.now() - sw.startedAt);
        const absDx = Math.abs(sw.lastDx);
        const velocity = absDx / elapsed;
        const shouldCommit = absDx >= 56 || (elapsed < 340 && velocity >= 0.42 && absDx >= 30);

        setIsSwipeDragging(false);
        setSwipeOffsetX(0);

        if (shouldCommit) {
          const wantsNext = isRtl ? sw.lastDx > 0 : sw.lastDx < 0;
          if (wantsNext) {
            goToNext();
          } else {
            goToPrev();
          }
        }
      } else {
        setIsSwipeDragging(false);
        setSwipeOffsetX(0);
      }
    },
    [isRtl, goToNext, goToPrev]
  );

  // Desktop Ctrl+Wheel smooth zoom (up to 4.5×); regular wheel scrolls vertically & pauses auto-follow
  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setZoomScale((prev) => Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev - e.deltaY * 0.0032)));
      } else {
        pauseAutoFollowTemporarily();
      }
    },
    [pauseAutoFollowTemporarily]
  );

  // Audio progress bar for tracking strip integrated with the Source & Takhrij bar
  const clipStart = isTrackActive ? audio.activeTrack?.clipStartSec ?? 0 : 0;
  const rawClipEnd = isTrackActive ? audio.activeTrack?.clipEndSec ?? 0 : 0;
  const clipEnd =
    rawClipEnd > clipStart
      ? audio.duration > 0
        ? Math.min(rawClipEnd, audio.duration)
        : rawClipEnd
      : audio.duration;
  const isSlicedClip =
    rawClipEnd > 0 && audio.duration > 0 && (clipStart > 0.1 || clipEnd < audio.duration - 0.18);
  const displayDuration = isSlicedClip ? Math.max(0.1, clipEnd - clipStart) : audio.duration;
  const displayCurrentTime = isSlicedClip
    ? Math.max(0, Math.min(displayDuration, audio.currentTime - clipStart))
    : audio.currentTime;
  const audioProgressPct =
    isTrackActive && displayDuration > 0
      ? Math.min(100, Math.max(0, (displayCurrentTime / displayDuration) * 100))
      : 0;

  const isLandscape = Math.abs(rotationDeg) === 90;
  const totalStageRotation = rotationDeg + liveRotDelta;
  const effectiveZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoomScale * livePinchRatio));
  // Gently tighten leading at very high zoom so Arabic diacritics breathe without vast vertical gaps
  const effectiveLineHeight = Number(
    Math.max(1.38, 2.05 - Math.max(0, effectiveZoom - 1.4) * 0.13).toFixed(2)
  );

  const dragTrailPathD = useMemo(() => {
    if (dragTrailPoints.length < 2) return '';
    let d = `M ${dragTrailPoints[0].x.toFixed(1)} ${dragTrailPoints[0].y.toFixed(1)}`;
    for (let i = 1; i < dragTrailPoints.length; i++) {
      const prev = dragTrailPoints[i - 1];
      const curr = dragTrailPoints[i];
      const mx = ((prev.x + curr.x) / 2).toFixed(1);
      const my = ((prev.y + curr.y) / 2).toFixed(1);
      d += ` Q ${prev.x.toFixed(1)} ${prev.y.toFixed(1)} ${mx} ${my}`;
    }
    const last = dragTrailPoints[dragTrailPoints.length - 1];
    d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
    return d;
  }, [dragTrailPoints]);

  const rangeProgressPct = useMemo(() => {
    if (rangeProgress && rangeProgress.duration > 0) {
      const sStart = rangeProgress.clipStart;
      const sRawEnd = rangeProgress.clipEnd;
      const sEnd =
        sRawEnd > sStart ? Math.min(sRawEnd, rangeProgress.duration) : rangeProgress.duration;
      const sliced =
        sRawEnd > 0 && (sStart > 0.1 || sEnd < rangeProgress.duration - 0.18);
      const dispDur = sliced ? Math.max(0.1, sEnd - sStart) : rangeProgress.duration;
      const dispCur = sliced
        ? Math.max(0, Math.min(dispDur, rangeProgress.currentTime - sStart))
        : rangeProgress.currentTime;
      return Math.min(100, Math.max(0, (dispCur / dispDur) * 100));
    }
    return null;
  }, [rangeProgress]);

  const displayedProgressPct =
    rangeProgressPct !== null
      ? rangeProgressPct
      : isTrackActive && audio.status === 'loading'
      ? 28
      : audioProgressPct;

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={overlayRef}
          key="dhikr-cinema-focus-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[90] overflow-hidden select-none"
          role="dialog"
          aria-modal="true"
          aria-label={copy.focusLabel}
          onTouchStart={handleOverlayTouchStart}
          onTouchMove={handleOverlayTouchMove}
          onTouchEnd={handleOverlayTouchEnd}
          onTouchCancel={handleOverlayTouchEnd}
          onWheel={handleWheel}
        >
          {/* Animated Ambient Atmospheric Scene (when selected) */}
          {activeAmbientScene !== 'fog' && (
            <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
              <CinemaAmbientCanvas scene={activeAmbientScene} />
            </div>
          )}

          {/* Frosted Fog Backdrop (pure blurred glass for fog; subtle legibility tint over ambient scenes) */}
          <div
            className="absolute inset-0"
            style={{
              backgroundColor:
                activeAmbientScene === 'fog'
                  ? 'color-mix(in srgb, var(--bg-canvas) 82%, #04070e 18%)'
                  : 'rgba(4, 7, 14, 0.24)',
            }}
            onClick={() => {
              if (isSceneMenuOpen) {
                setIsSceneMenuOpen(false);
              } else {
                onClose();
              }
            }}
            aria-hidden="true"
          />

          {/* Rotatable Stage (Full Viewport in Portrait, Full Rotated Viewport in Landscape ±90°) */}
          <div
            ref={stageRef}
            dir={isRtl ? 'rtl' : 'ltr'}
            className="absolute left-1/2 top-1/2 overflow-hidden"
            style={{
              width: isLandscape ? '100dvh' : '100%',
              height: isLandscape ? '100dvw' : '100%',
              transform: `translate(-50%, -50%) rotate(${totalStageRotation}deg)`,
              transition: isTwoFingerActive
                ? 'none'
                : 'transform 340ms cubic-bezier(0.16, 1, 0.3, 1), width 340ms cubic-bezier(0.16, 1, 0.3, 1), height 340ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          >
            {/* Subtle Top & Bottom Edge Scrims so scrolled text glides smoothly behind controls */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-[calc(max(14px,env(safe-area-inset-top,14px))+86px)] z-30"
              style={{
                background:
                  'linear-gradient(180deg, rgba(4, 7, 14, 0.68) 0%, rgba(4, 7, 14, 0.34) 58%, rgba(4, 7, 14, 0) 100%)',
              }}
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-28 z-30"
              style={{
                background:
                  'linear-gradient(0deg, rgba(4, 7, 14, 0.86) 0%, rgba(4, 7, 14, 0.62) 32%, rgba(4, 7, 14, 0.28) 64%, rgba(4, 7, 14, 0) 100%)',
              }}
              aria-hidden="true"
            />

            {/* Top-Start Chapter Title & Dhikr Ordinal/Count Badge */}
            <div
              className="absolute top-[max(14px,env(safe-area-inset-top,14px))] start-4 end-[152px] z-40 min-w-0 flex flex-col items-start gap-0.5 pointer-events-none"
            >
              <div
                className="max-w-full rounded-2xl border px-3 py-1.5 flex flex-col items-start gap-0.5"
                style={{
                  backgroundColor: 'rgba(8, 12, 20, 0.74)',
                  borderColor: 'rgba(255, 255, 255, 0.14)',
                }}
              >
                <span
                  className="max-w-full whitespace-normal break-words text-xs sm:text-[13px] font-semibold leading-snug"
                  style={{ color: 'rgba(255, 255, 255, 0.94)' }}
                  title={chapterTitleText}
                >
                  {chapterTitleText}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold leading-tight"
                  style={{ color: 'var(--accent-gold)' }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: 'var(--accent-gold)' }}
                    aria-hidden="true"
                  />
                  <span>{positionLabel}</span>
                </span>
              </div>
            </div>

            {/* Discreet Top-End Controls: Scene Switcher, Export Image/Video, Close */}
            <div className="absolute top-[max(14px,env(safe-area-inset-top,14px))] end-4 z-40 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSceneMenuOpen((prev) => !prev)}
                className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer transition-all"
                style={{
                  backgroundColor: isSceneMenuOpen
                    ? 'rgba(var(--accent-gold-rgb), 0.25)'
                    : 'rgba(0, 0, 0, 0.38)',
                  borderColor:
                    isSceneMenuOpen || activeAmbientScene !== 'fog'
                      ? 'rgba(var(--accent-gold-rgb), 0.65)'
                      : 'rgba(255, 255, 255, 0.22)',
                  color:
                    isSceneMenuOpen || activeAmbientScene !== 'fog'
                      ? 'var(--accent-gold)'
                      : '#FFFFFF',
                  opacity: isSceneMenuOpen ? 1 : 0.78,
                }}
                title={copy.sceneButton}
                aria-label={copy.sceneButton}
                aria-expanded={isSceneMenuOpen}
              >
                <Moon className="w-4 h-4" />
              </button>

              {onOpenMediaExport && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSceneMenuOpen(false);
                    onOpenMediaExport();
                  }}
                  className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer opacity-78 hover:opacity-100 transition-opacity"
                  style={{
                    backgroundColor: 'rgba(0, 0, 0, 0.38)',
                    borderColor: 'rgba(255, 255, 255, 0.22)',
                    color: '#FFFFFF',
                  }}
                  title={copy.exportMedia}
                  aria-label={copy.exportMedia}
                >
                  <Film className="w-4 h-4" />
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="w-10 h-10 rounded-full border flex items-center justify-center cursor-pointer opacity-78 hover:opacity-100 transition-opacity"
                style={{
                  backgroundColor: 'rgba(0, 0, 0, 0.38)',
                  borderColor: 'rgba(255, 255, 255, 0.22)',
                  color: '#FFFFFF',
                }}
                title={copy.closeCinema}
                aria-label={copy.closeCinema}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Floating Scene Palette Pill Strip */}
            <AnimatePresence>
              {isSceneMenuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.96 }}
                  transition={{ duration: 0.18 }}
                  className="absolute top-[calc(max(14px,env(safe-area-inset-top,14px))+50px)] end-4 start-4 sm:start-auto z-40 rounded-2xl border p-2 shadow-2xl flex items-center gap-1.5 overflow-x-auto max-w-full sm:max-w-lg"
                  style={{
                    backgroundColor: 'rgba(7, 11, 20, 0.94)',
                    borderColor: 'rgba(255, 255, 255, 0.16)',
                  }}
                >
                  {AMBIENT_SCENE_PRESETS.map((scene) => {
                    const isSelected = scene.id === activeAmbientScene;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => handleSelectAmbientScene(scene.id)}
                        className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-medium cursor-pointer transition-all"
                        style={{
                          backgroundColor: isSelected
                            ? 'rgba(var(--accent-gold-rgb), 0.2)'
                            : 'rgba(255, 255, 255, 0.05)',
                          borderColor: isSelected
                            ? 'var(--accent-gold)'
                            : 'rgba(255, 255, 255, 0.12)',
                          color: isSelected ? 'var(--accent-gold)' : 'rgba(255, 255, 255, 0.88)',
                        }}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                          style={{ background: scene.swatchGradient }}
                          aria-hidden="true"
                        />
                        <span>{scene.labels[language] || scene.labels.ar}</span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Interactive Water-Ripples, Shimmer Trail & 1-Second Long-Press Pulse Ring */}
            <div className="pointer-events-none absolute inset-0 z-30 overflow-hidden" aria-hidden="true">
              {ripples.map((rp) => (
                <span
                  key={rp.id}
                  className={rp.kind === 'ripple' ? 'cinema-water-ripple' : 'cinema-finger-shimmer'}
                  style={{
                    left: rp.x,
                    top: rp.y,
                    width: rp.size,
                    height: rp.size,
                  }}
                />
              ))}

              {longPressRing && (
                <div
                  key={longPressRing.key}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 flex items-center justify-center ${
                    longPressRing.armed ? 'cinema-longpress-armed' : ''
                  }`}
                  style={{
                    left: longPressRing.x,
                    top: Math.max(44, longPressRing.y - 68),
                  }}
                >
                  <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90 drop-shadow-[0_0_12px_rgba(251,191,36,0.55)]">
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

              <AnimatePresence>
                {toggleBadge && (
                  <motion.div
                    key={toggleBadge.key}
                    initial={{ opacity: 0, scale: 0.68 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.28 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full border flex items-center justify-center shadow-2xl"
                    style={{
                      left: toggleBadge.x,
                      top: toggleBadge.y,
                      backgroundColor: 'rgba(8, 12, 20, 0.88)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.65)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    {toggleBadge.action === 'pause' ? (
                      <Pause className="w-7 h-7 fill-current" />
                    ) : (
                      <Play className="w-7 h-7 fill-current ms-0.5" />
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Live Swipe Direction Pill (Visible only while dragging horizontally) */}
            <AnimatePresence>
              {isSwipeDragging && Math.abs(swipeOffsetX) > 18 && (() => {
                const draggingToNext = isRtl ? swipeOffsetX > 0 : swipeOffsetX < 0;
                const crossingChapter = draggingToNext
                  ? itemIndex >= safeTotalItems - 1 && Boolean(onNavigateNextChapter)
                  : itemIndex <= 0 && Boolean(onNavigatePrevChapter);
                const label = draggingToNext
                  ? itemIndex < safeTotalItems - 1
                    ? copy.nextDhikr
                    : nextChapterTitle
                    ? `${copy.nextChapter}: ${nextChapterTitle}`
                    : copy.lastDhikr
                  : itemIndex > 0
                  ? copy.prevDhikr
                  : prevChapterTitle
                  ? `${copy.prevChapter}: ${prevChapterTitle}`
                  : copy.firstDhikr;
                const activeTarget = draggingToNext ? canGoNext : canGoPrev;
                return (
                  <motion.div
                    key="cinema-swipe-hint-pill"
                    initial={{ opacity: 0, y: -6, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.94 }}
                    transition={{ duration: 0.14 }}
                    className="pointer-events-none absolute left-1/2 -translate-x-1/2 top-[calc(max(14px,env(safe-area-inset-top,14px))+82px)] z-50 max-w-[85vw] rounded-2xl border px-3.5 py-1.5 text-xs font-semibold text-center whitespace-normal break-words shadow-lg"
                    style={{
                      backgroundColor: 'rgba(8, 12, 20, 0.92)',
                      borderColor: crossingChapter
                        ? 'rgba(var(--accent-gold-rgb), 0.7)'
                        : activeTarget
                        ? 'rgba(var(--accent-rgb), 0.55)'
                        : 'rgba(255, 255, 255, 0.2)',
                      color: crossingChapter
                        ? 'var(--accent-gold)'
                        : activeTarget
                        ? '#FFFFFF'
                        : 'rgba(255, 255, 255, 0.65)',
                    }}
                  >
                    {label}
                  </motion.div>
                );
              })()}
            </AnimatePresence>

            {/* Vertical-Only Free Scroll Stage (uses my-auto so short texts center & long texts start cleanly below top controls) */}
            <div
              ref={scrollContainerRef}
              className="relative z-10 w-full h-full overflow-y-auto overflow-x-hidden overscroll-contain flex flex-col items-center px-5 sm:px-10 pt-[calc(max(14px,env(safe-area-inset-top,14px))+94px)] pb-[calc(max(24px,env(safe-area-inset-bottom,24px))+76px)] scroll-bottom-mist"
              style={{
                touchAction: 'pan-y',
                WebkitOverflowScrolling: 'touch',
              }}
              onTouchMove={(e) => {
                if (e.touches.length === 1 && !gestureRef.current?.armed && !pinchRef.current && swipeRef.current?.locked !== 'horizontal') {
                  pauseAutoFollowTemporarily();
                }
              }}
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  if (isSceneMenuOpen) {
                    setIsSceneMenuOpen(false);
                  } else {
                    onClose();
                  }
                }
              }}
            >
              <motion.div
                key={`${chapter.id}-${item.id}`}
                initial={
                  slideEnterDir
                    ? {
                        opacity: 0.4,
                        x: slideEnterDir === 'next' ? (isRtl ? -36 : 36) : isRtl ? 36 : -36,
                      }
                    : { opacity: 0, scale: 0.96, y: 8 }
                }
                animate={{
                  opacity: 1,
                  scale: 1,
                  y: 0,
                  x: swipeOffsetX,
                }}
                transition={
                  isSwipeDragging
                    ? { duration: 0 }
                    : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
                }
                className="relative w-full max-w-4xl min-w-0 mx-auto my-auto flex flex-col items-center"
              >
                {/* Floating Borderless Dhikr Typography + Liquid Water-Droplet Lens */}
                <div
                  ref={textWrapRef}
                  dir="rtl"
                  lang="ar"
                  onTouchStart={(e) => {
                    if (e.touches.length === 1 && !pinchRef.current) {
                      const t0 = e.touches[0];
                      beginWordGesture('touch', t0.clientX, t0.clientY);
                    }
                  }}
                  onTouchMove={(e) => {
                    if (e.touches.length === 1 && !pinchRef.current) {
                      const t0 = e.touches[0];
                      moveWordGesture('touch', t0.clientX, t0.clientY);
                    }
                  }}
                  onTouchEnd={(e) => {
                    const t0 = e.changedTouches[0];
                    if (t0) {
                      endWordGesture('touch', t0.clientX, t0.clientY, false);
                    }
                  }}
                  onTouchCancel={(e) => {
                    const t0 = e.changedTouches[0];
                    endWordGesture('touch', t0?.clientX ?? 0, t0?.clientY ?? 0, true);
                  }}
                  onPointerDown={(e) => {
                    if (e.pointerType !== 'mouse' || e.button !== 0) return;
                    beginWordGesture('mouse', e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (e.pointerType !== 'mouse') return;
                    moveWordGesture('mouse', e.clientX, e.clientY);
                  }}
                  onPointerUp={(e) => {
                    if (e.pointerType !== 'mouse') return;
                    endWordGesture('mouse', e.clientX, e.clientY, false);
                  }}
                  onPointerCancel={(e) => {
                    if (e.pointerType !== 'mouse') return;
                    endWordGesture('mouse', e.clientX, e.clientY, true);
                  }}
                  className="relative w-full max-w-full min-w-0 font-amiri text-center mx-auto cursor-pointer break-words overflow-x-hidden"
                  style={{
                    fontSize: `calc(clamp(1.25rem, 4.4vw, 1.9rem) * ${effectiveZoom.toFixed(3)})`,
                    lineHeight: effectiveLineHeight,
                    color: '#FFFFFF',
                    textShadow: '0 2px 18px rgba(0, 0, 0, 0.65), 0 1px 3px rgba(0, 0, 0, 0.75)',
                    overflowWrap: 'break-word',
                    touchAction: 'pan-y',
                  }}
                >
                  {/* Drawn Line & Per-Row Passage Highlight Overlay */}
                  {(drawnRowLines.length > 0 || (drawnRange?.isDrawing && dragTrailPathD)) && (
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 w-full h-full z-10 overflow-visible"
                    >
                      <defs>
                        <linearGradient id="cinemaDrawnLineGrad" x1="100%" y1="0%" x2="0%" y2="0%">
                          <stop offset="0%" stopColor="var(--accent-gold)" />
                          <stop offset="50%" stopColor="var(--accent)" />
                          <stop offset="100%" stopColor="var(--accent-gold)" />
                        </linearGradient>
                      </defs>

                      {/* Snapped Luminous Line Under Selected Words on Each Row */}
                      {drawnRowLines.map((row, rIdx) => (
                        <g key={rIdx}>
                          <line
                            x1={row.right}
                            y1={row.y}
                            x2={row.left}
                            y2={row.y}
                            stroke="rgba(var(--accent-gold-rgb), 0.34)"
                            strokeWidth="10"
                            strokeLinecap="round"
                          />
                          <line
                            x1={row.right}
                            y1={row.y}
                            x2={row.left}
                            y2={row.y}
                            stroke="url(#cinemaDrawnLineGrad)"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                          />
                        </g>
                      ))}

                      {/* Start & End Glowing Nodes on the Drawn Passage */}
                      {drawnRowLines.length > 0 && (
                        <>
                          <circle
                            cx={drawnRowLines[0].right}
                            cy={drawnRowLines[0].y}
                            r="4.5"
                            fill="var(--accent-gold)"
                          />
                          <circle
                            cx={drawnRowLines[drawnRowLines.length - 1].left}
                            cy={drawnRowLines[drawnRowLines.length - 1].y}
                            r="4.5"
                            fill="var(--accent)"
                          />
                        </>
                      )}

                      {/* Live Freehand Finger Brush Stroke While Actively Drawing */}
                      {drawnRange?.isDrawing && dragTrailPathD && (
                        <>
                          <path
                            d={dragTrailPathD}
                            fill="none"
                            stroke="rgba(var(--accent-gold-rgb), 0.28)"
                            strokeWidth="12"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          <path
                            d={dragTrailPathD}
                            fill="none"
                            stroke="url(#cinemaDrawnLineGrad)"
                            strokeWidth="3.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                          {dragTrailPoints.length > 0 && (
                            <circle
                              cx={dragTrailPoints[dragTrailPoints.length - 1].x}
                              cy={dragTrailPoints[dragTrailPoints.length - 1].y}
                              r="6"
                              fill="#ffffff"
                              stroke="var(--accent-gold)"
                              strokeWidth="2.5"
                            />
                          )}
                        </>
                      )}
                    </svg>
                  )}

                  {/* Floating Liquid Water-Droplet Bubble gliding over active word without moving text */}
                  <AnimatePresence>
                    {dropletBox && effectiveActiveWordIdx >= 0 && (
                      <motion.div
                        key="cinema-droplet-lens"
                        aria-hidden="true"
                        className="cinema-water-droplet-lens pointer-events-none absolute z-10"
                        initial={{
                          opacity: 0,
                          scale: 0.72,
                          left: dropletBox.left - 8,
                          top: dropletBox.top - 4,
                          width: dropletBox.width + 16,
                          height: dropletBox.height + 8,
                        }}
                        animate={{
                          opacity: 1,
                          scale: 1,
                          left: dropletBox.left - 8,
                          top: dropletBox.top - 4,
                          width: dropletBox.width + 16,
                          height: dropletBox.height + 8,
                        }}
                        exit={{ opacity: 0, scale: 0.75 }}
                        transition={{
                          type: 'spring',
                          stiffness: 430,
                          damping: 30,
                          mass: 0.55,
                        }}
                      />
                    )}
                  </AnimatePresence>

                  <div className="relative z-20 w-full max-w-full break-words">
                    {wordCount === 0
                      ? item.text
                      : segments.map((seg, i) => {
                          if (!seg.isWord) {
                            return <React.Fragment key={i}>{seg.text}</React.Fragment>;
                          }
                          const isCurrent = seg.wordIndex === effectiveActiveWordIdx;
                          const isInDrawnRange =
                            drawnRange !== null &&
                            seg.wordIndex >= drawnRange.startIdx &&
                            seg.wordIndex <= drawnRange.endIdx;
                          const isRead = seg.wordIndex <= effectiveReadThroughIdx;
                          return (
                            <span
                              key={i}
                              ref={(el) => {
                                wordSpanRefs.current[seg.wordIndex] = el;
                              }}
                              data-word-index={seg.wordIndex}
                              className={
                                isCurrent
                                  ? 'dhikr-word-token relative'
                                  : isRead
                                  ? 'dhikr-word-token dhikr-word-read relative'
                                  : 'dhikr-word-token relative'
                              }
                              style={
                                isCurrent
                                  ? {
                                      color: 'var(--accent)',
                                      textShadow:
                                        '0 0 18px rgba(var(--accent-rgb), 0.78), 0 0 32px rgba(var(--accent-rgb), 0.45)',
                                    }
                                  : isInDrawnRange
                                  ? {
                                      color: 'var(--accent-gold)',
                                      textShadow:
                                        '0 0 14px rgba(var(--accent-gold-rgb), 0.5)',
                                    }
                                  : undefined
                              }
                            >
                              {seg.text}
                            </span>
                          );
                        })}
                  </div>
                </div>

                {/* Source & Takhrij Bar + Slim Word-Trace / Playback Progress Strip */}
                <div
                  className="mt-6 w-full max-w-2xl mx-auto rounded-2xl border overflow-hidden transition-opacity duration-200"
                  style={{
                    backgroundColor: item.reference ? 'rgba(8, 12, 20, 0.36)' : 'transparent',
                    borderColor: item.reference
                      ? 'rgba(var(--accent-gold-rgb), 0.28)'
                      : 'rgba(255, 255, 255, 0.12)',
                    opacity: 0.96,
                  }}
                >
                  {item.reference && (
                    <p
                      dir="rtl"
                      className="px-4 py-2.5 text-xs sm:text-sm leading-relaxed text-center"
                      style={{ color: 'rgba(255, 255, 255, 0.88)' }}
                    >
                      <span className="font-semibold" style={{ color: 'var(--accent-gold)' }}>
                        {t.sourceReference}:{' '}
                      </span>
                      {item.reference}
                    </p>
                  )}

                  {/* Slim Word-Trace / Playback Progress Bar */}
                  <div
                    className="h-1 w-full overflow-hidden"
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)' }}
                    aria-hidden="true"
                  >
                    <div
                      className={`h-full transition-[width] ${
                        rangeProgressPct !== null ? 'duration-75' : 'duration-150'
                      }`}
                      style={{
                        width: `${displayedProgressPct}%`,
                        background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                      }}
                    />
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Discreet Bottom Prev / Counter / Next Navigation Bar (Tap or Swipe) */}
            <div
              data-no-cinema-swipe="true"
              className="absolute bottom-[max(14px,env(safe-area-inset-bottom,14px))] inset-x-4 z-40 flex items-center justify-center pointer-events-none"
            >
              <div
                className="pointer-events-auto inline-flex items-center gap-2 rounded-full border px-2 py-1.5 shadow-xl"
                style={{
                  backgroundColor: 'rgba(8, 12, 20, 0.82)',
                  borderColor: 'rgba(255, 255, 255, 0.14)',
                }}
              >
                <button
                  type="button"
                  disabled={!canGoPrev}
                  onClick={() => goToPrev()}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-default transition-colors"
                  style={{
                    backgroundColor: canGoPrev ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                    color: itemIndex === 0 && onNavigatePrevChapter ? 'var(--accent-gold)' : '#FFFFFF',
                  }}
                  title={
                    itemIndex > 0
                      ? copy.prevDhikr
                      : prevChapterTitle
                      ? `${copy.prevChapter}: ${prevChapterTitle}`
                      : copy.firstDhikr
                  }
                  aria-label={itemIndex > 0 ? copy.prevDhikr : copy.prevChapter}
                >
                  {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>

                <div className="px-2 flex flex-col items-center min-w-[78px]">
                  <span
                    className="text-[11px] font-semibold leading-tight whitespace-nowrap"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    {positionLabel}
                  </span>
                  {safeTotalItems > 1 && safeTotalItems <= 10 && (
                    <div className="flex items-center gap-1 mt-1" aria-hidden="true">
                      {Array.from({ length: safeTotalItems }).map((_, dotIdx) => (
                        <span
                          key={dotIdx}
                          className="h-1 rounded-full transition-all duration-150"
                          style={{
                            width: dotIdx === itemIndex ? 12 : 4,
                            backgroundColor:
                              dotIdx === itemIndex
                                ? 'var(--accent-gold)'
                                : 'rgba(255, 255, 255, 0.25)',
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={!canGoNext}
                  onClick={() => goToNext()}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-30 disabled:cursor-default transition-colors"
                  style={{
                    backgroundColor: canGoNext ? 'rgba(255, 255, 255, 0.08)' : 'transparent',
                    color:
                      itemIndex === safeTotalItems - 1 && onNavigateNextChapter
                        ? 'var(--accent-gold)'
                        : '#FFFFFF',
                  }}
                  title={
                    itemIndex < safeTotalItems - 1
                      ? copy.nextDhikr
                      : nextChapterTitle
                      ? `${copy.nextChapter}: ${nextChapterTitle}`
                      : copy.lastDhikr
                  }
                  aria-label={itemIndex < safeTotalItems - 1 ? copy.nextDhikr : copy.nextChapter}
                >
                  {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
