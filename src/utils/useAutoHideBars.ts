import { useEffect, useRef, useState } from 'react';

/**
 * Tracks window vertical scroll direction cleanly to auto-hide fixed header & bottom bars
 * on downward scroll and bring them back smoothly on upward scroll or screen transitions.
 */
export function useAutoHideBars(forceVisible: boolean, resetKey: string): boolean {
  const [visible, setVisible] = useState(true);
  const lastYRef = useRef(0);
  const tickingRef = useRef(false);

  useEffect(() => {
    setVisible(true);
    lastYRef.current = typeof window !== 'undefined' ? window.scrollY || 0 : 0;
  }, [resetKey]);

  useEffect(() => {
    if (forceVisible) {
      setVisible(true);
    }
  }, [forceVisible]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    lastYRef.current = window.scrollY || 0;

    const handleScroll = () => {
      if (tickingRef.current) return;
      tickingRef.current = true;
      window.requestAnimationFrame(() => {
        tickingRef.current = false;
        const currentY = Math.max(0, window.scrollY || window.pageYOffset || 0);
        const delta = currentY - lastYRef.current;

        if (forceVisible || currentY <= 36) {
          setVisible(true);
        } else if (delta > 8 && currentY > 56) {
          setVisible(false);
        } else if (delta < -6) {
          setVisible(true);
        }

        lastYRef.current = currentY;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [forceVisible]);

  return forceVisible ? true : visible;
}
