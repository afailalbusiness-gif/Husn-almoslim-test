import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronUp,
  Loader2,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type LanguageCode, type UiStyleMode } from '../types/hisn';
import { getAudioUiLabels, getReciterDisplayName } from '../data/audioLabels';
import { dhikrAudioPlayer, useDhikrAudio } from '../services/dhikrAudioPlayer';
import { MarqueeText } from './MarqueeText';

const DhikrAudioExpandedModal = lazy(() =>
  import('./DhikrAudioExpandedModal').then((m) => ({ default: m.DhikrAudioExpandedModal }))
);

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const ORB_SIZE = 56;
const EDGE_MARGIN = 12;
const TOP_SAFE_MARGIN = 18;
const DOCK_RESTORE_ZONE_HEIGHT = 126;
const DRAG_ACTIVATION_PX = 9;
const ORB_DRAG_ACTIVATION_PX = 6;
const ORB_LONG_PRESS_DELAY_MS = 80;
const ORB_LONG_PRESS_TOTAL_MS = 700;
const STORAGE_KEY = 'hisn_audio_dock_float_v1';

const DOCK_HINTS: Record<
  LanguageCode,
  { dropToRestore: string; collapseBar: string; holdToOpen: string }
> = {
  ar: {
    dropToRestore: 'أفلت في الأسفل للاستعادة',
    collapseBar: 'طي إلى أيقونة',
    holdToOpen: 'اضغط مطوّلاً لفتح الذكر',
  },
  en: {
    dropToRestore: 'Drop below to restore',
    collapseBar: 'Fold to icon',
    holdToOpen: 'Hold to open dhikr',
  },
  fr: {
    dropToRestore: 'Déposer en bas pour restaurer',
    collapseBar: 'Réduire en icône',
    holdToOpen: 'Maintenir pour ouvrir le dhikr',
  },
  es: {
    dropToRestore: 'Suelta abajo para restaurar',
    collapseBar: 'Contraer a icono',
    holdToOpen: 'Mantén pulsado para abrir el dhikr',
  },
  tr: {
    dropToRestore: 'Geri yüklemek için alta bırak',
    collapseBar: 'Simgeye küçült',
    holdToOpen: 'Zikri açmak için basılı tut',
  },
  ur: {
    dropToRestore: 'بحال کرنے کے لیے نیچے چھوڑیں',
    collapseBar: 'آئیکن میں سمیٹیں',
    holdToOpen: 'ذکر کھولنے کے لیے دبائے رکھیں',
  },
  id: {
    dropToRestore: 'Lepas di bawah untuk pulihkan',
    collapseBar: 'Lipat jadi ikon',
    holdToOpen: 'Tahan untuk membuka zikir',
  },
};

interface DockFloatState {
  isFolded: boolean;
  orbX: number;
  orbY: number;
}

function clampOrbPosition(x: number, y: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x, y };
  const maxX = Math.max(EDGE_MARGIN, window.innerWidth - ORB_SIZE - EDGE_MARGIN);
  const maxY = Math.max(TOP_SAFE_MARGIN, window.innerHeight - ORB_SIZE - EDGE_MARGIN);
  return {
    x: Math.round(Math.max(EDGE_MARGIN, Math.min(maxX, x))),
    y: Math.round(Math.max(TOP_SAFE_MARGIN, Math.min(maxY, y))),
  };
}

function loadInitialFloatState(): DockFloatState {
  if (typeof window === 'undefined') {
    return { isFolded: false, orbX: 16, orbY: 320 };
  }
  const fallback = clampOrbPosition(window.innerWidth - ORB_SIZE - 16, window.innerHeight - 220);
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { isFolded: false, orbX: fallback.x, orbY: fallback.y };
    const parsed = JSON.parse(raw) as Partial<DockFloatState>;
    const clamped = clampOrbPosition(
      typeof parsed.orbX === 'number' ? parsed.orbX : fallback.x,
      typeof parsed.orbY === 'number' ? parsed.orbY : fallback.y
    );
    return {
      isFolded: Boolean(parsed.isFolded),
      orbX: clamped.x,
      orbY: clamped.y,
    };
  } catch {
    return { isFolded: false, orbX: fallback.x, orbY: fallback.y };
  }
}

function saveFloatState(state: DockFloatState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

interface DhikrAudioDockProps {
  language: LanguageCode;
  onJumpToTrack?: (chapterId: number, dhikrId: number) => void;
  barsVisible?: boolean;
  uiStyle?: UiStyleMode;
}

export const DhikrAudioDock: React.FC<DhikrAudioDockProps> = ({
  language,
  onJumpToTrack,
  barsVisible = true,
  uiStyle = 'classic',
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [floatState, setFloatState] = useState<DockFloatState>(loadInitialFloatState);
  const [dockDragOffset, setDockDragOffset] = useState<{ x: number; y: number } | null>(null);
  const [isDraggingOrb, setIsDraggingOrb] = useState(false);
  const [isOverRestoreZone, setIsOverRestoreZone] = useState(false);
  const [isDockLiftPreview, setIsDockLiftPreview] = useState(false);
  const [orbLongPressRing, setOrbLongPressRing] = useState<{
    x: number;
    y: number;
    armed: boolean;
    key: number;
  } | null>(null);

  const dockDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    active: boolean;
    didDrag: boolean;
    fromHandle: boolean;
  } | null>(null);

  const orbDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    active: boolean;
    didDrag: boolean;
    longPressTriggered: boolean;
  } | null>(null);

  const orbLongPressShowTimerRef = useRef<number | null>(null);
  const orbLongPressTriggerTimerRef = useRef<number | null>(null);
  const orbLongPressArmedTimerRef = useRef<number | null>(null);
  const orbLongPressKeyRef = useRef(0);

  const suppressClickRef = useRef(false);
  const audio = useDhikrAudio();
  const labels = getAudioUiLabels(language);
  const hints = DOCK_HINTS[language] || DOCK_HINTS.ar;
  const isRtl = isRtlLanguage(language);

  const activeTrack = audio.activeTrack;
  const visible = Boolean(activeTrack || audio.errorMessage);
  const showOrb = visible && !audio.errorMessage && floatState.isFolded;

  useEffect(() => {
    saveFloatState(floatState);
  }, [floatState]);

  // Keep orb strictly inside viewport when screen size or orientation changes
  useEffect(() => {
    const onResize = () => {
      setFloatState((prev) => {
        const next = clampOrbPosition(prev.orbX, prev.orbY);
        if (next.x === prev.orbX && next.y === prev.orbY) return prev;
        return { ...prev, orbX: next.x, orbY: next.y };
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const clearOrbLongPressTimers = useCallback((hideRing = true) => {
    if (orbLongPressShowTimerRef.current !== null) {
      window.clearTimeout(orbLongPressShowTimerRef.current);
      orbLongPressShowTimerRef.current = null;
    }
    if (orbLongPressTriggerTimerRef.current !== null) {
      window.clearTimeout(orbLongPressTriggerTimerRef.current);
      orbLongPressTriggerTimerRef.current = null;
    }
    if (hideRing) {
      setOrbLongPressRing(null);
    }
  }, []);

  useEffect(() => {
    if (!showOrb) {
      clearOrbLongPressTimers(true);
      orbDragRef.current = null;
      setIsDraggingOrb(false);
      setIsOverRestoreZone(false);
    }
  }, [showOrb, clearOrbLongPressTimers]);

  useEffect(() => {
    return () => {
      clearOrbLongPressTimers(false);
      if (orbLongPressArmedTimerRef.current !== null) {
        window.clearTimeout(orbLongPressArmedTimerRef.current);
        orbLongPressArmedTimerRef.current = null;
      }
    };
  }, [clearOrbLongPressTimers]);

  const handleTogglePlayPause = useCallback(() => {
    if (audio.status === 'playing' || audio.status === 'paused') {
      dhikrAudioPlayer.togglePlayPause();
    } else if (audio.status === 'loading') {
      dhikrAudioPlayer.stop();
    }
  }, [audio.status]);

  const foldDockAtPoint = useCallback((clientX: number, clientY: number) => {
    const target = clampOrbPosition(clientX - ORB_SIZE / 2, clientY - ORB_SIZE / 2);
    // Make sure it sits clearly above the bottom dock restore zone when freshly folded
    const maxFoldY =
      typeof window !== 'undefined'
        ? Math.max(TOP_SAFE_MARGIN, window.innerHeight - DOCK_RESTORE_ZONE_HEIGHT - ORB_SIZE - 10)
        : target.y;
    setFloatState({
      isFolded: true,
      orbX: target.x,
      orbY: Math.min(target.y, maxFoldY),
    });
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(10);
    }
  }, []);

  const restoreToDockedBar = useCallback(() => {
    setFloatState((prev) => ({ ...prev, isFolded: false }));
    setIsOverRestoreZone(false);
    setIsDraggingOrb(false);
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(12);
    }
  }, []);

  // ---------- Docked Bar Pointer Drag (drag anywhere to detach & fold into icon) ----------
  const handleDockPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>, fromHandle = false) => {
      if (audio.errorMessage) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      suppressClickRef.current = false;
      dockDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        active: true,
        didDrag: false,
        fromHandle,
      };
      if (fromHandle) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }
    },
    [audio.errorMessage]
  );

  const handleDockPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = dockDragRef.current;
    if (!d || !d.active || d.pointerId !== e.pointerId) return;

    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const dist = Math.hypot(dx, dy);

    if (!d.didDrag && dist > DRAG_ACTIVATION_PX) {
      d.didDrag = true;
      suppressClickRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }
    }

    if (!d.didDrag) return;
    setDockDragOffset({ x: dx, y: dy });

    const liftedAway =
      dy < -42 || Math.abs(dx) > 68 || e.clientY < window.innerHeight - DOCK_RESTORE_ZONE_HEIGHT;
    setIsDockLiftPreview(liftedAway);
  }, []);

  const handleDockPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const d = dockDragRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      dockDragRef.current = null;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      setDockDragOffset(null);
      setIsDockLiftPreview(false);

      if (d.didDrag) {
        const liftedAway =
          dy < -42 || Math.abs(dx) > 68 || e.clientY < window.innerHeight - DOCK_RESTORE_ZONE_HEIGHT;
        if (liftedAway) {
          foldDockAtPoint(e.clientX, e.clientY);
        }
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
        return;
      }

      // Quick tap directly on the top drag handle folds the bar cleanly into the floating icon
      if (d.fromHandle) {
        const fallbackX = isRtl ? EDGE_MARGIN + ORB_SIZE / 2 : window.innerWidth - EDGE_MARGIN - ORB_SIZE / 2;
        foldDockAtPoint(e.clientX || fallbackX, window.innerHeight - DOCK_RESTORE_ZONE_HEIGHT - 56);
      }
    },
    [foldDockAtPoint, isRtl]
  );

  // ---------- Floating Orb Pointer Drag + 0.7s Long-Press to Open Active Dhikr ----------
  const handleOrbPointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      clearOrbLongPressTimers(true);
      suppressClickRef.current = false;

      const startX = e.clientX;
      const startY = e.clientY;
      orbDragRef.current = {
        pointerId: e.pointerId,
        startX,
        startY,
        originX: floatState.orbX,
        originY: floatState.orbY,
        active: true,
        didDrag: false,
        longPressTriggered: false,
      };
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore
      }

      if (activeTrack) {
        const ringX = Math.max(40, Math.min(window.innerWidth - 40, startX));
        const ringY = Math.max(44, startY - 68);
        const key = ++orbLongPressKeyRef.current;

        orbLongPressShowTimerRef.current = window.setTimeout(() => {
          orbLongPressShowTimerRef.current = null;
          const current = orbDragRef.current;
          if (!current || !current.active || current.didDrag || current.longPressTriggered) return;
          setOrbLongPressRing({ x: ringX, y: ringY, armed: false, key });
        }, ORB_LONG_PRESS_DELAY_MS);

        orbLongPressTriggerTimerRef.current = window.setTimeout(() => {
          orbLongPressTriggerTimerRef.current = null;
          const current = orbDragRef.current;
          if (!current || !current.active || current.didDrag) return;
          current.longPressTriggered = true;
          suppressClickRef.current = true;

          setOrbLongPressRing({ x: ringX, y: ringY, armed: true, key });
          if (orbLongPressArmedTimerRef.current !== null) {
            window.clearTimeout(orbLongPressArmedTimerRef.current);
          }
          orbLongPressArmedTimerRef.current = window.setTimeout(() => {
            orbLongPressArmedTimerRef.current = null;
            setOrbLongPressRing(null);
          }, 340);

          if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
            navigator.vibrate(18);
          }

          if (onJumpToTrack) {
            onJumpToTrack(activeTrack.chapterId, activeTrack.dhikrId);
          } else {
            setIsExpanded(true);
          }
        }, ORB_LONG_PRESS_TOTAL_MS);
      }
    },
    [floatState.orbX, floatState.orbY, activeTrack, onJumpToTrack, clearOrbLongPressTimers]
  );

  const handleOrbPointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const d = orbDragRef.current;
      if (!d || !d.active || d.pointerId !== e.pointerId) return;

      if (d.longPressTriggered) return;

      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.didDrag && Math.hypot(dx, dy) > ORB_DRAG_ACTIVATION_PX) {
        d.didDrag = true;
        suppressClickRef.current = true;
        clearOrbLongPressTimers(true);
        setIsDraggingOrb(true);
      }
      if (!d.didDrag) return;

      const next = clampOrbPosition(d.originX + dx, d.originY + dy);
      setFloatState((prev) => ({ ...prev, orbX: next.x, orbY: next.y }));

      const orbCenterY = next.y + ORB_SIZE / 2;
      const overBottom = orbCenterY >= window.innerHeight - DOCK_RESTORE_ZONE_HEIGHT;
      setIsOverRestoreZone(overBottom);
    },
    [clearOrbLongPressTimers]
  );

  const handleOrbPointerUp = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const d = orbDragRef.current;
      if (!d || d.pointerId !== e.pointerId) return;
      orbDragRef.current = null;

      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }

      if (d.longPressTriggered) {
        clearOrbLongPressTimers(false);
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
        return;
      }

      clearOrbLongPressTimers(true);

      if (d.didDrag) {
        const next = clampOrbPosition(
          d.originX + (e.clientX - d.startX),
          d.originY + (e.clientY - d.startY)
        );
        const orbCenterY = next.y + ORB_SIZE / 2;
        setIsDraggingOrb(false);
        setIsOverRestoreZone(false);

        if (orbCenterY >= window.innerHeight - DOCK_RESTORE_ZONE_HEIGHT) {
          restoreToDockedBar();
        } else {
          setFloatState((prev) => ({ ...prev, orbX: next.x, orbY: next.y }));
        }
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 120);
        return;
      }

      // Quick tap on the floating icon toggles Play / Pause immediately
      if (e.type === 'pointerup') {
        handleTogglePlayPause();
      }
    },
    [restoreToDockedBar, handleTogglePlayPause, clearOrbLongPressTimers]
  );

  const clipStart = activeTrack?.clipStartSec ?? 0;
  const rawClipEnd = activeTrack?.clipEndSec ?? 0;
  const clipEnd =
    rawClipEnd > clipStart
      ? audio.duration > 0
        ? Math.min(rawClipEnd, audio.duration)
        : rawClipEnd
      : audio.duration;
  const isSlicedClip =
    rawClipEnd > 0 &&
    audio.duration > 0 &&
    (clipStart > 0.1 || clipEnd < audio.duration - 0.18);
  const displayDuration = isSlicedClip ? Math.max(0.1, clipEnd - clipStart) : audio.duration;
  const displayCurrentTime = isSlicedClip
    ? Math.max(0, Math.min(displayDuration, audio.currentTime - clipStart))
    : audio.currentTime;

  const progressPct =
    displayDuration > 0
      ? Math.min(100, Math.max(0, (displayCurrentTime / displayDuration) * 100))
      : 0;

  const activeReciterName = getReciterDisplayName(
    labels,
    activeTrack?.reciterId ?? audio.preferences.reciterId
  );

  const isIos = uiStyle === 'ios-glass';
  const isHeritage = uiStyle === 'islamic-heritage';

  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset =
    ringCircumference * (1 - Math.min(1, Math.max(0, (audio.status === 'loading' ? 25 : progressPct) / 100)));

  return (
    <>
      {/* Subtle bottom dock drop zone hint while dragging the floating icon downward */}
      <AnimatePresence>
        {showOrb && isDraggingOrb && (
          <motion.div
            key="dhikr-dock-restore-zone"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: isOverRestoreZone ? 1.03 : 0.98 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            dir={isRtl ? 'rtl' : 'ltr'}
            className="fixed left-4 right-4 max-w-sm mx-auto bottom-[calc(env(safe-area-inset-bottom,0px)+18px)] z-30 pointer-events-none"
          >
            <div
              className="h-14 rounded-2xl border border-dashed flex items-center justify-center text-xs font-semibold transition-all duration-150"
              style={{
                backgroundColor: isOverRestoreZone
                  ? 'rgba(var(--accent-rgb), 0.22)'
                  : 'rgba(10, 14, 22, 0.9)',
                borderColor: isOverRestoreZone
                  ? 'var(--accent-gold)'
                  : 'rgba(255, 255, 255, 0.28)',
                color: isOverRestoreZone ? 'var(--accent-gold)' : 'rgba(255, 255, 255, 0.85)',
                boxShadow: isOverRestoreZone
                  ? '0 0 24px rgba(var(--accent-gold-rgb), 0.32)'
                  : '0 8px 24px rgba(0, 0, 0, 0.3)',
              }}
            >
              {hints.dropToRestore}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Folded Floating Play/Pause Icon (draggable anywhere; drag to bottom to restore bar) */}
      <AnimatePresence>
        {showOrb && (
          <motion.button
            key="dhikr-floating-play-orb"
            type="button"
            initial={{ opacity: 0, scale: 0.55 }}
            animate={{
              opacity: 1,
              scale: isOverRestoreZone ? 0.88 : isDraggingOrb ? 1.08 : 1,
            }}
            exit={{ opacity: 0, scale: 0.55 }}
            transition={{ type: 'spring', stiffness: 460, damping: 28 }}
            onPointerDown={handleOrbPointerDown}
            onPointerMove={handleOrbPointerMove}
            onPointerUp={handleOrbPointerUp}
            onPointerCancel={handleOrbPointerUp}
            onContextMenu={(e) => e.preventDefault()}
            aria-label={`${audio.status === 'playing' ? labels.pause : labels.resume} · ${hints.holdToOpen}`}
            title={`${audio.status === 'playing' ? labels.pause : labels.resume} · ${hints.holdToOpen}`}
            className={`fixed z-40 flex items-center justify-center cursor-grab active:cursor-grabbing select-none focus-visible:outline-none ${
              isHeritage ? 'rounded-2xl border' : 'rounded-full border'
            }`}
            style={{
              left: floatState.orbX,
              top: floatState.orbY,
              width: ORB_SIZE,
              height: ORB_SIZE,
              touchAction: 'none',
              background: isHeritage
                ? 'var(--bg-canvas-2)'
                : isIos
                ? 'linear-gradient(180deg, color-mix(in srgb, var(--bg-surface-strong) 94%, rgba(255,255,255,0.08)) 0%, var(--bg-surface-strong) 100%)'
                : 'var(--bg-surface-strong)',
              borderColor: isOverRestoreZone
                ? 'var(--accent-gold)'
                : isHeritage
                ? 'rgba(var(--accent-gold-rgb), 0.58)'
                : 'var(--border-luminous)',
              boxShadow:
                audio.status === 'playing'
                  ? '0 10px 28px -4px rgba(0, 0, 0, 0.58), 0 0 18px rgba(var(--accent-rgb), 0.36)'
                  : '0 10px 26px -6px rgba(0, 0, 0, 0.52)',
            }}
          >
            {/* Circular Playback Progress Ring */}
            <svg
              viewBox="0 0 56 56"
              className="pointer-events-none absolute inset-0 w-full h-full -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="28"
                cy="28"
                r={ringRadius}
                fill="none"
                stroke="rgba(255, 255, 255, 0.14)"
                strokeWidth="2.6"
              />
              <circle
                cx="28"
                cy="28"
                r={ringRadius}
                fill="none"
                stroke={isHeritage ? 'var(--accent-gold)' : 'var(--accent)'}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-[stroke-dashoffset] duration-200"
              />
            </svg>

            <span
              className="relative z-10 flex items-center justify-center"
              style={{ color: isHeritage ? 'var(--accent-gold)' : 'var(--accent)' }}
            >
              {audio.status === 'loading' ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : audio.status === 'playing' ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ms-0.5" />
              )}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Golden 0.7s Long-Press Filling Ring positioned above the touch point */}
      {orbLongPressRing && (
        <div
          key={orbLongPressRing.key}
          className={`fixed z-50 pointer-events-none ${
            orbLongPressRing.armed ? 'cinema-longpress-armed' : ''
          }`}
          style={{
            left: orbLongPressRing.x,
            top: orbLongPressRing.y,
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
                orbLongPressRing.armed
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
              stroke={orbLongPressRing.armed ? '#FFFFFF' : 'var(--accent-gold)'}
              strokeWidth={orbLongPressRing.armed ? '4' : '3.5'}
              strokeLinecap="round"
              className={orbLongPressRing.armed ? '' : 'cinema-longpress-progress'}
              style={
                orbLongPressRing.armed
                  ? { strokeDasharray: 163.36, strokeDashoffset: 0 }
                  : undefined
              }
            />
          </svg>
        </div>
      )}

      {/* Normal Docked Audio Player Bar (drag anywhere to detach & fold into icon) */}
      <AnimatePresence>
        {visible && !showOrb && (
          <motion.div
            key="dhikr-mini-audio-dock"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{
              opacity: isDockLiftPreview ? 0.84 : 1,
              x: dockDragOffset ? dockDragOffset.x : 0,
              y: dockDragOffset ? dockDragOffset.y : 0,
              scale: dockDragOffset ? (isDockLiftPreview ? 0.84 : 0.98) : 1,
            }}
            exit={{ opacity: 0, y: 20, scale: 0.92 }}
            transition={
              dockDragOffset
                ? { duration: 0 }
                : { duration: 0.22, ease: [0.16, 1, 0.3, 1] }
            }
            dir={isRtl ? 'rtl' : 'ltr'}
            onPointerDown={(e) => handleDockPointerDown(e, false)}
            onPointerMove={handleDockPointerMove}
            onPointerUp={handleDockPointerUp}
            onPointerCancel={handleDockPointerUp}
            style={{
              touchAction: audio.errorMessage ? 'auto' : 'none',
            }}
            className={`fixed z-40 transition-[bottom] duration-300 ease-out will-change-transform ${
              isHeritage
                ? `inset-x-0 max-w-xl mx-auto ${
                    barsVisible
                      ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+52px)]'
                      : 'bottom-0'
                  }`
                : isIos
                ? `left-4 right-4 max-w-[360px] mx-auto sm:bottom-5 ${
                    barsVisible
                      ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+72px)]'
                      : 'bottom-[calc(env(safe-area-inset-bottom,0px)+10px)]'
                  }`
                : `left-3 right-3 max-w-md mx-auto sm:bottom-5 ${
                    barsVisible
                      ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+72px)]'
                      : 'bottom-[calc(env(safe-area-inset-bottom,0px)+10px)]'
                  }`
            }`}
          >
            <div
              className={`relative overflow-hidden transition-all duration-200 ${
                isHeritage
                  ? 'border-t border-x-0 sm:border-x rounded-none sm:rounded-t-md'
                  : isIos
                  ? 'rounded-full border'
                  : 'glass-strong rounded-2xl border shadow-2xl'
              }`}
              style={
                isHeritage
                  ? {
                      backgroundColor: 'var(--bg-canvas-2)',
                      borderColor: audio.errorMessage
                        ? 'var(--danger-border)'
                        : 'rgba(var(--accent-gold-rgb), 0.45)',
                      boxShadow: 'inset 0 2px 0 -1px rgba(var(--accent-gold-rgb), 0.18)',
                    }
                  : isIos
                  ? {
                      background:
                        'linear-gradient(180deg, color-mix(in srgb, var(--bg-surface-strong) 94%, rgba(255,255,255,0.08)) 0%, var(--bg-surface-strong) 100%)',
                      borderColor: audio.errorMessage
                        ? 'var(--danger-border)'
                        : 'rgba(255, 255, 255, 0.24)',
                      boxShadow:
                        '0 14px 36px -10px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.26)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: audio.errorMessage
                        ? 'var(--danger-border)'
                        : 'var(--border-luminous)',
                      boxShadow:
                        '0 12px 32px -8px rgba(0, 0, 0, 0.6), 0 0 16px rgba(var(--accent-rgb), 0.18)',
                    }
              }
            >
              {audio.errorMessage ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <div
                    className="flex items-center gap-2 min-w-0 flex-1 text-xs leading-snug"
                    style={{ color: 'var(--danger-text)' }}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="whitespace-normal break-words">{audio.errorMessage}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => dhikrAudioPlayer.clearError()}
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0 hover:bg-white/5 transition-colors"
                    style={{ color: 'var(--text-secondary)' }}
                    aria-label={labels.closePlayer}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  {/* Slim Top Drag Handle (drag or tap to fold into a floating Play/Pause icon) */}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={hints.collapseBar}
                    title={hints.collapseBar}
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      handleDockPointerDown(e, true);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        const fallbackX = isRtl
                          ? EDGE_MARGIN + ORB_SIZE / 2
                          : window.innerWidth - EDGE_MARGIN - ORB_SIZE / 2;
                        foldDockAtPoint(fallbackX, window.innerHeight - DOCK_RESTORE_ZONE_HEIGHT - 56);
                      }
                    }}
                    className="w-full h-3.5 flex items-center justify-center cursor-grab active:cursor-grabbing focus-visible:outline-none"
                    style={{ touchAction: 'none' }}
                  >
                    <span
                      className="w-9 h-[3px] rounded-full opacity-45 hover:opacity-80 transition-opacity"
                      style={{
                        backgroundColor: isHeritage ? 'var(--accent-gold)' : 'var(--text-muted)',
                      }}
                    />
                  </div>

                  <div className={`flex items-center gap-2 min-h-[46px] ${isIos ? 'px-2.5 pb-1.5 pt-0.5' : 'px-2.5 pb-2 pt-0.5'}`}>
                    {/* Play/Pause Button tailored per UI identity */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (suppressClickRef.current) return;
                        handleTogglePlayPause();
                      }}
                      className={`w-9 h-9 flex items-center justify-center cursor-pointer transition-transform active:scale-95 shrink-0 ${
                        isHeritage ? 'rounded-md border' : 'rounded-full'
                      }`}
                      style={
                        isHeritage
                          ? {
                              backgroundColor: 'rgba(var(--accent-gold-rgb), 0.18)',
                              borderColor: 'var(--accent-gold)',
                              color: 'var(--accent-gold)',
                            }
                          : isIos
                          ? {
                              background:
                                'linear-gradient(180deg, color-mix(in srgb, var(--accent) 92%, #fff 28%) 0%, var(--accent) 60%, color-mix(in srgb, var(--accent) 78%, #000 28%) 100%)',
                              color: '#FFFFFF',
                              boxShadow:
                                '0 6px 14px -4px rgba(var(--accent-rgb), 0.65), inset 0 1px 1px rgba(255,255,255,0.58)',
                            }
                          : {
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-contrast)',
                            }
                      }
                      aria-label={audio.status === 'playing' ? labels.pause : labels.resume}
                    >
                      {audio.status === 'loading' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : audio.status === 'playing' ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ms-0.5" />
                      )}
                    </button>

                    {/* Jump to Active Dhikr on title click + separate Expand button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (suppressClickRef.current) return;
                        if (activeTrack && onJumpToTrack) {
                          onJumpToTrack(activeTrack.chapterId, activeTrack.dhikrId);
                        } else {
                          setIsExpanded(true);
                        }
                      }}
                      className="flex-1 min-w-0 flex items-center gap-2 px-1 py-0.5 rounded-xl text-start cursor-pointer hover:bg-white/5 transition-colors focus-visible:outline-none"
                      title={activeTrack && onJumpToTrack ? labels.jumpToActiveDhikr : labels.expandPlayer}
                      aria-label={activeTrack && onJumpToTrack ? labels.jumpToActiveDhikr : labels.expandPlayer}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5 overflow-hidden">
                        <div className="w-full min-w-0 overflow-hidden" style={{ color: 'var(--text-primary)' }}>
                          <MarqueeText
                            text={activeTrack?.title || activeReciterName}
                            className={`text-xs font-bold leading-tight ${isHeritage ? 'font-amiri text-sm' : ''}`}
                            isRtl={isRtl}
                          />
                        </div>

                        <div
                          className="flex items-center gap-1.5 text-[10.5px] min-w-0"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {activeTrack?.title && (
                            <span
                              className="font-medium truncate min-w-0 flex-1"
                              style={{ color: 'var(--accent-gold)' }}
                            >
                              {activeReciterName}
                            </span>
                          )}
                          {activeTrack?.total && activeTrack.total > 1 ? (
                            <span className="shrink-0 tabular-nums font-mono opacity-80">
                              <bdi dir="ltr">
                                {activeTrack.index + 1}/{activeTrack.total}
                              </bdi>
                            </span>
                          ) : null}
                          <span aria-hidden="true" className="opacity-50 shrink-0">·</span>
                          <span
                            className="shrink-0 tabular-nums font-mono whitespace-nowrap"
                            dir="ltr"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {audio.status === 'loading'
                              ? labels.loading
                              : `${formatSeconds(displayCurrentTime)} / ${formatSeconds(
                                  displayDuration
                                )}`}
                          </span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (suppressClickRef.current) return;
                        setIsExpanded(true);
                      }}
                      className={`w-8 h-8 flex items-center justify-center shrink-0 cursor-pointer transition-transform active:scale-95 hover:brightness-110 ${
                        isHeritage ? 'rounded-md border' : 'rounded-full'
                      }`}
                      style={
                        isHeritage
                          ? {
                              backgroundColor: 'transparent',
                              borderColor: 'rgba(var(--accent-gold-rgb), 0.36)',
                              color: 'var(--accent-gold)',
                            }
                          : {
                              backgroundColor: isIos ? 'rgba(255,255,255,0.14)' : 'rgba(var(--accent-rgb), 0.12)',
                              color: isIos ? 'var(--text-primary)' : 'var(--accent)',
                            }
                      }
                      title={labels.expandPlayer}
                      aria-label={labels.expandPlayer}
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </button>

                    {/* Close / Stop Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (suppressClickRef.current) return;
                        dhikrAudioPlayer.stop();
                      }}
                      className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors shrink-0 hover:bg-white/5"
                      style={{ color: 'var(--text-muted)' }}
                      title={labels.closePlayer}
                      aria-label={labels.closePlayer}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Integrated Bottom Progress Bar */}
                  <div
                    className={`h-[2.5px] overflow-hidden ${isIos ? 'mx-5 mb-[1px] rounded-full' : 'w-full'}`}
                    style={{ backgroundColor: 'var(--track-bg)' }}
                    aria-hidden="true"
                  >
                    <div
                      className="h-full transition-[width] duration-200"
                      style={{
                        width: `${audio.status === 'loading' ? 25 : progressPct}%`,
                        background: isHeritage
                          ? 'var(--accent-gold)'
                          : 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                        opacity: audio.status === 'loading' ? 0.6 : 1,
                      }}
                    />
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {isExpanded && visible && !audio.errorMessage && (
        <Suspense fallback={null}>
          <DhikrAudioExpandedModal
            isOpen={true}
            onClose={() => setIsExpanded(false)}
            language={language}
            onJumpToTrack={onJumpToTrack}
          />
        </Suspense>
      )}
    </>
  );
};
