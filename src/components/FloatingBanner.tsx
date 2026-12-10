import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BellRing, CheckCircle2, Gem, Minimize2, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { LanguageCode, PopupAnimationOption, PopupStyleOption } from '../types/hisn';
import { isRtlLanguage } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { useDraggableEdgeOrb } from '../utils/draggableOrb';

export interface ActiveBannerAlert {
  id: string;
  categoryLabel: string;
  dhikrText: string;
  meaning?: string;
  reference?: string;
  targetCount: number;
  currentCount: number;
  completed: boolean;
}

interface FloatingBannerProps {
  alert: ActiveBannerAlert | null;
  t: Translations;
  language: LanguageCode;
  popupStyle: PopupStyleOption;
  popupAnimation: PopupAnimationOption;
  onDismiss: () => void;
  onTapTasbih: () => void;
}

const ANIMATION_VARIANTS = {
  'slide-top': {
    initial: { opacity: 0, y: -32, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -24, scale: 0.96 },
    transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] as const },
  },
  'glow-fade': {
    initial: { opacity: 0, scale: 0.94, filter: 'blur(4px)' },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, scale: 0.94, filter: 'blur(4px)' },
    transition: { duration: 0.28, ease: [0.16, 1, 0.3, 1] as const },
  },
  'elastic-bounce': {
    initial: { opacity: 0, y: -38, scale: 0.84 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -24, scale: 0.88 },
    transition: { type: 'spring' as const, stiffness: 360, damping: 22 },
  },
  'center-expand': {
    initial: { opacity: 0, scale: 0.78 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.82 },
    transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] as const },
  },
};

export const FloatingBanner: React.FC<FloatingBannerProps> = ({
  alert,
  t,
  language,
  popupStyle,
  popupAnimation,
  onDismiss,
  onTapTasbih,
}) => {
  const [burstKey, setBurstKey] = useState(0);
  const [isGemExpanded, setIsGemExpanded] = useState(false);
  const meaningDir = isRtlLanguage(language) ? 'rtl' : 'ltr';

  const gemOrb = useDraggableEdgeOrb({
    storageKey: 'hisn_gem_orb_pos_v1',
    defaultEdge: isRtlLanguage(language) ? 'left' : 'right',
    defaultBottomOffset: 96,
    width: 64,
    height: 64,
  });

  useEffect(() => {
    setIsGemExpanded(false);
  }, [alert?.id, popupStyle]);

  const handleTap = () => {
    if (!alert || alert.completed) return;
    setBurstKey((k) => k + 1);
    onTapTasbih();
  };

  const pct = alert
    ? Math.min(100, Math.round((alert.currentCount / Math.max(1, alert.targetCount)) * 100))
    : 0;

  const anim = ANIMATION_VARIANTS[popupAnimation] || ANIMATION_VARIANTS['slide-top'];

  const renderContent = () => {
    if (!alert) return null;

    // 1. Smart Floating Capsule (الكبسولة الذكية العائمة)
    if (popupStyle === 'dynamic-island') {
      return (
        <div className="fixed top-[calc(0.75rem+env(safe-area-inset-top,0px))] inset-x-0 z-50 flex justify-center px-3 pointer-events-none">
          <motion.div
            key={`${alert.id}-capsule`}
            initial={anim.initial}
            animate={anim.animate}
            exit={anim.exit}
            transition={anim.transition}
            role="alert"
            className="pointer-events-auto box-border w-full max-w-[92vw] sm:max-w-[460px] mx-auto overflow-hidden rounded-full bg-[#070b12]/95 text-slate-50 p-3.5 px-4 sm:px-5 border border-white/15 backdrop-blur-2xl max-h-[82dvh] overflow-y-auto overscroll-contain"
            style={{
              boxShadow:
                '0 18px 42px -12px rgba(0, 0, 0, 0.78), 0 0 28px -6px rgba(var(--accent-rgb), 0.45)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div
                className="relative w-10 h-10 rounded-full flex items-center justify-center shrink-0 breathing-active"
                style={{
                  backgroundColor: alert.completed
                    ? 'rgba(var(--accent-gold-rgb), 0.24)'
                    : 'rgba(var(--accent-rgb), 0.22)',
                  color: alert.completed ? 'var(--accent-gold)' : 'var(--accent)',
                }}
              >
                <span className="ripple-ring" aria-hidden="true" />
                {alert.completed ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <BellRing className="w-4 h-4" />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                  <span className="truncate" style={{ color: 'var(--accent)' }}>
                    {alert.categoryLabel}
                  </span>
                  <span aria-hidden="true" className="opacity-50">
                    ·
                  </span>
                  <span className="tabular-nums opacity-85 shrink-0" dir="ltr">
                    {alert.currentCount} / {alert.targetCount}
                  </span>
                </div>

                {alert.completed ? (
                  <p className="text-sm font-bold truncate" style={{ color: 'var(--accent-gold)' }}>
                    {t.tasbihCompletedMessage}
                  </p>
                ) : (
                  <div className="space-y-0.5">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-amiri banner-dhikr-scaled line-clamp-2 text-slate-50"
                    >
                      {alert.dhikrText}
                    </p>
                    {language !== 'ar' && alert.meaning && (
                      <p
                        dir={meaningDir}
                        className="text-[11px] leading-snug text-slate-300 line-clamp-2"
                      >
                        {alert.meaning}
                      </p>
                    )}
                  </div>
                )}

                <div className="h-1 w-full rounded-full overflow-hidden bg-white/15">
                  <div
                    className="h-full rounded-full transition-all duration-200"
                    style={{
                      width: `${pct}%`,
                      background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                    }}
                  />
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
                    {burstKey > 0 && (
                      <span key={burstKey} className="tap-burst-ring" aria-hidden="true" />
                    )}
                    <span>{t.tapNowLabel}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onDismiss}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                  aria-label={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      );
    }

    // 2. Luminous Glass Card (اللوحة الزجاجية المضيئة)
    if (popupStyle === 'glass-card') {
      return (
        <div className="fixed top-[calc(1rem+env(safe-area-inset-top,0px))] inset-x-0 z-50 flex justify-center px-3 pointer-events-none">
          <motion.div
            key={`${alert.id}-glass`}
            initial={anim.initial}
            animate={anim.animate}
            exit={anim.exit}
            transition={anim.transition}
            role="alert"
            className="pointer-events-auto box-border w-full max-w-[92vw] sm:max-w-[490px] mx-auto overflow-hidden glass-strong rounded-3xl p-3.5 sm:p-4 backdrop-blur-2xl border max-h-[82dvh] overflow-y-auto overscroll-contain"
            style={{
              borderColor: 'rgba(var(--accent-rgb), 0.48)',
              boxShadow:
                '0 22px 54px -14px rgba(0, 0, 0, 0.58), 0 0 30px -8px rgba(var(--accent-rgb), 0.34)',
            }}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="relative w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 breathing-active"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.16)',
                      color: alert.completed ? 'var(--accent-gold)' : 'var(--accent)',
                    }}
                  >
                    <span className="ripple-ring" aria-hidden="true" />
                    {alert.completed ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <BellRing className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate" style={{ color: 'var(--accent)' }}>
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

                <button
                  type="button"
                  onClick={onDismiss}
                  className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {alert.completed ? (
                <div className="py-2 flex items-center justify-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                  <p className="text-base font-bold" style={{ color: 'var(--accent)' }}>
                    {t.tasbihCompletedMessage}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 text-center px-1">
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-amiri banner-dhikr-scaled break-words"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {alert.dhikrText}
                  </p>
                  {language !== 'ar' && alert.meaning && (
                    <p
                      dir={meaningDir}
                      className="text-xs leading-relaxed opacity-85"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {alert.meaning}
                    </p>
                  )}
                </div>
              )}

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
                    {burstKey > 0 && (
                      <span key={burstKey} className="tap-burst-ring" aria-hidden="true" />
                    )}
                    <span>{t.tapNowLabel}</span>
                    <span className="tabular-nums" dir="ltr">
                      ({alert.currentCount} / {alert.targetCount})
                    </span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      );
    }

    // 3. Royal Arabesque Card (البطاقة الملكية المزخرفة)
    if (popupStyle === 'islamic-frame') {
      return (
        <div className="fixed top-[calc(1rem+env(safe-area-inset-top,0px))] inset-x-0 z-50 flex justify-center px-3 pointer-events-none">
          <motion.div
            key={`${alert.id}-royal`}
            initial={anim.initial}
            animate={anim.animate}
            exit={anim.exit}
            transition={anim.transition}
            role="alert"
            className="pointer-events-auto relative box-border w-full max-w-[92vw] sm:max-w-[490px] mx-auto overflow-hidden glass-strong rounded-3xl p-3.5 sm:p-4 border-2 border-[var(--accent-gold)] max-h-[82dvh] overflow-y-auto overscroll-contain"
            style={{
              boxShadow:
                '0 22px 54px -14px rgba(0, 0, 0, 0.65), 0 0 26px -6px rgba(var(--accent-gold-rgb), 0.3)',
            }}
          >
            {/* Inner Gold Hairline Double Border */}
            <div
              className="absolute inset-1.5 rounded-[18px] border pointer-events-none"
              style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.34)' }}
              aria-hidden="true"
            />

            {/* Subtle Geometric Islamic Octagram Background (No cross shapes) */}
            <svg
              className="absolute inset-0 w-full h-full opacity-[0.06] pointer-events-none"
              viewBox="0 0 200 120"
              preserveAspectRatio="xMidYMid slice"
              aria-hidden="true"
            >
              <g fill="none" stroke="var(--accent-gold)" strokeWidth="0.9">
                <rect x="14" y="14" width="32" height="32" transform="rotate(45 30 30)" />
                <rect x="14" y="14" width="32" height="32" transform="rotate(22.5 30 30)" />
                <circle cx="30" cy="30" r="10" />
                <rect x="154" y="74" width="32" height="32" transform="rotate(45 170 90)" />
                <rect x="154" y="74" width="32" height="32" transform="rotate(22.5 170 90)" />
                <circle cx="170" cy="90" r="10" />
              </g>
            </svg>

            <div className="relative space-y-3 p-1">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.4)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate" style={{ color: 'var(--accent-gold)' }}>
                      {alert.categoryLabel}
                    </div>
                    <div
                      className="text-[11px] tabular-nums opacity-80"
                      style={{ color: 'var(--text-secondary)' }}
                      dir="ltr"
                    >
                      {alert.currentCount} / {alert.targetCount}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onDismiss}
                  className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer shrink-0 opacity-80 hover:opacity-100"
                  style={{ color: 'var(--accent-gold)' }}
                  aria-label={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {alert.completed ? (
                <div className="py-2 text-center">
                  <p className="text-base font-bold" style={{ color: 'var(--accent-gold)' }}>
                    {t.tasbihCompletedMessage}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 text-center px-1">
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-amiri banner-dhikr-scaled font-bold break-words"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {alert.dhikrText}
                  </p>
                  {language !== 'ar' && alert.meaning && (
                    <p
                      dir={meaningDir}
                      className="text-xs leading-relaxed opacity-85"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {alert.meaning}
                    </p>
                  )}
                </div>
              )}

              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)' }}
              >
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{
                    width: `${pct}%`,
                    background: 'linear-gradient(90deg, var(--accent-gold), var(--accent))',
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
                    className="relative px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
                    style={{
                      background: 'linear-gradient(135deg, var(--accent-gold), var(--accent))',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    {burstKey > 0 && (
                      <span key={burstKey} className="tap-burst-ring" aria-hidden="true" />
                    )}
                    <span>{t.tapNowLabel}</span>
                    <span className="tabular-nums" dir="ltr">
                      ({alert.currentCount} / {alert.targetCount})
                    </span>
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      );
    }

    // 4. Sleek Edge Dock (الشريط الجانبي المدمج)
    if (popupStyle === 'side-ribbon') {
      const dockRadius = 22;
      const dockCirc = 2 * Math.PI * dockRadius;
      const dockOffset = dockCirc - (pct / 100) * dockCirc;

      return (
        <div className="fixed top-[calc(4.75rem+env(safe-area-inset-top,0px))] start-3 sm:start-6 z-50 pointer-events-none">
          <motion.div
            key={`${alert.id}-dock`}
            initial={anim.initial}
            animate={anim.animate}
            exit={anim.exit}
            transition={anim.transition}
            role="alert"
            className="pointer-events-auto box-border w-[min(370px,92vw)] max-w-[92vw] overflow-hidden glass-strong rounded-2xl p-3.5 border shadow-2xl max-h-[82dvh] overflow-y-auto overscroll-contain"
            style={{
              borderColor: 'var(--border-luminous)',
              boxShadow: '0 20px 45px -12px rgba(0, 0, 0, 0.6)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold truncate" style={{ color: 'var(--accent)' }}>
                    {alert.categoryLabel}
                  </span>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={t.bannerDismiss}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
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
                      className="font-amiri banner-dhikr-scaled break-words line-clamp-3"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {alert.dhikrText}
                    </p>
                    {language !== 'ar' && alert.meaning && (
                      <p
                        dir={meaningDir}
                        className="text-[11px] leading-snug line-clamp-2 opacity-85"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {alert.meaning}
                      </p>
                    )}
                  </div>
                )}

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

              {/* Quick Circular Tasbih Button */}
              <button
                type="button"
                onClick={handleTap}
                disabled={alert.completed}
                className="relative w-14 h-14 rounded-full shrink-0 flex items-center justify-center cursor-pointer transition-transform active:scale-90 disabled:cursor-default"
                aria-label={t.tapNowLabel}
              >
                {burstKey > 0 && (
                  <span key={burstKey} className="tap-burst-ring" aria-hidden="true" />
                )}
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
        </div>
      );
    }

    // 5. Interactive Draggable Floating Gem (الجوهرة العائمة التفاعلية القابلة للسحب)
    const gemRadius = 27;
    const gemCirc = 2 * Math.PI * gemRadius;
    const gemOffset = gemCirc - (pct / 100) * gemCirc;
    const viewportH = typeof window !== 'undefined' ? window.innerHeight : 800;
    const expandedTop = Math.min(Math.max(72, gemOrb.pos.y - 120), Math.max(72, viewportH - 360));

    return (
      <>
        {!isGemExpanded ? (
          <div
            className="fixed left-0 top-0 z-50 pointer-events-none"
            style={{
              transform: `translate3d(${gemOrb.pos.x}px, ${gemOrb.pos.y}px, 0)`,
              transition: gemOrb.isDragging
                ? 'none'
                : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <motion.div
              key={`${alert.id}-gem-orb`}
              initial={anim.initial}
              animate={anim.animate}
              exit={anim.exit}
              transition={anim.transition}
              role="alert"
              className="pointer-events-auto relative"
            >
              <button
                type="button"
                data-no-drag="true"
                onClick={onDismiss}
                className={`absolute -top-2 ${
                  gemOrb.edge === 'right' ? '-left-1' : '-right-1'
                } z-10 w-6 h-6 rounded-full glass-strong flex items-center justify-center border cursor-pointer opacity-90 hover:opacity-100`}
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
                className={`relative w-16 h-16 rounded-full flex items-center justify-center select-none touch-none ${
                  gemOrb.isDragging
                    ? 'scale-105 cursor-grabbing'
                    : 'cursor-grab transition-transform active:scale-95 hover:scale-105 breathing-active'
                } shadow-2xl`}
                style={{
                  background:
                    'radial-gradient(circle at 30% 30%, rgba(var(--accent-rgb), 0.38), var(--bg-surface-strong))',
                  boxShadow: gemOrb.isDragging
                    ? '0 18px 36px -4px rgba(var(--accent-rgb), 0.7)'
                    : '0 12px 32px -6px rgba(var(--accent-rgb), 0.55)',
                }}
                aria-label={alert.categoryLabel}
                title={alert.categoryLabel}
              >
                <span className="ripple-ring" aria-hidden="true" />
                <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90 pointer-events-none">
                  <circle
                    cx="32"
                    cy="32"
                    r={gemRadius}
                    fill="none"
                    stroke="rgba(var(--accent-rgb), 0.25)"
                    strokeWidth="3"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={gemRadius}
                    fill="none"
                    stroke="var(--accent-gold)"
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={gemCirc}
                    strokeDashoffset={gemOffset}
                  />
                </svg>
                <span className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  {alert.completed ? (
                    <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                  ) : (
                    <>
                      <Gem className="w-5 h-5" style={{ color: 'var(--accent)' }} />
                      <span
                        className="text-[9px] font-bold tabular-nums mt-0.5"
                        style={{ color: 'var(--text-primary)' }}
                        dir="ltr"
                      >
                        {alert.currentCount}/{alert.targetCount}
                      </span>
                    </>
                  )}
                </span>
              </button>
            </motion.div>
          </div>
        ) : (
          <div
            className={`fixed z-50 pointer-events-none ${
              gemOrb.edge === 'left' ? 'left-3 sm:left-6' : 'right-3 sm:right-6'
            }`}
            style={{ top: `${expandedTop}px` }}
          >
            <motion.div
              key={`${alert.id}-gem-expanded`}
              initial={{ opacity: 0, scale: 0.88, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.88, y: 10 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              role="alert"
              className="pointer-events-auto touch-pan-y box-border w-[min(350px,92vw)] max-w-[92vw] overflow-hidden glass-strong rounded-3xl p-3.5 border shadow-2xl max-h-[75dvh] overflow-y-auto overscroll-contain"
              style={{
                borderColor: 'var(--accent)',
                boxShadow:
                  '0 22px 50px -12px rgba(0, 0, 0, 0.65), 0 0 28px -8px rgba(var(--accent-rgb), 0.4)',
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Gem className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span className="text-xs font-bold truncate" style={{ color: 'var(--accent)' }}>
                      {alert.categoryLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsGemExpanded(false)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100"
                      style={{ color: 'var(--text-secondary)' }}
                      aria-label={t.orbMinimizeLabel}
                      title={t.orbMinimizeLabel}
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onDismiss}
                      className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100"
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
                      className="font-amiri banner-dhikr-scaled break-words"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {alert.dhikrText}
                    </p>
                    {language !== 'ar' && alert.meaning && (
                      <p
                        dir={meaningDir}
                        className="text-xs leading-relaxed opacity-85"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {alert.meaning}
                      </p>
                    )}
                  </div>
                )}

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
                      {burstKey > 0 && (
                        <span key={burstKey} className="tap-burst-ring" aria-hidden="true" />
                      )}
                      <span>{t.tapNowLabel}</span>
                      <span className="tabular-nums" dir="ltr">
                        ({alert.currentCount} / {alert.targetCount})
                      </span>
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </>
    );
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence mode="wait">{alert ? renderContent() : null}</AnimatePresence>,
    document.body
  );
};
