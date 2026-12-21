import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Film,
  Sparkles,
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
}

const CINEMA_COPY: Record<LanguageCode, CinemaCopy> = {
  ar: {
    focusLabel: 'تركيز القراءة',
    closeCinema: 'إغلاق',
    sceneButton: 'تغيير الخلفية',
    exportMedia: 'حفظ صورة أو فيديو',
  },
  en: {
    focusLabel: 'Focus View',
    closeCinema: 'Close',
    sceneButton: 'Change background',
    exportMedia: 'Save image or video',
  },
  fr: {
    focusLabel: 'Vue Focus',
    closeCinema: 'Fermer',
    sceneButton: 'Changer le fond',
    exportMedia: 'Enregistrer image ou vidéo',
  },
  es: {
    focusLabel: 'Modo Enfoque',
    closeCinema: 'Cerrar',
    sceneButton: 'Cambiar fondo',
    exportMedia: 'Guardar imagen o vídeo',
  },
  tr: {
    focusLabel: 'Odak Görünümü',
    closeCinema: 'Kapat',
    sceneButton: 'Arka planı değiştir',
    exportMedia: 'Görsel veya video kaydet',
  },
  ur: {
    focusLabel: 'توجہ موڈ',
    closeCinema: 'بند کریں',
    sceneButton: 'پس منظر تبدیل کریں',
    exportMedia: 'تصویر یا ویڈیو محفوظ کریں',
  },
  id: {
    focusLabel: 'Mode Fokus',
    closeCinema: 'Tutup',
    sceneButton: 'Ubah latar',
    exportMedia: 'Simpan gambar atau video',
  },
};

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

export const DhikrCinemaFocusModal: React.FC<DhikrCinemaFocusModalProps> = ({
  isOpen,
  onClose,
  chapter,
  item,
  itemIndex,
  initialRotation = 0,
  language,
  t,
  ambientScene,
  onChangeAmbientScene,
  onOpenMediaExport,
}) => {
  const copy = CINEMA_COPY[language] || CINEMA_COPY.ar;
  const isRtl = isRtlLanguage(language);
  const audio = useDhikrAudio();

  const [zoomScale, setZoomScale] = useState(1.12);
  const [livePinchRatio, setLivePinchRatio] = useState(1);
  const [rotationDeg, setRotationDeg] = useState<number>(initialRotation);
  const [liveRotDelta, setLiveRotDelta] = useState(0);
  const [isTwoFingerActive, setIsTwoFingerActive] = useState(false);

  const [internalScene, setInternalScene] = useState<AmbientSceneId>(() => loadAmbientScenePreference());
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
  const [rangeProgress, setRangeProgress] = useState<{
    currentTime: number;
    duration: number;
    clipStart: number;
    clipEnd: number;
  } | null>(null);

  const overlayRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const textWrapRef = useRef<HTMLDivElement>(null);
  const wordSpanRefs = useRef<Record<number, HTMLSpanElement | null>>({});

  const pinchRef = useRef<{
    startDist: number;
    startAngle: number;
    startZoom: number;
    startRot: number;
    latestZoom: number;
    latestRotDelta: number;
  } | null>(null);

  const pointerDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    isDrawing: boolean;
    anchorWordIdx: number | null;
    currentWordIdx: number | null;
    lastShimmerAt: number;
  } | null>(null);

  const rotationRef = useRef(rotationDeg);
  rotationRef.current = rotationDeg;
  const zoomRef = useRef(zoomScale);
  zoomRef.current = zoomScale;

  // Prevent browser native pinch-zoom on the modal viewport (fixes cropped Brave/Chrome zoom)
  useEffect(() => {
    if (!isOpen) return;
    const el = overlayRef.current;
    if (!el) return;

    const preventMultiTouchZoom = (e: TouchEvent) => {
      if (e.touches.length >= 2 || pinchRef.current !== null) {
        e.preventDefault();
      }
    };

    el.addEventListener('touchstart', preventMultiTouchZoom, { passive: false });
    el.addEventListener('touchmove', preventMultiTouchZoom, { passive: false });
    return () => {
      el.removeEventListener('touchstart', preventMultiTouchZoom);
      el.removeEventListener('touchmove', preventMultiTouchZoom);
    };
  }, [isOpen]);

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
  }, [item.id, chapter.id]);

  // Apply initialRotation when opening & clean up range/word audio when closing
  useEffect(() => {
    if (isOpen) {
      setRotationDeg(initialRotation);
      setLiveRotDelta(0);
      setZoomScale(1.12);
      setLivePinchRatio(1);
      setIsSceneMenuOpen(false);
    } else {
      dhikrAudioPlayer.stopExactWord();
      dhikrAudioPlayer.endFingerSyncSession(true);
      setIsSceneMenuOpen(false);
      setDrawnRange(null);
      setDragTrailPoints([]);
      setDrawnRowLines([]);
      setRangeSyncWordIdx(null);
      setRangeProgress(null);
    }
  }, [isOpen, initialRotation]);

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
    },
    [chapter.id, chapter.title, chapter.items, item, itemIndex, language, getWordTiming]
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
  const clientToStageLocal = useCallback(
    (clientX: number, clientY: number) => {
      const stageEl = stageRef.current;
      if (!stageEl) return { x: clientX, y: clientY };
      const rect = stageEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const totalRotRad = ((rotationRef.current + liveRotDelta) * Math.PI) / 180;
      const cos = Math.cos(-totalRotRad);
      const sin = Math.sin(-totalRotRad);
      const localW = stageEl.clientWidth || rect.width;
      const localH = stageEl.clientHeight || rect.height;
      return {
        x: localW / 2 + (dx * cos - dy * sin),
        y: localH / 2 + (dx * sin + dy * cos),
      };
    },
    [liveRotDelta]
  );

  // Convert viewport client coordinates into unrotated textWrapRef local coordinates
  const clientToTextWrapLocal = useCallback(
    (clientX: number, clientY: number) => {
      const wrapEl = textWrapRef.current;
      if (!wrapEl) return { x: 0, y: 0 };
      const rect = wrapEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const totalRotRad = ((rotationRef.current + liveRotDelta) * Math.PI) / 180;
      const cos = Math.cos(-totalRotRad);
      const sin = Math.sin(-totalRotRad);
      const localW = wrapEl.clientWidth || rect.width;
      const localH = wrapEl.clientHeight || rect.height;
      return {
        x: localW / 2 + (dx * cos - dy * sin),
        y: localH / 2 + (dx * sin + dy * cos),
      };
    },
    [liveRotDelta]
  );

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
    let bestDist = 58;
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

  // Two-finger Touch Gestures: Pinch Zoom + Rotation
  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      // Cancel single-finger line drawing so multi-touch never interferes with pinch/rotate
      if (pointerDragRef.current?.isDrawing) {
        setDrawnRange(null);
        setDragTrailPoints([]);
      }
      pointerDragRef.current = null;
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
      };
    }
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent<HTMLDivElement>) => {
    const p = pinchRef.current;
    if (!p || e.touches.length !== 2) return;
    const t0 = e.touches[0];
    const t1 = e.touches[1];
    const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
    const angle = (Math.atan2(t1.clientY - t0.clientY, t1.clientX - t0.clientX) * 180) / Math.PI;

    const scaleRatio = dist / p.startDist;
    const nextZoom = Math.max(0.55, Math.min(2.25, p.startZoom * scaleRatio));
    const deltaAngle = normalizeDegDelta(angle - p.startAngle);

    p.latestZoom = nextZoom;
    p.latestRotDelta = deltaAngle;

    setLivePinchRatio(nextZoom / p.startZoom);
    setLiveRotDelta(deltaAngle);
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      const p = pinchRef.current;
      if (!p) return;
      if (e.touches.length < 2) {
        pinchRef.current = null;
        setIsTwoFingerActive(false);
        setLivePinchRatio(1);
        setLiveRotDelta(0);

        // Pinch-in below threshold exits Focus Cinema smoothly
        if (p.latestZoom < 0.76) {
          onClose();
          return;
        }

        const settledZoom = Math.max(0.85, Math.min(2.2, p.latestZoom));
        setZoomScale(settledZoom);

        // Snap rotation cleanly to Portrait (0°) or Landscape (±90°)
        const d = p.latestRotDelta;
        if (p.startRot === 0) {
          if (d >= 26) setRotationDeg(90);
          else if (d <= -26) setRotationDeg(-90);
        } else if (p.startRot === 90) {
          if (d <= -26) setRotationDeg(0);
          else if (d >= 110) setRotationDeg(-90);
        } else if (p.startRot === -90) {
          if (d >= 26) setRotationDeg(0);
          else if (d <= -110) setRotationDeg(90);
        }
      }
    },
    [onClose]
  );

  // Desktop Ctrl+Wheel smooth zoom
  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      setZoomScale((prev) => Math.max(0.85, Math.min(2.2, prev - e.deltaY * 0.0025)));
    }
  }, []);

  // Recite a drawn line passage [minIdx .. maxIdx] cleanly with live word-droplet tracking
  const reciteDrawnRange = useCallback(
    (rawStartIdx: number, rawEndIdx: number) => {
      const minIdx = Math.max(0, Math.min(rawStartIdx, rawEndIdx));
      const maxIdx = Math.max(minIdx, Math.max(rawStartIdx, rawEndIdx));
      const startTiming = getWordTiming(minIdx);
      const endTiming = getWordTiming(maxIdx);
      const mainRatio = audio.activeTrack?.mainTextRatio ?? 1;

      setDrawnRange({
        startIdx: minIdx,
        endIdx: maxIdx,
        isDrawing: false,
        isReciting: true,
      });
      setRangeSyncWordIdx(minIdx);
      setManualReadIdx(minIdx - 1);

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
    [chapter.id, item, language, getWordTiming, audio.activeTrack?.mainTextRatio, segments]
  );

  // Single-finger / pointer: Quick tap -> Start recitation directly from that word; Swipe/Drag -> Draw luminous line & read selection
  const handleTextPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isTwoFingerActive || pinchRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      if (isSceneMenuOpen) {
        setIsSceneMenuOpen(false);
      }

      const hitWord = findWordIndexAtPoint(e.clientX, e.clientY);
      spawnWaterEffect(e.clientX, e.clientY, 'ripple');

      pointerDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        isDrawing: false,
        anchorWordIdx: hitWord,
        currentWordIdx: hitWord,
        lastShimmerAt: Date.now(),
      };

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture unsupported
      }
    },
    [isTwoFingerActive, isSceneMenuOpen, findWordIndexAtPoint, spawnWaterEffect]
  );

  const handleTextPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = pointerDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId || isTwoFingerActive || pinchRef.current) {
        return;
      }

      const moved = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
      const hitWord = findWordIndexAtPoint(e.clientX, e.clientY);

      if (!drag.isDrawing && moved > 7) {
        drag.isDrawing = true;
        dhikrAudioPlayer.stopExactWord();
        setRangeSyncWordIdx(null);
        setRangeProgress(null);
        setManualReadIdx(-1);

        const anchor = drag.anchorWordIdx ?? hitWord;
        const curr = hitWord ?? anchor;
        drag.anchorWordIdx = anchor;
        drag.currentWordIdx = curr;

        const p0 = clientToTextWrapLocal(drag.startX, drag.startY);
        const p1 = clientToTextWrapLocal(e.clientX, e.clientY);
        setDragTrailPoints([p0, p1]);

        if (anchor !== null && curr !== null) {
          setDrawnRange({
            startIdx: Math.min(anchor, curr),
            endIdx: Math.max(anchor, curr),
            isDrawing: true,
            isReciting: false,
          });
        }
      }

      if (drag.isDrawing) {
        const now = Date.now();
        if (now - drag.lastShimmerAt > 56) {
          drag.lastShimmerAt = now;
          spawnWaterEffect(e.clientX, e.clientY, 'shimmer');
        }

        const localPt = clientToTextWrapLocal(e.clientX, e.clientY);
        setDragTrailPoints((prev) => {
          const last = prev[prev.length - 1];
          if (!last || Math.hypot(localPt.x - last.x, localPt.y - last.y) >= 4) {
            return [...prev.slice(-139), localPt];
          }
          return prev;
        });

        if (hitWord !== null) {
          if (drag.anchorWordIdx === null) {
            drag.anchorWordIdx = hitWord;
          }
          if (hitWord !== drag.currentWordIdx) {
            drag.currentWordIdx = hitWord;
            if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
              navigator.vibrate(6);
            }
          }
          const startIdx = Math.min(drag.anchorWordIdx, hitWord);
          const endIdx = Math.max(drag.anchorWordIdx, hitWord);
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
      }
    },
    [
      isTwoFingerActive,
      findWordIndexAtPoint,
      clientToTextWrapLocal,
      spawnWaterEffect,
    ]
  );

  const handleTextPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = pointerDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      pointerDragRef.current = null;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      if (drag.isDrawing) {
        setDragTrailPoints([]);
        const endWord = drag.currentWordIdx ?? findWordIndexAtPoint(e.clientX, e.clientY);
        const startWord = drag.anchorWordIdx ?? endWord;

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

      // Quick tap -> cancel any active drawn-range passage and immediately begin reading from tapped word
      if (drawnRange) {
        dhikrAudioPlayer.stopExactWord();
        setDrawnRange(null);
        setRangeSyncWordIdx(null);
        setRangeProgress(null);
      }

      const tappedWord = findWordIndexAtPoint(e.clientX, e.clientY);
      if (tappedWord !== null) {
        playFromWord(tappedWord);
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(10);
        }
      }
    },
    [
      findWordIndexAtPoint,
      reciteDrawnRange,
      drawnRange,
      playFromWord,
    ]
  );

  const handleTextPointerCancel = useCallback(() => {
    const drag = pointerDragRef.current;
    pointerDragRef.current = null;
    setDragTrailPoints([]);
    if (drag?.isDrawing) {
      setDrawnRange(null);
    }
  }, []);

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
  const effectiveZoom = Math.max(0.75, Math.min(2.35, zoomScale * livePinchRatio));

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

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={overlayRef}
          key="dhikr-cinema-focus-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[60] overflow-hidden select-none"
          style={{ touchAction: 'none' }}
          role="dialog"
          aria-modal="true"
          aria-label={copy.focusLabel}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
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
              backdropFilter:
                activeAmbientScene === 'fog' ? 'blur(26px) saturate(1.12)' : 'blur(4px) saturate(1.06)',
              WebkitBackdropFilter:
                activeAmbientScene === 'fog' ? 'blur(26px) saturate(1.12)' : 'blur(4px) saturate(1.06)',
              backgroundColor:
                activeAmbientScene === 'fog'
                  ? 'color-mix(in srgb, var(--bg-canvas) 36%, rgba(4, 7, 14, 0.56))'
                  : 'rgba(4, 7, 14, 0.18)',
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
            className="absolute left-1/2 top-1/2 flex flex-col justify-center overflow-hidden"
            style={{
              width: isLandscape ? '100dvh' : '100%',
              height: isLandscape ? '100dvw' : '100%',
              transform: `translate(-50%, -50%) rotate(${totalStageRotation}deg)`,
              transition: isTwoFingerActive
                ? 'none'
                : 'transform 340ms cubic-bezier(0.16, 1, 0.3, 1), width 340ms cubic-bezier(0.16, 1, 0.3, 1), height 340ms cubic-bezier(0.16, 1, 0.3, 1)',
              touchAction: 'none',
            }}
          >
            {/* Discreet Top-End Controls: Scene Switcher, Export Image/Video, Close */}
            <div className="absolute top-[max(14px,env(safe-area-inset-top,14px))] end-4 z-40 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSceneMenuOpen((prev) => !prev)}
                className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer transition-all"
                style={{
                  backgroundColor: isSceneMenuOpen
                    ? 'rgba(var(--accent-gold-rgb), 0.25)'
                    : 'rgba(0, 0, 0, 0.28)',
                  borderColor:
                    isSceneMenuOpen || activeAmbientScene !== 'fog'
                      ? 'rgba(var(--accent-gold-rgb), 0.65)'
                      : 'rgba(255, 255, 255, 0.18)',
                  color:
                    isSceneMenuOpen || activeAmbientScene !== 'fog'
                      ? 'var(--accent-gold)'
                      : '#FFFFFF',
                  opacity: isSceneMenuOpen ? 1 : 0.65,
                }}
                title={copy.sceneButton}
                aria-label={copy.sceneButton}
                aria-expanded={isSceneMenuOpen}
              >
                <Sparkles className="w-4 h-4" />
              </button>

              {onOpenMediaExport && (
                <button
                  type="button"
                  onClick={() => {
                    setIsSceneMenuOpen(false);
                    onOpenMediaExport();
                  }}
                  className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer opacity-65 hover:opacity-100 transition-opacity"
                  style={{
                    backgroundColor: 'rgba(0, 0, 0, 0.28)',
                    borderColor: 'rgba(255, 255, 255, 0.18)',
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
                className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer opacity-65 hover:opacity-100 transition-opacity"
                style={{
                  backgroundColor: 'rgba(0, 0, 0, 0.28)',
                  borderColor: 'rgba(255, 255, 255, 0.18)',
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
                  className="absolute top-[calc(max(14px,env(safe-area-inset-top,14px))+46px)] end-4 start-4 sm:start-auto z-40 rounded-2xl border p-2 backdrop-blur-xl shadow-2xl flex items-center gap-1.5 overflow-x-auto max-w-full sm:max-w-lg"
                  style={{
                    backgroundColor: 'rgba(7, 11, 20, 0.78)',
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

            {/* Interactive Water-Ripples & Finger-Slide Shimmer Layer */}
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
            </div>

            {/* Pure Center Stage: ONLY the Dhikr text & the Source/Takhrij Strip over Fog / Ambient Scene */}
            <div
              className="relative z-10 w-full h-full overflow-y-auto overscroll-contain flex flex-col items-center justify-center px-6 sm:px-10 py-10"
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
                initial={{ opacity: 0, scale: 0.94, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: 10 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-full max-w-4xl mx-auto flex flex-col items-center"
              >
                {/* Floating Borderless Dhikr Typography + Liquid Water-Droplet Lens */}
                <div
                  ref={textWrapRef}
                  dir="rtl"
                  lang="ar"
                  onPointerDown={handleTextPointerDown}
                  onPointerMove={handleTextPointerMove}
                  onPointerUp={handleTextPointerUp}
                  onPointerCancel={handleTextPointerCancel}
                  className="relative w-full font-amiri text-center mx-auto cursor-pointer break-words"
                  style={{
                    fontSize: `calc(clamp(1.35rem, 4.6vw, 1.95rem) * ${effectiveZoom.toFixed(3)})`,
                    lineHeight: 2.05,
                    color: '#FFFFFF',
                    textShadow: '0 2px 18px rgba(0, 0, 0, 0.65), 0 1px 3px rgba(0, 0, 0, 0.75)',
                    touchAction: 'none',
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

                  <div className="relative z-20">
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
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
