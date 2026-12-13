const INTERACTIVE_SELECTOR = 'button, [role="button"]';
const LAYER_CLASS = 'tactile-ripple-layer';
const RIPPLE_CLASS = 'tactile-pointer-ripple';
const RIPPLE_DURATION_MS = 360;
const TOUCH_DELAY_MS = 65;
const SCROLL_CANCEL_PX = 8;

function isReducedMotionPreferred(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  } catch {
    return false;
  }
}

function clearAllActiveRipples(): void {
  if (typeof document === 'undefined') return;
  document.querySelectorAll(`.${LAYER_CLASS}`).forEach((layer) => {
    layer.remove();
  });
}

function getOrCreateRippleLayer(target: HTMLElement): HTMLSpanElement {
  const computed = window.getComputedStyle(target);
  if (computed.position === 'static') {
    target.style.position = 'relative';
  }
  if (computed.overflow === 'visible' && !target.classList.contains('overflow-visible')) {
    target.style.overflow = 'hidden';
  }

  let layer = target.querySelector<HTMLSpanElement>(`:scope > .${LAYER_CLASS}`);
  if (!layer) {
    layer = document.createElement('span');
    layer.className = LAYER_CLASS;
    layer.setAttribute('aria-hidden', 'true');
    target.appendChild(layer);
  }

  // Match the button's exact corner radius so the wave stays strictly inside
  layer.style.borderRadius = computed.borderRadius || 'inherit';
  return layer;
}

export function triggerTactileRippleAt(
  target: HTMLElement,
  clientX?: number,
  clientY?: number
): void {
  if (isReducedMotionPreferred()) return;
  if (
    !target.isConnected ||
    (target as HTMLButtonElement).disabled ||
    target.getAttribute('aria-disabled') === 'true' ||
    target.dataset.noRipple === 'true' ||
    target.classList.contains('overflow-visible') ||
    target.getAttribute('role') === 'switch'
  ) {
    return;
  }

  const rect = target.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0 || rect.height > 180) return;

  const hasCoords =
    typeof clientX === 'number' &&
    typeof clientY === 'number' &&
    (clientX !== 0 || clientY !== 0);

  const originX = hasCoords
    ? Math.max(0, Math.min(rect.width, clientX! - rect.left))
    : rect.width / 2;
  const originY = hasCoords
    ? Math.max(0, Math.min(rect.height, clientY! - rect.top))
    : rect.height / 2;

  // Distance to the farthest corner ensures the radial pulse reaches cleanly without oversized smears
  const maxDistX = Math.max(originX, rect.width - originX);
  const maxDistY = Math.max(originY, rect.height - originY);
  const radius = Math.hypot(maxDistX, maxDistY);
  const diameter = Math.min(360, Math.max(40, Math.ceil(radius * 2 + 8)));

  const layer = getOrCreateRippleLayer(target);
  const ripple = document.createElement('span');
  ripple.className = RIPPLE_CLASS;
  ripple.style.left = `${originX}px`;
  ripple.style.top = `${originY}px`;
  ripple.style.width = `${diameter}px`;
  ripple.style.height = `${diameter}px`;

  layer.appendChild(ripple);

  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    ripple.remove();
    if (layer.childElementCount === 0) {
      layer.remove();
    }
  };

  ripple.addEventListener('animationend', cleanup, { once: true });
  window.setTimeout(cleanup, RIPPLE_DURATION_MS + 60);
}

/**
 * Installs global tactile ripples with touch-scroll cancellation so scrolling
 * never smears or leaves stale ripple circles over cards.
 */
export function attachGlobalTactileRipples(): () => void {
  if (typeof document === 'undefined') return () => {};

  let pendingTimer: number | null = null;
  let pendingTouch: {
    pointerId: number;
    target: HTMLElement;
    startX: number;
    startY: number;
  } | null = null;

  const cancelPending = () => {
    if (pendingTimer !== null) {
      window.clearTimeout(pendingTimer);
      pendingTimer = null;
    }
    pendingTouch = null;
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rawTarget = event.target as HTMLElement | null;
    const interactive = rawTarget?.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
    if (!interactive) return;

    if (event.pointerType === 'touch') {
      cancelPending();
      const startX = event.clientX;
      const startY = event.clientY;
      const pointerId = event.pointerId;
      pendingTouch = { pointerId, target: interactive, startX, startY };
      pendingTimer = window.setTimeout(() => {
        if (!pendingTouch || pendingTouch.pointerId !== pointerId) return;
        const targetEl = pendingTouch.target;
        pendingTimer = null;
        pendingTouch = null;
        triggerTactileRippleAt(targetEl, startX, startY);
      }, TOUCH_DELAY_MS);
      return;
    }

    triggerTactileRippleAt(interactive, event.clientX, event.clientY);
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!pendingTouch || event.pointerId !== pendingTouch.pointerId) return;
    const dx = Math.abs(event.clientX - pendingTouch.startX);
    const dy = Math.abs(event.clientY - pendingTouch.startY);
    if (dx > SCROLL_CANCEL_PX || dy > SCROLL_CANCEL_PX) {
      cancelPending();
      clearAllActiveRipples();
    }
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (!pendingTouch || event.pointerId !== pendingTouch.pointerId) return;
    const { target, startX, startY } = pendingTouch;
    cancelPending();
    triggerTactileRippleAt(target, startX, startY);
  };

  const handlePointerCancel = () => {
    cancelPending();
    clearAllActiveRipples();
  };

  const handleScroll = () => {
    cancelPending();
    clearAllActiveRipples();
  };

  document.addEventListener('pointerdown', handlePointerDown, { passive: true, capture: true });
  document.addEventListener('pointermove', handlePointerMove, { passive: true, capture: true });
  document.addEventListener('pointerup', handlePointerUp, { passive: true, capture: true });
  document.addEventListener('pointercancel', handlePointerCancel, { passive: true, capture: true });
  window.addEventListener('scroll', handleScroll, { passive: true, capture: true });

  return () => {
    cancelPending();
    clearAllActiveRipples();
    document.removeEventListener('pointerdown', handlePointerDown, true);
    document.removeEventListener('pointermove', handlePointerMove, true);
    document.removeEventListener('pointerup', handlePointerUp, true);
    document.removeEventListener('pointercancel', handlePointerCancel, true);
    window.removeEventListener('scroll', handleScroll, true);
  };
}
