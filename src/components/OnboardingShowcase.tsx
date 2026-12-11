import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  MailCheck,
  MoonStar,
  Move,
  RotateCcw,
  ShieldCheck,
  Sun,
  Wifi,
} from 'lucide-react';
import { isRtlLanguage, type LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';

interface OnboardingShowcaseProps {
  t: Translations;
  language: LanguageCode;
  onComplete: () => void;
}

const TOTAL_STEPS = 4;

const STEP1_HIGHLIGHT_ICONS = [BookOpen, MoonStar, Sun] as const;

const STEP2_MEANING: Record<Exclude<LanguageCode, 'ar'>, string> = {
  en: 'Glory and praise be to Allah.',
  fr: 'Gloire et louange à Allah.',
  es: 'Gloria y alabanza sean para Alá.',
  tr: 'Allah’ı hamd ile tesbih ederim.',
  ur: 'اللہ اپنی حمد کے ساتھ پاک ہے۔',
  id: 'Mahasuci Allah dan segala puji bagi-Nya.',
};

const STEP4_NEUTRAL_ROWS = [
  { rank: 1, letterAr: 'ح', letterLatin: 'Y', color: '#10B981', score: 1240, streak: 14 },
  { rank: 2, letterAr: '١', letterLatin: '1', color: '#F59E0B', score: 980, streak: 9 },
  { rank: 3, letterAr: '٢', letterLatin: '2', color: '#38BDF8', score: 760, streak: 6 },
] as const;

const RTL_HORIZONTAL_WAYPOINTS = [
  { cx: 356, cy: 36 },
  { cx: 252, cy: 36 },
  { cx: 148, cy: 36 },
  { cx: 44, cy: 36 },
] as const;

const LTR_HORIZONTAL_WAYPOINTS = [
  { cx: 44, cy: 36 },
  { cx: 148, cy: 36 },
  { cx: 252, cy: 36 },
  { cx: 356, cy: 36 },
] as const;

const RTL_HORIZONTAL_PATH =
  'M 356 36 C 322 14, 286 58, 252 36 C 218 14, 182 58, 148 36 C 114 14, 78 58, 44 36';
const LTR_HORIZONTAL_PATH =
  'M 44 36 C 78 14, 114 58, 148 36 C 182 14, 218 58, 252 36 C 286 14, 322 58, 356 36';

export const OnboardingShowcase: React.FC<OnboardingShowcaseProps> = ({
  t,
  language,
  onComplete,
}) => {
  const isRtl = isRtlLanguage(language);
  const [step, setStep] = useState(0);

  // Step 1 interactive orbit selection
  const [activeOrbitIdx, setActiveOrbitIdx] = useState(0);

  // Step 2 live dhikr card state
  const [demoDhikrCount, setDemoDhikrCount] = useState(0);
  const [lightningKey, setLightningKey] = useState(0);

  // Step 3 full-screen draggable floating tasbih orb state
  const fullScreenDragRef = useRef<HTMLDivElement | null>(null);
  const [orbCount, setOrbCount] = useState(0);
  const [tapRipples, setTapRipples] = useState<number[]>([]);
  const [orbInteracted, setOrbInteracted] = useState(false);
  const isDraggingOrbRef = useRef(false);

  const handleNext = useCallback(() => {
    if (step < TOTAL_STEPS - 1) {
      setStep((s) => s + 1);
    } else {
      onComplete();
    }
  }, [step, onComplete]);

  const handlePrev = useCallback(() => {
    setStep((s) => Math.max(0, s - 1));
  }, []);

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onComplete();
      } else if (e.key === 'ArrowRight') {
        if (isRtl) handlePrev();
        else handleNext();
      } else if (e.key === 'ArrowLeft') {
        if (isRtl) handleNext();
        else handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isRtl, handleNext, handlePrev, onComplete]);

  const handleStep2Tap = () => {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(demoDhikrCount + 1 === 3 ? [20, 35, 24] : 15);
    }
    setLightningKey((k) => k + 1);
    setDemoDhikrCount((c) => c + 1);
  };

  const handleOrbTap = () => {
    if (isDraggingOrbRef.current) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(14);
    }
    setOrbInteracted(true);
    const id = Date.now() + Math.random();
    setTapRipples((prev) => [...prev.slice(-3), id]);
    window.setTimeout(() => {
      setTapRipples((prev) => prev.filter((item) => item !== id));
    }, 900);
    setOrbCount((c) => c + 1);
  };

  const step1Highlights = [
    t.onboarding.step1ItemChapters,
    t.onboarding.step1ItemSunnah,
    t.onboarding.step1ItemSolar,
  ];

  const demoTarget = 3;
  const demoCompleted = demoDhikrCount >= demoTarget;
  const demoProgressPct = Math.min(100, Math.round((demoDhikrCount / demoTarget) * 100));

  const orbTarget = 33;
  const orbProgress =
    orbCount === 0
      ? 0
      : orbCount % orbTarget === 0
        ? 100
        : Math.round(((orbCount % orbTarget) / orbTarget) * 100);
  const orbRadius = 33;
  const orbCirc = 2 * Math.PI * orbRadius;
  const orbDashOffset = orbCirc - (orbProgress / 100) * orbCirc;

  const DirectionalStartIcon = isRtl ? ArrowLeft : ArrowRight;
  const DirectionalNextIcon = isRtl ? ArrowLeft : ArrowRight;
  const DirectionalPrevIcon = isRtl ? ArrowRight : ArrowLeft;

  const slideDir = isRtl ? -36 : 36;
  const horizontalPathD = isRtl ? RTL_HORIZONTAL_PATH : LTR_HORIZONTAL_PATH;
  const horizontalWaypoints = isRtl ? RTL_HORIZONTAL_WAYPOINTS : LTR_HORIZONTAL_WAYPOINTS;
  const pathProgress = [0.03, 0.34, 0.67, 1][step] ?? 1;

  return (
    <motion.div
      ref={fullScreenDragRef}
      key="hisn-onboarding-showcase"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{
        opacity: 0,
        transition: { duration: 0.28, ease: 'easeOut' },
      }}
      transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
      className="fixed inset-0 h-[100dvh] w-full max-w-[100vw] z-[95] flex flex-col justify-between overflow-hidden select-none"
      style={{
        paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
        backgroundColor: 'var(--bg-canvas)',
        backgroundImage:
          'radial-gradient(ellipse 85% 55% at 18% 8%, rgba(var(--accent-rgb), 0.18), transparent 68%), radial-gradient(ellipse 75% 50% at 85% 88%, rgba(var(--accent-gold-rgb), 0.14), transparent 70%)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={t.appName}
    >
      {/* Top Bar: Expanding Capsule Indicator (4 dots) + Skip Action */}
      <header className="relative z-20 w-full max-w-2xl mx-auto px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
        <div
          className="flex items-center gap-1.5"
          role="tablist"
          aria-label="Onboarding progress"
        >
          {Array.from({ length: TOTAL_STEPS }).map((_, idx) => {
            const active = idx === step;
            const passed = idx < step;
            return (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${idx + 1} / ${TOTAL_STEPS}`}
                onClick={() => setStep(idx)}
                className="min-h-[44px] px-1 flex items-center justify-center cursor-pointer focus-visible:outline-none"
              >
                <motion.span
                  animate={{
                    width: active ? 32 : 10,
                    opacity: active ? 1 : passed ? 0.78 : 0.35,
                  }}
                  transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                  className="h-2.5 rounded-full block"
                  style={{
                    background: active
                      ? 'linear-gradient(90deg, var(--accent), var(--accent-gold))'
                      : passed
                        ? 'var(--accent)'
                        : 'var(--text-muted)',
                    boxShadow: active
                      ? '0 0 14px rgba(var(--accent-gold-rgb), 0.55)'
                      : 'none',
                  }}
                />
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onComplete}
          className="min-h-[44px] px-4 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer shrink-0 hover:opacity-90 active:scale-95"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-secondary)',
          }}
        >
          {t.onboarding.skipBtn}
        </button>
      </header>

      {/* Horizontal Animated Golden Path of Light (RTL: Right -> Left, LTR: Left -> Right) */}
      <div className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 shrink-0">
        <svg
          viewBox="0 0 400 72"
          className="w-full h-14 sm:h-16 overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id="onboardingPathGradHoriz"
              x1={isRtl ? '100%' : '0%'}
              y1="0%"
              x2={isRtl ? '0%' : '100%'}
              y2="0%"
            >
              <stop offset="0%" stopColor="var(--accent)" />
              <stop offset="50%" stopColor="var(--accent-gold)" />
              <stop offset="100%" stopColor="#FEF08A" />
            </linearGradient>
            <filter id="onboardingPathBlurHoriz" x="-20%" y="-40%" width="140%" height="180%">
              <feGaussianBlur stdDeviation="5" />
            </filter>
          </defs>

          {/* Subtle Dashed Guide Track */}
          <path
            d={horizontalPathD}
            fill="none"
            stroke="rgba(var(--accent-rgb), 0.18)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="6 8"
          />

          {/* Soft Luminous Halo Flowing Horizontally */}
          <motion.path
            key={`halo-${isRtl ? 'rtl' : 'ltr'}`}
            d={horizontalPathD}
            fill="none"
            stroke="url(#onboardingPathGradHoriz)"
            strokeWidth="8"
            strokeLinecap="round"
            filter="url(#onboardingPathBlurHoriz)"
            opacity={0.55}
            initial={{ pathLength: 0.03 }}
            animate={{ pathLength: pathProgress }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Crisp Golden Light Thread */}
          <motion.path
            key={`thread-${isRtl ? 'rtl' : 'ltr'}`}
            d={horizontalPathD}
            fill="none"
            stroke="url(#onboardingPathGradHoriz)"
            strokeWidth="2.6"
            strokeLinecap="round"
            initial={{ pathLength: 0.03 }}
            animate={{ pathLength: pathProgress }}
            transition={{ duration: 0.72, ease: [0.22, 1, 0.36, 1] }}
          />

          {/* Interactive Station Milestone Nodes */}
          {horizontalWaypoints.map((pt, idx) => {
            const reached = idx <= step;
            const active = idx === step;
            return (
              <g
                key={idx}
                className="cursor-pointer"
                onClick={() => setStep(idx)}
              >
                {active && (
                  <motion.circle
                    cx={pt.cx}
                    cy={pt.cy}
                    r={13}
                    fill="none"
                    stroke="var(--accent-gold)"
                    strokeWidth="1.5"
                    initial={{ opacity: 0.75, scale: 0.7 }}
                    animate={{ opacity: [0.75, 0.12, 0.75], scale: [0.8, 1.35, 0.8] }}
                    transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
                    style={{ transformOrigin: `${pt.cx}px ${pt.cy}px` }}
                  />
                )}
                <motion.circle
                  cx={pt.cx}
                  cy={pt.cy}
                  r={active ? 6.5 : 4.5}
                  fill={reached ? 'var(--accent-gold)' : 'rgba(var(--accent-rgb), 0.3)'}
                  animate={{ scale: active ? 1.18 : 1 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 24 }}
                  style={{ transformOrigin: `${pt.cx}px ${pt.cy}px` }}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Center Interactive Stage */}
      <main className="relative z-10 flex-1 min-h-0 w-full max-w-2xl mx-auto px-4 sm:px-6 overflow-y-auto overscroll-contain flex flex-col items-center justify-center py-2">
        <AnimatePresence mode="wait">
          <motion.section
            key={step}
            initial={{ opacity: 0, x: slideDir, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -slideDir, scale: 0.98 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="w-full flex flex-col items-center text-center gap-4 sm:gap-5 will-change-transform"
          >
            {/* STEP 1: 3D Glowing Emblem + Orbiting Rings + 3 Core Offline Features */}
            {step === 0 && (
              <>
                <div className="relative w-52 h-52 sm:w-60 sm:h-60 flex items-center justify-center">
                  {/* Ambient radial aura */}
                  <div
                    className="absolute inset-4 rounded-full blur-2xl opacity-60 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(var(--accent-rgb), 0.36), rgba(var(--accent-gold-rgb), 0.16), transparent 72%)',
                    }}
                    aria-hidden="true"
                  />

                  {/* Outer Orbiting Ring */}
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 18, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-1 rounded-full border border-dashed pointer-events-none"
                    style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.4)' }}
                    aria-hidden="true"
                  >
                    <span
                      className="absolute -top-2 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full shadow-lg"
                      style={{
                        backgroundColor: 'var(--accent-gold)',
                        boxShadow: '0 0 14px rgba(var(--accent-gold-rgb), 0.9)',
                      }}
                    />
                    <span
                      className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full"
                      style={{
                        backgroundColor: 'var(--accent)',
                        boxShadow: '0 0 12px rgba(var(--accent-rgb), 0.85)',
                      }}
                    />
                  </motion.div>

                  {/* Inner Counter-Rotating Ring */}
                  <motion.div
                    animate={{ rotate: -360 }}
                    transition={{ duration: 13, repeat: Infinity, ease: 'linear' }}
                    className="absolute inset-7 rounded-full border pointer-events-none"
                    style={{ borderColor: 'rgba(var(--accent-rgb), 0.38)' }}
                    aria-hidden="true"
                  >
                    <span
                      className="absolute top-1/2 -right-1.5 -translate-y-1/2 w-3 h-3 rounded-full"
                      style={{
                        backgroundColor: 'var(--accent)',
                        boxShadow: '0 0 12px rgba(var(--accent-rgb), 0.9)',
                      }}
                    />
                  </motion.div>

                  {/* 3D Floating Emblem Core */}
                  <motion.div
                    animate={{
                      rotateY: [-7, 7, -7],
                      rotateX: [5, -5, 5],
                      y: [-4, 4, -4],
                    }}
                    transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
                    whileTap={{ scale: 0.94 }}
                    onClick={() => setActiveOrbitIdx((i) => (i + 1) % 3)}
                    className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-[26%] p-1.5 cursor-pointer"
                    style={{
                      transformStyle: 'preserve-3d',
                      perspective: 900,
                      background:
                        'linear-gradient(135deg, rgba(var(--accent-gold-rgb), 0.72), rgba(var(--accent-rgb), 0.55))',
                      boxShadow:
                        '0 22px 44px -10px rgba(0, 0, 0, 0.72), 0 0 34px -4px rgba(var(--accent-rgb), 0.5)',
                    }}
                  >
                    <img
                      src="/icon.png"
                      alt={t.appName}
                      className="w-full h-full rounded-[22%] object-cover block"
                      draggable={false}
                    />
                  </motion.div>
                </div>

                {/* Title & Subtitle */}
                <div className="space-y-1.5 max-w-lg px-2">
                  <h2
                    className="text-[clamp(1.25rem,4.6vw,1.7rem)] font-bold leading-snug text-balance"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {t.onboarding.step1Title}
                  </h2>
                  <p
                    className="text-xs sm:text-sm leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.onboarding.step1Subtitle}
                  </p>
                </div>

                {/* 3 Interactive Orbit Feature Selectors */}
                <div className="w-full max-w-lg grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {step1Highlights.map((label, idx) => {
                    const Icon = STEP1_HIGHLIGHT_ICONS[idx];
                    const active = activeOrbitIdx === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActiveOrbitIdx(idx)}
                        className="min-h-[48px] px-3 py-2.5 rounded-2xl border flex items-center sm:flex-col sm:justify-center gap-2.5 sm:gap-1.5 text-start sm:text-center transition-all cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'rgba(var(--accent-rgb), 0.16)'
                            : 'var(--bg-surface)',
                          borderColor: active
                            ? 'var(--accent-gold)'
                            : 'var(--border-subtle)',
                          color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                          boxShadow: active
                            ? '0 0 18px -4px rgba(var(--accent-gold-rgb), 0.35)'
                            : 'none',
                        }}
                      >
                        <Icon
                          className="w-4 h-4 shrink-0"
                          style={{
                            color: active ? 'var(--accent-gold)' : 'var(--accent)',
                          }}
                        />
                        <span className="text-xs font-semibold leading-snug break-words">
                          {label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {/* STEP 2: Live Interactive Breathing Dhikr Card + Lightning Border + Shake */}
            {step === 1 && (
              <>
                <div className="space-y-1.5 max-w-lg px-2">
                  <h2
                    className="text-[clamp(1.25rem,4.6vw,1.7rem)] font-bold leading-snug text-balance"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {t.onboarding.step2Title}
                  </h2>
                  <p
                    className="text-xs sm:text-sm leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.onboarding.step2Subtitle}
                  </p>
                </div>

                <motion.div
                  key={`step2-shake-${lightningKey}`}
                  animate={
                    lightningKey > 0
                      ? {
                          x: [0, -4, 4, -2.5, 2.5, 0],
                          scale: [1, 0.985, 1.02, 1],
                        }
                      : { scale: 1 }
                  }
                  transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                  className={`relative w-full max-w-md rounded-3xl p-4 sm:p-5 glass-strong border text-center space-y-4 overflow-hidden ${
                    lightningKey > 0 ? 'dhikr-lightning-card' : ''
                  }`}
                  style={{
                    borderColor: demoCompleted
                      ? 'var(--accent-gold)'
                      : 'var(--border-luminous)',
                  }}
                >
                  {lightningKey > 0 && (
                    <span
                      key={`beam-${lightningKey}`}
                      className="dhikr-lightning-beam"
                      aria-hidden="true"
                    />
                  )}

                  <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold" style={{ color: 'var(--accent)' }}>
                      {t.onboarding.step2DemoLabel}
                    </span>
                    <span
                      className="font-bold tabular-nums"
                      dir="ltr"
                      style={{
                        color: demoCompleted ? 'var(--accent-gold)' : 'var(--text-secondary)',
                      }}
                    >
                      {demoDhikrCount} / {demoTarget}
                    </span>
                  </div>

                  <div className="relative z-10 space-y-1.5 py-1">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-amiri text-[clamp(1.35rem,5vw,1.75rem)] font-bold leading-relaxed"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      سُبْحَانَ اللَّهِ وَبِحَمْدِهِ
                    </p>
                    {language !== 'ar' && (
                      <p
                        className="text-xs leading-relaxed"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {STEP2_MEANING[language]}
                      </p>
                    )}
                  </div>

                  <div
                    className="relative z-10 w-full h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'rgba(var(--accent-rgb), 0.16)' }}
                  >
                    <motion.div
                      className="h-full rounded-full"
                      animate={{ width: `${demoProgressPct}%` }}
                      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                      style={{
                        background:
                          'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                      }}
                    />
                  </div>

                  <div className="relative z-10 flex items-center justify-center gap-2.5 pt-1">
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={handleStep2Tap}
                      className="min-h-[46px] flex-1 max-w-[230px] px-5 py-2.5 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                      style={{
                        background: demoCompleted
                          ? 'linear-gradient(135deg, var(--accent-gold), var(--accent))'
                          : 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                        color: 'var(--accent-contrast)',
                        boxShadow: '0 10px 24px -6px rgba(var(--accent-rgb), 0.52)',
                      }}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{t.onboarding.step2TapBtn}</span>
                    </motion.button>

                    {demoDhikrCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setDemoDhikrCount(0)}
                        className="min-h-[46px] min-w-[46px] rounded-2xl border flex items-center justify-center cursor-pointer transition-colors"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                        aria-label={t.floatingTasbihReset}
                      >
                        <RotateCcw className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <AnimatePresence>
                    {demoCompleted && (
                      <motion.p
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="relative z-10 text-xs font-semibold pt-0.5"
                        style={{ color: 'var(--accent-gold)' }}
                      >
                        {t.onboarding.step2CompletedHint}
                      </motion.p>
                    )}
                  </AnimatePresence>
                </motion.div>
              </>
            )}

            {/* STEP 3: Descriptive Center Guide while Real Floating Tasbih Orb Roams Full-Screen */}
            {step === 2 && (
              <>
                <div className="space-y-1.5 max-w-lg px-2">
                  <h2
                    className="text-[clamp(1.25rem,4.6vw,1.7rem)] font-bold leading-snug text-balance"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {t.onboarding.step3Title}
                  </h2>
                  <p
                    className="text-xs sm:text-sm leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.onboarding.step3Subtitle}
                  </p>
                </div>

                {/* Calm Landing Target Guide (Orb itself floats above in full-screen layer) */}
                <div
                  className="relative w-full max-w-md h-48 sm:h-52 rounded-3xl glass-card border flex flex-col items-center justify-center"
                  style={{ borderColor: 'rgba(245, 158, 11, 0.34)' }}
                >
                  <div
                    className="pointer-events-none w-36 h-36 rounded-full border border-dashed opacity-35"
                    style={{ borderColor: '#F59E0B' }}
                    aria-hidden="true"
                  />
                  <div
                    className="pointer-events-none absolute w-24 h-24 rounded-full border opacity-25"
                    style={{ borderColor: '#FBBF24' }}
                    aria-hidden="true"
                  />

                  <div
                    className="pointer-events-none absolute bottom-3 inset-x-3 flex items-center justify-center gap-1.5 text-[11px] font-medium transition-opacity"
                    style={{
                      color: orbInteracted ? '#FBBF24' : 'var(--text-secondary)',
                    }}
                  >
                    <Move className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.onboarding.step3InteractiveHint}</span>
                  </div>
                </div>
              </>
            )}

            {/* STEP 4: Privacy-First Email Leaderboard Preview (Neutral Descriptive Labels) */}
            {step === 3 && (
              <>
                <div className="space-y-1.5 max-w-lg px-2">
                  <h2
                    className="text-[clamp(1.25rem,4.6vw,1.7rem)] font-bold leading-snug text-balance"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {t.onboarding.step4Title}
                  </h2>
                  <p
                    className="text-xs sm:text-sm leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.onboarding.step4Subtitle}
                  </p>
                </div>

                <div
                  className="w-full max-w-md rounded-3xl p-4 glass-strong border space-y-3"
                  style={{ borderColor: 'var(--border-luminous)' }}
                >
                  {/* Online-Only Feature Badge */}
                  <div
                    className="flex items-center justify-center gap-2 px-3 py-2 rounded-2xl border text-[11px] sm:text-xs font-bold text-center leading-relaxed"
                    style={{
                      backgroundColor: 'rgba(56, 189, 248, 0.12)',
                      borderColor: 'rgba(56, 189, 248, 0.38)',
                      color: '#38BDF8',
                    }}
                  >
                    <Wifi className="w-3.5 h-3.5 shrink-0" />
                    <span>{t.onboarding.step4OnlineNote}</span>
                  </div>

                  {/* Unboxed Privacy Strip */}
                  <div
                    className="flex items-center justify-center gap-2 text-xs font-semibold pb-2 border-b"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--accent)',
                    }}
                  >
                    <MailCheck className="w-4 h-4 shrink-0" />
                    <span>{t.onboarding.step4PrivacyNote}</span>
                    <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                  </div>

                  {/* Neutral Descriptive Leaderboard Preview Rows */}
                  <div className="space-y-2">
                    {STEP4_NEUTRAL_ROWS.map((row, idx) => {
                      const displayName =
                        idx === 0
                          ? t.onboarding.step4Row1Name
                          : idx === 1
                            ? t.onboarding.step4Row2Name
                            : t.onboarding.step4Row3Name;
                      const letter =
                        language === 'ar' || language === 'ur' ? row.letterAr : row.letterLatin;
                      return (
                        <motion.div
                          key={row.rank}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: 0.08 + idx * 0.07, duration: 0.28 }}
                          className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-2xl border"
                          style={{
                            backgroundColor:
                              idx === 0 ? 'rgba(var(--accent-rgb), 0.1)' : 'var(--bg-surface)',
                            borderColor:
                              idx === 0 ? 'var(--border-luminous)' : 'var(--border-subtle)',
                          }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="w-6 text-xs font-extrabold tabular-nums text-center shrink-0"
                              dir="ltr"
                              style={{
                                color: idx === 0 ? 'var(--accent-gold)' : 'var(--text-muted)',
                              }}
                            >
                              #{row.rank}
                            </span>
                            <span
                              className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold text-white shrink-0 shadow"
                              style={{ backgroundColor: row.color }}
                              aria-hidden="true"
                            >
                              {letter}
                            </span>
                            <div className="min-w-0 text-start">
                              <div
                                className="text-xs sm:text-sm font-bold truncate"
                                style={{ color: 'var(--text-primary)' }}
                              >
                                {displayName}
                              </div>
                              <div
                                className="text-[11px] tabular-nums"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {row.streak} {t.onboarding.step4StreakLabel}
                              </div>
                            </div>
                          </div>

                          <div
                            className="text-xs sm:text-sm font-extrabold tabular-nums shrink-0"
                            dir="ltr"
                            style={{ color: 'var(--accent-gold)' }}
                          >
                            {row.score.toLocaleString()}
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </motion.section>
        </AnimatePresence>
      </main>

      {/* Free Full-Screen Floating Tasbih Orb Layer for Step 3 */}
      {step === 2 && (
        <div className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center">
          <motion.div
            drag
            dragConstraints={fullScreenDragRef}
            dragElastic={0.14}
            dragMomentum={false}
            onDragStart={() => {
              isDraggingOrbRef.current = true;
              setOrbInteracted(true);
            }}
            onDragEnd={() => {
              window.setTimeout(() => {
                isDraggingOrbRef.current = false;
              }, 80);
            }}
            onTap={handleOrbTap}
            whileDrag={{ scale: 1.09, cursor: 'grabbing' }}
            whileTap={{ scale: 0.92 }}
            className="pointer-events-auto relative mt-14 w-[84px] h-[84px] rounded-full flex items-center justify-center cursor-grab touch-none select-none shadow-2xl"
            style={{
              background:
                'radial-gradient(circle at 30% 26%, rgba(245, 158, 11, 0.3), rgba(11, 15, 19, 0.96) 72%)',
              boxShadow:
                '0 18px 40px -8px rgba(0, 0, 0, 0.8), 0 0 28px -4px rgba(245, 158, 11, 0.55)',
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleOrbTap();
              }
            }}
            aria-label={`${t.floatingTasbihTitle}: ${orbCount}`}
          >
            {/* Multi-Ring Outer Expanding Golden Ripples radiating outside the orb */}
            {tapRipples.map((id) => (
              <React.Fragment key={id}>
                <span className="tasbih-outer-ripple-1" aria-hidden="true" />
                <span className="tasbih-outer-ripple-2" aria-hidden="true" />
              </React.Fragment>
            ))}

            <svg
              viewBox="0 0 76 76"
              className="w-full h-full -rotate-90 pointer-events-none"
            >
              <circle
                cx="38"
                cy="38"
                r={orbRadius}
                fill="none"
                stroke="rgba(245, 158, 11, 0.24)"
                strokeWidth="5"
              />
              <circle
                cx="38"
                cy="38"
                r={orbRadius}
                fill="none"
                stroke={orbCount > 0 && orbCount % orbTarget === 0 ? '#FDE047' : '#F59E0B'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={orbCirc}
                strokeDashoffset={orbDashOffset}
                style={{ transition: 'stroke-dashoffset 200ms ease-out' }}
              />
            </svg>

            <span className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span
                className="text-xl font-extrabold tabular-nums leading-none"
                style={{ color: 'var(--text-primary)' }}
                dir="ltr"
              >
                {orbCount}
              </span>
              <span
                className="text-[10px] font-semibold mt-0.5 leading-none"
                style={{ color: '#FBBF24' }}
              >
                {t.onboarding.step3OrbLabel}
              </span>
            </span>
          </motion.div>
        </div>
      )}

      {/* Bottom Ergonomic Thumb-Zone Actions */}
      <footer className="relative z-20 w-full max-w-2xl mx-auto px-4 sm:px-6 pt-2 flex items-center justify-between gap-3 shrink-0">
        {step > 0 ? (
          <button
            type="button"
            onClick={handlePrev}
            className="min-h-[48px] px-4 rounded-2xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors hover:opacity-90 active:scale-95 shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <DirectionalPrevIcon className="w-4 h-4" />
            <span>{t.onboarding.prevBtn}</span>
          </button>
        ) : (
          <div className="w-2 shrink-0" aria-hidden="true" />
        )}

        {step < TOTAL_STEPS - 1 ? (
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleNext}
            className="min-h-[48px] px-7 rounded-2xl text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg ms-auto"
            style={{
              background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
              color: 'var(--accent-contrast)',
              boxShadow: '0 10px 26px -6px rgba(var(--accent-rgb), 0.5)',
            }}
          >
            <span>{t.onboarding.nextBtn}</span>
            <DirectionalNextIcon className="w-4 h-4" />
          </motion.button>
        ) : (
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={onComplete}
            className="min-h-[50px] flex-1 sm:flex-initial px-7 rounded-2xl text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2.5 cursor-pointer shadow-2xl ms-auto"
            style={{
              background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
              color: 'var(--accent-contrast)',
              boxShadow:
                '0 14px 34px -6px rgba(var(--accent-rgb), 0.6), 0 0 24px rgba(var(--accent-gold-rgb), 0.4)',
            }}
          >
            <span>{t.onboarding.startBtn}</span>
            <DirectionalStartIcon className="w-4 h-4 stroke-[2.5]" />
          </motion.button>
        )}
      </footer>
    </motion.div>
  );
};
