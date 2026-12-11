const INTERACTIVE_SELECTOR = 'button, [role="button"]';
const LAYER_CLASS = 'tactile-ripple-layer';
const RIPPLE_CLASS = 'tactile-pointer-ripple';
const RIPPLE_DURATION_MS = 480;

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

function getOrCreateRippleLayer(target: HTMLElement): HTMLSpanElement {
  const computed = window.getComputedStyle(target);
  if (computed.position === 'static') {
    target.style.position = 'relative';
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
    (target as HTMLButtonElement).disabled ||
    target.getAttribute('aria-disabled') === 'true' ||
    target.dataset.noRipple === 'true'
  ) {
    return;
  }

  const rect = target.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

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

  // Distance to the farthest corner ensures the radial pulse reaches every edge cleanly
  const maxDistX = Math.max(originX, rect.width - originX);
  const maxDistY = Math.max(originY, rect.height - originY);
  const radius = Math.hypot(maxDistX, maxDistY);
  const diameter = Math.max(44, Math.ceil(radius * 2 + 12));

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
  window.setTimeout(cleanup, RIPPLE_DURATION_MS + 80);
}

/**
 * Installs global pointerdown tactile ripples across all interactive buttons & roles.
 */
export function attachGlobalTactileRipples(): () => void {
  if (typeof document === 'undefined') return () => {};

  const handlePointerDown = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const rawTarget = event.target as HTMLElement | null;
    const interactive = rawTarget?.closest(INTERACTIVE_SELECTOR) as HTMLElement | null;
    if (!interactive) return;

    // Avoid firing on parent card button if the user tapped a nested child button
    triggerTactileRippleAt(interactive, event.clientX, event.clientY);
  };

  document.addEventListener('pointerdown', handlePointerDown, {
    passive: true,
    capture: true,
  });

  return () => {
    document.removeEventListener('pointerdown', handlePointerDown, true);
  };
}
