import { useEffect } from 'react';

let activeLockCount = 0;
let savedScrollY = 0;
let prevHtmlOverflow = '';
let prevHtmlOverscroll = '';
let prevHtmlScrollBehavior = '';
let prevBodyOverflow = '';
let prevBodyOverscroll = '';
let prevBodyPosition = '';
let prevBodyTop = '';
let prevBodyLeft = '';
let prevBodyRight = '';
let prevBodyWidth = '';
let prevBodyPaddingRight = '';

export function useBodyScrollLock(isLocked: boolean): void {
  useEffect(() => {
    if (!isLocked || typeof document === 'undefined' || typeof window === 'undefined') {
      return;
    }

    if (activeLockCount === 0) {
      const html = document.documentElement;
      const body = document.body;

      savedScrollY =
        window.scrollY ||
        window.pageYOffset ||
        html.scrollTop ||
        body.scrollTop ||
        0;

      prevHtmlOverflow = html.style.overflow;
      prevHtmlOverscroll = html.style.overscrollBehavior;
      prevHtmlScrollBehavior = html.style.scrollBehavior;

      prevBodyOverflow = body.style.overflow;
      prevBodyOverscroll = body.style.overscrollBehavior;
      prevBodyPosition = body.style.position;
      prevBodyTop = body.style.top;
      prevBodyLeft = body.style.left;
      prevBodyRight = body.style.right;
      prevBodyWidth = body.style.width;
      prevBodyPaddingRight = body.style.paddingRight;

      const scrollbarWidth = Math.max(0, window.innerWidth - html.clientWidth);

      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      html.setAttribute('data-scroll-locked', 'true');

      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
      body.style.position = 'fixed';
      body.style.top = `-${savedScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';

      if (scrollbarWidth > 0) {
        const computedPad = parseFloat(window.getComputedStyle(body).paddingRight) || 0;
        body.style.paddingRight = `${computedPad + scrollbarWidth}px`;
      }
    }

    activeLockCount += 1;

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        const html = document.documentElement;
        const body = document.body;
        const restoreY = savedScrollY;

        html.style.overflow = prevHtmlOverflow;
        html.style.overscrollBehavior = prevHtmlOverscroll;
        html.removeAttribute('data-scroll-locked');

        body.style.overflow = prevBodyOverflow;
        body.style.overscrollBehavior = prevBodyOverscroll;
        body.style.position = prevBodyPosition;
        body.style.top = prevBodyTop;
        body.style.left = prevBodyLeft;
        body.style.right = prevBodyRight;
        body.style.width = prevBodyWidth;
        body.style.paddingRight = prevBodyPaddingRight;

        // Restore exact scroll position instantly even when html uses scroll-behavior: smooth
        html.style.scrollBehavior = 'auto';
        window.scrollTo(0, restoreY);
        html.style.scrollBehavior = prevHtmlScrollBehavior;
      }
    };
  }, [isLocked]);
}
