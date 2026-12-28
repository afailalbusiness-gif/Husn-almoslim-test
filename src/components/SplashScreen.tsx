import React, { memo, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import type { LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';

interface SplashScreenProps {
  t: Translations;
  language: LanguageCode;
  onComplete: () => void;
}

const VERSE_TEXT = '{ أَلَا بِذِكْرِ اِ۬للَّهِ تَطْمَئِنُّ اُ۬لْقُلُوبُۖ }';
const VERSE_REF = '[سُورَةُ الرَّعْدِ: ٢٩]';
const SPLASH_DURATION_MS = 550;

export const SplashScreen: React.FC<SplashScreenProps> = memo(({ t, language, onComplete }) => {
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
      prefersReducedMotion ? 100 : SPLASH_DURATION_MS
    );

    return () => {
      window.clearTimeout(timer);
    };
  }, [onComplete]);

  return (
    <motion.div
      key="hisn-splash-screen"
      initial={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: { duration: 0.16, ease: [0.22, 1, 0.36, 1] },
      }}
      onPointerDown={dismissNow}
      onClick={dismissNow}
      onTouchStart={dismissNow}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-between px-5 text-center cursor-pointer select-none overflow-hidden m-0 p-0"
      style={{
        paddingTop: 'calc(2.25rem + env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(2.25rem + env(safe-area-inset-bottom, 0px))',
        backgroundColor: '#0b0f13',
        backgroundImage:
          'radial-gradient(ellipse 88% 62% at 50% 34%, rgba(6, 95, 70, 0.36) 0%, rgba(4, 71, 53, 0.18) 44%, #0b0f13 100%)',
      }}
      role="dialog"
      aria-label={t.appName}
    >
      {/* Top spacer for balanced vertical centering */}
      <div className="h-4 shrink-0" aria-hidden="true" />

      {/* GPU-composited radial ambient glow (no expensive CSS filter blur) */}
      <div
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[26rem] h-[26rem] sm:w-[32rem] sm:h-[32rem] rounded-full splash-halo-breathe"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.24) 0%, rgba(6, 95, 70, 0.14) 36%, rgba(245, 158, 11, 0.08) 58%, transparent 74%)',
        }}
        aria-hidden="true"
      />

      {/* Center Card — Pre-composited translucent surface with zero stacked backdrop-blur */}
      <div
        className="relative z-10 flex flex-col items-center max-w-md w-full px-6 py-6 sm:py-7 rounded-[32px] border overflow-hidden"
        style={{
          background:
            'linear-gradient(155deg, rgba(255, 255, 255, 0.09) 0%, rgba(6, 95, 70, 0.22) 42%, rgba(11, 15, 19, 0.72) 100%)',
          borderColor: 'rgba(255, 255, 255, 0.18)',
          boxShadow:
            '0 24px 52px -18px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.22)',
        }}
      >
        <div
          className="relative w-36 h-36 sm:w-44 sm:h-44 mb-5 flex items-center justify-center rounded-[24%] overflow-hidden splash-emblem-pulse"
          style={{
            background: 'linear-gradient(155deg, #065F46 0%, #044735 52%, #022C22 100%)',
            boxShadow:
              '0 16px 36px -10px rgba(0, 0, 0, 0.58), 0 0 22px rgba(16, 185, 129, 0.28), inset 0 1px 1px rgba(255, 255, 255, 0.3)',
          }}
        >
          <img
            src="/pwa-192x192.png"
            alt={t.appName}
            width={176}
            height={176}
            decoding="sync"
            fetchPriority="high"
            draggable={false}
            className="w-full h-full object-cover block"
          />
          <div className="splash-icon-sweep" aria-hidden="true" />
        </div>

        {/* Official Vocalized App Title — Immediate 0ms */}
        <h1
          className="text-[clamp(1.65rem,6vw,2.25rem)] font-bold tracking-tight mb-2.5"
          style={{ color: '#F8FAFC' }}
        >
          {t.appName}
        </h1>

        <div dir="rtl" lang="ar" className="mb-3 space-y-1.5 flex flex-col items-center bg-transparent">
          <p
            className="font-amiri text-[clamp(1.12rem,4.4vw,1.48rem)] font-bold leading-relaxed bg-transparent"
            style={{
              color: '#FBBF24',
              textShadow: '0 2px 12px rgba(217, 119, 6, 0.42)',
            }}
          >
            {VERSE_TEXT}
          </p>

          <p
            className="font-amiri text-xs sm:text-sm font-semibold opacity-95 bg-transparent whitespace-nowrap"
            style={{ color: '#FBBF24' }}
          >
            {VERSE_REF}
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

      {/* Bottom Gold Progress Bar synced cleanly to SPLASH_DURATION_MS */}
      <div className="relative z-10 w-full max-w-xs pb-2">
        <div
          className="w-full h-1.5 rounded-full overflow-hidden border"
          style={{
            backgroundColor: 'rgba(255, 255, 255, 0.08)',
            borderColor: 'rgba(255, 255, 255, 0.2)',
          }}
        >
          <div
            className="h-full w-full rounded-full splash-progress-fill"
            style={{
              background: 'linear-gradient(90deg, #D97706 0%, #F59E0B 45%, #FDE047 100%)',
            }}
          />
        </div>
      </div>
    </motion.div>
  );
});
SplashScreen.displayName = 'SplashScreen';
