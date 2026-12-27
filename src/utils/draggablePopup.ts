import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';
import type { PopupPositionOption } from '../types/hisn';

interface PersistedPopupVerticalState {
  /** Normalized 0..1 vertical position ratio inside safe viewport travel range */
  ratio: number;
}

const POPUP_POS_STORAGE_KEY = 'hisn_popup_vertical_pos_v1';
const DEFAULT_TOP_SAFE = 14;
const DEFAULT_BOTTOM_SAFE = 92;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function presetToRatio(position: PopupPositionOption): number {
  if (position === 'bottom') return 1;
  if (position === 'center') return 0.5;
  return 0;
}

export function readPersistedPopupRatio(storageKey = POPUP_POS_STORAGE_KEY): number | null {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedPopupVerticalState>;
    if (typeof parsed?.ratio === 'number' && Number.isFinite(parsed.ratio)) {
      return clamp(parsed.ratio, 0, 1);
    }
  } catch {
    // Ignore storage restriction
  }
  return null;
}

export function writePersistedPopupRatio(
  ratio: number | null,
  storageKey = POPUP_POS_STORAGE_KEY
): void {
  try {
    if (ratio === null) {
      localStorage.removeItem(storageKey);
      return;
    }
    const payload: PersistedPopupVerticalState = { ratio: clamp(ratio, 0, 1) };
    localStorage.setItem(storageKey, JSON.stringify(payload));
  } catch {
    // Ignore storage restriction
  }
}

interface UseDraggableVerticalPopupOptions {
  /** Preset fallback ('top' | 'center' | 'bottom') */
  presetPosition: PopupPositionOption;
  /** Key to persist custom dragged position */
  storageKey?: string;
  /** Optional minimum top spacing in px (e.g. below sticky header) */
  topSafePx?: number;
  /** Optional minimum bottom spacing in px (e.g. above bottom nav) */
  bottomSafePx?: number;
  /** Optional callback whenever the user picks a top/center/bottom snap preset via controls */
  onSnapPreset?: (pos: PopupPositionOption) => void;
}

export function useDraggableVerticalPopup({
  presetPosition,
  storageKey = POPUP_POS_STORAGE_KEY,
  topSafePx = DEFAULT_TOP_SAFE,
  bottomSafePx = DEFAULT_BOTTOM_SAFE,
  onSnapPreset,
}: UseDraggableVerticalPopupOptions) {
  const observedElRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);

  const [customRatio, setCustomRatio] = useState<number | null>(() =>
    readPersistedPopupRatio(storageKey)
  );
  const [elementHeight, setElementHeight] = useState(190);
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? window.innerHeight : 800
  );
  const [isDragging, setIsDragging] = useState(false);

  // Sync preset resets when user changes position from RemindMeView
  const prevPresetRef = useRef<PopupPositionOption>(presetPosition);
  useEffect(() => {
    if (prevPresetRef.current !== presetPosition) {
      prevPresetRef.current = presetPosition;
      const saved = readPersistedPopupRatio(storageKey);
      setCustomRatio(saved);
    }
  }, [presetPosition, storageKey]);

  // Track viewport resize / rotation
  useEffect(() => {
    const onResize = () => setViewportHeight(window.innerHeight);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Stable callback ref so ResizeObserver is NOT torn down & recreated on every drag frame
  const containerRef = useCallback((el: HTMLDivElement | null) => {
    if (observerRef.current) {
      observerRef.current.disconnect();
      observerRef.current = null;
    }
    observedElRef.current = el;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.height > 20) {
        setElementHeight((prev) => (Math.abs(prev - rect.height) > 1 ? rect.height : prev));
      }
    };
    measure();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      observerRef.current = ro;
    }
  }, []);

  useEffect(() => {
    return () => {
      observerRef.current?.disconnect();
      observerRef.current = null;
    };
  }, []);

  const minTop = topSafePx;
  const maxTop = Math.max(minTop, viewportHeight - elementHeight - bottomSafePx);
  const activeRatio = customRatio !== null ? customRatio : presetToRatio(presetPosition);
  const topPx = Math.round(minTop + activeRatio * (maxTop - minTop));

  const boundsRef = useRef({ minTop, maxTop, topPx, activeRatio });
  boundsRef.current = { minTop, maxTop, topPx, activeRatio };

  const setRatioImmediate = useCallback(
    (nextRatio: number) => {
      const clamped = clamp(nextRatio, 0, 1);
      setCustomRatio(clamped);
      writePersistedPopupRatio(clamped, storageKey);
    },
    [storageKey]
  );

  const commitRatio = useCallback(
    (latestRatio: number) => {
      let finalRatio = clamp(latestRatio, 0, 1);
      if (finalRatio < 0.08) finalRatio = 0;
      else if (finalRatio > 0.92) finalRatio = 1;
      else if (Math.abs(finalRatio - 0.5) < 0.07) finalRatio = 0.5;
      setCustomRatio(finalRatio);
      writePersistedPopupRatio(finalRatio, storageKey);
      if (onSnapPreset) {
        const snap: PopupPositionOption =
          finalRatio <= 0.15 ? 'top' : finalRatio >= 0.85 ? 'bottom' : 'center';
        onSnapPreset(snap);
      }
    },
    [onSnapPreset, storageKey]
  );

  const beginVerticalDrag = useCallback(() => {
    const startTop = boundsRef.current.topPx;
    const min = boundsRef.current.minTop;
    const max = boundsRef.current.maxTop;
    const travel = Math.max(1, max - min);
    let latestRatio = boundsRef.current.activeRatio;
    let started = false;

    return {
      update(dy: number) {
        if (!started) {
          started = true;
          setIsDragging(true);
        }
        const nextTop = clamp(startTop + dy, min, max);
        latestRatio = clamp((nextTop - min) / travel, 0, 1);
        setCustomRatio(latestRatio);
      },
      finish(shouldCommit = true) {
        if (started) {
          setIsDragging(false);
          if (shouldCommit) {
            commitRatio(latestRatio);
          }
        }
      },
    };
  }, [commitRatio]);

  const nudgeByPresetStep = useCallback(
    (direction: 'up' | 'down') => {
      const curr = boundsRef.current.activeRatio;
      const next =
        direction === 'up'
          ? curr > 0.72
            ? 0.5
            : 0
          : curr < 0.28
          ? 0.5
          : 1;
      setRatioImmediate(next);
      if (onSnapPreset) {
        onSnapPreset(next <= 0.15 ? 'top' : next >= 0.85 ? 'bottom' : 'center');
      }
    },
    [onSnapPreset, setRatioImmediate]
  );

  const handleDragPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          'button, a, input, select, textarea, [role="button"], [data-no-popup-drag="true"]'
        )
      ) {
        return;
      }

      // Prevent bubbling to outer card swipe handler so both never fight
      e.stopPropagation();

      const activePointerId = e.pointerId;
      const startY = e.clientY;
      const dragSession = beginVerticalDrag();
      let moved = false;

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onEnd);
        window.removeEventListener('pointercancel', onCancel);
        window.removeEventListener('blur', onCancel);
      };

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== activePointerId) return;
        const dy = ev.clientY - startY;
        if (!moved && Math.abs(dy) < 4) return;
        moved = true;
        if (ev.cancelable) ev.preventDefault();
        dragSession.update(dy);
      };

      const onEnd = (ev: PointerEvent) => {
        if (ev.pointerId !== activePointerId) return;
        cleanup();
        dragSession.finish(moved);
      };

      const onCancel = () => {
        cleanup();
        dragSession.finish(false);
      };

      window.addEventListener('pointermove', onMove, { passive: false });
      window.addEventListener('pointerup', onEnd);
      window.addEventListener('pointercancel', onCancel);
      window.addEventListener('blur', onCancel);
    },
    [beginVerticalDrag]
  );

  const reloadPersisted = useCallback(() => {
    setCustomRatio(readPersistedPopupRatio(storageKey));
  }, [storageKey]);

  return {
    containerRef,
    topPx,
    ratio: activeRatio,
    isDragging,
    handleDragPointerDown,
    beginVerticalDrag,
    nudgeByPresetStep,
    setRatioImmediate,
    reloadPersisted,
    canMoveUp: activeRatio > 0.04,
    canMoveDown: activeRatio < 0.96,
  };
}
