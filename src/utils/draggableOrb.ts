import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

export type OrbEdge = 'left' | 'right';

interface PersistedOrbPos {
  edge: OrbEdge;
  y: number;
}

interface UseDraggableEdgeOrbOptions {
  storageKey: string;
  defaultEdge: OrbEdge;
  defaultBottomOffset: number;
  width: number;
  height: number;
  dragThresholdPx?: number;
}

const EDGE_MARGIN = 12;
const TOP_SAFE = 72;
const BOTTOM_SAFE = 84;

function clamp(val: number, min: number, max: number): number {
  return Math.min(Math.max(val, min), Math.max(min, max));
}

function getViewport(): { w: number; h: number } {
  if (typeof window === 'undefined') return { w: 390, h: 844 };
  return { w: window.innerWidth, h: window.innerHeight };
}

function computeSnappedX(edge: OrbEdge, width: number, viewportW: number): number {
  return edge === 'left' ? EDGE_MARGIN : Math.max(EDGE_MARGIN, viewportW - width - EDGE_MARGIN);
}

function loadSavedOrbPosition(
  storageKey: string,
  defaultEdge: OrbEdge,
  defaultBottomOffset: number,
  width: number,
  height: number
): { x: number; y: number; edge: OrbEdge } {
  const { w, h } = getViewport();
  const fallbackY = clamp(h - height - defaultBottomOffset, TOP_SAFE, h - height - BOTTOM_SAFE);

  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedOrbPos>;
      if (parsed && (parsed.edge === 'left' || parsed.edge === 'right') && typeof parsed.y === 'number') {
        const y = clamp(parsed.y, TOP_SAFE, h - height - BOTTOM_SAFE);
        return {
          edge: parsed.edge,
          x: computeSnappedX(parsed.edge, width, w),
          y,
        };
      }
    }
  } catch {
    // Ignore storage restriction
  }

  return {
    edge: defaultEdge,
    x: computeSnappedX(defaultEdge, width, w),
    y: fallbackY,
  };
}

export function useDraggableEdgeOrb({
  storageKey,
  defaultEdge,
  defaultBottomOffset,
  width,
  height,
  dragThresholdPx = 12,
}: UseDraggableEdgeOrbOptions) {
  const [pos, setPos] = useState<{ x: number; y: number; edge: OrbEdge }>(() =>
    loadSavedOrbPosition(storageKey, defaultEdge, defaultBottomOffset, width, height)
  );
  const [isDragging, setIsDragging] = useState(false);

  const posRef = useRef(pos);
  posRef.current = pos;

  const justDraggedUntilRef = useRef<number>(0);

  // Keep orb snapped and clamped on viewport resize / orientation change
  useEffect(() => {
    const onResize = () => {
      const { w, h } = getViewport();
      setPos((prev) => ({
        edge: prev.edge,
        x: computeSnappedX(prev.edge, width, w),
        y: clamp(prev.y, TOP_SAFE, h - height - BOTTOM_SAFE),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [width, height]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest('[data-no-drag="true"]')) return;

      const activePointerId = e.pointerId;
      const captureTarget = e.currentTarget as HTMLElement | null;
      const startX = e.clientX;
      const startY = e.clientY;
      const originX = posRef.current.x;
      const originY = posRef.current.y;
      let hasMoved = false;
      let captured = false;
      let latestX = originX;
      let latestY = originY;

      const cleanup = () => {
        if (captured) {
          try {
            captureTarget?.releasePointerCapture?.(activePointerId);
          } catch {
            // Ignore release errors
          }
          captured = false;
        }
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', finishDrag);
        window.removeEventListener('pointercancel', cancelDrag);
        window.removeEventListener('blur', cancelDrag);
      };

      const onPointerMove = (moveEvt: PointerEvent) => {
        if (moveEvt.pointerId !== activePointerId) return;
        const dx = moveEvt.clientX - startX;
        const dy = moveEvt.clientY - startY;

        if (!hasMoved) {
          if (Math.hypot(dx, dy) < dragThresholdPx) return;
          hasMoved = true;
          setIsDragging(true);
          try {
            captureTarget?.setPointerCapture?.(activePointerId);
            captured = true;
          } catch {
            // Fallback to window listeners
          }
        }

        if (moveEvt.cancelable) moveEvt.preventDefault();
        const { w, h } = getViewport();
        latestX = clamp(originX + dx, 6, w - width - 6);
        latestY = clamp(originY + dy, TOP_SAFE, h - height - BOTTOM_SAFE);
        setPos((prev) => ({ ...prev, x: latestX, y: latestY }));
      };

      const finishDrag = (endEvt: PointerEvent) => {
        if (endEvt.pointerId !== activePointerId) return;
        cleanup();

        if (hasMoved) {
          const { w, h } = getViewport();
          const nearestEdge: OrbEdge = latestX + width / 2 < w / 2 ? 'left' : 'right';
          const snappedX = computeSnappedX(nearestEdge, width, w);
          const snappedY = clamp(latestY, TOP_SAFE, h - height - BOTTOM_SAFE);

          setPos({ edge: nearestEdge, x: snappedX, y: snappedY });
          setIsDragging(false);
          justDraggedUntilRef.current = performance.now() + 110;

          try {
            const payload: PersistedOrbPos = { edge: nearestEdge, y: snappedY };
            localStorage.setItem(storageKey, JSON.stringify(payload));
          } catch {
            // Ignore storage restriction
          }
        }
      };

      const cancelDrag = () => {
        cleanup();
        if (hasMoved) {
          setIsDragging(false);
          const { w, h } = getViewport();
          const nearestEdge: OrbEdge = latestX + width / 2 < w / 2 ? 'left' : 'right';
          setPos({
            edge: nearestEdge,
            x: computeSnappedX(nearestEdge, width, w),
            y: clamp(latestY, TOP_SAFE, h - height - BOTTOM_SAFE),
          });
        }
      };

      window.addEventListener('pointermove', onPointerMove, { passive: false });
      window.addEventListener('pointerup', finishDrag);
      window.addEventListener('pointercancel', cancelDrag);
      window.addEventListener('blur', cancelDrag);
    },
    [dragThresholdPx, height, storageKey, width]
  );

  const shouldBlockClick = useCallback(() => {
    return performance.now() < justDraggedUntilRef.current;
  }, []);

  const snapToEdge = useCallback(
    (edge: OrbEdge, targetY?: number) => {
      const { w, h } = getViewport();
      const snappedX = computeSnappedX(edge, width, w);
      const nextY = clamp(
        typeof targetY === 'number' && Number.isFinite(targetY) ? targetY : posRef.current.y,
        TOP_SAFE,
        h - height - BOTTOM_SAFE
      );
      setPos({ edge, x: snappedX, y: nextY });
      try {
        const payload: PersistedOrbPos = { edge, y: nextY };
        localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {
        // Ignore storage restriction
      }
    },
    [height, storageKey, width]
  );

  return {
    pos,
    edge: pos.edge,
    isDragging,
    handlePointerDown,
    shouldBlockClick,
    snapToEdge,
  };
}
