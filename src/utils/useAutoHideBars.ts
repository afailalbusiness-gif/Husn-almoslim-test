import { useEffect, useRef, useState } from 'react';

/**
 * Tracks window vertical scroll direction cleanly to auto-hide fixed header & bottom bars
 * on downward scroll and bring them back smoothly ONLY when the user manually scrolls upward.
 * Prevents automated scroll events, DOM reflows, and chapter transitions from prematurely showing bars.
 */
export function useAutoHideBars(forceVisible: boolean, resetKey: string): boolean {
  const [visible, setVisible] = useState(true);
  const lastYRef = useRef(0);
  const tickingRef = useRef(false);
  const isManualScrollRef = useRef(false);
  const manualTimerRef = useRef<number | null>(null);
  const isTransitioningRef = useRef(false);
  const transitionTimerRef = useRef<number | null>(null);

  // When resetKey changes (chapter or screen transition): lock delta evaluation briefly
  // and sync scroll anchor so page unmount/mount scroll drops do not register as upward scrolls.
  useEffect(() => {
    isTransitioningRef.current = true;
    lastYRef.current = typeof window !== 'undefined' ? window.scrollY || window.pageYOffset || 0 : 0;
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      isTransitioningRef.current = false;
      lastYRef.current = typeof window !== 'undefined' ? window.scrollY || window.pageYOffset || 0 : 0;
    }, 120);

    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, [resetKey]);

  useEffect(() => {
    if (forceVisible) {
      setVisible(true);
    }
  }, [forceVisible]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    lastYRef.current = window.scrollY || window.pageYOffset || 0;

    const markManual = () => {
      isManualScrollRef.current = true;
      if (manualTimerRef.current !== null) {
        window.clearTimeout(manualTimerRef.current);
      }
      manualTimerRef.current = window.setTimeout(() => {
        isManualScrollRef.current = false;
      }, 450);
    };

    const handleTouchMove = () => markManual();
    const handleWheel = () => markManual();

    const handleScroll = () => {
      if (tickingRef.current) return;
      tickingRef.current = true;
      window.requestAnimationFrame(() => {
        tickingRef.current = false;
        const currentY = Math.max(0, window.scrollY || window.pageYOffset || 0);
        const delta = currentY - lastYRef.current;

        // If forceVisible is requested (e.g. settings modal open), always show
        if (forceVisible) {
          setVisible(true);
        } else if (!isTransitioningRef.current && isManualScrollRef.current) {
          // ONLY user-driven gestures (touch/wheel) can alter bar visibility
          if (delta > 8 && currentY > 56) {
            setVisible(false);
          } else if (delta < -3 || currentY <= 40) {
            setVisible(true);
          }
        }

        lastYRef.current = currentY;
      });
    };

    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('wheel', handleWheel, { passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('scroll', handleScroll);
      if (manualTimerRef.current !== null) {
        window.clearTimeout(manualTimerRef.current);
      }
    };
  }, [forceVisible]);

  return forceVisible ? true : visible;
}
