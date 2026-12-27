import React, { memo, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import type { LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { useBodyScrollLock } from '../utils/scrollLock';

interface SplashScreenProps {
  t: Translations;
  language: LanguageCode;
  onComplete: () => void;
}

const VERSE_TEXT = '{ أَلَا بِذِكْرِ اِ۬للَّهِ تَطْمَئِنُّ اُ۬لْقُلُوبُۖ }';
const VERSE_REF = '[سُورَةُ الرَّعْدِ: ٢٩]';
const SPLASH_DURATION_MS = 950;

export const SplashScreen: React.FC<SplashScreenProps> = memo(({ t, language, onComplete }) => {
  useBodyScrollLock(true);
  const dismissedRef = useRef(false);

  const dismissNow = () => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    onComplete();
  };

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const timer = window.setTimeout(
      () => {
        if (dismissedRef.current) return;
        dismissedRef.current = true;
        onComplete();
      },
      prefersReducedMotion ? 320 : SPLASH_DURATION_MS
    );

    return () => {
      window.clearTimeout(timer);
    };
  }, [onComplete]);

  // Exact vector path geometry matching the official emerald & 3D gold icon
  const upperShieldPath =
    'M 100 30 Q 128 49 156 52 L 156 91 L 148.5 85.5 L 148.5 58.5 Q 123 55 100 39 Q 77 55 51.5 58.5 L 51.5 85.5 L 44 91 L 44 52 Q 72 49 100 30 Z';

  const lowerShieldBandPath =
    'M 48.5 119.5 L 87 134.5 C 89.5 140.5 94 143.5 100 143.5 C 106 143.5 110.5 140.5 113 134.5 L 151.5 119.5 C 146 147 126 164 100 173 C 74 164 54 147 48.5 119.5 Z M 57.5 129.5 C 62 147 79 159 100 165.5 C 121 159 138 147 142.5 129.5 L 116.5 140 C 113 146.5 107.5 150 100 150 C 92.5 150 87 146.5 83.5 140 Z';

  const crescentPath =
    'M 101 56.5 A 21 21 0 1 0 120 81 A 16.5 16.5 0 1 1 101 56.5 Z';

  const leftTopLeafPath =
    'M 97.5 117 C 84 99 67.5 91.5 51.5 88.5 L 47 93 C 64 96.5 81 104.5 96.5 121 Z';
  const rightTopLeafPath =
    'M 102.5 117 C 116 99 132.5 91.5 148.5 88.5 L 153 93 C 136 96.5 119 104.5 103.5 121 Z';

  const leftMidLeafPath =
    'M 98 124.5 C 79 107 58.5 99 38.5 95.5 L 35 100.5 C 55.5 104.5 76 112.5 97 128.5 Z';
  const rightMidLeafPath =
    'M 102 124.5 C 121 107 141.5 99 161.5 95.5 L 165 100.5 C 144.5 104.5 124 112.5 103 128.5 Z';

  const coverWingPath =
    'M 27 104.5 C 48 111.5 72.5 121.5 90.5 130.5 C 94.5 136 97.5 138 100 138 C 102.5 138 105.5 136 109.5 130.5 C 127.5 121.5 152 111.5 173 104.5 L 175 109 C 154.5 116 129.5 126.5 111 135.5 C 107 141 103.5 143 100 143 C 96.5 143 93 141 89 135.5 C 70.5 126.5 45.5 116 25 109 Z';

  return (
    <motion.div
      key="hisn-splash-screen"
      initial={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: { duration: 0.14, ease: [0.22, 1, 0.36, 1] },
      }}
      onPointerDown={dismissNow}
      onClick={dismissNow}
      onTouchStart={dismissNow}
      className="fixed inset-[-4px] w-[calc(100vw+8px)] h-[calc(100vh+8px)] z-[100] flex flex-col items-center justify-between px-5 text-center cursor-pointer select-none overflow-hidden m-0 p-0 transform-gpu splash-smooth-fade"
      style={{
        paddingTop: 'calc(2.25rem + env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(2.25rem + env(safe-area-inset-bottom, 0px))',
        backgroundColor: 'rgba(11, 15, 19, 0.76)',
        backgroundImage:
          'radial-gradient(ellipse 90% 65% at 50% 30%, rgba(6, 95, 70, 0.38) 0%, rgba(4, 71, 53, 0.22) 42%, rgba(11, 15, 19, 0.88) 100%), linear-gradient(155deg, rgba(255, 255, 255, 0.08) 0%, transparent 60%)',
        backdropFilter: 'blur(28px) saturate(175%)',
        WebkitBackdropFilter: 'blur(28px) saturate(175%)',
      }}
      role="dialog"
      aria-label={t.appName}
    >
      {/* Top spacer for balanced vertical centering */}
      <div className="h-4 shrink-0" aria-hidden="true" />

      {/* Lightweight GPU-friendly soft radial ambient halo with mist glow */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[26rem] h-[26rem] sm:w-[32rem] sm:h-[32rem] rounded-full splash-halo-breathe"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.28) 0%, rgba(6, 95, 70, 0.18) 36%, rgba(245, 158, 11, 0.09) 58%, transparent 74%)',
          filter: 'blur(16px)',
        }}
        aria-hidden="true"
      />

      {/* Center Translucent Frosted Misty Glass Stage Enclosing Emblem, Title & Verse */}
      <div
        className="relative z-10 flex flex-col items-center max-w-md w-full px-6 py-6 sm:py-7 rounded-[32px] border overflow-hidden"
        style={{
          background:
            'linear-gradient(155deg, rgba(255, 255, 255, 0.15) 0%, rgba(6, 95, 70, 0.24) 40%, rgba(11, 15, 19, 0.42) 100%)',
          borderColor: 'rgba(255, 255, 255, 0.22)',
          backdropFilter: 'blur(20px) saturate(165%)',
          WebkitBackdropFilter: 'blur(20px) saturate(165%)',
          isolation: 'isolate',
          boxShadow:
            '0 28px 60px -16px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.32), 0 0 32px -8px rgba(16, 185, 129, 0.22)',
        }}
      >
        <div
          className="relative w-44 h-44 sm:w-52 sm:h-52 mb-5 flex items-center justify-center rounded-[24%] overflow-hidden shadow-2xl splash-emblem-pulse"
          style={{
            background: 'linear-gradient(155deg, #065F46 0%, #044735 50%, #022C22 100%)',
            boxShadow:
              '0 16px 36px -10px rgba(0, 0, 0, 0.55), 0 0 24px rgba(16, 185, 129, 0.35), inset 0 1px 1px rgba(255, 255, 255, 0.35)',
          }}
        >
          {/* Complete Emerald & Sculpted Gold Emblem Visible Immediately at 0ms */}
          <svg
            viewBox="0 0 200 200"
            className="w-full h-full block"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="emeraldSquircleGrad" x1="15%" y1="0%" x2="85%" y2="100%">
                <stop offset="0%" stopColor="#065F46" />
                <stop offset="52%" stopColor="#044735" />
                <stop offset="100%" stopColor="#022C22" />
              </linearGradient>

              <radialGradient id="emeraldCrownGlow" cx="50%" cy="28%" r="62%">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.26" />
                <stop offset="65%" stopColor="#065F46" stopOpacity="0.08" />
                <stop offset="100%" stopColor="#022C22" stopOpacity="0" />
              </radialGradient>

              <pattern id="emeraldIslamicPattern" width="50" height="50" patternUnits="userSpaceOnUse">
                <g stroke="#011D15" strokeWidth="1.4" strokeOpacity="0.46">
                  <rect x="11" y="11" width="28" height="28" rx="1.5" />
                  <rect x="11" y="11" width="28" height="28" rx="1.5" transform="rotate(45 25 25)" />
                  <path d="M 0 25 L 11 25 M 39 25 L 50 25 M 25 0 L 25 11 M 25 39 L 25 50" />
                  <path d="M 0 0 L 11 11 M 50 0 L 39 11 M 0 50 L 11 39 M 50 50 L 39 39" />
                </g>
                <g stroke="#10B981" strokeWidth="0.9" strokeOpacity="0.16">
                  <rect x="11" y="11" width="28" height="28" rx="1.5" />
                  <rect x="11" y="11" width="28" height="28" rx="1.5" transform="rotate(45 25 25)" />
                  <path d="M 0 25 L 11 25 M 39 25 L 50 25 M 25 0 L 25 11 M 25 39 L 25 50" />
                  <path d="M 0 0 L 11 11 M 50 0 L 39 11 M 0 50 L 11 39 M 50 50 L 39 39" />
                </g>
              </pattern>

              <linearGradient id="gold3dMain" x1="12%" y1="6%" x2="88%" y2="94%">
                <stop offset="0%" stopColor="#FEF3C7" />
                <stop offset="28%" stopColor="#FBBF24" />
                <stop offset="56%" stopColor="#F59E0B" />
                <stop offset="82%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#FDE68A" />
              </linearGradient>

              <linearGradient id="gold3dCrescent" x1="18%" y1="12%" x2="88%" y2="88%">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="35%" stopColor="#FBBF24" />
                <stop offset="72%" stopColor="#D97706" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>

              <linearGradient id="gold3dPageTop" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FEF9C3" />
                <stop offset="45%" stopColor="#FCD34D" />
                <stop offset="100%" stopColor="#D97706" />
              </linearGradient>

              <linearGradient id="gold3dPageMid" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="55%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>

              <linearGradient id="goldStrokeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#FDE68A" />
              </linearGradient>

              <clipPath id="emeraldSquircleClip">
                <rect x="0" y="0" width="200" height="200" rx="48" />
              </clipPath>
            </defs>

            <g clipPath="url(#emeraldSquircleClip)">
              <rect x="0" y="0" width="200" height="200" fill="url(#emeraldSquircleGrad)" />
              <rect x="0" y="0" width="200" height="200" fill="url(#emeraldCrownGlow)" />
              <rect x="0" y="0" width="200" height="200" fill="url(#emeraldIslamicPattern)" opacity="0.92" />
              <rect
                x="1"
                y="1"
                width="198"
                height="198"
                rx="47"
                stroke="#011A12"
                strokeWidth="3"
                strokeOpacity="0.55"
              />
            </g>

            <rect
              x="4"
              y="4"
              width="192"
              height="192"
              rx="44"
              stroke="rgba(251, 191, 36, 0.42)"
              strokeWidth="1.35"
              strokeLinecap="round"
            />
            <g stroke="rgba(16, 185, 129, 0.44)" strokeWidth="1">
              <rect x="34" y="34" width="132" height="132" rx="8" />
              <rect x="34" y="34" width="132" height="132" rx="8" transform="rotate(45 100 100)" />
            </g>

            <g>
              <path
                d={upperShieldPath}
                className="splash-vector-path"
                style={{ '--path-len': '440px', '--draw-dur': '0.52s', '--draw-delay': '0s' } as React.CSSProperties}
                fill="url(#gold3dMain)"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={lowerShieldBandPath}
                className="splash-vector-path"
                style={{ '--path-len': '480px', '--draw-dur': '0.56s', '--draw-delay': '0.04s' } as React.CSSProperties}
                fill="url(#gold3dMain)"
                fillRule="evenodd"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.45"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 100 32.5 Q 127 51 153.5 54 L 153.5 87.5 M 100 32.5 Q 73 51 46.5 54 L 46.5 87.5"
                className="splash-stroke-path"
                style={{ '--path-len': '220px', '--draw-dur': '0.45s', '--draw-delay': '0.08s', '--target-opacity': '0.85' } as React.CSSProperties}
                stroke="#FEF9C3"
                strokeOpacity="0.85"
                strokeWidth="0.95"
                strokeLinecap="round"
              />
              <path
                d="M 51 122.5 C 56.5 148 75.5 163 100 171.2 C 124.5 163 143.5 148 149 122.5"
                className="splash-stroke-path"
                style={{ '--path-len': '220px', '--draw-dur': '0.45s', '--draw-delay': '0.1s', '--target-opacity': '0.72' } as React.CSSProperties}
                stroke="#92400E"
                strokeOpacity="0.72"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
            </g>

            <g>
              <path
                d={crescentPath}
                className="splash-vector-path"
                style={{ '--path-len': '180px', '--draw-dur': '0.48s', '--draw-delay': '0.05s' } as React.CSSProperties}
                fill="url(#gold3dCrescent)"
                stroke="#FEF08A"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>

            <g>
              <path
                d={coverWingPath}
                className="splash-vector-path"
                style={{ '--path-len': '380px', '--draw-dur': '0.5s', '--draw-delay': '0.06s' } as React.CSSProperties}
                fill="url(#gold3dPageMid)"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={leftMidLeafPath}
                className="splash-vector-path"
                style={{ '--path-len': '260px', '--draw-dur': '0.48s', '--draw-delay': '0.08s' } as React.CSSProperties}
                fill="url(#gold3dPageMid)"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={rightMidLeafPath}
                className="splash-vector-path"
                style={{ '--path-len': '260px', '--draw-dur': '0.48s', '--draw-delay': '0.08s' } as React.CSSProperties}
                fill="url(#gold3dPageMid)"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={leftTopLeafPath}
                className="splash-vector-path"
                style={{ '--path-len': '240px', '--draw-dur': '0.46s', '--draw-delay': '0.1s' } as React.CSSProperties}
                fill="url(#gold3dPageTop)"
                stroke="#FEF3C7"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={rightTopLeafPath}
                className="splash-vector-path"
                style={{ '--path-len': '240px', '--draw-dur': '0.46s', '--draw-delay': '0.1s' } as React.CSSProperties}
                fill="url(#gold3dPageTop)"
                stroke="#FEF3C7"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 52 89.2 C 67.5 92.2 83.5 99.5 97 116.8 M 148 89.2 C 132.5 92.2 116.5 99.5 103 116.8"
                className="splash-stroke-path"
                style={{ '--path-len': '140px', '--draw-dur': '0.42s', '--draw-delay': '0.12s', '--target-opacity': '0.92' } as React.CSSProperties}
                stroke="#FEF9C3"
                strokeOpacity="0.92"
                strokeWidth="0.95"
                strokeLinecap="round"
              />
            </g>
          </svg>

          {/* Fast metallic gold shimmer sweep */}
          <div className="splash-icon-sweep" aria-hidden="true" />
        </div>

        {/* Official Vocalized App Title — Immediate 0ms */}
        <h1
          className="text-[clamp(1.65rem,6vw,2.25rem)] font-bold tracking-tight mb-2.5"
          style={{ color: '#F8FAFC' }}
        >
          {t.appName}
        </h1>

        {/* Instant Verse Display — Zero Per-Frame React Re-renders */}
        <motion.div
          dir="rtl"
          lang="ar"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="mb-3 space-y-1.5 flex flex-col items-center bg-transparent"
        >
          <p
            className="font-amiri text-[clamp(1.12rem,4.4vw,1.48rem)] font-bold leading-relaxed bg-transparent"
            style={{
              color: '#FBBF24',
              textShadow:
                '0 0 18px rgba(251, 191, 36, 0.42), 0 2px 10px rgba(217, 119, 6, 0.45)',
            }}
          >
            {VERSE_TEXT}
          </p>

          <p
            className="font-amiri text-xs sm:text-sm font-semibold opacity-95 bg-transparent whitespace-nowrap"
            style={{
              color: '#FBBF24',
              textShadow: '0 0 12px rgba(251, 191, 36, 0.3)',
            }}
          >
            {VERSE_REF}
          </p>
        </motion.div>

        {language !== 'ar' && t.splashVerseMeaning && (
          <p
            className="text-xs sm:text-sm leading-relaxed px-4 opacity-85"
            style={{ color: '#CBD5E1' }}
          >
            {t.splashVerseMeaning}
          </p>
        )}
      </div>

      {/* Bottom Sleek Gold Progress Bar (0% -> 100% over 0.95s) */}
      <div className="relative z-10 w-full max-w-xs pb-2">
        <div
          className="w-full h-1.5 rounded-full overflow-hidden border"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.08)',
            borderColor: 'rgba(255, 255, 255, 0.22)',
            backdropFilter: 'blur(12px)',
          }}
        >
          <div
            className="h-full w-full rounded-full splash-progress-fill"
            style={{
              background: 'linear-gradient(90deg, #D97706 0%, #F59E0B 45%, #FDE047 100%)',
              boxShadow: '0 0 14px rgba(245, 158, 11, 0.65)',
            }}
          />
        </div>
      </div>
    </motion.div>
  );
});
SplashScreen.displayName = 'SplashScreen';
