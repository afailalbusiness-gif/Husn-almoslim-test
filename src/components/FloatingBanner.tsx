import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Gem,
  Hash,
  Minimize2,
  Moon,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, type TargetAndTransition, type Transition } from 'motion/react';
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
import { TasbihRippleButton } from './TasbihRippleButton';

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

const POPUP_QUICK_TARGETS = [3, 5, 10, 15, 20, 30, 33, 50, 100, 1000] as const;

const FAST_EXIT_TRANSITION: Transition = { duration: 0.14, ease: [0.4, 0, 1, 1] };

const ANIMATION_VARIANTS: Record<
  PopupAnimationOption,
  {
    initial: TargetAndTransition;
    animate: TargetAndTransition;
    exit: TargetAndTransition;
    transition: Transition;
  }
> = {
  'slide-top': {
    initial: { opacity: 0, y: -32, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -22, scale: 0.96, transition: FAST_EXIT_TRANSITION },
    transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
  },
  'glow-fade': {
    initial: { opacity: 0, scale: 0.94 },
    animate: { opacity: 1, scale: [0.94, 1.02, 1] },
    exit: { opacity: 0, scale: 0.95, transition: FAST_EXIT_TRANSITION },
    transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] },
  },
  'elastic-bounce': {
    initial: { opacity: 0, y: -38, scale: 0.86 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -22, scale: 0.9, transition: FAST_EXIT_TRANSITION },
    transition: { type: 'spring', stiffness: 360, damping: 22, mass: 0.9 },
  },
  'center-expand': {
    initial: { opacity: 0, scale: 0.8 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.88, transition: FAST_EXIT_TRANSITION },
    transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
  },
  'bottom-rise': {
    initial: { opacity: 0, y: 38, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: 24, scale: 0.96, transition: FAST_EXIT_TRANSITION },
    transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] },
  },
  'side-glide': {
    initial: { opacity: 0, x: 48, scale: 0.96 },
    animate: { opacity: 1, x: 0, scale: 1 },
    exit: { opacity: 0, x: -36, scale: 0.96, transition: FAST_EXIT_TRANSITION },
    transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] },
  },
  'flip-unfold': {
    initial: { opacity: 0, rotateX: -24, scale: 0.92 },
    animate: { opacity: 1, rotateX: 0, scale: 1 },
    exit: { opacity: 0, rotateX: 16, scale: 0.94, transition: FAST_EXIT_TRANSITION },
    transition: { duration: 0.26, ease: [0.16, 1, 0.3, 1] },
  },
  'ripple-bloom': {
    initial: { opacity: 0, scale: 0.85 },
    animate: { opacity: 1, scale: [0.85, 1.03, 1] },
    exit: { opacity: 0, scale: 0.9, transition: FAST_EXIT_TRANSITION },
    transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] },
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
      '--bg-surface': 'rgba(13, 42, 34, 0.92)',
      '--bg-surface-strong': 'rgba(8, 28, 23, 0.97)',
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
      '--bg-surface': 'rgba(17, 29, 58, 0.92)',
      '--bg-surface-strong': 'rgba(11, 19, 41, 0.97)',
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
      '--bg-surface': 'rgba(46, 30, 16, 0.94)',
      '--bg-surface-strong': 'rgba(30, 19, 9, 0.97)',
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
      '--bg-surface': 'rgba(48, 21, 36, 0.94)',
      '--bg-surface-strong': 'rgba(32, 12, 23, 0.97)',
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
      '--bg-surface': 'rgba(35, 24, 62, 0.94)',
      '--bg-surface-strong': 'rgba(22, 15, 42, 0.97)',
      '--text-primary': '#F5F3FF',
      '--text-secondary': '#DDD6FE',
      '--text-muted': '#C4B5FD',
      '--border-luminous': 'rgba(167, 139, 250, 0.48)',
      '--border-subtle': 'rgba(167, 139, 250, 0.22)',
    } as React.CSSProperties;
  }
  if (themeId === 'ivory-gold') {
    return {
      '--accent': '#D97706',
      '--accent-rgb': '217, 119, 6',
      '--accent-gold': '#F59E0B',
      '--accent-gold-rgb': '245, 158, 11',
      '--accent-contrast': '#1C1307',
      '--bg-surface': 'rgba(28, 24, 18, 0.96)',
      '--bg-surface-strong': 'rgba(20, 17, 12, 0.98)',
      '--text-primary': '#FFFBEB',
      '--text-secondary': '#FDE68A',
      '--text-muted': '#D97706',
      '--border-luminous': 'rgba(217, 119, 6, 0.44)',
      '--border-subtle': 'rgba(217, 119, 6, 0.2)',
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
  return <Moon className={className} />;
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
              d="M 67 21 L 68.2 24.2 L 71.5 24.6 L 69.1 26.8 L 69.7 30 L 67 28.4 L 64.3 30 L 64.9 26.8 L 62.5 24.6 L 65.8 24.2 Z"
              fill="var(--accent-gold)"
              fillOpacity="0.75"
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
      // Sleek luminous circular Islamic seal with soft crescent moon
      return {
        outerPath:
          'M 50 8 A 42 42 0 1 1 49.99 8 Z',
        innerDetail: (
          <>
            <circle
              cx="50"
              cy="50"
              r="34"
              stroke="var(--accent-gold)"
              strokeOpacity="0.34"
              strokeWidth="1.2"
              fill="none"
            />
            <path
              d="M 54 19 A 10.5 10.5 0 1 0 60 35 A 8 8 0 1 1 54 19 Z"
              fill="var(--accent-gold)"
              fillOpacity="0.72"
            />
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
    <div className="relative w-[70px] h-[70px] flex items-center justify-center pointer-events-none select-none bg-transparent">
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <defs>
          <clipPath id={clipId}>
            <path d={geom.outerPath} />
          </clipPath>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="color-mix(in srgb, var(--bg-surface-strong) 88%, rgba(255, 255, 255, 0.12))" />
            <stop offset="100%" stopColor="var(--bg-canvas)" />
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
            fillOpacity={completed ? 0.35 : 0.25}
          />
          <rect
            x="18"
            y="81"
            width="64"
            height="4"
            rx="2"
            fill="var(--accent)"
            fillOpacity="0.22"
          />
          <rect
            x="18"
            y="81"
            width={(64 * Math.max(0, Math.min(100, pct))) / 100}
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
          strokeWidth="2.6"
          strokeLinejoin="round"
          style={{
            filter: completed
              ? 'drop-shadow(0 0 6px rgba(var(--accent-gold-rgb), 0.6))'
              : 'drop-shadow(0 0 6px rgba(var(--accent-rgb), 0.45))',
          }}
        />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1.5">
        {completed ? (
          <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
        ) : (
          <span
            className="text-[11px] font-extrabold tabular-nums px-1.5 py-0.5 rounded-md leading-none"
            style={{
              color: 'var(--text-primary)',
              textShadow: '0 1px 3px rgba(0,0,0,0.6)',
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
}> = ({ iconStyle, completed, sizeClass = 'w-9 h-9' }) => {
  const geom = getShapeGeometry(iconStyle);
  return (
    <div
      className={`relative ${sizeClass} flex items-center justify-center shrink-0`}
      style={{ color: completed ? 'var(--accent-gold)' : 'var(--accent)' }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 w-full h-full" aria-hidden="true">
        <path
          d={geom.outerPath}
          fill={completed ? 'rgba(var(--accent-gold-rgb), 0.16)' : 'rgba(var(--accent-rgb), 0.12)'}
          stroke={completed ? 'var(--accent-gold)' : 'var(--accent)'}
          strokeOpacity="0.45"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      </svg>
      <span className="relative z-10 flex items-center justify-center">
        <PopupIconGlyph iconStyle={iconStyle} completed={completed} className="w-4 h-4" />
      </span>
    </div>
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
  const [isGemExpanded, setIsGemExpanded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isQuickTargetsOpen, setIsQuickTargetsOpen] = useState(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const [isHorizontalSwiping, setIsHorizontalSwiping] = useState(false);
  const [isSwipeExiting, setIsSwipeExiting] = useState(false);
  const swipeTimerRef = useRef<number | null>(null);
  const topPxRef = useRef(0);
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

  topPxRef.current = popupPos.topPx;

  const clearSwipeTimer = () => {
    if (swipeTimerRef.current !== null) {
      window.clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = null;
    }
  };

  const handleMinimize = (preferredEdge?: 'left' | 'right') => {
    clearSwipeTimer();
    setIsQuickTargetsOpen(false);
    setSwipeOffsetX(0);
    setIsHorizontalSwiping(false);
    setIsSwipeExiting(false);
    const targetEdge = preferredEdge ?? gemOrb.edge;
    gemOrb.snapToEdge(targetEdge, Math.round(topPxRef.current));
    if (popupStyle === 'floating-bubble') {
      setIsGemExpanded(false);
    } else {
      setIsMinimized(true);
    }
  };

  useEffect(() => {
    setIsMinimized(false);
    setIsGemExpanded(false);
    setIsQuickTargetsOpen(false);
    setSwipeOffsetX(0);
    setIsHorizontalSwiping(false);
    setIsSwipeExiting(false);
    clearSwipeTimer();
  }, [alert?.id, alert?.animNonce]);

  useEffect(() => {
    if (prevPopupStyleRef.current !== popupStyle) {
      prevPopupStyleRef.current = popupStyle;
      setIsQuickTargetsOpen(false);
      setSwipeOffsetX(0);
      setIsHorizontalSwiping(false);
      setIsSwipeExiting(false);
      clearSwipeTimer();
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
      clearSwipeTimer();
    };
  }, []);

  const handleCardPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isSwipeExiting) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        'button, a, input, select, textarea, [role="button"], [data-no-popup-drag="true"]'
      )
    ) {
      return;
    }

    const activePointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const startTime = performance.now();
    let axisLock: 'none' | 'h' | 'v' = 'none';
    let lastDx = 0;
    let verticalDragSession: ReturnType<typeof popupPos.beginVerticalDrag> | null = null;

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onCancel);
      window.removeEventListener('blur', onCancel);
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== activePointerId) return;
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;

      if (axisLock === 'none') {
        const absDx = Math.abs(dx);
        const absDy = Math.abs(dy);
        if (absDx < 8 && absDy < 8) return;
        if (absDx >= absDy * 1.1) {
          axisLock = 'h';
          setIsHorizontalSwiping(true);
        } else {
          axisLock = 'v';
          verticalDragSession = popupPos.beginVerticalDrag();
        }
      }

      if (ev.cancelable) ev.preventDefault();

      if (axisLock === 'h') {
        lastDx = dx;
        setSwipeOffsetX(dx);
      } else if (axisLock === 'v' && verticalDragSession) {
        verticalDragSession.update(dy);
      }
    };

    const onEnd = (endEvt: PointerEvent) => {
      if (endEvt.pointerId !== activePointerId) return;
      cleanup();

      if (axisLock === 'v' && verticalDragSession) {
        verticalDragSession.finish(true);
        verticalDragSession = null;
        return;
      }

      if (axisLock === 'h') {
        const elapsed = Math.max(1, performance.now() - startTime);
        const velocityX = Math.abs(lastDx) / elapsed;
        setIsHorizontalSwiping(false);
        const shouldMinimize =
          Math.abs(lastDx) >= 52 || (Math.abs(lastDx) >= 34 && velocityX >= 0.35);

        if (shouldMinimize) {
          const edge: 'left' | 'right' = lastDx < 0 ? 'left' : 'right';
          setIsSwipeExiting(true);
          setSwipeOffsetX(edge === 'left' ? -360 : 360);
          clearSwipeTimer();
          swipeTimerRef.current = window.setTimeout(() => {
            swipeTimerRef.current = null;
            handleMinimize(edge);
          }, 150);
        } else {
          setSwipeOffsetX(0);
        }
      }
    };

    const onCancel = () => {
      cleanup();
      if (verticalDragSession) {
        verticalDragSession.finish(false);
        verticalDragSession = null;
      }
      setIsHorizontalSwiping(false);
      setSwipeOffsetX(0);
    };

    window.addEventListener('pointermove', onMove, { passive: false });
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onCancel);
    window.addEventListener('blur', onCancel);
  };

  const renderDragBar = (compact = false) => (
    <div
      onPointerDown={popupPos.handleDragPointerDown}
      title={`${t.popupDragHint} · ${t.popupSwipeHint}`}
      className={`flex items-center justify-between gap-2 -mx-1 px-1 ${
        compact ? 'pb-1 -mt-0.5' : 'pb-1.5 -mt-1'
      } select-none touch-none ${popupPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
    >
      <button
        type="button"
        data-no-popup-drag="true"
        disabled={!popupPos.canMoveUp}
        onPointerDown={(e) => e.stopPropagation()}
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

      <div className="flex-1 flex items-center justify-center py-0.5" aria-hidden="true">
        <span
          className={`h-[3px] rounded-full transition-all ${
            popupPos.isDragging ? 'w-12 opacity-90' : 'w-8 opacity-30'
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
        onPointerDown={(e) => e.stopPropagation()}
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
    onTapTasbih();
  };

  const handleSafeDismiss = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    clearSwipeTimer();
    setIsQuickTargetsOpen(false);
    setSwipeOffsetX(0);
    setIsHorizontalSwiping(false);
    setIsSwipeExiting(false);
    onDismiss();
  };

  const pct = alert
    ? Math.min(100, Math.round((alert.currentCount / Math.max(1, alert.targetCount)) * 100))
    : 0;

  const anim = ANIMATION_VARIANTS[popupAnimation] || ANIMATION_VARIANTS['slide-top'];
  const stableMotionKey = `${alert?.id ?? 'none'}-${popupStyle}-${alert?.animNonce ?? 0}`;

  // ONLY transition `top` on motion.div — never `opacity` or `transform` (they conflict with Framer Motion exit and leave stuck ghost overlays!)
  const positionOnlyTransition = popupPos.isDragging
    ? 'none'
    : 'top 260ms cubic-bezier(0.22, 1, 0.36, 1)';

  // Swipe horizontal offset lives on an inner wrapper so it never fights Framer Motion exit opacity/transform
  const innerSwipeStyle: React.CSSProperties | undefined =
    swipeOffsetX !== 0 || isSwipeExiting
      ? {
          transform: `translateX(${swipeOffsetX}px)`,
          opacity: isSwipeExiting ? 0 : Math.max(0.25, 1 - Math.abs(swipeOffsetX) / 260),
          transition: isHorizontalSwiping
            ? 'none'
            : 'transform 160ms ease-out, opacity 150ms ease-out',
          pointerEvents: isSwipeExiting ? 'none' : undefined,
        }
      : undefined;

  const renderTargetButton = (frosted = false) => {
    if (!onChangeTarget || !alert || alert.completed) return null;
    const btnBg = frosted
      ? 'color-mix(in srgb, var(--bg-canvas) 28%, rgba(255, 255, 255, 0.08))'
      : 'var(--bg-canvas)';
    const btnBorder = frosted
      ? 'color-mix(in srgb, var(--border-subtle) 55%, rgba(255, 255, 255, 0.24))'
      : 'var(--border-subtle)';

    return (
      <button
        type="button"
        data-no-popup-drag="true"
        onClick={(e) => {
          e.stopPropagation();
          setIsQuickTargetsOpen((prev) => !prev);
        }}
        className="h-7 px-2 rounded-lg border text-[11px] font-bold tabular-nums inline-flex items-center gap-1 cursor-pointer transition-all hover:scale-105 active:scale-95 shrink-0 select-none"
        style={{
          backgroundColor: isQuickTargetsOpen
            ? 'rgba(var(--accent-gold-rgb), 0.18)'
            : btnBg,
          borderColor: isQuickTargetsOpen
            ? 'rgba(var(--accent-gold-rgb), 0.65)'
            : btnBorder,
          color: isQuickTargetsOpen ? 'var(--accent-gold)' : 'var(--text-secondary)',
        }}
        aria-label={`${t.floatingTasbihTargetLabel}: ${alert.targetCount}`}
        title={
          isRtlLanguage(language)
            ? `تغيير الهدف (الحالي: ${alert.targetCount})`
            : `Change Target (${alert.targetCount})`
        }
      >
        <Hash className="w-3 h-3 text-[var(--accent-gold)]" />
        <span>{alert.targetCount}</span>
        <ChevronDown
          className={`w-3 h-3 opacity-60 transition-transform duration-150 ${
            isQuickTargetsOpen ? 'rotate-180' : ''
          }`}
        />
      </button>
    );
  };

  const renderQuickTargetsStrip = (frosted = false) => {
    if (!onChangeTarget || !alert || alert.completed) return null;
    return (
      <AnimatePresence initial={false}>
        {isQuickTargetsOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.12 } }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div
              data-no-popup-drag="true"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1 touch-pan-x"
              dir="ltr"
            >
              {POPUP_QUICK_TARGETS.map((cnt) => {
                const active = alert.targetCount === cnt;
                return (
                  <button
                    key={cnt}
                    type="button"
                    data-no-popup-drag="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChangeTarget(cnt);
                      setIsQuickTargetsOpen(false);
                    }}
                    className="shrink-0 min-w-[36px] h-7 px-2 rounded-lg border text-[10.5px] font-bold tabular-nums cursor-pointer transition-all active:scale-95 flex items-center justify-center"
                    style={{
                      backgroundColor: active
                        ? 'rgba(var(--accent-gold-rgb), 0.22)'
                        : frosted
                        ? 'color-mix(in srgb, var(--bg-canvas) 32%, rgba(255, 255, 255, 0.08))'
                        : 'var(--bg-canvas)',
                      borderColor: active
                        ? 'rgba(var(--accent-gold-rgb), 0.65)'
                        : frosted
                        ? 'color-mix(in srgb, var(--border-subtle) 55%, rgba(255, 255, 255, 0.2))'
                        : 'var(--border-subtle)',
                      color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                    }}
                  >
                    {cnt}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  // Backward compatible alias that expands the compact strip instead of rendering a duplicate row
  const renderTargetSelector = (_currentTarget: number, frosted = false) => {
    return renderQuickTargetsStrip(frosted);
  };

  const renderControlButtons = (roundedClass = 'rounded-xl', frosted = false) => {
    const btnBg = frosted
      ? 'color-mix(in srgb, var(--bg-canvas) 28%, rgba(255, 255, 255, 0.08))'
      : 'var(--bg-canvas)';
    const btnBorder = frosted
      ? 'color-mix(in srgb, var(--border-subtle) 55%, rgba(255, 255, 255, 0.24))'
      : 'var(--border-subtle)';
    return (
      <div className="flex items-center gap-1.5 shrink-0" data-no-popup-drag="true">
        <button
          type="button"
          data-no-popup-drag="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            handleMinimize();
          }}
          className={`w-7 h-7 ${roundedClass} flex items-center justify-center cursor-pointer opacity-80 hover:opacity-100 active:scale-90 transition-all shrink-0 border`}
          style={{
            backgroundColor: btnBg,
            borderColor: btnBorder,
            color: 'var(--text-secondary)',
          }}
          aria-label={t.popupMinimizeBtn}
          title={t.popupMinimizeBtn}
        >
          <Minimize2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          data-no-popup-drag="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={handleSafeDismiss}
          className={`w-7 h-7 ${roundedClass} flex items-center justify-center cursor-pointer opacity-80 hover:opacity-100 active:scale-90 transition-all shrink-0 border`}
          style={{
            backgroundColor: btnBg,
            borderColor: btnBorder,
            color: 'var(--text-muted)',
          }}
          aria-label={t.bannerDismiss}
          title={t.bannerDismiss}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  const renderDhikrBody = (centered = false, compact = false) => {
    if (!alert) return null;
    if (alert.completed) {
      return (
        <div className={`flex items-center gap-2 ${centered ? 'justify-center py-1.5' : 'py-1'}`}>
          <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
          <p className="text-sm font-bold" style={{ color: 'var(--accent-gold)' }}>
            {t.tasbihCompletedMessage}
          </p>
        </div>
      );
    }
    return (
      <div className={`space-y-1 ${centered ? 'text-center' : ''}`}>
        <p
          dir="rtl"
          lang="ar"
          className={`font-amiri whitespace-normal break-words leading-relaxed ${
            compact ? 'text-[17px] font-bold' : 'banner-dhikr-scaled'
          }`}
          style={{ color: 'var(--text-primary)' }}
        >
          {alert.dhikrText}
        </p>
        {language !== 'ar' && alert.meaning && (
          <p
            dir={meaningDir}
            className={`${compact ? 'text-[11px]' : 'text-xs'} leading-relaxed opacity-85 whitespace-normal break-words`}
            style={{ color: 'var(--text-secondary)' }}
          >
            {alert.meaning}
          </p>
        )}
      </div>
    );
  };

  const renderCircularTapDial = (sizeClass = 'w-14 h-14') => {
    if (!alert) return null;
    const dialR = 22;
    const dialCirc = 2 * Math.PI * dialR;
    const dialOffset = dialCirc - (pct / 100) * dialCirc;
    return (
      <TasbihRippleButton
        haloShape="circle"
        onClick={handleTap}
        disabled={alert.completed}
        className={`${sizeClass} rounded-full shrink-0 flex items-center justify-center cursor-pointer disabled:cursor-default`}
        aria-label={t.tapNowLabel}
      >
        <svg viewBox="0 0 54 54" className="w-full h-full -rotate-90">
          <circle
            cx="27"
            cy="27"
            r={dialR}
            fill="var(--bg-canvas)"
            stroke="var(--border-subtle)"
            strokeWidth="3.2"
          />
          <circle
            cx="27"
            cy="27"
            r={dialR}
            fill="none"
            stroke={alert.completed ? 'var(--accent-gold)' : 'var(--accent)'}
            strokeWidth="3.6"
            strokeLinecap="round"
            strokeDasharray={dialCirc}
            strokeDashoffset={dialOffset}
            style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>
        <span
          className="absolute inset-1.5 rounded-full flex flex-col items-center justify-center text-[10px] font-extrabold tabular-nums"
          style={{
            background: alert.completed
              ? 'var(--accent-gold)'
              : 'rgba(var(--accent-rgb), 0.14)',
            color: alert.completed ? 'var(--accent-contrast)' : 'var(--accent)',
          }}
          dir="ltr"
        >
          {alert.completed ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <span>
              {alert.currentCount}/{alert.targetCount}
            </span>
          )}
        </span>
      </TasbihRippleButton>
    );
  };

  const renderContent = () => {
    if (!alert) return null;

    // Minimized Floating Reminder Icon (NO rectangular box-shadow!)
    if (isMinimized) {
      return (
        <motion.div
          key={`${alert.id}-minimized-badge`}
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.7, transition: FAST_EXIT_TRANSITION }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          className="fixed z-[60] pointer-events-auto bg-transparent"
          style={{
            ...(themeVars || {}),
            left: `${gemOrb.pos.x}px`,
            top: `${gemOrb.pos.y}px`,
            transition: gemOrb.isDragging
              ? 'none'
              : 'left 300ms cubic-bezier(0.22, 1, 0.36, 1), top 300ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className="relative bg-transparent">
            <button
              type="button"
              data-no-drag="true"
              data-no-popup-drag="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleSafeDismiss}
              className={`absolute -top-1.5 ${
                gemOrb.edge === 'right' ? '-left-1.5' : '-right-1.5'
              } z-10 w-6 h-6 rounded-full glass-strong flex items-center justify-center border cursor-pointer opacity-95 hover:opacity-100 transition-opacity`}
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
              className={`relative flex items-center justify-center select-none touch-none bg-transparent border-0 shadow-none p-0 ${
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

    // 0. Frosted Misty Glass (الزجاج الضبابي الشفاف الموحد مع لوحة المسبحة العائمة)
    if (popupStyle === 'frosted-mist') {
      const frostedChipBg = 'color-mix(in srgb, var(--bg-canvas) 32%, rgba(255, 255, 255, 0.08))';
      const frostedChipBorder = 'color-mix(in srgb, var(--border-subtle) 58%, rgba(255, 255, 255, 0.22))';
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
          className={`fixed inset-x-0 mx-auto z-[60] pointer-events-auto box-border w-[min(348px,92vw)] max-h-[calc(100vh-120px)] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: positionOnlyTransition,
          }}
        >
          <div
            className="rounded-[24px] border flex flex-col overflow-hidden"
            style={{
              ...innerSwipeStyle,
              background:
                'linear-gradient(155deg, color-mix(in srgb, var(--bg-surface-strong) 54%, rgba(255, 255, 255, 0.1)) 0%, color-mix(in srgb, var(--bg-surface-strong) 46%, transparent) 42%, color-mix(in srgb, var(--bg-canvas) 56%, transparent) 100%)',
              color: 'var(--text-primary)',
              borderColor: 'color-mix(in srgb, var(--accent) 30%, rgba(255, 255, 255, 0.24))',
              backdropFilter: 'blur(22px) saturate(165%)',
              WebkitBackdropFilter: 'blur(22px) saturate(165%)',
              isolation: 'isolate',
              willChange: 'transform',
              boxShadow:
                '0 20px 48px -12px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 0 24px -8px rgba(var(--accent-rgb), 0.28)',
            }}
          >
            {/* Compact Frosted Header + Drag Bar */}
            <div className="px-3 pt-1.5 pb-2 border-b space-y-1.5" style={{ borderColor: frostedChipBorder }}>
              {renderDragBar(true)}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <PopupCardIconBadge
                    iconStyle={popupIconStyle}
                    completed={alert.completed}
                    sizeClass="w-8 h-8"
                  />
                  <div className="min-w-0">
                    <div
                      className="text-[12px] font-bold leading-snug whitespace-normal break-words"
                      style={{ color: alert.completed ? 'var(--accent-gold)' : 'var(--accent)' }}
                    >
                      {alert.categoryLabel}
                    </div>
                    <div
                      className="text-[10.5px] font-bold tabular-nums opacity-85 leading-tight mt-0.5"
                      style={{ color: alert.completed ? 'var(--accent-gold)' : 'var(--text-secondary)' }}
                      dir="ltr"
                    >
                      {alert.currentCount} / {alert.targetCount}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0" data-no-popup-drag="true">
                  {!alert.completed && renderTargetButton(true)}
                  {renderControlButtons('rounded-xl', true)}
                </div>
              </div>
              {!alert.completed && renderQuickTargetsStrip(true)}
            </div>

            {/* Frosted Middle Stage + Progress Line */}
            <div className="px-3 py-2 space-y-2">
              <div
                className="relative rounded-2xl border overflow-hidden"
                style={{
                  backgroundColor: frostedChipBg,
                  borderColor: alert.completed
                    ? 'rgba(var(--accent-gold-rgb), 0.52)'
                    : frostedChipBorder,
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.14)',
                }}
              >
                <div className="px-3 py-2">{renderDhikrBody(true)}</div>
                <div className="h-[2px] w-full" style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)' }}>
                  <div
                    className="h-full transition-all duration-150 ease-out"
                    style={{
                      width: `${pct}%`,
                      background: alert.completed
                        ? 'var(--accent-gold)'
                        : 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Frosted Footer Bar */}
            {!alert.completed && (
              <div
                className="px-3 py-2 border-t flex items-center gap-2"
                style={{
                  borderColor: frostedChipBorder,
                  backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 24%, transparent)',
                }}
              >
                <button
                  type="button"
                  data-no-popup-drag="true"
                  onClick={handleSafeDismiss}
                  className="w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all opacity-80 hover:opacity-100 active:scale-95 shrink-0"
                  style={{
                    backgroundColor: frostedChipBg,
                    borderColor: frostedChipBorder,
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.bannerDismiss}
                  title={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
                <TasbihRippleButton
                  triggerOnPointerDown
                  onInstantTap={handleTap}
                  className="flex-1 min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                  style={{
                    background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                    color: 'var(--accent-contrast)',
                    boxShadow: '0 8px 20px -6px rgba(var(--accent-rgb), 0.5)',
                  }}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{t.tapNowLabel}</span>
                  <span className="tabular-nums opacity-95" dir="ltr">
                    ({alert.currentCount}/{alert.targetCount})
                  </span>
                </TasbihRippleButton>
              </div>
            )}
          </div>
        </motion.div>
      );
    }

    // 1. Dynamic Island Capsule (كبسولة داكنة مصقولة برأس هادئ وأنيق)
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
          className={`fixed inset-x-0 mx-auto z-[60] pointer-events-auto box-border w-[min(352px,92vw)] max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: positionOnlyTransition,
          }}
        >
          <div
            className="rounded-[24px] border p-3.5 space-y-2.5 overflow-hidden"
            style={{
              ...innerSwipeStyle,
              backgroundColor: 'var(--bg-surface-strong)',
              color: 'var(--text-primary)',
              borderColor: 'rgba(var(--accent-rgb), 0.28)',
              boxShadow: '0 18px 42px -14px rgba(0, 0, 0, 0.52)',
            }}
          >
            {renderDragBar(true)}
            <div
              className="flex items-center justify-between gap-2 pb-2 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <PopupCardIconBadge
                  iconStyle={popupIconStyle}
                  completed={alert.completed}
                  sizeClass="w-8 h-8"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-snug whitespace-normal break-words" style={{ color: 'var(--accent)' }}>
                    {alert.categoryLabel}
                  </div>
                  <div
                    className="text-[10.5px] opacity-75 tabular-nums leading-tight"
                    style={{ color: 'var(--text-secondary)' }}
                    dir="ltr"
                  >
                    {alert.currentCount} / {alert.targetCount}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0" data-no-popup-drag="true">
                {!alert.completed && renderTargetButton()}
                {renderControlButtons('rounded-full')}
              </div>
            </div>
            {!alert.completed && renderQuickTargetsStrip()}

            <div className="px-1 py-0.5">{renderDhikrBody(true)}</div>

            <div className="flex items-center gap-2.5 pt-0.5">
              <div
                className="flex-1 h-1 rounded-full overflow-hidden"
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
                <TasbihRippleButton
                  triggerOnPointerDown
                  onInstantTap={handleTap}
                  className="min-h-[38px] px-4 rounded-full text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
                  style={{
                    background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                    color: 'var(--accent-contrast)',
                    boxShadow: '0 6px 16px -6px rgba(var(--accent-rgb), 0.45)',
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.tapNowLabel}</span>
                </TasbihRippleButton>
              )}
            </div>
          </div>
        </motion.div>
      );
    }

    // 2. Frosted Glass Card (لوحة زجاجية هادئة بتباعد متوازن وحدود رقيقة)
    if (popupStyle === 'glass-card') {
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
          className={`fixed inset-x-0 mx-auto z-[60] pointer-events-auto box-border w-[min(352px,92vw)] max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: positionOnlyTransition,
          }}
        >
          <div
            className="rounded-[24px] glass-strong border p-3.5 space-y-2.5 overflow-hidden"
            style={{
              ...innerSwipeStyle,
              backgroundColor: 'var(--bg-surface-strong)',
              color: 'var(--text-primary)',
              borderColor: 'rgba(var(--accent-rgb), 0.26)',
              boxShadow: '0 18px 42px -14px rgba(0, 0, 0, 0.52)',
            }}
          >
            {renderDragBar(true)}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <PopupCardIconBadge iconStyle={popupIconStyle} completed={alert.completed} sizeClass="w-8 h-8" />
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-snug whitespace-normal break-words" style={{ color: 'var(--accent)' }}>
                    {alert.categoryLabel}
                  </div>
                  <div className="text-[10.5px] opacity-75 tabular-nums" style={{ color: 'var(--text-secondary)' }} dir="ltr">
                    {alert.currentCount} / {alert.targetCount}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0" data-no-popup-drag="true">
                {!alert.completed && renderTargetButton()}
                {renderControlButtons()}
              </div>
            </div>
            {!alert.completed && renderQuickTargetsStrip()}

            <div
              className="rounded-2xl px-3.5 py-2.5 border-y"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {renderDhikrBody(true)}
            </div>

            <div className="space-y-2.5">
              <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-subtle)' }}>
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${pct}%`,
                    background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                  }}
                />
              </div>
              {!alert.completed && (
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    data-no-popup-drag="true"
                    onClick={handleSafeDismiss}
                    className="w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer opacity-80 hover:opacity-100 active:scale-95 transition-all shrink-0"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label={t.bannerDismiss}
                    title={t.bannerDismiss}
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <TasbihRippleButton
                    triggerOnPointerDown
                    onInstantTap={handleTap}
                    className="flex-1 min-h-[40px] px-3.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    style={{
                      background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                      color: 'var(--accent-contrast)',
                      boxShadow: '0 6px 16px -6px rgba(var(--accent-rgb), 0.45)',
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t.tapNowLabel}</span>
                    <span className="tabular-nums opacity-90" dir="ltr">
                      ({alert.currentCount}/{alert.targetCount})
                    </span>
                  </TasbihRippleButton>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      );
    }

    // 3. Sleek Side Ribbon (شريط جانبي هادئ بخط رفيع وعداد دائري)
    if (popupStyle === 'side-ribbon') {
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
          className={`fixed start-3 sm:start-6 z-[60] pointer-events-auto box-border w-[min(352px,92vw)] max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: positionOnlyTransition,
          }}
        >
          <div
            className="relative rounded-2xl glass-strong border overflow-hidden"
            style={{
              ...innerSwipeStyle,
              backgroundColor: 'var(--bg-surface-strong)',
              color: 'var(--text-primary)',
              borderColor: 'rgba(var(--accent-rgb), 0.25)',
              boxShadow: '0 18px 42px -14px rgba(0, 0, 0, 0.52)',
            }}
          >
            <div
              className="absolute inset-y-3 start-0 w-[3px] rounded-e-full"
              style={{
                background: 'linear-gradient(180deg, var(--accent), var(--accent-gold))',
              }}
              aria-hidden="true"
            />
            <div className="ps-3.5 pe-3.5 py-3 space-y-2.5">
              {renderDragBar(true)}
              <div className="flex items-center justify-between gap-2.5">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold leading-snug whitespace-normal break-words" style={{ color: 'var(--accent)' }}>
                      {alert.categoryLabel}
                    </span>
                    <div className="flex items-center gap-1 shrink-0" data-no-popup-drag="true">
                      {!alert.completed && renderTargetButton()}
                      {renderControlButtons('rounded-lg')}
                    </div>
                  </div>
                  {!alert.completed && renderQuickTargetsStrip()}
                  {renderDhikrBody(false, true)}
                </div>
                {renderCircularTapDial('w-[52px] h-[52px]')}
              </div>
              <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-subtle)' }}>
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${pct}%`,
                    background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                  }}
                />
              </div>
            </div>
          </div>
        </motion.div>
      );
    }

    // 5. Arch Mihrab (إطار المحراب الأندلسي الهادئ بقوس رقيق متناظر)
    if (popupStyle === 'arch-mihrab') {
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
          className={`fixed inset-x-0 mx-auto z-[60] pointer-events-auto box-border w-[min(352px,92vw)] max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: positionOnlyTransition,
          }}
        >
          <div
            className="rounded-t-[2.8rem] rounded-b-[1.5rem] border p-1.5 overflow-hidden"
            style={{
              ...innerSwipeStyle,
              background:
                'linear-gradient(180deg, rgba(var(--accent-gold-rgb), 0.1) 0%, var(--bg-surface-strong) 48%)',
              color: 'var(--text-primary)',
              borderColor: 'rgba(var(--accent-gold-rgb), 0.4)',
              boxShadow: '0 18px 42px -14px rgba(0, 0, 0, 0.52)',
            }}
          >
            <div
              className="rounded-t-[2.45rem] rounded-b-[1.2rem] border px-3.5 pt-2.5 pb-3.5 space-y-2.5"
              style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.2)' }}
            >
              {renderDragBar(true)}
              <div className="flex items-center justify-between gap-2 relative pt-0.5">
                <div className="min-w-0">
                  <span
                    className="text-xs font-bold tracking-wide truncate block"
                    style={{ color: 'var(--accent-gold)' }}
                  >
                    {alert.categoryLabel}
                  </span>
                  <span
                    className="text-[10.5px] opacity-70 tabular-nums"
                    style={{ color: 'var(--text-secondary)' }}
                    dir="ltr"
                  >
                    {alert.currentCount} / {alert.targetCount}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0" data-no-popup-drag="true">
                  {!alert.completed && renderTargetButton()}
                  {renderControlButtons('rounded-full')}
                </div>
              </div>
              {!alert.completed && renderQuickTargetsStrip()}

              <div className="px-1">{renderDhikrBody(true)}</div>

              <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(var(--accent-gold-rgb), 0.15)' }}>
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${pct}%`,
                    background: 'linear-gradient(90deg, var(--accent-gold), var(--accent))',
                  }}
                />
              </div>

              {!alert.completed && (
                <div className="flex items-center justify-center pt-0.5">
                  <TasbihRippleButton
                    triggerOnPointerDown
                    onInstantTap={handleTap}
                    className="min-h-[40px] px-6 rounded-full text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                    style={{
                      background: 'linear-gradient(135deg, var(--accent-gold), var(--accent))',
                      color: 'var(--accent-contrast)',
                      boxShadow: '0 6px 16px -6px rgba(var(--accent-gold-rgb), 0.45)',
                    }}
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t.tapNowLabel}</span>
                    <span className="tabular-nums opacity-90" dir="ltr">
                      ({alert.currentCount}/{alert.targetCount})
                    </span>
                  </TasbihRippleButton>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      );
    }

    // 6. Royal Banner (شريط ملكي متوازن بحواف ذهبية رقيقة متناظرة)
    if (popupStyle === 'royal-banner') {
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
          className={`fixed inset-x-0 mx-auto z-[60] pointer-events-auto box-border w-[min(352px,92vw)] max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: positionOnlyTransition,
          }}
        >
          <div
            className="relative rounded-2xl border px-3.5 pt-2.5 pb-3.5 space-y-2.5 overflow-hidden"
            style={{
              ...innerSwipeStyle,
              backgroundColor: 'var(--bg-surface-strong)',
              color: 'var(--text-primary)',
              borderColor: 'rgba(var(--accent-gold-rgb), 0.36)',
              boxShadow: '0 18px 42px -14px rgba(0, 0, 0, 0.52)',
            }}
          >
            <span
              className="absolute inset-y-4 start-0 w-[2.5px] rounded-e-full opacity-85"
              style={{ backgroundColor: 'var(--accent-gold)' }}
              aria-hidden="true"
            />
            <span
              className="absolute inset-y-4 end-0 w-[2.5px] rounded-s-full opacity-85"
              style={{ backgroundColor: 'var(--accent-gold)' }}
              aria-hidden="true"
            />

            {renderDragBar(true)}

            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.18)' }}>
              <div className="flex items-center gap-2 min-w-0">
                <PopupCardIconBadge iconStyle={popupIconStyle} completed={alert.completed} sizeClass="w-7 h-7" />
                <span className="text-xs font-bold leading-snug whitespace-normal break-words" style={{ color: 'var(--accent-gold)' }}>
                  {alert.categoryLabel}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0" data-no-popup-drag="true">
                {!alert.completed && renderTargetButton()}
                {renderControlButtons('rounded-lg')}
              </div>
            </div>
            {!alert.completed && renderQuickTargetsStrip()}

            <div className="px-1">{renderDhikrBody(true)}</div>

            <div className="flex items-center gap-2.5 pt-0.5">
              <div className="flex-1 h-1 rounded-full overflow-hidden" style={{ backgroundColor: 'rgba(var(--accent-gold-rgb), 0.15)' }}>
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${pct}%`,
                    background: 'linear-gradient(90deg, var(--accent-gold), var(--accent))',
                  }}
                />
              </div>
              {!alert.completed && (
                <TasbihRippleButton
                  triggerOnPointerDown
                  onInstantTap={handleTap}
                  outerRingColor="rgba(var(--accent-gold-rgb), 0.85)"
                  outerGoldColor="rgba(var(--accent-rgb), 0.72)"
                  className="min-h-[38px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                    borderColor: 'rgba(var(--accent-gold-rgb), 0.55)',
                    color: 'var(--accent-gold)',
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.tapNowLabel}</span>
                  <span className="tabular-nums opacity-90" dir="ltr">
                    {alert.currentCount}/{alert.targetCount}
                  </span>
                </TasbihRippleButton>
              )}
            </div>
          </div>
        </motion.div>
      );
    }

    // 7. Crystal Prism (تصميم بلوري هادئ بزر تسبيح دائري مركزي)
    if (popupStyle === 'crystal-prism') {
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
          className={`fixed inset-x-0 mx-auto z-[60] pointer-events-auto box-border w-[min(352px,92vw)] max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: positionOnlyTransition,
          }}
        >
          <div
            className="relative rounded-[22px] border p-3.5 space-y-2.5 overflow-hidden"
            style={{
              ...innerSwipeStyle,
              background:
                'linear-gradient(160deg, rgba(var(--accent-rgb), 0.1) 0%, var(--bg-surface-strong) 45%, rgba(var(--accent-gold-rgb), 0.06) 100%)',
              color: 'var(--text-primary)',
              borderColor: 'rgba(var(--accent-rgb), 0.3)',
              boxShadow: '0 18px 42px -14px rgba(0, 0, 0, 0.52)',
            }}
          >
            {renderDragBar(true)}
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-2 min-w-0">
                <PopupCardIconBadge iconStyle={popupIconStyle} completed={alert.completed} sizeClass="w-7 h-7" />
                <span className="text-xs font-bold leading-snug whitespace-normal break-words" style={{ color: 'var(--accent)' }}>
                  {alert.categoryLabel}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0" data-no-popup-drag="true">
                {!alert.completed && renderTargetButton()}
                {renderControlButtons('rounded-lg')}
              </div>
            </div>
            {!alert.completed && renderQuickTargetsStrip()}

            <div className="px-1">{renderDhikrBody(true)}</div>

            <div className="flex flex-col items-center justify-center gap-1.5 pt-0.5">
              {renderCircularTapDial('w-14 h-14')}
              {!alert.completed && (
                <span className="text-[11px] font-medium opacity-75" style={{ color: 'var(--text-secondary)' }}>
                  {t.tapNowLabel}
                </span>
              )}
            </div>
          </div>
        </motion.div>
      );
    }

    // 8. Compact Ticker (بطاقة سريعة مدمجة متناسقة وأنيقة)
    if (popupStyle === 'compact-ticker') {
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
          className={`fixed inset-x-0 mx-auto z-[60] pointer-events-auto box-border w-[min(352px,92vw)] max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            ...(themeVars || {}),
            top: `${popupPos.topPx}px`,
            transition: positionOnlyTransition,
          }}
        >
          <div
            className="rounded-[20px] glass-strong border px-3.5 py-2.5 space-y-2 overflow-hidden"
            style={{
              ...innerSwipeStyle,
              backgroundColor: 'var(--bg-surface-strong)',
              color: 'var(--text-primary)',
              borderColor: 'rgba(var(--accent-rgb), 0.25)',
              boxShadow: '0 18px 42px -14px rgba(0, 0, 0, 0.52)',
            }}
          >
            {renderDragBar(true)}
            <div className="flex items-start gap-2">
              <PopupCardIconBadge
                iconStyle={popupIconStyle}
                completed={alert.completed}
                sizeClass="w-7 h-7"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-bold leading-snug whitespace-normal break-words" style={{ color: 'var(--accent)' }}>
                    {alert.categoryLabel}
                  </span>
                  <div className="flex items-center gap-1 shrink-0" data-no-popup-drag="true">
                    {!alert.completed && renderTargetButton()}
                    {renderControlButtons('rounded-lg')}
                  </div>
                </div>
                {renderDhikrBody(false, true)}
              </div>
            </div>
            {!alert.completed && renderQuickTargetsStrip()}

            {!alert.completed && (
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-no-popup-drag="true"
                  onClick={handleSafeDismiss}
                  className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer opacity-80 hover:opacity-100 active:scale-95 transition-opacity shrink-0"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.bannerDismiss}
                  title={t.bannerDismiss}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <TasbihRippleButton
                  triggerOnPointerDown
                  onInstantTap={handleTap}
                  className="flex-1 min-h-[38px] px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shadow-sm"
                  style={{
                    background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                    color: 'var(--accent-contrast)',
                    boxShadow: '0 6px 16px -6px rgba(var(--accent-rgb), 0.45)',
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.tapNowLabel}</span>
                  <span className="tabular-nums opacity-90" dir="ltr">
                    ({alert.currentCount}/{alert.targetCount})
                  </span>
                </TasbihRippleButton>
              </div>
            )}

            <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-subtle)' }}>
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

    // 4. Interactive Draggable Floating Bubble
    if (!isGemExpanded) {
      return (
        <motion.div
          key={stableMotionKey}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          role="alert"
          className="fixed z-[60] pointer-events-auto bg-transparent"
          style={{
            ...(themeVars || {}),
            left: `${gemOrb.pos.x}px`,
            top: `${gemOrb.pos.y}px`,
            transition: gemOrb.isDragging
              ? 'none'
              : 'left 300ms cubic-bezier(0.22, 1, 0.36, 1), top 300ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className="relative p-1 bg-transparent">
            <button
              type="button"
              data-no-drag="true"
              data-no-popup-drag="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleSafeDismiss}
              className={`absolute -top-1 ${
                gemOrb.edge === 'right' ? '-left-1' : '-right-1'
              } z-10 w-6 h-6 rounded-full glass-strong flex items-center justify-center border cursor-pointer opacity-95 hover:opacity-100 transition-opacity`}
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
              className={`relative flex items-center justify-center select-none touch-none bg-transparent border-0 shadow-none p-0 ${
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
        key={`${stableMotionKey}-expanded`}
        initial={anim.initial}
        animate={anim.animate}
        exit={anim.exit}
        transition={anim.transition}
        role="alert"
        title={`${t.popupDragHint} · ${t.popupSwipeHint}`}
        className={`fixed z-[60] pointer-events-auto box-border w-[min(348px,92vw)] max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
          gemOrb.edge === 'left' ? 'left-3 sm:left-6' : 'right-3 sm:right-6'
        } ${popupPos.isDragging || isHorizontalSwiping ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          ...(themeVars || {}),
          top: `${popupPos.topPx}px`,
          transition: positionOnlyTransition,
        }}
      >
        <div
          className="rounded-[24px] glass-strong border p-3.5 space-y-2.5 overflow-hidden"
          style={{
            ...innerSwipeStyle,
            backgroundColor: 'var(--bg-surface-strong)',
            color: 'var(--text-primary)',
            borderColor: 'rgba(var(--accent-rgb), 0.3)',
            boxShadow: '0 18px 42px -14px rgba(0, 0, 0, 0.52)',
          }}
        >
          {renderDragBar(true)}
          <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2 min-w-0" style={{ color: 'var(--accent)' }}>
              <PopupCardIconBadge
                iconStyle={popupIconStyle}
                completed={alert.completed}
                sizeClass="w-7 h-7"
              />
              <span className="text-xs font-bold leading-snug whitespace-normal break-words">{alert.categoryLabel}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0" data-no-popup-drag="true">
              {!alert.completed && renderTargetButton()}
              {renderControlButtons('rounded-full')}
            </div>
          </div>
          {!alert.completed && renderQuickTargetsStrip()}

          <div className="px-0.5">{renderDhikrBody(true)}</div>

          <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--border-subtle)' }}>
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${pct}%`,
                background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
              }}
            />
          </div>

          {!alert.completed && (
            <TasbihRippleButton
              triggerOnPointerDown
              onInstantTap={handleTap}
              className="w-full min-h-[40px] px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              style={{
                background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                color: 'var(--accent-contrast)',
                boxShadow: '0 6px 16px -6px rgba(var(--accent-rgb), 0.45)',
              }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.tapNowLabel}</span>
              <span className="tabular-nums opacity-90" dir="ltr">
                ({alert.currentCount}/{alert.targetCount})
              </span>
            </TasbihRippleButton>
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
