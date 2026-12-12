import React, { memo, useEffect } from 'react';
import { motion } from 'motion/react';
import type { LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';

interface SplashScreenProps {
  t: Translations;
  language: LanguageCode;
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = memo(({ t, language, onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 4000);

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
      initial={{ opacity: 1, y: 0 }}
      exit={{
        opacity: 0,
        transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
      }}
      onClick={onComplete}
      onTouchStart={onComplete}
      className="fixed inset-0 w-screen h-screen z-[100] flex flex-col items-center justify-between px-5 text-center cursor-pointer select-none overflow-hidden m-0 p-0 will-change-transform transform-gpu"
      style={{
        paddingTop: 'calc(2.25rem + env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(2.25rem + env(safe-area-inset-bottom, 0px))',
        backgroundColor: '#0B0F13',
        backgroundImage:
          'radial-gradient(circle at 50% 42%, rgba(6, 95, 70, 0.38) 0%, rgba(2, 44, 34, 0.24) 38%, rgba(11, 15, 19, 0) 74%)',
      }}
      role="dialog"
      aria-label={t.appName}
    >
      {/* Top spacer for balanced vertical centering */}
      <div className="h-4 shrink-0" aria-hidden="true" />

      {/* Obsidian + Emerald ambient central glow */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 sm:w-[26rem] sm:h-[26rem] rounded-full blur-3xl opacity-65"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.28) 0%, rgba(6, 95, 70, 0.24) 42%, rgba(245, 158, 11, 0.12) 64%, transparent 78%)',
        }}
        aria-hidden="true"
      />

      {/* Center Exact Emerald & Gold Emblem + Vocalized Title + Shimmering Gold Verse */}
      <div className="relative z-10 flex flex-col items-center max-w-md w-full">
        <div
          className="relative w-48 h-48 sm:w-56 sm:h-56 mb-6 flex items-center justify-center rounded-[24%] overflow-hidden shadow-2xl"
          style={{
            background: 'linear-gradient(155deg, #065F46 0%, #044735 50%, #022C22 100%)',
            boxShadow:
              '0 28px 64px -12px rgba(0, 0, 0, 0.78), 0 0 48px -6px rgba(16, 185, 129, 0.32), 0 0 28px -8px rgba(245, 158, 11, 0.28)',
          }}
        >
          {/* 3-Second Live Vector Drawing & Gold Sculpting Choreography */}
          <svg
            viewBox="0 0 200 200"
            className="w-full h-full block"
            fill="none"
            aria-hidden="true"
          >
            <defs>
              {/* Royal Emerald Squircle Surface Gradient (#065F46 -> #022C22) */}
              <linearGradient id="emeraldSquircleGrad" x1="15%" y1="0%" x2="85%" y2="100%">
                <stop offset="0%" stopColor="#065F46" />
                <stop offset="52%" stopColor="#044735" />
                <stop offset="100%" stopColor="#022C22" />
              </linearGradient>

              {/* Soft Top Specular Highlight on Emerald Tile */}
              <radialGradient id="emeraldCrownGlow" cx="50%" cy="28%" r="62%">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.22" />
                <stop offset="65%" stopColor="#065F46" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#022C22" stopOpacity="0" />
              </radialGradient>

              {/* Tiled Islamic Octagram Geometric Background Pattern */}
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

              {/* Sculpted 3D Brushed Gold Gradients */}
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

              <filter id="goldEmbossShadow" x="-16%" y="-16%" width="132%" height="132%">
                <feDropShadow dx="0" dy="2.5" stdDeviation="2.6" floodColor="#011A12" floodOpacity="0.68" />
              </filter>
            </defs>

            {/* Immediate 0ms Royal Emerald Canvas & Subtle Engraved Pattern */}
            <g clipPath="url(#emeraldSquircleClip)">
              <rect x="0" y="0" width="200" height="200" fill="url(#emeraldSquircleGrad)" />
              <rect x="0" y="0" width="200" height="200" fill="url(#emeraldCrownGlow)" />
              <rect x="0" y="0" width="200" height="200" fill="url(#emeraldIslamicPattern)" opacity="0.92" />

              {/* Inner Vignette Depth */}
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

            {/* Step 1 (0.00s - 0.85s): Outer Frame & Progressive Islamic Geometric Lattice Trace */}
            <rect
              x="4"
              y="4"
              width="192"
              height="192"
              rx="44"
              stroke="rgba(251, 191, 36, 0.35)"
              strokeWidth="1.35"
              strokeLinecap="round"
              className="splash-stroke-draw"
              style={{ '--stroke-len': '740', '--draw-dur': '0.68s', '--draw-delay': '0s' } as React.CSSProperties}
            />
            <g stroke="rgba(16, 185, 129, 0.42)" strokeWidth="1">
              <rect
                x="34"
                y="34"
                width="132"
                height="132"
                rx="8"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '530', '--draw-dur': '0.72s', '--draw-delay': '0.18s' } as React.CSSProperties}
              />
              <rect
                x="34"
                y="34"
                width="132"
                height="132"
                rx="8"
                transform="rotate(45 100 100)"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '530', '--draw-dur': '0.72s', '--draw-delay': '0.3s' } as React.CSSProperties}
              />
            </g>

            {/* Step 2 (0.55s - 1.55s): Open Split 3D Gold Shield (Upper Crest + Mid-Side Openings + Lower U-Cradle Base) */}
            <g filter="url(#goldEmbossShadow)">
              {/* Sculpted Metallic Gold Fills (Reveal smoothly 1.85s -> 2.75s) */}
              <path
                d={upperShieldPath}
                fill="url(#gold3dMain)"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.65s', '--fill-delay': '1.85s', '--fill-opacity': '1' } as React.CSSProperties}
              />
              <path
                d={lowerShieldBandPath}
                fill="url(#gold3dMain)"
                fillRule="evenodd"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.65s', '--fill-delay': '1.95s', '--fill-opacity': '1' } as React.CSSProperties}
              />

              {/* Progressive Outline Stroke Drawing */}
              <path
                d={upperShieldPath}
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '340', '--draw-dur': '0.82s', '--draw-delay': '0.55s' } as React.CSSProperties}
              />
              <path
                d={lowerShieldBandPath}
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '520', '--draw-dur': '0.88s', '--draw-delay': '0.72s' } as React.CSSProperties}
              />

              {/* Crisp 3D Inner Bevel Rim Highlights on Shield */}
              <path
                d="M 100 32.5 Q 127 51 153.5 54 L 153.5 87.5 M 100 32.5 Q 73 51 46.5 54 L 46.5 87.5"
                stroke="#FEF9C3"
                strokeOpacity="0.82"
                strokeWidth="0.95"
                strokeLinecap="round"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.45s', '--fill-delay': '2.35s', '--fill-opacity': '1' } as React.CSSProperties}
              />
              <path
                d="M 51 122.5 C 56.5 148 75.5 163 100 171.2 C 124.5 163 143.5 148 149 122.5"
                stroke="#92400E"
                strokeOpacity="0.72"
                strokeWidth="1.15"
                strokeLinecap="round"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.45s', '--fill-delay': '2.35s', '--fill-opacity': '1' } as React.CSSProperties}
              />
            </g>

            {/* Step 3 (1.20s - 2.15s): Sculpted Crescent Moon inside Shield Chamber */}
            <g filter="url(#goldEmbossShadow)">
              <path
                d={crescentPath}
                fill="url(#gold3dCrescent)"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.6s', '--fill-delay': '2.1s', '--fill-opacity': '1' } as React.CSSProperties}
              />
              <path
                d={crescentPath}
                stroke="#FEF08A"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '185', '--draw-dur': '0.75s', '--draw-delay': '1.2s' } as React.CSSProperties}
              />
            </g>

            {/* Step 4 (1.42s - 2.95s): Protruding Open Mushaf (3 Arched Gold Wings Extending Past Both Shield Sides) */}
            <g filter="url(#goldEmbossShadow)">
              {/* Bottom Protruding Cover & Spine Wing */}
              <path
                d={coverWingPath}
                fill="url(#gold3dPageMid)"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.6s', '--fill-delay': '2.22s', '--fill-opacity': '1' } as React.CSSProperties}
              />
              <path
                d={coverWingPath}
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '420', '--draw-dur': '0.78s', '--draw-delay': '1.42s' } as React.CSSProperties}
              />

              {/* Middle Protruding Page Wings */}
              <path
                d={leftMidLeafPath}
                fill="url(#gold3dPageMid)"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.58s', '--fill-delay': '2.3s', '--fill-opacity': '1' } as React.CSSProperties}
              />
              <path
                d={rightMidLeafPath}
                fill="url(#gold3dPageMid)"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.58s', '--fill-delay': '2.3s', '--fill-opacity': '1' } as React.CSSProperties}
              />
              <path
                d={leftMidLeafPath}
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '195', '--draw-dur': '0.65s', '--draw-delay': '1.6s' } as React.CSSProperties}
              />
              <path
                d={rightMidLeafPath}
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '195', '--draw-dur': '0.65s', '--draw-delay': '1.6s' } as React.CSSProperties}
              />

              {/* Top Arched Open Mushaf Leaves */}
              <path
                d={leftTopLeafPath}
                fill="url(#gold3dPageTop)"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.55s', '--fill-delay': '2.4s', '--fill-opacity': '1' } as React.CSSProperties}
              />
              <path
                d={rightTopLeafPath}
                fill="url(#gold3dPageTop)"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.55s', '--fill-delay': '2.4s', '--fill-opacity': '1' } as React.CSSProperties}
              />
              <path
                d={leftTopLeafPath}
                stroke="#FEF3C7"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '160', '--draw-dur': '0.62s', '--draw-delay': '1.78s' } as React.CSSProperties}
              />
              <path
                d={rightTopLeafPath}
                stroke="#FEF3C7"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '160', '--draw-dur': '0.62s', '--draw-delay': '1.78s' } as React.CSSProperties}
              />

              {/* Specular Gold Highlight Edge along Upper Book Arch */}
              <path
                d="M 52 89.2 C 67.5 92.2 83.5 99.5 97 116.8 M 148 89.2 C 132.5 92.2 116.5 99.5 103 116.8"
                stroke="#FEF9C3"
                strokeOpacity="0.9"
                strokeWidth="0.95"
                strokeLinecap="round"
                className="splash-fill-reveal"
                style={{ '--fill-dur': '0.45s', '--fill-delay': '2.5s', '--fill-opacity': '1' } as React.CSSProperties}
              />
            </g>
          </svg>

          {/* Metallic gold shimmer sweep gliding across emblem near completion of 3s drawing */}
          <div
            className="splash-icon-sweep"
            aria-hidden="true"
          />
        </div>

        {/* Official Vocalized App Title — Immediate 0ms */}
        <h1
          className="text-[clamp(1.65rem,6vw,2.25rem)] font-bold tracking-tight mb-2.5 will-change-transform"
          style={{ color: '#F8FAFC' }}
        >
          {t.appName}
        </h1>

        {/* Shimmering Metallic Gold Quranic Verse — Immediate 0ms */}
        <div dir="rtl" lang="ar" className="mb-3 space-y-1.5">
          <p className="font-amiri text-[clamp(1.08rem,4.3vw,1.45rem)] font-bold leading-relaxed splash-gold-verse">
            {'{ أَلَا بِذِكْرِ اِ۬للَّهِ تَطْمَئِنُّ اُ۬لْقُلُوبُۖ }'}
          </p>
          <p
            className="font-amiri text-xs sm:text-sm font-semibold opacity-90"
            style={{ color: '#FBBF24' }}
          >
            [سُورَةُ الرَّعْدِ: ٢٩]
          </p>
        </div>

        {language !== 'ar' && t.splashVerseMeaning && (
          <p
            className="text-xs sm:text-sm leading-relaxed px-4 opacity-85"
            style={{ color: '#CBD5E1' }}
          >
            {t.splashVerseMeaning}
          </p>
        )}
      </div>

      {/* Bottom Sleek Gold Progress Bar (0% -> 100% over 4s without React re-renders) */}
      <div className="relative z-10 w-full max-w-xs pb-2">
        <div
          className="w-full h-1.5 rounded-full overflow-hidden border"
          style={{
            backgroundColor: 'rgba(6, 95, 70, 0.28)',
            borderColor: 'rgba(245, 158, 11, 0.22)',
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
