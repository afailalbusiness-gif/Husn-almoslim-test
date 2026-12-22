import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gem,
  Minimize2,
  Moon,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  LanguageCode,
  PopupAnimationOption,
  PopupColorThemeOption,
  PopupIconStyleOption,
  PopupPositionOption,
  PopupStyleOption,
} from '../types/hisn';
import { isRtlLanguage } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { useDraggableEdgeOrb } from '../utils/draggableOrb';
import { useDraggableVerticalPopup } from '../utils/draggablePopup';

export interface ActiveBannerAlert {
  id: string;
  categoryLabel: string;
  dhikrText: string;
  meaning?: string;
  reference?: string;
  targetCount: number;
  currentCount: number;
  completed: boolean;
  previewAutoCloseMs?: number;
  animNonce?: number;
}

interface FloatingBannerProps {
  alert: ActiveBannerAlert | null;
  t: Translations;
  language: LanguageCode;
  popupStyle: PopupStyleOption;
  popupAnimation: PopupAnimationOption;
  popupColorTheme?: PopupColorThemeOption;
  popupIconStyle?: PopupIconStyleOption;
  popupPosition?: PopupPositionOption;
  onChangePopupPosition?: (pos: PopupPositionOption) => void;
  onChangeTarget?: (nextTarget: number) => void;
  onDismiss: () => void;
  onTapTasbih: () => void;
}

const POPUP_QUICK_TARGETS = [5, 10, 15, 20, 30, 33, 50, 100] as const;

const ANIMATION_VARIANTS: Record<
  PopupAnimationOption,
  {
    initial: Record<string, number>;
    animate: Record<string, number | number[]>;
    exit: Record<string, number>;
    transition: Record<string, unknown>;
  }
> = {
  'slide-top': {
    initial: { opacity: 0, y: -36, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -30, scale: 0.96 },
    transition: { duration: 0.26, ease: [0.16, 1, 0.3, 1] },
  },
  'glow-fade': {
    initial: { opacity: 0, scale: 0.93 },
    animate: { opacity: 1, scale: [0.93, 1.02, 1] },
    exit: { opacity: 0, scale: 0.94 },
    transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] },
  },
  'elastic-bounce': {
    initial: { opacity: 0, y: -42, scale: 0.84 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -28, scale: 0.86 },
    transition: { type: 'spring', stiffness: 370, damping: 20, mass: 0.9 },
  },
  'center-expand': {
    initial: { opacity: 0, scale: 0.74 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.78 },
    transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
  },
  'bottom-rise': {
    initial: { opacity: 0, y: 42, scale: 0.95 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: 36, scale: 0.95 },
    transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
  },
  'side-glide': {
    initial: { opacity: 0, x: 56, scale: 0.96 },
    animate: { opacity: 1, x: 0, scale: 1 },
    exit: { opacity: 0, x: -56, scale: 0.96 },
    transition: { duration: 0.26, ease: [0.16, 1, 0.3, 1] },
  },
  'flip-unfold': {
    initial: { opacity: 0, rotateX: -28, scale: 0.9 },
    animate: { opacity: 1, rotateX: 0, scale: 1 },
    exit: { opacity: 0, rotateX: 24, scale: 0.9 },
    transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
  },
  'ripple-bloom': {
    initial: { opacity: 0, scale: 0.82 },
    animate: { opacity: 1, scale: [0.82, 1.04, 1] },
    exit: { opacity: 0, scale: 0.85 },
    transition: { duration: 0.34, ease: [0.22, 1, 0.36, 1] },
  },
};

function getPopupThemeVariables(
  themeId: PopupColorThemeOption = 'theme'
): React.CSSProperties | undefined {
  if (themeId === 'emerald-gold') {
    return {
      '--accent': '#10B981',
      '--accent-rgb': '16, 185, 129',
      '--accent-gold': '#F59E0B',
      '--accent-gold-rgb': '245, 158, 11',
      '--accent-contrast': '#031711',
      '--bg-surface': 'rgba(13, 42, 34, 0.9)',
      '--bg-surface-strong': 'rgba(8, 28, 23, 0.96)',
      '--text-primary': '#ECFDF5',
      '--text-secondary': '#A7F3D0',
      '--text-muted': '#6EE7B7',
      '--border-luminous': 'rgba(16, 185, 129, 0.48)',
      '--border-subtle': 'rgba(16, 185, 129, 0.22)',
    } as React.CSSProperties;
  }
  if (themeId === 'midnight-sapphire') {
    return {
      '--accent': '#38BDF8',
      '--accent-rgb': '56, 189, 248',
      '--accent-gold': '#FBBF24',
      '--accent-gold-rgb': '251, 191, 36',
      '--accent-contrast': '#061524',
      '--bg-surface': 'rgba(17, 29, 58, 0.9)',
      '--bg-surface-strong': 'rgba(11, 19, 41, 0.96)',
      '--text-primary': '#F0F9FF',
      '--text-secondary': '#BAE6FD',
      '--text-muted': '#7DD3FC',
      '--border-luminous': 'rgba(56, 189, 248, 0.48)',
      '--border-subtle': 'rgba(56, 189, 248, 0.22)',
    } as React.CSSProperties;
  }
  if (themeId === 'desert-amber') {
    return {
      '--accent': '#F59E0B',
      '--accent-rgb': '245, 158, 11',
      '--accent-gold': '#FDE68A',
      '--accent-gold-rgb': '253, 230, 138',
      '--accent-contrast': '#241404',
      '--bg-surface': 'rgba(46, 30, 16, 0.92)',
      '--bg-surface-strong': 'rgba(30, 19, 9, 0.96)',
      '--text-primary': '#FFFBEB',
      '--text-secondary': '#FDE68A',
      '--text-muted': '#FCD34D',
      '--border-luminous': 'rgba(245, 158, 11, 0.5)',
      '--border-subtle': 'rgba(245, 158, 11, 0.24)',
    } as React.CSSProperties;
  }
  if (themeId === 'rose-pearl') {
    return {
      '--accent': '#F472B6',
      '--accent-rgb': '244, 114, 182',
      '--accent-gold': '#FCD34D',
      '--accent-gold-rgb': '252, 211, 77',
      '--accent-contrast': '#280B1C',
      '--bg-surface': 'rgba(48, 21, 36, 0.92)',
      '--bg-surface-strong': 'rgba(32, 12, 23, 0.96)',
      '--text-primary': '#FDF2F8',
      '--text-secondary': '#FBCFE8',
      '--text-muted': '#F9A8D4',
      '--border-luminous': 'rgba(244, 114, 182, 0.48)',
      '--border-subtle': 'rgba(244, 114, 182, 0.22)',
    } as React.CSSProperties;
  }
  if (themeId === 'royal-violet') {
    return {
      '--accent': '#A78BFA',
      '--accent-rgb': '167, 139, 250',
      '--accent-gold': '#F59E0B',
      '--accent-gold-rgb': '245, 158, 11',
      '--accent-contrast': '#1B0E38',
      '--bg-surface': 'rgba(35, 24, 62, 0.92)',
      '--bg-surface-strong': 'rgba(22, 15, 42, 0.96)',
      '--text-primary': '#F5F3FF',
      '--text-secondary': '#DDD6FE',
      '--text-muted': '#C4B5FD',
      '--border-luminous': 'rgba(167, 139, 250, 0.48)',
      '--border-subtle': 'rgba(167, 139, 250, 0.22)',
    } as React.CSSProperties;
  }
  if (themeId === 'ivory-gold') {
    return {
      '--accent': '#B45309',
      '--accent-rgb': '180, 83, 9',
      '--accent-gold': '#047857',
      '--accent-gold-rgb': '4, 120, 87',
      '--accent-contrast': '#FFFBEB',
      '--bg-surface': 'rgba(253, 248, 237, 0.96)',
      '--bg-surface-strong': 'rgba(255, 252, 245, 0.98)',
      '--text-primary': '#291D0E',
      '--text-secondary': '#6B4E2E',
      '--text-muted': '#8C6D46',
      '--border-luminous': 'rgba(180, 83, 9, 0.44)',
      '--border-subtle': 'rgba(180, 83, 9, 0.2)',
    } as React.CSSProperties;
  }
  return undefined;
}

const PopupIconGlyph: React.FC<{
  iconStyle: PopupIconStyleOption;
  completed?: boolean;
  className?: string;
}> = ({ iconStyle, completed, className = 'w-4 h-4' }) => {
  if (completed) return <CheckCircle2 className={className} />;
  if (iconStyle === 'gem') return <Gem className={className} />;
  if (iconStyle === 'crescent') return <Moon className={className} />;
  if (iconStyle === 'beads') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <circle
          cx="12"
          cy="10"
          r="6"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeDasharray="2 2.2"
          strokeLinecap="round"
        />
        <circle cx="12" cy="16" r="1.9" fill="var(--accent-gold)" />
      </svg>
    );
  }
  if (iconStyle === 'lantern') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <path
          d="M12 2.5v2M9 6.5h6l1.5 3.5-1.5 7H9l-1.5-7L9 6.5ZM9.5 19.5h5"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="12" cy="12" r="1.6" fill="var(--accent-gold)" />
      </svg>
    );
  }
  if (iconStyle === 'star-eight') {
    return (
      <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
        <rect x="6" y="6" width="12" height="12" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
        <rect
          x="6"
          y="6"
          width="12"
          height="12"
          rx="1.5"
          transform="rotate(45 12 12)"
          stroke="var(--accent-gold)"
          strokeWidth="1.4"
        />
        <circle cx="12" cy="12" r="1.7" fill="currentColor" />
      </svg>
    );
  }
  return <BellRing className={className} />;
};

function getShapeGeometry(iconStyle: PopupIconStyleOption): {
  outerPath: string;
  innerDetail?: React.ReactNode;
} {
  switch (iconStyle) {
    case 'gem':
      return {
        outerPath: 'M 28 11 L 72 11 L 91 37 L 50 91 L 9 37 Z',
        innerDetail: (
          <>
            <path d="M 11 37 L 89 37" stroke="var(--accent-gold)" strokeOpacity="0.45" strokeWidth="1.6" fill="none" />
            <path d="M 28 11 L 34 37 L 50 90 L 66 37 L 72 11" stroke="var(--accent-gold)" strokeOpacity="0.32" strokeWidth="1.2" fill="none" />
          </>
        ),
      };
    case 'crescent':
      return {
        outerPath:
          'M 50 8 C 70 16 86 33 87 54 C 88 76 70 91 50 91 C 30 91 12 76 13 54 C 14 33 30 16 50 8 Z',
        innerDetail: (
          <>
            <path
              d="M 55 18 A 14 14 0 1 0 65 36 A 10.5 10.5 0 1 1 55 18 Z"
              fill="var(--accent-gold)"
              fillOpacity="0.35"
            />
            <path
              d="M 67 20 L 69 24 L 73 26 L 69 28 L 67 32 L 65 28 L 61 26 L 65 24 Z"
              fill="var(--accent-gold)"
              fillOpacity="0.7"
            />
          </>
        ),
      };
    case 'beads':
      return {
        outerPath:
          'M 28 14 Q 50 6 72 14 Q 86 14 86 28 Q 94 50 86 72 Q 86 86 72 86 Q 50 94 28 86 Q 14 86 14 72 Q 6 50 14 28 Q 14 14 28 14 Z',
        innerDetail: (
          <>
            <circle cx="50" cy="18" r="2.8" fill="var(--accent-gold)" fillOpacity="0.75" />
            <circle cx="82" cy="50" r="2.4" fill="var(--accent-gold)" fillOpacity="0.55" />
            <circle cx="18" cy="50" r="2.4" fill="var(--accent-gold)" fillOpacity="0.55" />
            <circle cx="50" cy="82" r="2.4" fill="var(--accent-gold)" fillOpacity="0.55" />
          </>
        ),
      };
    case 'lantern':
      return {
        outerPath:
          'M 50 8 L 71 24 L 83 41 L 73 78 L 81 88 L 19 88 L 27 78 L 17 41 L 29 24 Z',
        innerDetail: (
          <>
            <path d="M 29 25 L 71 25 M 27 77 L 73 77" stroke="var(--accent-gold)" strokeOpacity="0.45" strokeWidth="1.6" fill="none" />
            <circle cx="50" cy="12" r="2.5" fill="var(--accent-gold)" fillOpacity="0.7" />
          </>
        ),
      };
    case 'star-eight':
      return {
        outerPath:
          'M 50 6 L 62 21 L 81 19 L 79 38 L 94 50 L 79 62 L 81 81 L 62 79 L 50 94 L 38 79 L 19 81 L 21 62 L 6 50 L 21 38 L 19 19 L 38 21 Z',
        innerDetail: (
          <rect
            x="25"
            y="25"
            width="50"
            height="50"
            rx="6"
            stroke="var(--accent-gold)"
            strokeOpacity="0.32"
            strokeWidth="1.4"
            fill="none"
          />
        ),
      };
    case 'bell':
    default:
      return {
        outerPath:
          'M 50 10 C 66 10 75 24 76 46 C 77 61 84 71 89 77 L 11 77 C 16 71 23 61 24 46 C 25 24 34 10 50 10 Z',
        innerDetail: (
          <>
            <circle cx="50" cy="11" r="3.4" fill="var(--accent-gold)" fillOpacity="0.75" />
            <path d="M 41 79 A 9 8 0 0 0 59 79" stroke="var(--accent-gold)" strokeWidth="3.4" strokeLinecap="round" fill="none" />
          </>
        ),
      };
  }
}

const PopupShapedBadge: React.FC<{
  iconStyle: PopupIconStyleOption;
  currentCount: number;
  targetCount: number;
  completed: boolean;
  pct: number;
  uid: string;
  isBubble?: boolean;
}> = ({ iconStyle, currentCount, targetCount, completed, pct, uid, isBubble }) => {
  const geom = getShapeGeometry(iconStyle);
  const clipId = `badge-clip-${uid}`;
  const gradId = `badge-grad-${uid}`;
  const fillY = 92 - (82 * Math.max(0, Math.min(100, pct))) / 100;

  return (
    <div className="relative w-[72px] h-[72px] flex items-center justify-center pointer-events-none select-none">
      <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.5)]">
        <defs>
          <clipPath id={clipId}>
            <path d={geom.outerPath} />
          </clipPath>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity={isBubble ? 0.38 : 0.28} />
            <stop offset="100%" stopColor="var(--bg-surface-strong)" stopOpacity="0.96" />
          </linearGradient>
        </defs>

        <path d={geom.outerPath} fill="var(--bg-surface-strong)" />
        <path d={geom.outerPath} fill={`url(#${gradId})`} />

        <g clipPath={`url(#${clipId})`}>
          <rect
            x="0"
            y={fillY}
            width="100"
            height={100 - fillY}
            fill={completed ? 'var(--accent-gold)' : 'var(--accent)'}
            fillOpacity={completed ? 0.26 : 0.22}
          />
          <rect
            x="16"
            y="82"
            width="68"
            height="4"
            rx="2"
            fill="var(--accent)"
            fillOpacity="0.22"
          />
          <rect
            x="16"
            y="82"
            width={(68 * Math.max(0, Math.min(100, pct))) / 100}
            height="4"
            rx="2"
            fill={completed ? 'var(--accent-gold)' : 'var(--accent)'}
          />
        </g>

        {geom.innerDetail}

        <path
          d={geom.outerPath}
          fill="none"
          stroke={completed ? 'var(--accent-gold)' : 'var(--accent)'}
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
        {completed ? (
          <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
        ) : (
          <span
            className="text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-md leading-none"
            style={{
              color: 'var(--text-primary)',
              textShadow: '0 1px 3px rgba(0,0,0,0.65)',
            }}
            dir="ltr"
          >
            {currentCount}/{targetCount}
          </span>
        )}
      </div>
    </div>
  );
};

const PopupCardIconBadge: React.FC<{
  iconStyle: PopupIconStyleOption;
  completed?: boolean;
  sizeClass?: string;
}> = ({ iconStyle, completed, sizeClass = 'w-10 h-10' }) => {
  const geom = getShapeGeometry(iconStyle);
  return (
    <div
      className={`relative ${sizeClass} flex items-center justify-center shrink-0 breathing-active`}
      style={{ color: completed ? 'var(--accent-gold)' : 'var(--accent)' }}
    >
      <span className="ripple-ring" aria-hidden="true" />
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <path
          d={geom.outerPath}
          fill={completed ? 'rgba(var(--accent-gold-rgb), 0.24)' : 'rgba(var(--accent-rgb), 0.20)'}
          stroke={completed ? 'var(--accent-gold)' : 'var(--accent)'}
          strokeOpacity="0.65"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
      </svg>
      <span className="relative z-10 flex items-center justify-center">
        <PopupIconGlyph iconStyle={iconStyle} completed={completed} className="w-4 h-4" />
      </span>
    </div>
  );
};

const TapRippleBurst: React.FC<{ burstKey: number }> = ({ burstKey }) => {
  if (burstKey <= 0) return null;
  return (
    <React.Fragment key={burstKey}>
      <span className="tap-burst-ring" aria-hidden="true" />
      <span className="tap-burst-ring-delayed" aria-hidden="true" />
    </React.Fragment>
  );
};

export const FloatingBanner: React.FC<FloatingBannerProps> = ({
  alert,
  t,
  language,
  popupStyle,
  popupAnimation,
  popupColorTheme = 'theme',
  popupIconStyle = 'bell',
  popupPosition = 'top',
  onChangePopupPosition,
  onChangeTarget,
  onDismiss,
  onTapTasbih,
}) => {
  const [burstKey, setBurstKey] = useState(0);
  const [isGemExpanded, setIsGemExpanded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [isHorizontalSwiping, setIsHorizontalSwiping] = useState(false);
  const swipeTimerRef = useRef<number | null>(null);
  const prevPopupStyleRef = useRef<PopupStyleOption>(popupStyle);
  const meaningDir = isRtlLanguage(language) ? 'rtl' : 'ltr';
  const themeVars = getPopupThemeVariables(popupColorTheme);

  const gemOrb = useDraggableEdgeOrb({
    storageKey: 'hisn_gem_orb_pos_v1',
    defaultEdge: isRtlLanguage(language) ? 'left' : 'right',
    defaultBottomOffset: 96,
    width: 72,
    height: 72,
  });

  const popupPos = useDraggableVerticalPopup({
    presetPosition: popupPosition,
    topSafePx: 14,
    bottomSafePx: 74,
    onSnapPreset: onChangePopupPosition,
  });

  useEffect(() => {
    setIsMinimized(false);
    setIsGemExpanded(false);
    setSwipeOffsetX(0);
    setIsHorizontalSwiping(false);
    if (swipeTimerRef.current !== null) {
      window.clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = null;
    }
  }, [alert?.id]);

  useEffect(() => {
    if (prevPopupStyleRef.current !== popupStyle) {
      prevPopupStyleRef.current = popupStyle;
      if (popupStyle === 'floating-bubble') {
        setIsMinimized(false);
        setIsGemExpanded(false);
      } else {
        setIsGemExpanded(false);
      }
    }
  }, [popupStyle]);

  useEffect(() => {
    return () => {
      if (swipeTimerRef.current !== null) {
        window.clearTimeout(swipeTimerRef.current);
      }
    };
  }, []);

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'button, a, input, select, textarea, [role="button"], [data-no-popup-drag="true"]'
      )
    ) {
      return;
    }

    const startX = e.clientX;
    const startY = e.clientY;
    const currentEl = e.currentTarget;
    let axisLock: 'none' | 'h' | 'v' = 'none';
    let lastDx = 0;

    try {
      currentEl?.setPointerCapture?.(e.pointerId);
    } catch {
      // Fallback
    }

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (axisLock === 'none') {
        if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.25) {
          axisLock = 'h';
          setIsHorizontalSwiping(true);
        } else if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
          axisLock = 'v';
        }
      }

      if (axisLock === 'h') {
        lastDx = dx;
        setSwipeOffsetX(dx);
      }
    };

    const onEnd = (endEvt: PointerEvent) => {
      try {
        currentEl?.releasePointerCapture?.(endEvt.pointerId);
      } catch {
        // Fallback
      }
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);

      if (axisLock === 'h') {
        setIsHorizontalSwiping(false);
        if (Math.abs(lastDx) >= 68) {
          const edge: 'left' | 'right' = lastDx < 0 ? 'left' : 'right';
          setSwipeOffsetX(edge === 'left' ? -360 : 360);
          swipeTimerRef.current = window.setTimeout(() => {
            setSwipeOffsetX(0);
            gemOrb.snapToEdge(edge, Math.round(popupPos.topPx));
            if (popupStyle === 'floating-bubble') {
              setIsGemExpanded(false);
            } else {
              setIsMinimized(true);
            }
          }, 170);
        } else {
          setSwipeOffsetX(0);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
  };

  const renderDragBar = () => (
    <div
      onPointerDown={popupPos.handleDragPointerDown}
      title={`${t.popupDragHint} · ${t.popupSwipeHint}`}
      className={`flex items-center justify-between gap-2 -mx-1 px-1 pb-2 -mt-1 select-none touch-none ${
        popupPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <button
        type="button"
        data-no-popup-drag="true"
        disabled={!popupPos.canMoveUp}
        onClick={(e) => {
          e.stopPropagation();
          popupPos.nudgeByPresetStep('up');
        }}
        className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-25 hover-surface transition-opacity shrink-0"
        style={{ color: 'var(--text-muted)' }}
        aria-label={t.popupMoveUp}
        title={t.popupMoveUp}
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </button>

      <div className="flex-1 flex items-center justify-center py-1" aria-hidden="true">
        <span
          className={`h-1 rounded-full transition-all ${
            popupPos.isDragging ? 'w-14 opacity-95' : 'w-10 opacity-45'
          }`}
          style={{
            backgroundColor: popupPos.isDragging ? 'var(--accent)' : 'var(--text-muted)',
          }}
        />
      </div>

      <button
        type="button"
        data-no-popup-drag="true"
        disabled={!popupPos.canMoveDown}
        onClick={(e) => {
          e.stopPropagation();
          popupPos.nudgeByPresetStep('down');
        }}
        className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-25 hover-surface transition-opacity shrink-0"
        style={{ color: 'var(--text-muted)' }}
        aria-label={t.popupMoveDown}
        title={t.popupMoveDown}
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  const handleTap = () => {
    if (!alert || alert.completed) return;
    setBurstKey((k) => k + 1);
    onTapTasbih();
  };

  const pct = alert
    ? Math.min(100, Math.round((alert.currentCount / Math.max(1, alert.targetCount)) * 100))
    : 0;

  const anim = ANIMATION_VARIANTS[popupAnimation] || ANIMATION_VARIANTS['slide-top'];
  const stableMotionKey = `${alert?.id ?? 'none'}-${alert?.animNonce ?? 0}`;
  const swipeTransformStyle: React.CSSProperties = {
    transform: swipeOffsetX !== 0 ? `translateX(${swipeOffsetX}px)` : undefined,
    opacity:
      swipeOffsetX !== 0 ? Math.max(0.18, 1 - Math.abs(swipeOffsetX) / 260) : undefined,
  };

  const renderTargetSelector = (currentTarget: number) => {
    if (!onChangeTarget) return null;
    return (
      <div
        data-no-popup-drag="true"
        className="grid grid-cols-4 sm:grid-cols-8 gap-1 pt-0.5"
        dir="ltr"
      >
        {POPUP_QUICK_TARGETS.map((cnt) => {
          const active = currentTarget === cnt;
          return (
            <button
              key={cnt}
              type="button"
              data-no-popup-drag="true"
              onClick={(e) => {
                e.stopPropagation();
                onChangeTarget(cnt);
              }}
              className="h-7 px-1 rounded-lg border text-[11px] font-bold tabular-nums cursor-pointer transition-all active:scale-95 flex items-center justify-center"
              style={{
                backgroundColor: active
                  ? 'rgba(var(--accent-gold-rgb), 0.22)'
                  : 'var(--bg-surface)',
                borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
              }}
            >
              {cnt}
            </button>
          );
        })}
      </div>
    );
  };

  const renderContent = () => {
    if (!alert) return null;

    // Minimized Floating Reminder Icon (outer silhouette itself transforms to match popupIconStyle)
    if (isMinimized) {
      return (
        <motion.div
          key={`${alert.id}-minimized-reminder-badge`}
          initial={{ opacity: 0, scale: 0.65 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.65 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          className="fixed z-50 pointer-events-auto"
          style={{
            ...(themeVars || {}),
            left: `${gemOrb.pos.x}px`,
            top: `${gemOrb.pos.y}px`,
            transition: gemOrb.isDragging
              ? 'none'
              : 'left 320ms cubic-bezier(0.22, 1, 0.36, 1), top 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className="relative">
            <button
              type="button"
              data-no-drag="true"
              data-no-popup-drag="true"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss();
              }}
              className={`absolute -top-2 ${
                gemOrb.edge === 'right' ? '-left-2' : '-right-2'
              } z-10 w-6 h-6 rounded-full glass-strong flex items-center justify-center border cursor-pointer opacity-90 hover:opacity-100 transition-opacity`}
              style={{
                borderColor: 'var(--border-luminous)',
                color: 'var(--text-secondary)',
              }}
              aria-label={t.bannerDismiss}
              title={t.bannerDismiss}
            >
              <X className="w-3 h-3" />
            </button>

            <button
              type="button"
              onPointerDown={gemOrb.handlePointerDown}
              onClick={() => {
                if (gemOrb.shouldBlockClick()) return;
                setIsMinimized(false);
              }}
              className={`relative flex items-center justify-center select-none touch-none ${
                gemOrb.isDragging
                  ? 'scale-105 cursor-grabbing'
                  : 'cursor-grab transition-transform active:scale-95 hover:scale-105 popup-breathing-bob'
              }`}
              aria-label={`${t.popupRestoreBtn}: ${alert.categoryLabel}`}
              title={`${t.popupRestoreBtn}: ${alert.categoryLabel}`}
            >
              <PopupShapedBadge
                iconStyle={popupIconStyle}
                currentCount={alert.currentCount}
                targetCount={alert.targetCount}
                completed={alert.completed}
                pct={pct}
                uid={`min-${alert.id}`}
              />
            </button>
          </div>
        </motion.div>
      );
    }

    const commonCardTransition =
      popupPos.isDragging || isHorizontalSwiping
        ? 'none'
        : 'top 280ms cubic-bezier(0.22, 1, 0.36, 1), transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease';

    // 1. Smart Floating Capsule (الكبسولة الذكية العائمة)
    if (popupStyle === 'dynamic-island') {
      return (
        <motion.div
          ref={popupPos.containerRef}
          onPointerDown={handleCardPointerDown}
          key={stableMotionKey}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          role="alert"
          title={`${t.popupDragHint} · ${t.popupSwipeHint}`}
          className={`fixed inset-x-0 mx-auto z-50 pointer-events-auto box-border w-[min(480px,92vw)] overflow-x-hidden rounded-3xl glass-strong p-3.5 px-4 sm:px-5 border-2 max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: commonCardTransition,
            backgroundColor: 'var(--bg-surface-strong)',
            color: 'var(--text-primary)',
            borderColor: 'var(--accent)',
            boxShadow:
              '0 18px 42px -12px rgba(0, 0, 0, 0.58), 0 0 26px -4px rgba(var(--accent-rgb), 0.38)',
            ...swipeTransformStyle,
          }}
        >
          {renderDragBar()}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <PopupCardIconBadge
                  iconStyle={popupIconStyle}
                  completed={alert.completed}
                  sizeClass="w-10 h-10"
                />

                <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold">
                  <span className="whitespace-normal break-words leading-snug" style={{ color: 'var(--accent)' }}>
                    {alert.categoryLabel}
                  </span>
                  <span aria-hidden="true" className="opacity-50">
                    ·
                  </span>
                  <span className="tabular-nums opacity-85 shrink-0" dir="ltr">
                    {alert.currentCount} / {alert.targetCount}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {!alert.completed && (
                  <button
                    type="button"
                    onClick={handleTap}
                    className="relative px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                    style={{
                      background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <TapRippleBurst burstKey={burstKey} />
                    <span>{t.tapNowLabel}</span>
                  </button>
                )}

                <button
                  type="button"
                  data-no-popup-drag="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMinimized(true);
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-colors shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.popupMinimizeBtn}
                  title={t.popupMinimizeBtn}
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={onDismiss}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-colors shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {alert.completed ? (
              <p className="text-sm font-bold whitespace-normal break-words leading-snug text-center" style={{ color: 'var(--accent-gold)' }}>
                {t.tasbihCompletedMessage}
              </p>
            ) : (
              <div className="space-y-1 px-1">
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-amiri banner-dhikr-scaled whitespace-normal break-words leading-relaxed"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {alert.dhikrText}
                </p>
                {language !== 'ar' && alert.meaning && (
                  <p
                    dir={meaningDir}
                    className="text-xs leading-relaxed whitespace-normal break-words"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {alert.meaning}
                  </p>
                )}
              </div>
            )}

            {!alert.completed && renderTargetSelector(alert.targetCount)}

            <div
              className="h-1 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--border-subtle)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${pct}%`,
                  background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                }}
              />
            </div>
          </div>
        </motion.div>
      );
    }

    // 2. Luminous Glass Card (اللوحة الزجاجية المضيئة) + 5. Arch Mihrab + 6. Royal Banner + 7. Crystal Prism
    if (
      popupStyle === 'glass-card' ||
      popupStyle === 'arch-mihrab' ||
      popupStyle === 'royal-banner' ||
      popupStyle === 'crystal-prism'
    ) {
      const isArch = popupStyle === 'arch-mihrab';
      const isRoyal = popupStyle === 'royal-banner';
      const isPrism = popupStyle === 'crystal-prism';

      return (
        <motion.div
          ref={popupPos.containerRef}
          onPointerDown={handleCardPointerDown}
          key={stableMotionKey}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          role="alert"
          title={`${t.popupDragHint} · ${t.popupSwipeHint}`}
          className={`fixed inset-x-0 mx-auto z-50 pointer-events-auto box-border w-[min(490px,92vw)] overflow-x-hidden glass-strong ${
            isArch
              ? 'rounded-t-[2.25rem] rounded-b-2xl border-2'
              : isRoyal
              ? 'rounded-2xl border-2'
              : isPrism
              ? 'rounded-[1.25rem] border-2'
              : 'rounded-3xl border'
          } p-3.5 sm:p-4 max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: commonCardTransition,
            background: isRoyal
              ? 'linear-gradient(180deg, rgba(var(--accent-gold-rgb), 0.16) 0%, var(--bg-surface-strong) 28%)'
              : isPrism
              ? 'linear-gradient(135deg, rgba(var(--accent-rgb), 0.18) 0%, var(--bg-surface-strong) 55%, rgba(var(--accent-gold-rgb), 0.12) 100%)'
              : isArch
              ? 'radial-gradient(circle at 50% 0%, rgba(var(--accent-gold-rgb), 0.2), var(--bg-surface-strong) 62%)'
              : 'var(--bg-surface-strong)',
            color: 'var(--text-primary)',
            borderColor: isRoyal || isArch ? 'var(--accent-gold)' : 'rgba(var(--accent-rgb), 0.52)',
            boxShadow:
              '0 22px 54px -14px rgba(0, 0, 0, 0.58), 0 0 30px -8px rgba(var(--accent-rgb), 0.36)',
            ...swipeTransformStyle,
          }}
        >
          {isRoyal && (
            <div
              className="h-1 w-2/3 mx-auto mb-2 rounded-full opacity-90"
              style={{
                background: 'linear-gradient(90deg, transparent, var(--accent-gold), transparent)',
              }}
            />
          )}
          {renderDragBar()}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <PopupCardIconBadge
                  iconStyle={popupIconStyle}
                  completed={alert.completed}
                  sizeClass="w-9 h-9"
                />
                <div className="min-w-0">
                  <div
                    className="text-xs font-bold whitespace-normal break-words leading-snug"
                    style={{ color: isRoyal || isArch ? 'var(--accent-gold)' : 'var(--accent)' }}
                  >
                    {alert.categoryLabel}
                  </div>
                  <div
                    className="text-[11px] opacity-80 tabular-nums"
                    style={{ color: 'var(--text-secondary)' }}
                    dir="ltr"
                  >
                    {t.targetLabel}: {alert.targetCount} {t.timesLabel}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  data-no-popup-drag="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMinimized(true);
                  }}
                  className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100 transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.popupMinimizeBtn}
                  title={t.popupMinimizeBtn}
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onDismiss}
                  className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100 transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {alert.completed ? (
              <div className="py-2 flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                <p className="text-base font-bold" style={{ color: 'var(--accent)' }}>
                  {t.tasbihCompletedMessage}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5 text-center px-1">
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-amiri banner-dhikr-scaled whitespace-normal break-words leading-relaxed"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {alert.dhikrText}
                </p>
                {language !== 'ar' && alert.meaning && (
                  <p
                    dir={meaningDir}
                    className="text-xs leading-relaxed opacity-85 whitespace-normal break-words"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {alert.meaning}
                  </p>
                )}
              </div>
            )}

            {!alert.completed && renderTargetSelector(alert.targetCount)}

            <div
              className="h-1.5 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--border-subtle)' }}
            >
              <div
                className="h-full rounded-full transition-all duration-200"
                style={{
                  width: `${pct}%`,
                  background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                }}
              />
            </div>

            {!alert.completed && (
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onDismiss}
                  className="px-3 py-2 rounded-xl text-xs font-medium cursor-pointer opacity-80 hover:opacity-100"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {t.bannerDismiss}
                </button>

                <button
                  type="button"
                  onClick={handleTap}
                  className="relative px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                  style={{
                    background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                    color: 'var(--accent-contrast)',
                    boxShadow: '0 6px 18px -4px rgba(var(--accent-rgb), 0.45)',
                  }}
                >
                  <TapRippleBurst burstKey={burstKey} />
                  <span>{t.tapNowLabel}</span>
                  <span className="tabular-nums" dir="ltr">
                    ({alert.currentCount} / {alert.targetCount})
                  </span>
                </button>
              </div>
            )}
          </div>
        </motion.div>
      );
    }

    // 3. Sleek Edge Dock & 8. Compact Ticker
    if (popupStyle === 'side-ribbon' || popupStyle === 'compact-ticker') {
      const dockRadius = 22;
      const dockCirc = 2 * Math.PI * dockRadius;
      const dockOffset = dockCirc - (pct / 100) * dockCirc;
      const isTicker = popupStyle === 'compact-ticker';

      return (
        <motion.div
          ref={popupPos.containerRef}
          onPointerDown={handleCardPointerDown}
          key={stableMotionKey}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          role="alert"
          title={`${t.popupDragHint} · ${t.popupSwipeHint}`}
          className={`fixed ${
            isTicker
              ? 'inset-x-0 mx-auto w-[min(470px,93vw)] rounded-full sm:rounded-3xl px-4 py-3'
              : 'start-3 sm:start-6 w-[min(400px,92vw)] max-w-[92vw] rounded-2xl p-3.5'
          } z-50 pointer-events-auto box-border overflow-x-hidden glass-strong border shadow-2xl max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: commonCardTransition,
            backgroundColor: 'var(--bg-surface-strong)',
            color: 'var(--text-primary)',
            borderColor: 'var(--border-luminous)',
            boxShadow: '0 20px 45px -12px rgba(0, 0, 0, 0.6)',
            ...swipeTransformStyle,
          }}
        >
          {renderDragBar()}
          <div className="flex items-center justify-between gap-3">
            {isTicker && (
              <PopupCardIconBadge
                iconStyle={popupIconStyle}
                completed={alert.completed}
                sizeClass="w-10 h-10"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--accent)' }}>
                  {alert.categoryLabel}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-no-popup-drag="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsMinimized(true);
                    }}
                    className="w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100 transition-colors"
                    style={{ color: 'var(--text-secondary)' }}
                    aria-label={t.popupMinimizeBtn}
                    title={t.popupMinimizeBtn}
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100 transition-colors"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={t.bannerDismiss}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {alert.completed ? (
                <p className="text-sm font-bold" style={{ color: 'var(--accent-gold)' }}>
                  {t.tasbihCompletedMessage}
                </p>
              ) : (
                <div className="space-y-1">
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-amiri banner-dhikr-scaled whitespace-normal break-words leading-relaxed"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {alert.dhikrText}
                  </p>
                  {language !== 'ar' && alert.meaning && (
                    <p
                      dir={meaningDir}
                      className="text-[11px] leading-relaxed whitespace-normal break-words opacity-85"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {alert.meaning}
                    </p>
                  )}
                </div>
              )}

              {!alert.completed && renderTargetSelector(alert.targetCount)}

              <div
                className="h-1 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'var(--border-subtle)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${pct}%`,
                    background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                  }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleTap}
              disabled={alert.completed}
              className="relative w-14 h-14 rounded-full shrink-0 flex items-center justify-center cursor-pointer transition-transform active:scale-90 disabled:cursor-default"
              aria-label={t.tapNowLabel}
            >
              <TapRippleBurst burstKey={burstKey} />
              <svg viewBox="0 0 54 54" className="w-full h-full -rotate-90">
                <circle
                  cx="27"
                  cy="27"
                  r={dockRadius}
                  fill="var(--bg-surface-strong)"
                  stroke="var(--border-subtle)"
                  strokeWidth="3"
                />
                <circle
                  cx="27"
                  cy="27"
                  r={dockRadius}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={dockCirc}
                  strokeDashoffset={dockOffset}
                  style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                />
              </svg>
              <span
                className="absolute inset-1.5 rounded-full flex flex-col items-center justify-center text-[10px] font-bold"
                style={{
                  background: alert.completed
                    ? 'var(--accent-gold)'
                    : 'rgba(var(--accent-rgb), 0.16)',
                  color: alert.completed ? 'var(--accent-contrast)' : 'var(--accent)',
                }}
              >
                {alert.completed ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <span className="tabular-nums" dir="ltr">
                    {alert.currentCount}/{alert.targetCount}
                  </span>
                )}
              </span>
            </button>
          </div>
        </motion.div>
      );
    }

    // 4. Interactive Draggable Floating Bubble (outer silhouette itself transforms to match popupIconStyle)
    if (!isGemExpanded) {
      return (
        <motion.div
          key={stableMotionKey}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          role="alert"
          className="fixed z-50 pointer-events-auto"
          style={{
            ...(themeVars || {}),
            left: `${gemOrb.pos.x}px`,
            top: `${gemOrb.pos.y}px`,
            transition: gemOrb.isDragging
              ? 'none'
              : 'left 320ms cubic-bezier(0.22, 1, 0.36, 1), top 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className="relative p-1.5">
            <button
              type="button"
              data-no-drag="true"
              data-no-popup-drag="true"
              onClick={onDismiss}
              className={`absolute -top-1 ${
                gemOrb.edge === 'right' ? '-left-1' : '-right-1'
              } z-10 w-6 h-6 rounded-full glass-strong flex items-center justify-center border cursor-pointer opacity-90 hover:opacity-100 transition-opacity`}
              style={{
                borderColor: 'var(--border-luminous)',
                color: 'var(--text-secondary)',
              }}
              aria-label={t.bannerDismiss}
            >
              <X className="w-3 h-3" />
            </button>

            <button
              type="button"
              onPointerDown={gemOrb.handlePointerDown}
              onClick={() => {
                if (gemOrb.shouldBlockClick()) return;
                setIsGemExpanded(true);
              }}
              className={`relative flex items-center justify-center select-none touch-none ${
                gemOrb.isDragging
                  ? 'scale-105 cursor-grabbing'
                  : 'cursor-grab transition-transform active:scale-95 hover:scale-105 popup-breathing-bob'
              }`}
              aria-label={alert.categoryLabel}
              title={alert.categoryLabel}
            >
              <PopupShapedBadge
                iconStyle={popupIconStyle}
                currentCount={alert.currentCount}
                targetCount={alert.targetCount}
                completed={alert.completed}
                pct={pct}
                uid={`bubble-${alert.id}`}
                isBubble
              />
            </button>
          </div>
        </motion.div>
      );
    }

    return (
      <motion.div
        ref={popupPos.containerRef}
        onPointerDown={handleCardPointerDown}
        key={stableMotionKey}
        initial={anim.initial}
        animate={anim.animate}
        exit={anim.exit}
        transition={anim.transition}
        role="alert"
        title={`${t.popupDragHint} · ${t.popupSwipeHint}`}
        className={`fixed z-50 pointer-events-auto box-border w-[min(380px,92vw)] max-w-[92vw] overflow-x-hidden glass-strong rounded-3xl p-3.5 border shadow-2xl max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
          gemOrb.edge === 'left' ? 'left-3 sm:left-6' : 'right-3 sm:right-6'
        } ${popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          ...(themeVars || {}),
          top: `${popupPos.topPx}px`,
          transition: commonCardTransition,
          backgroundColor: 'var(--bg-surface-strong)',
          color: 'var(--text-primary)',
          borderColor: 'var(--accent)',
          boxShadow:
            '0 22px 50px -12px rgba(0, 0, 0, 0.65), 0 0 28px -8px rgba(var(--accent-rgb), 0.4)',
          ...swipeTransformStyle,
        }}
      >
        {renderDragBar()}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0" style={{ color: 'var(--accent)' }}>
              <PopupCardIconBadge
                iconStyle={popupIconStyle}
                completed={alert.completed}
                sizeClass="w-8 h-8"
              />
              <span className="text-xs font-bold whitespace-normal break-words leading-snug">
                {alert.categoryLabel}
              </span>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-no-popup-drag="true"
                onClick={() => setIsGemExpanded(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-colors"
                style={{ color: 'var(--text-secondary)' }}
                aria-label={t.orbMinimizeLabel}
                title={t.orbMinimizeLabel}
              >
                <Minimize2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onDismiss}
                className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-colors"
                style={{ color: 'var(--text-muted)' }}
                aria-label={t.bannerDismiss}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {alert.completed ? (
            <p className="text-sm font-bold text-center py-1" style={{ color: 'var(--accent-gold)' }}>
              {t.tasbihCompletedMessage}
            </p>
          ) : (
            <div className="space-y-1 text-center">
              <p
                dir="rtl"
                lang="ar"
                className="font-amiri banner-dhikr-scaled whitespace-normal break-words leading-relaxed"
                style={{ color: 'var(--text-primary)' }}
              >
                {alert.dhikrText}
              </p>
              {language !== 'ar' && alert.meaning && (
                <p
                  dir={meaningDir}
                  className="text-xs leading-relaxed opacity-85 whitespace-normal break-words"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {alert.meaning}
                </p>
              )}
            </div>
          )}

          {!alert.completed && renderTargetSelector(alert.targetCount)}

          <div
            className="h-1.5 w-full rounded-full overflow-hidden"
            style={{ backgroundColor: 'var(--border-subtle)' }}
          >
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${pct}%`,
                background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
              }}
            />
          </div>

          {!alert.completed && (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onDismiss}
                className="px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer opacity-75 hover:opacity-100"
                style={{ color: 'var(--text-muted)' }}
              >
                {t.bannerDismiss}
              </button>
              <button
                type="button"
                onClick={handleTap}
                className="relative px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                style={{
                  background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                  color: 'var(--accent-contrast)',
                }}
              >
                <TapRippleBurst burstKey={burstKey} />
                <span>{t.tapNowLabel}</span>
                <span className="tabular-nums" dir="ltr">
                  ({alert.currentCount} / {alert.targetCount})
                </span>
              </button>
            </div>
          )}
        </div>
      </motion.div>
    );
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence initial={false}>{alert ? renderContent() : null}</AnimatePresence>,
    document.body
  );
};
