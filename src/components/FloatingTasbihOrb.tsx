import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { useDraggableEdgeOrb } from '../utils/draggableOrb';
import { useDraggableVerticalPopup } from '../utils/draggablePopup';
import { useBackCloseHandler } from '../utils/backNavigation';

export interface FloatingTasbihState {
  enabled: boolean;
  count: number;
  target: number; // 0 = Open / Infinity
  presetId: string;
}

interface FloatingDhikrPreset {
  id: string;
  arabic: string;
  shortLabel: Record<LanguageCode, string>;
  meaning: Record<Exclude<LanguageCode, 'ar'>, string>;
}

export const FLOATING_DHIKR_PRESETS: FloatingDhikrPreset[] = [
  {
    id: 'free',
    arabic: '',
    shortLabel: {
      ar: 'تسبيح حر مفتوح',
      en: 'Free Open Tasbih',
      fr: 'Tasbih Libre',
      es: 'Tasbih Libre',
      tr: 'Serbest Zikir',
      ur: 'آزاد تسبیح',
      id: 'Tasbih Bebas',
    },
    meaning: {
      en: 'Recite any remembrance freely and tap to count.',
      fr: 'Récitez librement toute évocation et appuyez pour compter.',
      es: 'Recita cualquier recuerdo libremente y pulsa para contar.',
      tr: 'Dilediğiniz zikri okuyun ve saymak için dokunun.',
      ur: 'اپنی پسند کا کوئی بھی ذکر پڑھیں اور گنتی کے لیے دبائیں۔',
      id: 'Baca dzikir apa saja secara bebas dan ketuk untuk menghitung.',
    },
  },
  {
    id: 'subhanallah',
    arabic: 'سُبْحَانَ اللَّهِ',
    shortLabel: {
      ar: 'سُبْحَانَ اللَّهِ',
      en: 'SubhanAllah',
      fr: 'SubhanAllah',
      es: 'SubhanAllah',
      tr: 'Sübhanallah',
      ur: 'سبحان اللہ',
      id: 'Subhanallah',
    },
    meaning: {
      en: 'Glory be to Allah.',
      fr: 'Gloire à Allah.',
      es: 'Gloria a Allah.',
      tr: 'Allah tüm noksanlıklardan münezzehtir.',
      ur: 'اللہ پاک ہے۔',
      id: 'Mahasuci Allah.',
    },
  },
  {
    id: 'alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    shortLabel: {
      ar: 'الْحَمْدُ لِلَّهِ',
      en: 'Alhamdulillah',
      fr: 'Al-Hamdoulillah',
      es: 'Alhamdulillah',
      tr: 'Elhamdülillah',
      ur: 'الحمد للہ',
      id: 'Alhamdulillah',
    },
    meaning: {
      en: 'All praise is due to Allah.',
      fr: 'Louange à Allah.',
      es: 'Alabado sea Allah.',
      tr: 'Hamd Allah’a mahsustur.',
      ur: 'تمام تعریفیں اللہ کے لیے ہیں۔',
      id: 'Segala puji bagi Allah.',
    },
  },
  {
    id: 'allahuakbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    shortLabel: {
      ar: 'اللَّهُ أَكْبَرُ',
      en: 'Allahu Akbar',
      fr: 'Allahou Akbar',
      es: 'Allahu Akbar',
      tr: 'Allahu Ekber',
      ur: 'اللہ اکبر',
      id: 'Allahu Akbar',
    },
    meaning: {
      en: 'Allah is the Greatest.',
      fr: 'Allah est le Plus Grand.',
      es: 'Allah es el Más Grande.',
      tr: 'Allah en büyüktür.',
      ur: 'اللہ سب سے بڑا ہے۔',
      id: 'Allah Mahabesar.',
    },
  },
  {
    id: 'tahlil',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ',
    shortLabel: {
      ar: 'لَا إِلَهَ إِلَّا اللَّهُ',
      en: 'La ilaha illallah',
      fr: 'La ilaha illa Allah',
      es: 'La ilaha illa Allah',
      tr: 'Lâ ilâhe illallah',
      ur: 'لا الہ الا اللہ',
      id: 'La ilaha illallah',
    },
    meaning: {
      en: 'There is no deity worthy of worship except Allah.',
      fr: 'Il n’y a de divinité digne d’adoration qu’Allah.',
      es: 'No hay más divinidad que Allah.',
      tr: 'Allah’tan başka ilah yoktur.',
      ur: 'اللہ کے سوا کوئی معبود نہیں۔',
      id: 'Tiada tuhan selain Allah.',
    },
  },
  {
    id: 'istighfar',
    arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ',
    shortLabel: {
      ar: 'الاستغفار',
      en: 'Astaghfirullah',
      fr: 'Astaghfiroullah',
      es: 'Astaghfirullah',
      tr: 'Estağfirullah',
      ur: 'استغفار',
      id: 'Istighfar',
    },
    meaning: {
      en: 'I seek the forgiveness of Allah, the Almighty, and repent to Him.',
      fr: 'Je demande pardon à Allah le Tout-Puissant et je me repens à Lui.',
      es: 'Pido perdón a Allah el Grandioso y me arrepiento ante Él.',
      tr: 'Yüce Allah’tan bağışlanma diler ve O’na tövbe ederim.',
      ur: 'میں عظمت والے اللہ سے مغفرت مانگتا ہوں اور توبہ کرتا ہوں۔',
      id: 'Aku memohon ampun kepada Allah Yang Maha Agung dan bertobat kepada-Nya.',
    },
  },
  {
    id: 'salawat',
    arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    shortLabel: {
      ar: 'الصلاة على النبي ﷺ',
      en: 'Salawat',
      fr: 'Salawat',
      es: 'Salawat',
      tr: 'Salavat',
      ur: 'درود شریف',
      id: 'Shalawat',
    },
    meaning: {
      en: 'O Allah, send blessings and peace upon our Prophet Muhammad.',
      fr: 'Ô Allah, accorde Ta grâce et Ta paix à notre Prophète Mouhammad.',
      es: 'Oh Allah, bendice y concede paz a nuestro Profeta Muhammad.',
      tr: 'Allah’ım, Peygamberimiz Muhammed’e salat ve selam eyle.',
      ur: 'اے اللہ! ہمارے نبی محمد ﷺ پر درود و سلام نازل فرما۔',
      id: 'Ya Allah, limpahkan shalawat dan salam kepada Nabi kami Muhammad.',
    },
  },
  {
    id: 'hawqala',
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    shortLabel: {
      ar: 'الحوقلة',
      en: 'Hawqala',
      fr: 'Hawqala',
      es: 'Hawqala',
      tr: 'Havkale',
      ur: 'حوقلہ',
      id: 'Hauqalah',
    },
    meaning: {
      en: 'There is no might nor power except with Allah.',
      fr: 'Il n’y a de force ni de puissance qu’en Allah.',
      es: 'No hay poder ni fuerza sino con Allah.',
      tr: 'Güç ve kuvvet yalnızca Allah’tandır.',
      ur: 'اللہ کے سوا کوئی طاقت اور قوت نہیں۔',
      id: 'Tiada daya dan upaya melainkan dengan Allah.',
    },
  },
];

interface FloatingTasbihOrbProps {
  t: Translations;
  language: LanguageCode;
  state: FloatingTasbihState;
  onIncrement: () => void;
  onReset: () => void;
  onChangeTarget: (target: number) => void;
  onChangePreset: (presetId: string) => void;
  onHide: () => void;
}

const TARGET_PRESETS = [0, 33, 100, 1000] as const;

export const FloatingTasbihOrb: React.FC<FloatingTasbihOrbProps> = ({
  t,
  language,
  state,
  onIncrement,
  onReset,
  onChangeTarget,
  onChangePreset,
  onHide,
}) => {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [tapRipples, setTapRipples] = useState<number[]>([]);
  const [burstKey, setBurstKey] = useState(0);
  const [customTargetInput, setCustomTargetInput] = useState('');
  const isRtl = isRtlLanguage(language);
  useBackCloseHandler(isPanelOpen, () => setIsPanelOpen(false));

  const orb = useDraggableEdgeOrb({
    storageKey: 'hisn_floating_tasbih_pos_v1',
    defaultEdge: isRtl ? 'right' : 'left',
    defaultBottomOffset: 178,
    width: 64,
    height: 64,
  });

  const panelPos = useDraggableVerticalPopup({
    presetPosition: 'center',
    storageKey: 'hisn_tasbih_panel_y_v1',
    topSafePx: 64,
    bottomSafePx: 74,
  });

  if (!state.enabled || typeof document === 'undefined') return null;

  const activePreset =
    FLOATING_DHIKR_PRESETS.find((p) => p.id === state.presetId) ?? FLOATING_DHIKR_PRESETS[0];

  const hasTarget = state.target > 0;
  const reachedTarget = hasTarget && state.count > 0 && state.count % state.target === 0;
  const progressPct = hasTarget
    ? state.count === 0
      ? 0
      : state.count % state.target === 0
        ? 100
        : Math.round(((state.count % state.target) / state.target) * 100)
    : 100;

  const radius = 26;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (progressPct / 100) * circ;

  const triggerGoldenRipple = () => {
    const id = Date.now() + Math.random();
    setBurstKey((k) => k + 1);
    setTapRipples((prev) => [...prev.slice(-2), id]);
    window.setTimeout(() => {
      setTapRipples((prev) => prev.filter((item) => item !== id));
    }, 950);
  };

  const handleTap = () => {
    if (orb.shouldBlockClick()) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      const willReach = hasTarget && (state.count + 1) % state.target === 0;
      navigator.vibrate(willReach ? [22, 35, 24] : 14);
    }
    triggerGoldenRipple();
    onIncrement();
  };

  const applyCustomTarget = (val: string) => {
    setCustomTargetInput(val);
    const parsed = parseInt(val, 10);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1000000) {
      onChangeTarget(parsed);
    }
  };

  return createPortal(
    <AnimatePresence mode="wait">
      {!isPanelOpen ? (
        <div
          key="floating-tasbih-orb"
          className="fixed left-0 top-0 z-40 pointer-events-none"
          style={{
            transform: `translate3d(${orb.pos.x}px, ${orb.pos.y}px, 0)`,
            transition: orb.isDragging
              ? 'none'
              : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.78 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.78 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto relative overflow-visible"
          >
            {/* Outer Expanding Golden Ripples radiating cleanly outside the orb on each tap */}
            {tapRipples.map((rId) => (
              <React.Fragment key={rId}>
                <span className="tasbih-outer-ripple-1" aria-hidden="true" />
                <span className="tasbih-outer-ripple-2" aria-hidden="true" />
              </React.Fragment>
            ))}

            {/* Overlapping Circular Settings Button on the Left side, embedded 50% (14px) into the orb to save space */}
            <button
              type="button"
              data-no-drag="true"
              onClick={(e) => {
                e.stopPropagation();
                setIsPanelOpen(true);
              }}
              className="absolute z-20 w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer shadow-md transition-transform hover:scale-110 active:scale-95"
              style={{
                ...(orb.edge === 'left' ? { right: '-14px' } : { left: '-14px' }),
                top: '6px',
                borderColor: 'var(--border-luminous)',
                color: 'var(--accent)',
                backgroundColor: 'var(--bg-orb-glass)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
              }}
              aria-label={t.floatingTasbihExpandPanel}
              title={t.floatingTasbihExpandPanel}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            {/* Primary Draggable Quick-Tap Counter Orb */}
            <button
              type="button"
              onPointerDown={orb.handlePointerDown}
              onClick={handleTap}
              className={`relative w-16 h-16 rounded-full border flex items-center justify-center select-none touch-none overflow-visible ${
                orb.isDragging
                  ? 'scale-105 cursor-grabbing'
                  : 'cursor-grab transition-transform active:scale-95 hover:scale-105 popup-breathing-bob'
              } shadow-xl`}
              style={{
                borderColor: 'rgba(var(--accent-rgb), 0.36)',
                background:
                  'radial-gradient(circle at 30% 28%, rgba(var(--accent-rgb), 0.18), var(--bg-orb-glass) 74%)',
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                boxShadow: orb.isDragging
                  ? '0 14px 30px -6px rgba(var(--accent-rgb), 0.45)'
                  : '0 8px 22px -6px rgba(0, 0, 0, 0.25), 0 0 18px -6px rgba(var(--accent-rgb), 0.35)',
              }}
              aria-label={`${t.floatingTasbihTitle}: ${state.count}`}
            >
              <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90 pointer-events-none">
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke="rgba(var(--accent-rgb), 0.22)"
                  strokeWidth="5"
                />
                <circle
                  cx="32"
                  cy="32"
                  r={radius}
                  fill="none"
                  stroke={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={circ}
                  strokeDashoffset={dashOffset}
                  style={{ transition: 'stroke-dashoffset 200ms ease-out' }}
                />
              </svg>

              <span className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-1">
                <span
                  className="text-base font-extrabold tabular-nums leading-none"
                  style={{ color: reachedTarget ? 'var(--accent-gold)' : 'var(--text-primary)' }}
                  dir="ltr"
                >
                  {state.count}
                </span>
                <span
                  className="text-[10px] font-bold tabular-nums mt-0.5 leading-none"
                  style={{ color: 'var(--accent)' }}
                  dir="ltr"
                >
                  {hasTarget ? `/ ${state.target}` : '∞'}
                </span>
              </span>
            </button>
          </motion.div>
        </div>
      ) : (
        <div
          key="floating-tasbih-panel"
          ref={panelPos.containerRef}
          className={`fixed z-40 pointer-events-none ${
            orb.edge === 'left' ? 'left-3 sm:left-6' : 'right-3 sm:right-6'
          }`}
          style={{
            top: `${panelPos.topPx}px`,
            transition: panelPos.isDragging
              ? 'none'
              : 'top 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-label={t.floatingTasbihTitle}
            title={t.popupDragHint}
            onPointerDown={panelPos.handleDragPointerDown}
            className={`pointer-events-auto touch-pan-y box-border w-[min(330px,92vw)] max-w-[92vw] glass-panel rounded-3xl p-4 pt-2 border shadow-2xl max-h-[76dvh] overflow-y-auto overscroll-contain space-y-3 select-none touch-none ${
              panelPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-luminous)',
              boxShadow:
                '0 22px 52px -12px rgba(0, 0, 0, 0.48), 0 0 28px -8px rgba(var(--accent-rgb), 0.30)',
            }}
          >
            {/* Vertical Drag Handle Bar */}
            <div
              onPointerDown={panelPos.handleDragPointerDown}
              title={t.popupDragHint}
              className={`flex items-center justify-between gap-2 -mx-1 px-1 pb-1 select-none touch-none ${
                panelPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <button
                type="button"
                data-no-popup-drag="true"
                disabled={!panelPos.canMoveUp}
                onClick={(e) => {
                  e.stopPropagation();
                  panelPos.nudgeByPresetStep('up');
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
                    panelPos.isDragging ? 'w-14 opacity-95' : 'w-10 opacity-45'
                  }`}
                  style={{
                    backgroundColor: panelPos.isDragging ? 'var(--accent)' : 'var(--text-muted)',
                  }}
                />
              </div>
              <button
                type="button"
                data-no-popup-drag="true"
                disabled={!panelPos.canMoveDown}
                onClick={(e) => {
                  e.stopPropagation();
                  panelPos.nudgeByPresetStep('down');
                }}
                className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-25 hover-surface transition-opacity shrink-0"
                style={{ color: 'var(--text-muted)' }}
                aria-label={t.popupMoveDown}
                title={t.popupMoveDown}
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-8 h-8 rounded-xl flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                    borderColor: 'var(--border-luminous)',
                    color: 'var(--accent)',
                  }}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {t.floatingTasbihTitle}
                  </div>
                  <div className="text-[11px] tabular-nums" style={{ color: 'var(--accent-gold)' }} dir="ltr">
                    {state.count} {hasTarget ? `/ ${state.target}` : '· ∞'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsPanelOpen(false)}
                  className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-colors"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                  aria-label={t.orbMinimizeLabel}
                  title={t.orbMinimizeLabel}
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPanelOpen(false);
                    onHide();
                  }}
                  className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-colors"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                  aria-label={t.floatingTasbihHideBtn}
                  title={t.floatingTasbihHideBtn}
                >
                  <EyeOff className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Dhikr Text Box */}
            <div
              className="rounded-2xl p-3 border text-center space-y-1"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {activePreset.arabic ? (
                <>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-amiri text-lg font-bold leading-relaxed"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {activePreset.arabic}
                  </p>
                  {language !== 'ar' && (
                    <p
                      dir={isRtl ? 'rtl' : 'ltr'}
                      className="text-xs leading-snug"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {activePreset.meaning[language]}
                    </p>
                  )}
                </>
              ) : (
                <p
                  dir={isRtl ? 'rtl' : 'ltr'}
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {language === 'ar'
                    ? t.floatingTasbihFreeMode
                    : activePreset.meaning[language]}
                </p>
              )}
            </div>

            {/* Select Dhikr Preset */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                {t.floatingTasbihSelectDhikr}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FLOATING_DHIKR_PRESETS.map((preset) => {
                  const selected = preset.id === activePreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangePreset(preset.id)}
                      className="touch-pan-y select-none px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: selected
                          ? 'rgba(var(--accent-rgb), 0.18)'
                          : 'var(--bg-surface)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                        color: selected ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {preset.shortLabel[language] ?? preset.shortLabel.ar}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target Selector + Custom Numeric Input */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold" style={{ color: 'var(--accent-gold)' }}>
                {t.floatingTasbihTargetLabel}
              </label>
              <div className="grid grid-cols-5 gap-1.5" dir="ltr">
                {TARGET_PRESETS.map((val) => {
                  const active = state.target === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setCustomTargetInput('');
                        onChangeTarget(val);
                      }}
                      className="touch-pan-y select-none py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer tabular-nums transition-colors"
                      style={{
                        backgroundColor: active
                          ? 'rgba(var(--accent-gold-rgb), 0.2)'
                          : 'var(--bg-surface)',
                        borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                      }}
                    >
                      {val === 0 ? '∞' : val}
                    </button>
                  );
                })}
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={customTargetInput}
                  onChange={(e) => applyCustomTarget(e.target.value)}
                  placeholder={t.floatingTasbihCustomTargetPlaceholder}
                  className="py-1.5 px-1.5 rounded-xl border text-[11px] font-bold text-center tabular-nums focus:outline-none focus:ring-1"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor:
                      !TARGET_PRESETS.includes(state.target as (typeof TARGET_PRESETS)[number])
                        ? 'var(--accent-gold)'
                        : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            {/* Actions Footer: +1 Tap Button & Reset */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onReset}
                className="touch-pan-y select-none px-3.5 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.floatingTasbihReset}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                    navigator.vibrate(14);
                  }
                  setBurstKey((k) => k + 1);
                  onIncrement();
                }}
                className="touch-pan-y select-none relative flex-1 py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-95"
                style={{
                  background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                  color: 'var(--accent-contrast)',
                  boxShadow: '0 8px 20px -6px rgba(var(--accent-rgb), 0.5)',
                }}
              >
                {burstKey > 0 && (
                  <span key={burstKey} className="tap-burst-ring" aria-hidden="true" />
                )}
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="whitespace-normal break-words leading-snug">{t.tapNowLabel}</span>
                <span className="tabular-nums" dir="ltr">
                  ({state.count})
                </span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
