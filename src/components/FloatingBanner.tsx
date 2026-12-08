import React, { useState } from 'react';
import { BellRing, CheckCircle2, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { PopupAnimationOption, PopupStyleOption } from '../types/hisn';
import type { Translations } from '../data/i18n';

export interface ActiveBannerAlert {
  id: string;
  categoryLabel: string;
  dhikrText: string;
  reference?: string;
  targetCount: number;
  currentCount: number;
  completed: boolean;
}

interface FloatingBannerProps {
  alert: ActiveBannerAlert | null;
  t: Translations;
  popupStyle: PopupStyleOption;
  popupAnimation: PopupAnimationOption;
  onDismiss: () => void;
  onTapTasbih: () => void;
}

const ANIMATION_VARIANTS = {
  'slide-top': {
    initial: { opacity: 0, y: -36, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -28, scale: 0.96 },
    transition: { duration: 0.28 },
  },
  'glow-fade': {
    initial: { opacity: 0, scale: 0.94 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.94 },
    transition: { duration: 0.32 },
  },
  'elastic-bounce': {
    initial: { opacity: 0, y: -45, scale: 0.8 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -30, scale: 0.85 },
    transition: { type: 'spring' as const, damping: 20 },
  },
  'center-expand': {
    initial: { opacity: 0, scale: 0.75 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.8 },
    transition: { duration: 0.25 },
  },
};

export const FloatingBanner: React.FC<FloatingBannerProps> = ({
  alert,
  t,
  popupStyle,
  popupAnimation,
  onDismiss,
  onTapTasbih,
}) => {
  const [burstKey, setBurstKey] = useState(0);

  const handleTap = () => {
    if (!alert || alert.completed) return;
    setBurstKey((k) => k + 1);
    onTapTasbih();
  };

  const pct = alert
    ? Math.min(100, Math.round((alert.currentCount / Math.max(1, alert.targetCount)) * 100))
    : 0;

  const anim = ANIMATION_VARIANTS[popupAnimation] || ANIMATION_VARIANTS['slide-top'];

  // Distinct visual style classes & inline styling
  const getStyleWrapper = () => {
    switch (popupStyle) {
      case 'dynamic-island':
        return {
          containerClass:
            'fixed top-3 inset-x-4 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 sm:rtl:translate-x-1/2 z-50 sm:w-[460px] bg-black/92 text-white rounded-full px-6 py-3.5 shadow-2xl border border-white/20 backdrop-blur-2xl',
          textColor: '#f8fafc',
          accentColor: '#38bdf8',
          bgBar: 'rgba(255,255,255,0.18)',
        };
      case 'glass-card':
        return {
          containerClass:
            'fixed top-4 inset-x-4 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 sm:rtl:translate-x-1/2 z-50 sm:w-[540px] glass-strong rounded-3xl p-5 shadow-2xl backdrop-blur-2xl border border-white/20',
          textColor: 'var(--text-primary)',
          accentColor: 'var(--accent)',
          bgBar: 'var(--border-subtle)',
        };
      case 'side-ribbon':
        return {
          containerClass:
            'fixed top-20 start-4 sm:start-8 z-50 w-[360px] glass-strong rounded-2xl p-4 shadow-2xl border-s-4 border-s-[var(--accent)]',
          textColor: 'var(--text-primary)',
          accentColor: 'var(--accent)',
          bgBar: 'var(--border-subtle)',
        };
      case 'islamic-frame':
        return {
          containerClass:
            'fixed top-6 inset-x-4 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 sm:rtl:translate-x-1/2 z-50 sm:w-[520px] glass-strong rounded-3xl p-5 shadow-2xl border-2 border-[var(--accent-gold)] relative overflow-hidden',
          textColor: 'var(--text-primary)',
          accentColor: 'var(--accent-gold)',
          bgBar: 'var(--border-subtle)',
        };
      case 'floating-bubble':
        return {
          containerClass:
            'fixed bottom-24 end-4 z-50 w-80 glass-strong rounded-2xl p-4 shadow-2xl border border-[var(--accent)]',
          textColor: 'var(--text-primary)',
          accentColor: 'var(--accent)',
          bgBar: 'var(--border-subtle)',
        };
      default:
        return {
          containerClass:
            'fixed top-4 inset-x-4 sm:inset-x-auto sm:start-1/2 sm:-translate-x-1/2 sm:rtl:translate-x-1/2 z-50 sm:w-[540px] glass-strong rounded-2xl p-5 shadow-2xl',
          textColor: 'var(--text-primary)',
          accentColor: 'var(--accent)',
          bgBar: 'var(--border-subtle)',
        };
    }
  };

  const styleWrap = getStyleWrapper();

  return (
    <AnimatePresence>
      {alert && (
        <motion.div
          key={alert.id}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          className={styleWrap.containerClass}
          role="alert"
        >
          {popupStyle === 'islamic-frame' && (
            <div
              className="absolute -top-12 -start-12 w-32 h-32 rounded-full opacity-10 pointer-events-none"
              style={{ background: 'radial-gradient(circle, var(--accent-gold), transparent)' }}
              aria-hidden="true"
            />
          )}

          <div className="flex items-start gap-3.5">
            <div
              className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-2xl flex items-center justify-center shrink-0 breathing-active"
              style={{
                backgroundColor: alert.completed
                  ? 'rgba(var(--accent-gold-rgb), 0.22)'
                  : 'rgba(var(--accent-rgb), 0.18)',
                color: alert.completed ? 'var(--accent-gold)' : 'var(--accent)',
              }}
            >
              <span className="ripple-ring" aria-hidden="true" />
              {alert.completed ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <BellRing className="w-5 h-5" />
              )}
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold flex-wrap">
                  <span style={{ color: styleWrap.accentColor }}>{alert.categoryLabel}</span>
                  <span aria-hidden="true" style={{ opacity: 0.6 }}>·</span>
                  <span className="tabular-nums opacity-90" dir="ltr">
                    {t.targetLabel}: {alert.targetCount} {t.timesLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onDismiss}
                  className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer shrink-0 opacity-80 hover:opacity-100"
                  style={{ color: popupStyle === 'dynamic-island' ? '#fff' : 'var(--text-muted)' }}
                  aria-label={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {alert.completed ? (
                <div className="py-1.5 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                  <p className="text-base font-bold" style={{ color: styleWrap.accentColor }}>
                    {t.tasbihCompletedMessage}
                  </p>
                </div>
              ) : (
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-amiri text-lg sm:text-xl leading-relaxed"
                  style={{ color: styleWrap.textColor }}
                >
                  {alert.dhikrText}
                </p>
              )}

              <div
                className="h-1.5 w-full rounded-full overflow-hidden"
                style={{ backgroundColor: styleWrap.bgBar }}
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
                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="px-3 py-1 rounded-xl text-xs font-medium cursor-pointer opacity-75 hover:opacity-100"
                    style={{ color: popupStyle === 'dynamic-island' ? '#cbd5e1' : 'var(--text-muted)' }}
                  >
                    {t.bannerDismiss}
                  </button>

                  <button
                    type="button"
                    onClick={handleTap}
                    className="relative px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
                    style={{
                      background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                      color: 'var(--accent-contrast)',
                      boxShadow: '0 6px 18px -4px rgba(var(--accent-rgb), 0.5)',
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
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
