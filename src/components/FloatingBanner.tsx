import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { BellRing, CheckCircle2, ChevronDown, ChevronUp, Gem, Minimize2, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  LanguageCode,
  PopupAnimationOption,
  PopupPositionOption,
  PopupStyleOption,
} from '../types/hisn';
import { isRtlLanguage } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { useDraggableEdgeOrb } from '../utils/draggableOrb';
import { useDraggableVerticalPopup } from '../utils/draggablePopup';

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
}

interface FloatingBannerProps {
  alert: ActiveBannerAlert | null;
  t: Translations;
  language: LanguageCode;
  popupStyle: PopupStyleOption;
  popupAnimation: PopupAnimationOption;
  popupPosition?: PopupPositionOption;
  onChangePopupPosition?: (pos: PopupPositionOption) => void;
  onDismiss: () => void;
  onTapTasbih: () => void;
}

const ANIMATION_VARIANTS = {
  'slide-top': {
    initial: { opacity: 0, y: -36, scale: 0.96 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -30, scale: 0.96 },
    transition: { duration: 0.26, ease: [0.16, 1, 0.3, 1] as const },
  },
  'glow-fade': {
    initial: { opacity: 0, scale: 0.93 },
    animate: { opacity: 1, scale: [0.93, 1.02, 1] },
    exit: { opacity: 0, scale: 0.94 },
    transition: { duration: 0.32, ease: [0.16, 1, 0.3, 1] as const },
  },
  'elastic-bounce': {
    initial: { opacity: 0, y: -42, scale: 0.84 },
    animate: { opacity: 1, y: 0, scale: 1 },
    exit: { opacity: 0, y: -28, scale: 0.86 },
    transition: { type: 'spring' as const, stiffness: 370, damping: 20, mass: 0.9 },
  },
  'center-expand': {
    initial: { opacity: 0, scale: 0.74 },
    animate: { opacity: 1, scale: 1 },
    exit: { opacity: 0, scale: 0.78 },
    transition: { duration: 0.24, ease: [0.16, 1, 0.3, 1] as const },
  },
};

export const FloatingBanner: React.FC<FloatingBannerProps> = ({
  alert,
  t,
  language,
  popupStyle,
  popupAnimation,
  popupPosition = 'top',
  onChangePopupPosition,
  onDismiss,
  onTapTasbih,
}) => {
  const [burstKey, setBurstKey] = useState(0);
  const [isGemExpanded, setIsGemExpanded] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const meaningDir = isRtlLanguage(language) ? 'rtl' : 'ltr';

  const gemOrb = useDraggableEdgeOrb({
    storageKey: 'hisn_gem_orb_pos_v1',
    defaultEdge: isRtlLanguage(language) ? 'left' : 'right',
    defaultBottomOffset: 96,
    width: 64,
    height: 64,
  });

  const popupPos = useDraggableVerticalPopup({
    presetPosition: popupPosition,
    topSafePx: 14,
    bottomSafePx: 74,
    onSnapPreset: onChangePopupPosition,
  });

  useEffect(() => {
    setIsMinimized(false);
    setIsGemExpanded(false);
  }, [alert?.id, popupStyle]);

  const renderDragBar = () => (
    <div
      onPointerDown={popupPos.handleDragPointerDown}
      title={t.popupDragHint}
      className={`flex items-center justify-between gap-2 -mx-1 px-1 pb-2 -mt-1 select-none touch-none ${
        popupPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <button
        type="button"
        data-no-popup-drag="true"
        disabled={!popupPos.canMoveUp}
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

      <div className="flex-1 flex items-center justify-center py-1" aria-hidden="true">
        <span
          className={`h-1 rounded-full transition-all ${
            popupPos.isDragging ? 'w-14 opacity-95' : 'w-10 opacity-45'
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
    setBurstKey((k) => k + 1);
    onTapTasbih();
  };

  const pct = alert
    ? Math.min(100, Math.round((alert.currentCount / Math.max(1, alert.targetCount)) * 100))
    : 0;

  const anim = ANIMATION_VARIANTS[popupAnimation] || ANIMATION_VARIANTS['slide-top'];

  const renderContent = () => {
    if (!alert) return null;

    // Minimized Floating Breathing Icon ("أيقونة عائمة تتنفس بالصعود والهبوط لتلفت الانتباه")
    if (isMinimized) {
      return (
        <motion.div
          key={`${alert.id}-minimized-breathing`}
          initial={{ opacity: 0, scale: 0.65 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.65 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          className="fixed z-50 pointer-events-auto"
          style={{
            left: `${gemOrb.pos.x}px`,
            top: `${gemOrb.pos.y}px`,
            transition: gemOrb.isDragging
              ? 'none'
              : 'left 320ms cubic-bezier(0.22, 1, 0.36, 1), top 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className="relative">
            {/* Quick corner dismiss button */}
            <button
              type="button"
              data-no-drag="true"
              data-no-popup-drag="true"
              onClick={(e) => {
                e.stopPropagation();
                onDismiss();
              }}
              className={`absolute -top-2 ${
                gemOrb.edge === 'right' ? '-left-1' : '-right-1'
              } z-10 w-6 h-6 rounded-full glass-strong flex items-center justify-center border cursor-pointer opacity-90 hover:opacity-100 transition-opacity`}
              style={{
                borderColor: 'var(--border-luminous)',
                color: 'var(--text-secondary)',
              }}
              aria-label={t.bannerDismiss}
              title={t.bannerDismiss}
            >
              <X className="w-3 h-3" />
            </button>

            {/* Breathing & Bobbing Floating Icon */}
            <button
              type="button"
              onPointerDown={gemOrb.handlePointerDown}
              onClick={() => {
                if (gemOrb.shouldBlockClick()) return;
                setIsMinimized(false);
              }}
              className={`relative w-16 h-16 rounded-full flex items-center justify-center select-none touch-none ${
                gemOrb.isDragging
                  ? 'scale-105 cursor-grabbing'
                  : 'cursor-grab transition-transform active:scale-95 hover:scale-105 popup-breathing-bob'
              }`}
              style={{
                background:
                  'radial-gradient(circle at 30% 30%, rgba(var(--accent-rgb), 0.38), var(--bg-surface-strong))',
                border: '1.5px solid var(--border-luminous)',
              }}
              aria-label={`${t.popupRestoreBtn}: ${alert.categoryLabel}`}
              title={`${t.popupRestoreBtn}: ${alert.categoryLabel}`}
            >
              <span className="ripple-ring" aria-hidden="true" />
              <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90 pointer-events-none">
                <circle
                  cx="32"
                  cy="32"
                  r={27}
                  fill="none"
                  stroke="rgba(var(--accent-rgb), 0.25)"
                  strokeWidth="3"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={27}
                  fill="none"
                  stroke="var(--accent-gold)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  strokeDasharray={2 * Math.PI * 27}
                  strokeDashoffset={2 * Math.PI * 27 - (pct / 100) * 2 * Math.PI * 27}
                  style={{ transition: 'stroke-dashoffset 220ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                />
              </svg>
              <span className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                {alert.completed ? (
                  <CheckCircle2 className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
                ) : (
                  <>
                    <BellRing className="w-4 h-4" style={{ color: 'var(--accent)' }} />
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
          </div>
        </motion.div>
      );
    }

    // 1. Smart Floating Capsule (الكبسولة الذكية العائمة)
    if (popupStyle === 'dynamic-island') {
      return (
        <motion.div
          ref={popupPos.containerRef}
          onPointerDown={popupPos.handleDragPointerDown}
          key={`${alert.id}-capsule-${popupAnimation}`}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          role="alert"
          title={t.popupDragHint}
          className={`fixed inset-x-0 mx-auto z-50 pointer-events-auto box-border w-[min(480px,92vw)] overflow-x-hidden rounded-3xl glass-strong p-3.5 px-4 sm:px-5 border-2 max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            top: `${popupPos.topPx}px`,
            transition: popupPos.isDragging
              ? 'none'
              : 'top 280ms cubic-bezier(0.22, 1, 0.36, 1)',
            backgroundColor: 'var(--bg-surface-strong)',
            color: 'var(--text-primary)',
            borderColor: 'var(--accent)',
            boxShadow:
              '0 18px 42px -12px rgba(0, 0, 0, 0.58), 0 0 26px -4px rgba(var(--accent-rgb), 0.38)',
          }}
        >
          {renderDragBar()}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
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

                <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-semibold">
                  <span className="whitespace-normal break-words leading-snug" style={{ color: 'var(--accent)' }}>
                    {alert.categoryLabel}
                  </span>
                  <span aria-hidden="true" className="opacity-50">
                    ·
                  </span>
                  <span className="tabular-nums opacity-85 shrink-0" dir="ltr">
                    {alert.currentCount} / {alert.targetCount}
                  </span>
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
                  data-no-popup-drag="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsMinimized(true);
                  }}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-colors shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.popupMinimizeBtn}
                  title={t.popupMinimizeBtn}
                >
                  <Minimize2 className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={onDismiss}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-colors shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {alert.completed ? (
              <p className="text-sm font-bold whitespace-normal break-words leading-snug text-center" style={{ color: 'var(--accent-gold)' }}>
                {t.tasbihCompletedMessage}
              </p>
            ) : (
              <div className="space-y-1 px-1">
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-amiri banner-dhikr-scaled whitespace-normal break-words leading-relaxed"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {alert.dhikrText}
                </p>
                {language !== 'ar' && alert.meaning && (
                  <p
                    dir={meaningDir}
                    className="text-xs leading-relaxed whitespace-normal break-words"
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
        </motion.div>
      );
    }

    // 2. Luminous Glass Card (اللوحة الزجاجية المضيئة)
    if (popupStyle === 'glass-card') {
      return (
        <motion.div
          ref={popupPos.containerRef}
          onPointerDown={popupPos.handleDragPointerDown}
          key={`${alert.id}-glass-${popupAnimation}`}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          role="alert"
          title={t.popupDragHint}
          className={`fixed inset-x-0 mx-auto z-50 pointer-events-auto box-border w-[min(490px,92vw)] overflow-x-hidden glass-strong rounded-3xl p-3.5 sm:p-4 border max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            top: `${popupPos.topPx}px`,
            transition: popupPos.isDragging
              ? 'none'
              : 'top 280ms cubic-bezier(0.22, 1, 0.36, 1)',
            borderColor: 'rgba(var(--accent-rgb), 0.48)',
            boxShadow:
              '0 22px 54px -14px rgba(0, 0, 0, 0.58), 0 0 30px -8px rgba(var(--accent-rgb), 0.34)',
          }}
        >
            {renderDragBar()}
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
                    <div className="text-xs font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--accent)' }}>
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

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    data-no-popup-drag="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsMinimized(true);
                    }}
                    className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100 transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label={t.popupMinimizeBtn}
                    title={t.popupMinimizeBtn}
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100 transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label={t.bannerDismiss}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {alert.completed ? (
                <div className="py-2 flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                  <p className="text-base font-bold" style={{ color: 'var(--accent)' }}>
                    {t.tasbihCompletedMessage}
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5 text-center px-1">
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-amiri banner-dhikr-scaled whitespace-normal break-words leading-relaxed"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {alert.dhikrText}
                  </p>
                  {language !== 'ar' && alert.meaning && (
                    <p
                      dir={meaningDir}
                      className="text-xs leading-relaxed opacity-85 whitespace-normal break-words"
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
      );
    }

    // 3. Sleek Edge Dock (الشريط الجانبي المدمج)
    if (popupStyle === 'side-ribbon') {
      const dockRadius = 22;
      const dockCirc = 2 * Math.PI * dockRadius;
      const dockOffset = dockCirc - (pct / 100) * dockCirc;

      return (
        <motion.div
          ref={popupPos.containerRef}
          onPointerDown={popupPos.handleDragPointerDown}
          key={`${alert.id}-dock-${popupAnimation}`}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          role="alert"
          title={t.popupDragHint}
          className={`fixed start-3 sm:start-6 z-50 pointer-events-auto box-border w-[min(400px,92vw)] max-w-[92vw] overflow-x-hidden glass-strong rounded-2xl p-3.5 border shadow-2xl max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
            popupPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
          style={{
            top: `${popupPos.topPx}px`,
            transition: popupPos.isDragging
              ? 'none'
              : 'top 280ms cubic-bezier(0.22, 1, 0.36, 1)',
            borderColor: 'var(--border-luminous)',
            boxShadow: '0 20px 45px -12px rgba(0, 0, 0, 0.6)',
          }}
        >
            {renderDragBar()}
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--accent)' }}>
                    {alert.categoryLabel}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-no-popup-drag="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        setIsMinimized(true);
                      }}
                      className="w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100 transition-colors"
                      style={{ color: 'var(--text-secondary)' }}
                      aria-label={t.popupMinimizeBtn}
                      title={t.popupMinimizeBtn}
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onDismiss}
                      className="w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer shrink-0 opacity-75 hover:opacity-100 transition-colors"
                      style={{ color: 'var(--text-muted)' }}
                      aria-label={t.bannerDismiss}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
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
                      className="font-amiri banner-dhikr-scaled whitespace-normal break-words leading-relaxed"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {alert.dhikrText}
                    </p>
                    {language !== 'ar' && alert.meaning && (
                      <p
                        dir={meaningDir}
                        className="text-[11px] leading-relaxed whitespace-normal break-words opacity-85"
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
      );
    }

    // 4. Interactive Draggable Floating Gem (الجوهرة العائمة التفاعلية القابلة للسحب)
    const gemRadius = 27;
    const gemCirc = 2 * Math.PI * gemRadius;
    const gemOffset = gemCirc - (pct / 100) * gemCirc;

    if (!isGemExpanded) {
      return (
        <motion.div
          key={`${alert.id}-gem-orb-${popupAnimation}`}
          initial={anim.initial}
          animate={anim.animate}
          exit={anim.exit}
          transition={anim.transition}
          role="alert"
          className="fixed z-50 pointer-events-auto"
          style={{
            left: `${gemOrb.pos.x}px`,
            top: `${gemOrb.pos.y}px`,
            transition: gemOrb.isDragging
              ? 'none'
              : 'left 320ms cubic-bezier(0.22, 1, 0.36, 1), top 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <div className="relative">
              <button
                type="button"
                data-no-drag="true"
                data-no-popup-drag="true"
                onClick={onDismiss}
                className={`absolute -top-2 ${
                  gemOrb.edge === 'right' ? '-left-1' : '-right-1'
                } z-10 w-6 h-6 rounded-full glass-strong flex items-center justify-center border cursor-pointer opacity-90 hover:opacity-100 transition-opacity`}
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
                    : 'cursor-grab transition-transform active:scale-95 hover:scale-105 popup-breathing-bob'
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
          </div>
        </motion.div>
      );
    }

    return (
      <motion.div
        ref={popupPos.containerRef}
        onPointerDown={popupPos.handleDragPointerDown}
        key={`${alert.id}-gem-expanded-${popupAnimation}`}
        initial={anim.initial}
        animate={anim.animate}
        exit={anim.exit}
        transition={anim.transition}
        role="alert"
        title={t.popupDragHint}
        className={`fixed z-50 pointer-events-auto touch-pan-y box-border w-[min(380px,92vw)] max-w-[92vw] overflow-x-hidden glass-strong rounded-3xl p-3.5 border shadow-2xl max-h-[82dvh] overflow-y-auto overscroll-contain select-none touch-none ${
          gemOrb.edge === 'left' ? 'left-3 sm:left-6' : 'right-3 sm:right-6'
        } ${popupPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          top: `${popupPos.topPx}px`,
          transition: popupPos.isDragging
            ? 'none'
            : 'top 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          borderColor: 'var(--accent)',
          boxShadow:
            '0 22px 50px -12px rgba(0, 0, 0, 0.65), 0 0 28px -8px rgba(var(--accent-rgb), 0.4)',
        }}
      >
              {renderDragBar()}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Gem className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                    <span className="text-xs font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--accent)' }}>
                      {alert.categoryLabel}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-no-popup-drag="true"
                      onClick={() => setIsGemExpanded(false)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-colors"
                      style={{ color: 'var(--text-secondary)' }}
                      aria-label={t.orbMinimizeLabel}
                      title={t.orbMinimizeLabel}
                    >
                      <Minimize2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={onDismiss}
                      className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-colors"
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
                      className="font-amiri banner-dhikr-scaled whitespace-normal break-words leading-relaxed"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {alert.dhikrText}
                    </p>
                    {language !== 'ar' && alert.meaning && (
                      <p
                        dir={meaningDir}
                        className="text-xs leading-relaxed opacity-85 whitespace-normal break-words"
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
    );
  };

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence mode="wait">{alert ? renderContent() : null}</AnimatePresence>,
    document.body
  );
};
