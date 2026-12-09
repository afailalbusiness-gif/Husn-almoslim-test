import React, { useEffect } from 'react';
import { motion } from 'motion/react';
import type { LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';

interface SplashScreenProps {
  t: Translations;
  language: LanguageCode;
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ t, language, onComplete }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, 1600);
    return () => window.clearTimeout(timer);
  }, [onComplete]);

  return (
    <motion.div
      key="hisn-splash-screen"
      initial={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      exit={{
        opacity: 0,
        y: -24,
        filter: 'blur(12px)',
        transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
      }}
      onClick={onComplete}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 text-center cursor-pointer select-none overflow-hidden backdrop-blur-2xl"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        backgroundImage:
          'radial-gradient(circle at 50% 44%, rgba(var(--accent-rgb), 0.24) 0%, rgba(var(--accent-gold-rgb), 0.08) 32%, transparent 68%)',
      }}
      role="dialog"
      aria-label={t.appName}
    >
      {/* Ambient central luminous halo */}
      <motion.div
        initial={{ opacity: 0.35, scale: 0.85 }}
        animate={{ opacity: [0.4, 0.75, 0.45], scale: [0.95, 1.08, 0.98] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(var(--accent-rgb), 0.32) 0%, rgba(var(--accent-gold-rgb), 0.14) 45%, transparent 72%)',
        }}
        aria-hidden="true"
      />

      {/* Geometric Islamic 8-Pointed Star + Inner Crescent SVG Stroke Path Animation */}
      <div className="relative z-10 flex flex-col items-center max-w-md">
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative w-28 h-28 sm:w-32 sm:h-32 mb-6 flex items-center justify-center"
        >
          {/* Subtle glowing halo */}
          <div
            className="absolute -inset-3 rounded-3xl blur-2xl opacity-60 pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(var(--accent-rgb), 0.6) 0%, rgba(var(--accent-gold-rgb), 0.35) 60%, transparent 100%)',
            }}
            aria-hidden="true"
          />
          <img
            src="/pwa-512x512.png"
            alt={t.appName}
            className="relative w-full h-full rounded-3xl shadow-2xl object-cover border"
            style={{ borderColor: 'var(--border-luminous)' }}
          />
        </motion.div>

        {/* App Title & Quranic Verse + Translated Meaning */}
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          className="text-3xl sm:text-4xl font-bold tracking-tight mb-3"
          style={{ color: 'var(--text-primary)' }}
        >
          {t.appName}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.42, ease: [0.22, 1, 0.36, 1] }}
          dir="rtl"
          lang="ar"
          className="font-amiri text-lg sm:text-2xl leading-relaxed"
          style={{
            color: 'var(--accent-gold)',
            textShadow: '0 0 22px rgba(var(--accent-gold-rgb), 0.28)',
          }}
        >
          ﴿ أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ ﴾
        </motion.p>

        {language !== 'ar' && t.splashVerseMeaning && (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 0.85, y: 0 }}
            transition={{ duration: 0.55, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="text-xs sm:text-sm leading-relaxed mt-2"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t.splashVerseMeaning}
          </motion.p>
        )}
      </div>
    </motion.div>
  );
};
