import React, { memo, useEffect, useState } from 'react';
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

const segmentArabicGraphemes = (text: string): string[] => {
  const IntlAny = Intl as unknown as {
    Segmenter?: new (
      locale: string,
      options: { granularity: 'grapheme' }
    ) => { segment: (input: string) => Iterable<{ segment: string }> };
  };
  if (typeof Intl !== 'undefined' && typeof IntlAny.Segmenter === 'function') {
    const segmenter = new IntlAny.Segmenter('ar', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (item) => item.segment);
  }
  const clusters: string[] = [];
  const markRe = /^[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u200C\u200D]$/;
  for (const ch of Array.from(text)) {
    if (clusters.length > 0 && markRe.test(ch)) {
      clusters[clusters.length - 1] += ch;
    } else {
      clusters.push(ch);
    }
  }
  return clusters;
};

const ARABIC_DUAL_JOINING =
  /^[\u0626\u0628\u062A-\u062E\u0633-\u063A\u0641-\u0647\u0649\u064A\u066E\u066F\u0678-\u0687\u069A-\u06BF\u06C1-\u06C2\u06CC\u06CE]/;
const ARABIC_LETTER = /^[\u0621-\u064A\u0671-\u06D3]/;

const buildJoinedPrefix = (clusters: string[], count: number): string => {
  if (count <= 0) return '';
  if (count >= clusters.length) return clusters.join('');
  const slice = clusters.slice(0, count);
  const lastCluster = slice[slice.length - 1] ?? '';
  const nextCluster = clusters[count] ?? '';
  const shouldJoin =
    ARABIC_DUAL_JOINING.test(lastCluster) && ARABIC_LETTER.test(nextCluster);
  return shouldJoin ? `${slice.join('')}\u200D` : slice.join('');
};

const VERSE_CLUSTERS = segmentArabicGraphemes(VERSE_TEXT);
const REF_CLUSTERS = segmentArabicGraphemes(VERSE_REF);

export const SplashScreen: React.FC<SplashScreenProps> = memo(({ t, language, onComplete }) => {
  useBodyScrollLock(true);
  const [verseCount, setVerseCount] = useState(0);
  const [refCount, setRefCount] = useState(0);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setVerseCount(VERSE_CLUSTERS.length);
      setRefCount(REF_CLUSTERS.length);
    } else {
      const VERSE_START_MS = 100;
      const VERSE_STEP_MS = 56;
      const REF_START_MS = 1950;
      const REF_STEP_MS = 50;
      const startTs = performance.now();
      let rafId = 0;

      const tick = (nowTs: number) => {
        const elapsed = nowTs - startTs;
        const nextVerseCount =
          elapsed < VERSE_START_MS
            ? 0
            : Math.min(
                VERSE_CLUSTERS.length,
                Math.floor((elapsed - VERSE_START_MS) / VERSE_STEP_MS) + 1
              );

        const nextRefCount =
          elapsed < REF_START_MS
            ? 0
            : Math.min(
                REF_CLUSTERS.length,
                Math.floor((elapsed - REF_START_MS) / REF_STEP_MS) + 1
              );

        setVerseCount((prev) => (prev === nextVerseCount ? prev : nextVerseCount));
        setRefCount((prev) => (prev === nextRefCount ? prev : nextRefCount));

        if (
          nextVerseCount < VERSE_CLUSTERS.length ||
          nextRefCount < REF_CLUSTERS.length
        ) {
          rafId = window.requestAnimationFrame(tick);
        }
      };

      rafId = window.requestAnimationFrame(tick);
      const timer = window.setTimeout(() => {
        onComplete();
      }, 5000);

      return () => {
        window.cancelAnimationFrame(rafId);
        window.clearTimeout(timer);
      };
    }

    const timer = window.setTimeout(() => {
      onComplete();
    }, 5000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [onComplete]);

  const typedVerse =
    verseCount >= VERSE_CLUSTERS.length
      ? VERSE_TEXT
      : buildJoinedPrefix(VERSE_CLUSTERS, verseCount);
  const typedRef =
    refCount >= REF_CLUSTERS.length
      ? VERSE_REF
      : buildJoinedPrefix(REF_CLUSTERS, refCount);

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
      className="fixed inset-[-4px] w-[calc(100vw+8px)] h-[calc(100vh+8px)] z-[100] flex flex-col items-center justify-between px-5 text-center cursor-pointer select-none overflow-hidden m-0 p-0 will-change-transform transform-gpu splash-smooth-fade"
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

      {/* Obsidian + Emerald ambient central breathing halo */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 sm:w-[26rem] sm:h-[26rem] rounded-full blur-3xl splash-halo-breathe"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.34) 0%, rgba(6, 95, 70, 0.26) 42%, rgba(245, 158, 11, 0.16) 64%, transparent 78%)',
        }}
        aria-hidden="true"
      />

      {/* Center Exact Emerald & Gold Emblem + Vocalized Title + Shimmering Gold Verse */}
      <div className="relative z-10 flex flex-col items-center max-w-md w-full">
        <div
          className="relative w-48 h-48 sm:w-56 sm:h-56 mb-6 flex items-center justify-center rounded-[24%] overflow-hidden shadow-2xl splash-emblem-pulse"
          style={{
            background: 'linear-gradient(155deg, #065F46 0%, #044735 50%, #022C22 100%)',
          }}
        >
          {/* Complete Emerald & Sculpted Gold Emblem Visible from 0ms */}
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
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.26" />
                <stop offset="65%" stopColor="#065F46" stopOpacity="0.08" />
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

            {/* Outer Gold Rim & Islamic Geometric Lattice */}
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

            {/* Open Split 3D Gold Shield — Animated Vector Drawing */}
            <g filter="url(#goldEmbossShadow)">
              <path
                d={upperShieldPath}
                className="splash-vector-path"
                style={{ '--path-len': '440px', '--draw-dur': '2.2s', '--draw-delay': '0.05s' } as React.CSSProperties}
                fill="url(#gold3dMain)"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={lowerShieldBandPath}
                className="splash-vector-path"
                style={{ '--path-len': '480px', '--draw-dur': '2.2s', '--draw-delay': '0.15s' } as React.CSSProperties}
                fill="url(#gold3dMain)"
                fillRule="evenodd"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.45"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Crisp 3D Inner Bevel Rim Highlights on Shield */}
              <path
                d="M 100 32.5 Q 127 51 153.5 54 L 153.5 87.5 M 100 32.5 Q 73 51 46.5 54 L 46.5 87.5"
                className="splash-stroke-path"
                style={{ '--path-len': '220px', '--draw-dur': '1.8s', '--draw-delay': '0.35s', '--target-opacity': '0.85' } as React.CSSProperties}
                stroke="#FEF9C3"
                strokeOpacity="0.85"
                strokeWidth="0.95"
                strokeLinecap="round"
              />
              <path
                d="M 51 122.5 C 56.5 148 75.5 163 100 171.2 C 124.5 163 143.5 148 149 122.5"
                className="splash-stroke-path"
                style={{ '--path-len': '220px', '--draw-dur': '1.8s', '--draw-delay': '0.45s', '--target-opacity': '0.72' } as React.CSSProperties}
                stroke="#92400E"
                strokeOpacity="0.72"
                strokeWidth="1.15"
                strokeLinecap="round"
              />
            </g>

            {/* Sculpted Crescent Moon inside Shield Chamber — Animated Vector Drawing */}
            <g filter="url(#goldEmbossShadow)">
              <path
                d={crescentPath}
                className="splash-vector-path"
                style={{ '--path-len': '180px', '--draw-dur': '2.0s', '--draw-delay': '0.2s' } as React.CSSProperties}
                fill="url(#gold3dCrescent)"
                stroke="#FEF08A"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>

            {/* Protruding Open Mushaf — Animated Vector Drawing */}
            <g filter="url(#goldEmbossShadow)">
              <path
                d={coverWingPath}
                className="splash-vector-path"
                style={{ '--path-len': '380px', '--draw-dur': '2.1s', '--draw-delay': '0.25s' } as React.CSSProperties}
                fill="url(#gold3dPageMid)"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={leftMidLeafPath}
                className="splash-vector-path"
                style={{ '--path-len': '260px', '--draw-dur': '2.0s', '--draw-delay': '0.35s' } as React.CSSProperties}
                fill="url(#gold3dPageMid)"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={rightMidLeafPath}
                className="splash-vector-path"
                style={{ '--path-len': '260px', '--draw-dur': '2.0s', '--draw-delay': '0.35s' } as React.CSSProperties}
                fill="url(#gold3dPageMid)"
                stroke="url(#goldStrokeGrad)"
                strokeWidth="1.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={leftTopLeafPath}
                className="splash-vector-path"
                style={{ '--path-len': '240px', '--draw-dur': '1.9s', '--draw-delay': '0.45s' } as React.CSSProperties}
                fill="url(#gold3dPageTop)"
                stroke="#FEF3C7"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={rightTopLeafPath}
                className="splash-vector-path"
                style={{ '--path-len': '240px', '--draw-dur': '1.9s', '--draw-delay': '0.45s' } as React.CSSProperties}
                fill="url(#gold3dPageTop)"
                stroke="#FEF3C7"
                strokeWidth="1.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 52 89.2 C 67.5 92.2 83.5 99.5 97 116.8 M 148 89.2 C 132.5 92.2 116.5 99.5 103 116.8"
                className="splash-stroke-path"
                style={{ '--path-len': '140px', '--draw-dur': '1.6s', '--draw-delay': '0.55s', '--target-opacity': '0.92' } as React.CSSProperties}
                stroke="#FEF9C3"
                strokeOpacity="0.92"
                strokeWidth="0.95"
                strokeLinecap="round"
              />
            </g>
          </svg>

          {/* Metallic gold shimmer sweep gliding across bright emblem */}
          <div className="splash-icon-sweep" aria-hidden="true" />
        </div>

        {/* Official Vocalized App Title — Immediate 0ms */}
        <h1
          className="text-[clamp(1.65rem,6vw,2.25rem)] font-bold tracking-tight mb-2.5 will-change-transform"
          style={{ color: '#F8FAFC' }}
        >
          {t.appName}
        </h1>

        {/* Transparent Background — Grapheme-by-Grapheme Connected Arabic Reveal */}
        <div dir="rtl" lang="ar" className="mb-3 space-y-1.5 flex flex-col items-center bg-transparent">
          <div className="relative inline-block bg-transparent">
            <p
              aria-hidden="true"
              className="font-amiri text-[clamp(1.12rem,4.4vw,1.48rem)] font-bold leading-relaxed opacity-0 select-none pointer-events-none bg-transparent"
            >
              {VERSE_TEXT}
            </p>
            <p
              className="absolute inset-0 text-start font-amiri text-[clamp(1.12rem,4.4vw,1.48rem)] font-bold leading-relaxed bg-transparent"
              style={{
                color: '#FBBF24',
                textShadow:
                  '0 0 18px rgba(251, 191, 36, 0.42), 0 2px 10px rgba(217, 119, 6, 0.45)',
              }}
            >
              {typedVerse}
            </p>
          </div>

          <div className="relative inline-block bg-transparent whitespace-nowrap">
            <p
              aria-hidden="true"
              className="font-amiri text-xs sm:text-sm font-semibold opacity-0 select-none pointer-events-none bg-transparent whitespace-nowrap"
            >
              {VERSE_REF}
            </p>
            <p
              className="absolute inset-0 text-start font-amiri text-xs sm:text-sm font-semibold opacity-95 bg-transparent whitespace-nowrap"
              style={{
                color: '#FBBF24',
                textShadow: '0 0 12px rgba(251, 191, 36, 0.3)',
              }}
            >
              {typedRef}
            </p>
          </div>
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

      {/* Bottom Sleek Gold Progress Bar (0% -> 100% over 5.5s without React re-renders) */}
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
