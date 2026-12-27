import React, { useEffect, useRef, useState } from 'react';

interface RippleWave {
  id: number;
  x: number;
  y: number;
  diameter: number;
}

export interface TasbihRippleButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  haloShape?: 'pill' | 'circle';
  outerRingColor?: string;
  outerGoldColor?: string;
  /** When true, triggers visual wave + onInstantTap immediately on pointerdown with zero release lag */
  triggerOnPointerDown?: boolean;
  onInstantTap?: () => void;
}

const MAX_ACTIVE_WAVES = 4;
const WAVE_LIFETIME_MS = 720;

export const TasbihRippleButton: React.FC<TasbihRippleButtonProps> = ({
  haloShape = 'pill',
  outerRingColor,
  outerGoldColor,
  triggerOnPointerDown = false,
  onInstantTap,
  className = '',
  children,
  disabled,
  onPointerDown,
  onClick,
  ...rest
}) => {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const nextIdRef = useRef(1);
  const lastPointerWaveAtRef = useRef(0);
  const handledPointerTapAtRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const [waves, setWaves] = useState<RippleWave[]>([]);
  const [pulseSeq, setPulseSeq] = useState(0);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((timerId) => window.clearTimeout(timerId));
      timersRef.current = [];
    };
  }, []);

  const spawnWaveAt = (clientX?: number, clientY?: number) => {
    const el = buttonRef.current;
    if (!el || disabled) return;

    const rect = el.getBoundingClientRect();
    const width = Math.max(40, rect.width);
    const height = Math.max(32, rect.height);

    const hasCoords =
      typeof clientX === 'number' &&
      typeof clientY === 'number' &&
      (clientX !== 0 || clientY !== 0);

    const x = hasCoords
      ? Math.max(0, Math.min(width, clientX - rect.left))
      : width / 2;
    const y = hasCoords
      ? Math.max(0, Math.min(height, clientY - rect.top))
      : height / 2;

    const maxDx = Math.max(x, width - x);
    const maxDy = Math.max(y, height - y);
    const radius = Math.hypot(maxDx, maxDy);
    const diameter = Math.max(64, Math.ceil(radius * 2.15));

    const id = nextIdRef.current++;
    setWaves((prev) => [...prev.slice(-(MAX_ACTIVE_WAVES - 1)), { id, x, y, diameter }]);
    setPulseSeq((seq) => seq + 1);

    const timerId = window.setTimeout(() => {
      setWaves((prev) => prev.filter((item) => item.id !== id));
      timersRef.current = timersRef.current.filter((t) => t !== timerId);
    }, WAVE_LIFETIME_MS);
    timersRef.current.push(timerId);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!disabled && !(e.pointerType === 'mouse' && e.button !== 0)) {
      const now = performance.now();
      lastPointerWaveAtRef.current = now;
      spawnWaveAt(e.clientX, e.clientY);
      if (triggerOnPointerDown) {
        handledPointerTapAtRef.current = now;
        onInstantTap?.();
      }
    }
    onPointerDown?.(e);
  };

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!disabled) {
      const now = performance.now();
      const elapsedWave = now - lastPointerWaveAtRef.current;
      // Trigger centered wave for keyboard Enter/Space activation or synthetic clicks
      if (e.detail === 0 || elapsedWave > 480) {
        spawnWaveAt();
      }
      if (triggerOnPointerDown) {
        const elapsedInstant = now - handledPointerTapAtRef.current;
        // Skip duplicate count for the same pointer tap, allow keyboard/synthetic clicks
        if (e.detail === 0 || elapsedInstant > 480) {
          onInstantTap?.();
          onClick?.(e);
        }
        return;
      }
    }
    onClick?.(e);
  };

  const isCircle = haloShape === 'circle';
  const reboundClass = pulseSeq > 0 ? 'tasbih-cta-rebound' : '';

  return (
    <button
      ref={buttonRef}
      type="button"
      disabled={disabled}
      data-no-ripple="true"
      data-no-popup-drag="true"
      onPointerDown={handlePointerDown}
      onClick={handleClick}
      className={`relative touch-manipulation select-none transition-transform active:scale-[0.94] ${reboundClass} ${className}`}
      {...rest}
    >
      {/* Glowing outer contour rings (never clipped by inner wave mask) */}
      {pulseSeq > 0 && (
        <React.Fragment key={`halo-${pulseSeq}`}>
          <span
            aria-hidden="true"
            className={`tasbih-cta-outer-ring ${isCircle ? 'tasbih-cta-outer-ring-circle' : ''}`}
            style={
              outerRingColor
                ? {
                    borderColor: outerRingColor,
                    boxShadow: `0 0 14px ${outerRingColor}`,
                  }
                : undefined
            }
          />
          <span
            aria-hidden="true"
            className={`tasbih-cta-outer-ring-delayed ${isCircle ? 'tasbih-cta-outer-ring-circle' : ''}`}
            style={
              outerGoldColor
                ? {
                    borderColor: outerGoldColor,
                    boxShadow: `0 0 12px ${outerGoldColor}`,
                  }
                : undefined
            }
          />
        </React.Fragment>
      )}

      {/* Inner clipped touch-point water wave + brief highlight flash */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]"
      >
        {pulseSeq > 0 && <span key={`flash-${pulseSeq}`} className="tasbih-cta-flash" />}
        {waves.map((wave) => (
          <span
            key={wave.id}
            className="tasbih-cta-point-wave"
            style={{
              left: `${wave.x}px`,
              top: `${wave.y}px`,
              width: `${wave.diameter}px`,
              height: `${wave.diameter}px`,
            }}
          />
        ))}
      </span>

      {children}
    </button>
  );
};
