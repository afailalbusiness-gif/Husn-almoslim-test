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
    }, 1300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [onComplete]);

  return (
    <motion.div
      key="hisn-splash-screen"
      initial={{ opacity: 1, y: 0 }}
      exit={{
        opacity: 0,
        y: -14,
        transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] },
      }}
      onClick={onComplete}
      onTouchStart={onComplete}
      className="fixed inset-0 h-[100dvh] w-full max-w-[100vw] z-[100] flex flex-col items-center justify-between px-5 text-center cursor-pointer select-none overflow-hidden will-change-transform transform-gpu"
      style={{
        paddingTop: 'calc(2.25rem + env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(2.25rem + env(safe-area-inset-bottom, 0px))',
        backgroundColor: 'var(--bg-canvas)',
        backgroundImage:
          'radial-gradient(circle at 50% 42%, rgba(var(--accent-rgb), 0.24) 0%, rgba(var(--accent-gold-rgb), 0.12) 36%, transparent 72%)',
      }}
      role="dialog"
      aria-label={t.appName}
    >
      {/* Top spacer for balanced vertical centering */}
      <div className="h-4 shrink-0" aria-hidden="true" />

      {/* Ambient central luminous halo matching active theme */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 sm:w-96 sm:h-96 rounded-full blur-3xl opacity-55"
        style={{
          background:
            'radial-gradient(circle, rgba(var(--accent-rgb), 0.32) 0%, rgba(var(--accent-gold-rgb), 0.18) 46%, transparent 76%)',
        }}
        aria-hidden="true"
      />

      {/* Center Emblem + Title + Shimmering Metallic Gold Verse */}
      <div className="relative z-10 flex flex-col items-center max-w-md w-full">
        <motion.div
          initial={{ scale: 0.88, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-40 h-40 sm:w-48 sm:h-48 mb-6 flex items-center justify-center will-change-transform transform-gpu"
        >
          {/* Official Cropped App Icon with Animated Golden Frame & Passing Light Sweep */}
          <div
            className="relative w-full h-full rounded-[24%] overflow-hidden shadow-2xl"
            style={{
              boxShadow:
                '0 24px 60px -14px rgba(0, 0, 0, 0.65), 0 0 42px -6px rgba(217, 119, 6, 0.36)',
            }}
          >
            <img
              src="/icon.png"
              alt={t.appName}
              className="w-full h-full object-cover select-none pointer-events-none block"
              draggable={false}
            />

            {/* Animated Golden Border Contour Drawing */}
            <svg
              viewBox="0 0 120 120"
              className="absolute inset-0 w-full h-full pointer-events-none"
              fill="none"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="splashOfficialBorder" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FEF08A" stopOpacity="0.9" />
                  <stop offset="50%" stopColor="#D97706" stopOpacity="0.55" />
                  <stop offset="100%" stopColor="#FDE047" stopOpacity="0.85" />
                </linearGradient>
              </defs>
              <rect
                x="1.5"
                y="1.5"
                width="117"
                height="117"
                rx="28"
                stroke="url(#splashOfficialBorder)"
                strokeWidth="1.5"
                className="splash-stroke-draw"
                style={{ '--stroke-len': '440', '--draw-dur': '0.9s', '--draw-delay': '0.1s' } as React.CSSProperties}
              />
            </svg>

            {/* Luminous metallic sweep gliding across official icon */}
            <div
              className="splash-icon-sweep"
              style={{ animationDelay: '0.85s' }}
              aria-hidden="true"
            />
          </div>
        </motion.div>

        {/* Official Vocalized App Title */}
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="text-[clamp(1.65rem,6vw,2.25rem)] font-bold tracking-tight mb-2.5 will-change-transform"
          style={{ color: 'var(--text-primary)' }}
        >
          {t.appName}
        </motion.h1>

        {/* Shimmering Metallic Gold Quranic Verse */}
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.32, ease: [0.22, 1, 0.36, 1] }}
          dir="rtl"
          lang="ar"
          className="font-amiri text-[clamp(1.1rem,4.4vw,1.5rem)] font-bold leading-relaxed mb-3 splash-gold-verse"
        >
          ﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾
        </motion.p>

        {language !== 'ar' && t.splashVerseMeaning && (
          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 0.85, y: 0 }}
            transition={{ duration: 0.45, delay: 0.38, ease: [0.22, 1, 0.36, 1] }}
            className="text-xs sm:text-sm leading-relaxed px-4"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t.splashVerseMeaning}
          </motion.p>
        )}
      </div>

      {/* Bottom Sleek GPU Progress Bar (0% -> 100% over 2.5s without React state re-renders) */}
      <div className="relative z-10 w-full max-w-xs pb-2">
        <div
          className="w-full h-1.5 rounded-full overflow-hidden border"
          style={{
            backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <div
            className="h-full w-full rounded-full splash-progress-fill"
            style={{
              background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
              boxShadow: '0 0 12px rgba(var(--accent-gold-rgb), 0.55)',
            }}
          />
        </div>
      </div>
    </motion.div>
  );
});
SplashScreen.displayName = 'SplashScreen';
