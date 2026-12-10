import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDownToLine,
  Award,
  Bell,
  BellPlus,
  BellRing,
  CalendarClock,
  Check,
  ChevronDown,
  Clock,
  Crown,
  Maximize2,
  MoonStar,
  RefreshCw,
  Repeat,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  Waves,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AbsoluteDhikrCategory,
  DailyTasbihLog,
  FastingReminderConfig,
  PopupAnimationOption,
  PopupStyleOption,
  ReminderFrequency,
  ReminderRule,
  SunnahAlertsConfig,
} from '../types/hisn';
import type { Translations } from '../data/i18n';
import {
  hasHisnNativeBridge,
  isNativePlatform,
  launchNativeTasbih,
  requestNativeExactAlarm,
  showNativeCapsule,
  showNativeStyledPopup,
} from '../services/nativeNotifications';
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';

interface RemindMeViewProps {
  t: Translations;
  reminders: ReminderRule[];
  tasbihLog: DailyTasbihLog;
  popupStyle: PopupStyleOption;
  popupAnimation: PopupAnimationOption;
  onUpdatePopupSettings: (style: PopupStyleOption, anim: PopupAnimationOption) => void;
  permissionState: NotificationPermission | 'unsupported';
  onRequestPermission: () => void;
  onAddReminder: (rule: Omit<ReminderRule, 'id'>) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onTestPopup: (category?: AbsoluteDhikrCategory) => void;
  sunnahAlerts: SunnahAlertsConfig;
  onToggleSunnahAlert: (key: keyof SunnahAlertsConfig) => void;
  floatingTasbihEnabled: boolean;
  onToggleFloatingTasbih: () => void;
  fastingConfig: FastingReminderConfig;
  onUpdateFastingConfig: (partial: Partial<FastingReminderConfig>) => void;
  onTestFastingAlert: () => void;
}

const CATEGORY_LIST: AbsoluteDhikrCategory[] = [
  'baqiyat',
  'salawat',
  'istighfar',
  'hawqala',
  'jawami',
  'custom',
];

const POPUP_STYLES: PopupStyleOption[] = [
  'dynamic-island',
  'glass-card',
  'islamic-frame',
  'side-ribbon',
  'floating-bubble',
];

const POPUP_ANIMATIONS: PopupAnimationOption[] = [
  'slide-top',
  'glow-fade',
  'elastic-bounce',
  'center-expand',
];

const PopupStyleMiniIcon: React.FC<{ styleId: PopupStyleOption; active: boolean }> = ({
  styleId,
  active,
}) => {
  const stroke = active ? 'var(--accent)' : 'var(--text-secondary)';
  const gold = 'var(--accent-gold)';

  if (styleId === 'dynamic-island') {
    return (
      <svg viewBox="0 0 44 32" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="40" height="28" rx="6" fill="rgba(var(--accent-rgb), 0.06)" stroke={stroke} strokeOpacity="0.28" />
        <rect x="8" y="6" width="28" height="9" rx="4.5" fill="#070b12" stroke={stroke} strokeWidth="1.2" />
        <circle cx="13" cy="10.5" r="2" fill="var(--accent)" />
        <line x1="18" y1="10.5" x2="31" y2="10.5" stroke="#e2e8f0" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (styleId === 'glass-card') {
    return (
      <svg viewBox="0 0 44 32" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="40" height="28" rx="6" fill="rgba(var(--accent-rgb), 0.06)" stroke={stroke} strokeOpacity="0.28" />
        <rect x="6" y="5" width="32" height="15" rx="4" fill="rgba(var(--accent-rgb), 0.16)" stroke={stroke} strokeWidth="1.2" />
        <line x1="11" y1="10.5" x2="33" y2="10.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        <line x1="15" y1="15" x2="29" y2="15" stroke={gold} strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  if (styleId === 'islamic-frame') {
    return (
      <svg viewBox="0 0 44 32" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="40" height="28" rx="6" fill="rgba(var(--accent-gold-rgb), 0.07)" stroke={gold} strokeOpacity="0.35" />
        <rect x="6" y="5" width="32" height="16" rx="4" fill="rgba(var(--accent-gold-rgb), 0.14)" stroke={gold} strokeWidth="1.3" />
        <rect x="8.5" y="7.5" width="27" height="11" rx="2.5" fill="none" stroke={gold} strokeOpacity="0.55" strokeWidth="0.7" />
        <rect x="19" y="10" width="6" height="6" transform="rotate(45 22 13)" fill="none" stroke={gold} strokeWidth="1" />
      </svg>
    );
  }

  if (styleId === 'side-ribbon') {
    return (
      <svg viewBox="0 0 44 32" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="40" height="28" rx="6" fill="rgba(var(--accent-rgb), 0.06)" stroke={stroke} strokeOpacity="0.28" />
        <rect x="4" y="8" width="25" height="14" rx="3.5" fill="rgba(var(--accent-rgb), 0.18)" stroke={stroke} strokeWidth="1.2" />
        <circle cx="23.5" cy="15" r="3.6" fill="var(--accent)" />
        <line x1="7.5" y1="13" x2="17" y2="13" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
        <line x1="7.5" y1="17" x2="15" y2="17" stroke={stroke} strokeOpacity="0.6" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 44 32" className="w-11 h-8 shrink-0" aria-hidden="true">
      <rect x="2" y="2" width="40" height="28" rx="6" fill="rgba(var(--accent-rgb), 0.06)" stroke={stroke} strokeOpacity="0.28" />
      <circle cx="32" cy="20" r="6.5" fill="rgba(var(--accent-rgb), 0.22)" stroke={stroke} strokeWidth="1.3" />
      <circle cx="32" cy="20" r="4.5" fill="none" stroke={gold} strokeWidth="1" strokeDasharray="18 6" />
      <polygon points="32,17 34.8,20 32,23 29.2,20" fill={stroke} />
    </svg>
  );
};

const AnimationMiniIcon: React.FC<{ animId: PopupAnimationOption; active: boolean }> = ({
  animId,
  active,
}) => {
  const color = active ? 'var(--accent-gold)' : 'var(--text-secondary)';
  if (animId === 'slide-top') return <ArrowDownToLine className="w-4 h-4 shrink-0" style={{ color }} />;
  if (animId === 'glow-fade') return <Sparkles className="w-4 h-4 shrink-0" style={{ color }} />;
  if (animId === 'elastic-bounce') return <Waves className="w-4 h-4 shrink-0" style={{ color }} />;
  return <Maximize2 className="w-4 h-4 shrink-0" style={{ color }} />;
};

const HOUR_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const BASE_MINUTE_STEPS = ['00', '05', '10', '15', '20', '25', '30', '35', '40', '45', '50', '55'];

function parse24hTimeExact(hhmm: string) {
  const [hStr, mStr] = (hhmm || '05:00').split(':');
  const h24 = Number.isFinite(Number(hStr)) ? Math.max(0, Math.min(23, Number(hStr))) : 5;
  const mRaw = Number.isFinite(Number(mStr)) ? Math.max(0, Math.min(59, Number(mStr))) : 0;
  const period: 'am' | 'pm' = h24 >= 12 ? 'pm' : 'am';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const minute = String(mRaw).padStart(2, '0');
  return { hour12, minute, period };
}

function build24hTime(hour12: number, minute: string, period: 'am' | 'pm'): string {
  let h24 = hour12 % 12;
  if (period === 'pm') h24 += 12;
  return `${String(h24).padStart(2, '0')}:${minute}`;
}

interface DigitalTimePickerProps {
  value: string;
  onChange: (nextHhmm: string) => void;
  hourLabel: string;
  minuteLabel: string;
  amLabel: string;
  pmLabel: string;
  idPrefix: string;
  amPmLayoutId: string;
}

const DigitalTimePicker: React.FC<DigitalTimePickerProps> = ({
  value,
  onChange,
  hourLabel,
  minuteLabel,
  amLabel,
  pmLabel,
  idPrefix,
  amPmLayoutId,
}) => {
  const { hour12, minute, period } = parse24hTimeExact(value);
  const minuteOptions = BASE_MINUTE_STEPS.includes(minute)
    ? BASE_MINUTE_STEPS
    : [...BASE_MINUTE_STEPS, minute].sort();

  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useBackCloseHandler(isOpen, () => setIsOpen(false));

  useEffect(() => {
    if (!isOpen) return;
    const scrollTimer = window.setTimeout(() => {
      popoverRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 60);

    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => {
      window.clearTimeout(scrollTimer);
      document.removeEventListener('pointerdown', handleOutside);
    };
  }, [isOpen]);

  const hourStr = String(hour12).padStart(2, '0');

  return (
    <div ref={containerRef} className="relative space-y-2.5">
      {/* Compact Digital Trigger + Inline AM/PM Switch */}
      <div className="grid grid-cols-3 gap-2.5 items-end" dir="ltr">
        <div className="col-span-2 space-y-1">
          <div className="grid grid-cols-2 gap-2.5 text-center">
            <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {hourLabel}
            </span>
            <span className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {minuteLabel}
            </span>
          </div>
          <button
            id={`${idPrefix}-time-trigger`}
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            aria-expanded={isOpen}
            className="touch-pan-y select-none w-full h-11 px-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors"
            style={{
              backgroundColor: isOpen ? 'rgba(var(--accent-rgb), 0.12)' : 'var(--bg-surface)',
              borderColor: isOpen ? 'var(--accent)' : 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex-1 flex items-center justify-center gap-2 text-base font-bold tabular-nums">
              <span
                className="px-2 py-0.5 rounded-lg"
                style={{
                  backgroundColor: isOpen ? 'rgba(var(--accent-rgb), 0.16)' : 'transparent',
                  color: isOpen ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {hourStr}
              </span>
              <span style={{ color: 'var(--accent-gold)' }}>:</span>
              <span
                className="px-2 py-0.5 rounded-lg"
                style={{
                  backgroundColor: isOpen ? 'rgba(var(--accent-rgb), 0.16)' : 'transparent',
                  color: isOpen ? 'var(--accent)' : 'var(--text-primary)',
                }}
              >
                {minute}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                isOpen ? 'rotate-180' : ''
              }`}
              style={{ color: isOpen ? 'var(--accent)' : 'var(--text-muted)' }}
            />
          </button>
        </div>

        {/* Sleek Inline AM/PM Switch */}
        <div
          className="relative grid grid-cols-2 gap-1 p-1 rounded-xl border h-11"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {(['am', 'pm'] as const).map((p) => {
            const active = period === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onChange(build24hTime(hour12, minute, p))}
                className="touch-pan-y select-none relative rounded-lg text-[11px] font-bold cursor-pointer transition-colors"
                style={{
                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                {active && (
                  <motion.span
                    layoutId={amPmLayoutId}
                    transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                    className="absolute inset-0 rounded-lg pointer-events-none"
                    style={{
                      backgroundColor: 'var(--accent)',
                      boxShadow: '0 0 16px 1px rgba(var(--accent-rgb), 0.45)',
                    }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{p === 'am' ? amLabel : pmLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Glassmorphic Popover Time Picker (Hours 01..12 + Minutes 00..55 in grid-cols-4 + AM/PM) */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            ref={popoverRef}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="glass-strong rounded-2xl p-3.5 sm:p-4 border shadow-2xl space-y-3.5"
            style={{
              backgroundColor: 'var(--bg-surface-strong)',
              borderColor: 'var(--border-luminous)',
            }}
            dir="ltr"
          >
            {/* Popover Top Preview & AM/PM Switch + Done Button */}
            <div
              className="flex items-center justify-between gap-2 pb-2.5 border-b"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span
                  className="text-sm font-bold tabular-nums"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {hourStr}:{minute} {period === 'am' ? amLabel : pmLabel}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div
                  className="relative grid grid-cols-2 gap-1 p-0.5 rounded-lg border"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {(['am', 'pm'] as const).map((p) => {
                    const active = period === p;
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => onChange(build24hTime(hour12, minute, p))}
                        className="touch-pan-y select-none relative px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors"
                        style={{
                          color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId={`${amPmLayoutId}-popover`}
                            transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                            className="absolute inset-0 rounded-md pointer-events-none"
                            style={{
                              backgroundColor: 'var(--accent)',
                              boxShadow: '0 0 12px rgba(var(--accent-rgb), 0.45)',
                            }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{p === 'am' ? amLabel : pmLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="touch-pan-y select-none w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--accent-contrast)',
                  }}
                  aria-label="Done"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                </button>
              </div>
            </div>

            {/* Two Clean Grid Columns: Hours (01..12) + Minutes (00..55) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Hours Column (01 - 12) */}
              <div className="space-y-1.5">
                <span
                  className="block text-[11px] font-semibold text-center"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {hourLabel}
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {HOUR_OPTIONS.map((h) => {
                    const active = hour12 === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => onChange(build24hTime(h, minute, period))}
                        className="touch-pan-y select-none min-h-[44px] rounded-lg border text-xs font-bold tabular-nums cursor-pointer transition-all active:scale-95"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'var(--bg-canvas)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-contrast)' : 'var(--text-primary)',
                          boxShadow: active ? '0 0 12px rgba(var(--accent-rgb), 0.42)' : 'none',
                        }}
                      >
                        {String(h).padStart(2, '0')}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Minutes Column (00 - 55) */}
              <div className="space-y-1.5">
                <span
                  className="block text-[11px] font-semibold text-center"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {minuteLabel}
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {minuteOptions.map((m) => {
                    const active = minute === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onChange(build24hTime(hour12, m, period))}
                        className="touch-pan-y select-none min-h-[44px] rounded-lg border text-xs font-bold tabular-nums cursor-pointer transition-all active:scale-95"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'var(--bg-canvas)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent-contrast)' : 'var(--text-primary)',
                          boxShadow: active ? '0 0 12px rgba(var(--accent-rgb), 0.42)' : 'none',
                        }}
                      >
                        {m}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const RemindMeView: React.FC<RemindMeViewProps> = ({
  t,
  reminders,
  tasbihLog,
  popupStyle,
  popupAnimation,
  onUpdatePopupSettings,
  permissionState,
  onRequestPermission,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onTestPopup,
  sunnahAlerts,
  onToggleSunnahAlert,
  floatingTasbihEnabled,
  onToggleFloatingTasbih,
  fastingConfig,
  onUpdateFastingConfig,
  onTestFastingAlert,
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<AbsoluteDhikrCategory>('auto');
  const [customText, setCustomText] = useState('');
  const [frequency, setFrequency] = useState<ReminderFrequency>('smart-random');
  const [dailyTime, setDailyTime] = useState('05:00');
  const [targetCountChoice, setTargetCountChoice] = useState<number>(0);

  const isNative = isNativePlatform();
  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;
  const [nativeFeedback, setNativeFeedback] = useState<string | null>(null);

  const handleLaunchFloatingTasbih = () => {
    if (typeof window !== 'undefined' && (window as any).HisnNative?.launchTasbih) {
      (window as any).HisnNative.launchTasbih();
    } else {
      launchNativeTasbih();
      onToggleFloatingTasbih();
    }
    setNativeFeedback(t.nativeActionSuccessToast);
    window.setTimeout(() => setNativeFeedback(null), 3000);
  };

  const handlePreviewCapsule = () => {
    if (typeof window !== 'undefined' && (window as any).HisnNative?.showStyledPopup) {
      (window as any).HisnNative.showStyledPopup(
        popupStyle,
        t.nativeCapsuleDefaultTitle,
        'سُبحان الله وبحمده، سُبحان الله العظيم',
        33,
        popupAnimation
      );
    } else if (typeof window !== 'undefined' && (window as any).HisnNative?.showCapsule) {
      (window as any).HisnNative.showCapsule(t.nativeCapsuleDefaultTitle);
    } else {
      showNativeStyledPopup(
        popupStyle,
        t.nativeCapsuleDefaultTitle,
        'سُبحان الله وبحمده، سُبحان الله العظيم',
        33,
        popupAnimation
      );
      onTestPopup('salawat');
    }
    setNativeFeedback(t.nativeActionSuccessToast);
    window.setTimeout(() => setNativeFeedback(null), 3000);
  };

  const handleConfigureExactAlarm = () => {
    if (typeof window !== 'undefined' && (window as any).HisnNative?.requestExactAlarm) {
      (window as any).HisnNative.requestExactAlarm();
    } else {
      requestNativeExactAlarm();
      onRequestPermission();
    }
    setNativeFeedback(t.nativeExactAlarmGrantedToast);
    window.setTimeout(() => setNativeFeedback(null), 3500);
  };

  useBodyScrollLock(isAdding);
  useBackCloseHandler(isAdding, () => setIsAdding(false));

  const intervalOptions: { id: ReminderFrequency; label: string }[] = [
    { id: '10m', label: t.freq10m },
    { id: '15m', label: t.freq15m },
    { id: '30m', label: t.freq30m },
    { id: '1h', label: t.freq1h },
    { id: '3h', label: t.freq3h },
    { id: '5h', label: t.freq5h },
  ];

  const tasbihCountChoices = [0, 3, 7, 10, 33, 100];

  const timePresets = [
    { id: 'fajr', label: t.presetFajr, time: '05:00' },
    { id: 'duha', label: t.presetDuha, time: '09:00' },
    { id: 'asr', label: t.presetAsr, time: '15:30' },
    { id: 'maghrib', label: t.presetMaghrib, time: '18:15' },
    { id: 'sleep', label: t.presetSleep, time: '22:30' },
  ];

  const formatDisplayTime = (hhmm: string) => {
    const { hour12, minute, period } = parse24hTimeExact(hhmm);
    const periodLabel = period === 'am' ? t.amLabel : t.pmLabel;
    return `${String(hour12).padStart(2, '0')}:${minute} ${periodLabel}`;
  };

  const getFrequencyLabel = (rule: ReminderRule) => {
    if (rule.frequency === 'smart-random') return t.freqSmartRandom;
    if (rule.frequency === '10m') return t.freq10m;
    if (rule.frequency === '15m') return t.freq15m;
    if (rule.frequency === '30m') return t.freq30m;
    if (rule.frequency === '1h') return t.freq1h;
    if (rule.frequency === '3h') return t.freq3h;
    if (rule.frequency === '5h') return t.freq5h;
    return `${t.freqDaily} · ${formatDisplayTime(rule.dailyTime)}`;
  };

  const { hour12, minute, period } = parse24hTimeExact(dailyTime);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = customText.trim();
    if (selectedCategory === 'custom' && !cleaned) return;

    onAddReminder({
      enabled: true,
      category: selectedCategory,
      title: t.absoluteCategories[selectedCategory],
      dhikrText: selectedCategory === 'custom' ? cleaned : '',
      isRandom: selectedCategory !== 'custom',
      frequency,
      dailyTime,
      targetCount: targetCountChoice > 0 ? targetCountChoice : undefined,
    });

    setCustomText('');
    setSelectedCategory('auto');
    setFrequency('smart-random');
    setTargetCountChoice(0);
    setIsAdding(false);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Card */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div
            className="relative w-14 h-14 rounded-2xl flex items-center justify-center border shrink-0 breathing-active"
            style={{
              backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
              borderColor: 'var(--border-luminous)',
              color: 'var(--accent)',
            }}
          >
            <span className="ripple-ring" aria-hidden="true" />
            <BellRing className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="heading-fluid font-bold" style={{ color: 'var(--text-primary)' }}>
              {t.remindTitle}
            </h1>
            <p className="text-sm leading-relaxed max-w-xl" style={{ color: 'var(--text-secondary)' }}>
              {t.remindSubtitle}
            </p>
            <p className="text-xs inline-flex items-center gap-1.5 pt-0.5" style={{ color: 'var(--accent)' }}>
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>{t.absoluteFilterNote}</span>
            </p>
          </div>
        </div>

        {/* Interactive Test Pop-up Notification Button */}
        <button
          type="button"
          onClick={() => onTestPopup()}
          className="min-h-[44px] px-5 py-3 rounded-2xl text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-transform active:scale-[0.98] cursor-pointer"
          style={{
            background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
            color: 'var(--accent-contrast)',
            boxShadow: '0 10px 26px -8px rgba(var(--accent-rgb), 0.55)',
          }}
        >
          <Sparkles className="w-4 h-4" />
          <span>{t.testPopupButton}</span>
        </button>
      </section>

      {/* Android Floating Windows, Tasbih & Exact Alarms Master Control Card */}
      <section
        className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-7 border transition-all duration-300"
        style={{
          borderColor: 'rgba(var(--accent-rgb), 0.38)',
          boxShadow: '0 14px 40px -14px rgba(var(--accent-rgb), 0.25)',
        }}
      >
        {/* Decorative background radial ambient lights */}
        <div
          className="absolute -top-20 -end-20 w-52 h-52 rounded-full blur-3xl pointer-events-none opacity-25"
          style={{ background: 'var(--accent)' }}
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-20 -start-20 w-52 h-52 rounded-full blur-3xl pointer-events-none opacity-20"
          style={{ background: 'var(--accent-gold)' }}
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-5">
          {/* Card Header & Exact Precision Badge */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
            <div className="flex items-start gap-3.5 min-w-0">
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center border shrink-0 relative breathing-active"
                style={{
                  backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                  borderColor: 'var(--border-luminous)',
                  color: 'var(--accent)',
                }}
              >
                <Smartphone className="w-6 h-6" />
                <span
                  className="absolute -top-1 -end-1 w-3.5 h-3.5 rounded-full border-2"
                  style={{
                    backgroundColor: 'var(--accent-gold)',
                    borderColor: 'var(--bg-surface)',
                  }}
                  aria-hidden="true"
                />
              </div>

              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base sm:text-lg font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {t.nativeControlsTitle}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t.nativeControlsSubtitle}
                </p>
              </div>
            </div>

            {/* Precision Badge */}
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-xs font-semibold self-start sm:self-center shrink-0"
              style={{
                backgroundColor: 'rgba(var(--accent-rgb), 0.08)',
                borderColor: 'rgba(var(--accent-rgb), 0.32)',
                color: 'var(--accent)',
              }}
            >
              <span className="w-2 h-2 rounded-full animate-ping" style={{ backgroundColor: 'var(--accent)' }} />
              <span>{t.nativeExactAlarmBadge}</span>
            </div>
          </div>

          {/* Interactive Feedback Toast */}
          <AnimatePresence>
            {nativeFeedback && (
              <motion.div
                initial={{ opacity: 0, y: -6, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -4, scale: 0.98 }}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-xs font-medium shadow-sm"
                style={{
                  backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                  borderColor: 'var(--accent)',
                  color: 'var(--text-primary)',
                }}
              >
                <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                <span>{nativeFeedback}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* 3 Interactive One-Touch Action Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-4 pt-1">
            {/* Button 1: Launch Floating Tasbih */}
            <button
              type="button"
              onClick={handleLaunchFloatingTasbih}
              className="group relative flex flex-col justify-between text-start p-4 sm:p-4.5 rounded-2xl border transition-all duration-200 cursor-pointer active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center border transition-transform group-hover:scale-110"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
                      borderColor: 'rgba(var(--accent-rgb), 0.3)',
                      color: 'var(--accent)',
                    }}
                  >
                    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
                      <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.8" strokeDasharray="2.3 2.5" />
                      <circle cx="12" cy="12" r="2.8" fill="var(--accent-gold)" />
                    </svg>
                  </div>
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider border"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.08)',
                      borderColor: 'rgba(var(--accent-rgb), 0.22)',
                      color: 'var(--accent)',
                    }}
                  >
                    Overlay
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>
                    {t.nativeLaunchTasbihBtn}
                  </h3>
                  <p className="text-[11px] leading-relaxed mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                    {t.nativeLaunchTasbihDesc}
                  </p>
                </div>
              </div>

              <div
                className="mt-3.5 pt-2.5 border-t w-full flex items-center justify-between text-xs font-semibold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent)',
                }}
              >
                <span>{floatingTasbihEnabled ? t.floatingTasbihHideBtn : t.floatingTasbihShowBtn}</span>
                <span className="text-base transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1">→</span>
              </div>
            </button>

            {/* Button 2: Preview Popup Capsule */}
            <button
              type="button"
              onClick={handlePreviewCapsule}
              className="group relative flex flex-col justify-between text-start p-4 sm:p-4.5 rounded-2xl border transition-all duration-200 cursor-pointer active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center border transition-transform group-hover:scale-110"
                    style={{
                      backgroundColor: 'rgba(var(--accent-gold-rgb), 0.12)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider border"
                    style={{
                      backgroundColor: 'rgba(var(--accent-gold-rgb), 0.08)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.25)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    Preview
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>
                    {t.nativePreviewCapsuleBtn}
                  </h3>
                  <p className="text-[11px] leading-relaxed mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                    {t.nativePreviewCapsuleDesc}
                  </p>
                </div>
              </div>

              <div
                className="mt-3.5 pt-2.5 border-t w-full flex items-center justify-between text-xs font-semibold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent-gold)',
                }}
              >
                <span>{t.testPopupButton}</span>
                <span className="text-base transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1">→</span>
              </div>
            </button>

            {/* Button 3: Exact AlarmManager Permission */}
            <button
              type="button"
              onClick={handleConfigureExactAlarm}
              className="group relative flex flex-col justify-between text-start p-4 sm:p-4.5 rounded-2xl border transition-all duration-200 cursor-pointer active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center border transition-transform group-hover:scale-110"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
                      borderColor: 'rgba(var(--accent-rgb), 0.3)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Clock className="w-5 h-5" />
                  </div>
                  <span
                    className="text-[10px] px-2 py-0.5 rounded-md font-bold uppercase tracking-wider border"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.08)',
                      borderColor: 'rgba(var(--accent-rgb), 0.2)',
                      color: 'var(--accent)',
                    }}
                  >
                    Exact
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>
                    {t.nativeExactAlarmBtn}
                  </h3>
                  <p className="text-[11px] leading-relaxed mt-1 line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                    {t.nativeExactAlarmDesc}
                  </p>
                </div>
              </div>

              <div
                className="mt-3.5 pt-2.5 border-t w-full flex items-center justify-between text-xs font-semibold"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--accent)',
                }}
              >
                <span>{t.enableAlertsButton}</span>
                <span className="text-base transition-transform group-hover:translate-x-1 rtl:group-hover:-translate-x-1">→</span>
              </div>
            </button>
          </div>
        </div>
      </section>

      {/* Pop-up Customization Studio */}
      <section className="glass-panel rounded-3xl p-5 sm:p-7 space-y-6">
        <div>
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.popupStudioTitle}
          </h2>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {t.popupStudioSubtitle}
          </p>
        </div>

        {/* 1. Five Ultra-Modern Pop-up Templates */}
        <div className="space-y-3">
          <label className="block text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            {t.popupStyleLabel}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {POPUP_STYLES.map((styleId) => {
              const active = popupStyle === styleId;
              return (
                <button
                  key={styleId}
                  type="button"
                  onClick={() => onUpdatePopupSettings(styleId, popupAnimation)}
                  className="touch-pan-y select-none flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-start cursor-pointer transition-all active:scale-[0.98]"
                  style={{
                    backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <PopupStyleMiniIcon styleId={styleId} active={active} />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div
                        className="text-xs sm:text-sm font-bold leading-snug"
                        style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                      >
                        {t.popupStyles[styleId]}
                      </div>
                      <p className="text-[11px] leading-snug opacity-80" style={{ color: 'var(--text-secondary)' }}>
                        {t.popupStyleDescs[styleId]}
                      </p>
                    </div>
                  </div>
                  {active && (
                    <span
                      className="w-6 h-6 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Entrance & Exit Animations */}
        <div className="space-y-3">
          <label className="block text-xs font-semibold" style={{ color: 'var(--accent)' }}>
            {t.popupAnimationStyleLabel}
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {POPUP_ANIMATIONS.map((animId) => {
              const active = popupAnimation === animId;
              return (
                <button
                  key={animId}
                  type="button"
                  onClick={() => onUpdatePopupSettings(popupStyle, animId)}
                  className="touch-pan-y select-none flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-xs font-semibold text-start cursor-pointer transition-all active:scale-[0.98]"
                  style={{
                    backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.16)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-gold)' : 'var(--text-primary)',
                  }}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <AnimationMiniIcon animId={animId} active={active} />
                    <span className="leading-snug">{t.popupAnimations[animId]}</span>
                  </span>
                  {active && (
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                      style={{ backgroundColor: 'var(--accent-gold)', color: 'var(--accent-contrast)' }}
                    >
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Daily Notification Tasbih Log Card */}
      <section className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span
            className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
              borderColor: 'rgba(var(--accent-gold-rgb), 0.28)',
              color: 'var(--accent-gold)',
            }}
          >
            <Award className="w-5 h-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {t.dailyTasbihTitle}
            </h2>
            <p className="text-xs mt-0.5 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
              <strong style={{ color: 'var(--accent)' }}>{tasbihLog.totalCount}</strong>{' '}
              {t.dailyTasbihCountLabel} ·{' '}
              <strong style={{ color: 'var(--accent-gold)' }}>{tasbihLog.completedSessions}</strong>{' '}
              {t.dailyTasbihSessionsLabel}
            </p>
          </div>
        </div>

        {/* Quick Test Category Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {(['baqiyat', 'salawat', 'istighfar', 'hawqala'] as AbsoluteDhikrCategory[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => onTestPopup(cat)}
              className="px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {t.absoluteCategories[cat]}
            </button>
          ))}
        </div>
      </section>

      {/* Floating Independent Tasbih Orb Card */}
      <section
        className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border"
        style={{
          borderColor: floatingTasbihEnabled ? 'var(--border-luminous)' : 'var(--border-subtle)',
        }}
      >
        <div className="flex items-start gap-3.5 min-w-0">
          <span
            className="w-11 h-11 rounded-xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: floatingTasbihEnabled
                ? 'rgba(var(--accent-rgb), 0.16)'
                : 'rgba(var(--accent-gold-rgb), 0.1)',
              borderColor: floatingTasbihEnabled
                ? 'var(--border-luminous)'
                : 'rgba(var(--accent-gold-rgb), 0.25)',
              color: floatingTasbihEnabled ? 'var(--accent)' : 'var(--accent-gold)',
            }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
              <circle
                cx="12"
                cy="12"
                r="8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeDasharray="2.3 2.5"
              />
              <circle cx="12" cy="12" r="2.8" fill="var(--accent-gold)" />
            </svg>
          </span>
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {t.floatingTasbihTitle}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.floatingTasbihSubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleFloatingTasbih}
          aria-pressed={floatingTasbihEnabled}
          className="touch-pan-y select-none px-4 py-2.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-all active:scale-[0.98]"
          style={{
            background: floatingTasbihEnabled
              ? 'rgba(var(--accent-rgb), 0.16)'
              : 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
            borderColor: floatingTasbihEnabled ? 'var(--accent)' : 'transparent',
            color: floatingTasbihEnabled ? 'var(--accent)' : 'var(--accent-contrast)',
          }}
        >
          {floatingTasbihEnabled ? t.floatingTasbihHideBtn : t.floatingTasbihShowBtn}
        </button>
      </section>

      {/* Sunnah & Golden Windows Alerts Card */}
      <section className="glass-panel rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex items-start gap-3.5">
          <span
            className="w-11 h-11 rounded-2xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
              borderColor: 'rgba(var(--accent-gold-rgb), 0.32)',
              color: 'var(--accent-gold)',
            }}
          >
            <Crown className="w-5 h-5" />
          </span>
          <div className="space-y-1 min-w-0">
            <h2 className="text-base sm:text-lg font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {t.sunnahAlertsTitle}
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.sunnahAlertsSubtitle}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          {/* Rawatib 12 */}
          <div
            className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 border"
            style={{ borderColor: sunnahAlerts.rawatib12 ? 'var(--border-luminous)' : 'var(--border-subtle)' }}
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {t.sunnahRawatib12Title}
                </div>
                <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t.sunnahRawatib12Desc}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sunnahAlerts.rawatib12}
              aria-label={t.sunnahRawatib12Title}
              onClick={() => onToggleSunnahAlert('rawatib12')}
              className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
                sunnahAlerts.rawatib12 ? 'justify-end' : 'justify-start'
              }`}
              style={{
                backgroundColor: sunnahAlerts.rawatib12 ? 'var(--accent)' : 'var(--border-subtle)',
                boxShadow: sunnahAlerts.rawatib12 ? '0 0 14px rgba(var(--accent-rgb), 0.4)' : 'none',
              }}
            >
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                className="block w-5 h-5 rounded-full bg-white shadow"
              />
            </button>
          </div>

          {/* Duha & Witr */}
          <div
            className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 border"
            style={{ borderColor: sunnahAlerts.duhaAndWitr ? 'var(--border-luminous)' : 'var(--border-subtle)' }}
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <Sun className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {t.sunnahDuhaWitrTitle}
                </div>
                <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t.sunnahDuhaWitrDesc}
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={sunnahAlerts.duhaAndWitr}
              aria-label={t.sunnahDuhaWitrTitle}
              onClick={() => onToggleSunnahAlert('duhaAndWitr')}
              className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
                sunnahAlerts.duhaAndWitr ? 'justify-end' : 'justify-start'
              }`}
              style={{
                backgroundColor: sunnahAlerts.duhaAndWitr ? 'var(--accent)' : 'var(--border-subtle)',
                boxShadow: sunnahAlerts.duhaAndWitr ? '0 0 14px rgba(var(--accent-rgb), 0.4)' : 'none',
              }}
            >
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                className="block w-5 h-5 rounded-full bg-white shadow"
              />
            </button>
          </div>

          {/* Golden Windows Group */}
          <div className="pt-1 space-y-2.5">
            <div className="text-xs font-semibold px-1" style={{ color: 'var(--accent-gold)' }}>
              {t.sunnahGoldenWindowsGroup}
            </div>

            {/* Friday Last Hour */}
            <div
              className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 border"
              style={{
                borderColor: sunnahAlerts.fridayHour ? 'rgba(var(--accent-gold-rgb), 0.4)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {t.sunnahFridayHourTitle}
                  </div>
                  <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {t.sunnahFridayHourDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sunnahAlerts.fridayHour}
                aria-label={t.sunnahFridayHourTitle}
                onClick={() => onToggleSunnahAlert('fridayHour')}
                className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
                  sunnahAlerts.fridayHour ? 'justify-end' : 'justify-start'
                }`}
                style={{
                  backgroundColor: sunnahAlerts.fridayHour ? 'var(--accent-gold)' : 'var(--border-subtle)',
                  boxShadow: sunnahAlerts.fridayHour ? '0 0 14px rgba(var(--accent-gold-rgb), 0.4)' : 'none',
                }}
              >
                <motion.span
                  layout
                  transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                  className="block w-5 h-5 rounded-full bg-white shadow"
                />
              </button>
            </div>

            {/* Last Third of Night */}
            <div
              className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 border"
              style={{
                borderColor: sunnahAlerts.lastThirdNight ? 'var(--border-luminous)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <MoonStar className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {t.sunnahLastThirdTitle}
                  </div>
                  <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {t.sunnahLastThirdDesc}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={sunnahAlerts.lastThirdNight}
                aria-label={t.sunnahLastThirdTitle}
                onClick={() => onToggleSunnahAlert('lastThirdNight')}
                className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
                  sunnahAlerts.lastThirdNight ? 'justify-end' : 'justify-start'
                }`}
                style={{
                  backgroundColor: sunnahAlerts.lastThirdNight ? 'var(--accent)' : 'var(--border-subtle)',
                  boxShadow: sunnahAlerts.lastThirdNight ? '0 0 14px rgba(var(--accent-rgb), 0.4)' : 'none',
                }}
              >
                <motion.span
                  layout
                  transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                  className="block w-5 h-5 rounded-full bg-white shadow"
                />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Voluntary Fasting Reminder (Mon & Thu & White Days) Card */}
      <section className="glass-panel rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <span
              className="w-11 h-11 rounded-2xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: fastingConfig.enabled
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : 'rgba(var(--accent-gold-rgb), 0.12)',
                borderColor: fastingConfig.enabled
                  ? 'var(--border-luminous)'
                  : 'rgba(var(--accent-gold-rgb), 0.28)',
                color: fastingConfig.enabled ? 'var(--accent)' : 'var(--accent-gold)',
              }}
            >
              <MoonStar className="w-5 h-5" />
            </span>
            <div className="space-y-1 min-w-0">
              <h2 className="text-base sm:text-lg font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                {t.fastingReminderTitle}
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t.fastingReminderSubtitle}
              </p>
            </div>
          </div>

          {/* Toggle Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={fastingConfig.enabled}
            aria-label={t.fastingReminderTitle}
            onClick={() => onUpdateFastingConfig({ enabled: !fastingConfig.enabled })}
            className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
              fastingConfig.enabled ? 'justify-end' : 'justify-start'
            }`}
            style={{
              backgroundColor: fastingConfig.enabled ? 'var(--accent)' : 'var(--border-subtle)',
              boxShadow: fastingConfig.enabled ? '0 0 14px rgba(var(--accent-rgb), 0.4)' : 'none',
            }}
          >
            <motion.span
              layout
              transition={{ type: 'spring', stiffness: 520, damping: 34 }}
              className="block w-5 h-5 rounded-full bg-white shadow"
            />
          </button>
        </div>

        {fastingConfig.enabled && (
          <div className="space-y-4 pt-1 border-t border-[var(--border-subtle)]">
            {/* Mode Switch: Auto vs Custom with Sliding Glow */}
            <div className="space-y-2">
              <div
                className="relative grid grid-cols-2 gap-2 p-1 rounded-2xl border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                {(['auto', 'custom'] as const).map((modeKey) => {
                  const active = fastingConfig.mode === modeKey;
                  return (
                    <button
                      key={modeKey}
                      type="button"
                      onClick={() => onUpdateFastingConfig({ mode: modeKey })}
                      className="touch-pan-y select-none relative py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      style={{
                        color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="fastingModeGlow"
                          transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                          className="absolute inset-0 rounded-xl pointer-events-none"
                          style={{
                            backgroundColor: 'var(--accent)',
                            boxShadow:
                              '0 0 18px 1px rgba(var(--accent-rgb), 0.45), 0 0 8px rgba(var(--accent-gold-rgb), 0.35)',
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-1.5">
                        {modeKey === 'auto' ? (
                          <Sparkles className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>{modeKey === 'auto' ? t.fastingModeAuto : t.fastingModeCustom}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Mode Details */}
            {fastingConfig.mode === 'custom' && (
              <div className="space-y-3.5 p-4 rounded-2xl border bg-black/10" style={{ borderColor: 'var(--border-subtle)' }}>
                {/* Custom Themed Digital Time Picker */}
                <div className="space-y-3 pb-3 border-b border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                      <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
                      {t.fastingNotifyTimeLabel}
                    </span>
                    <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--accent-gold)' }} dir="ltr">
                      {formatDisplayTime(fastingConfig.notifyTime)}
                    </span>
                  </div>
                  <DigitalTimePicker
                    value={fastingConfig.notifyTime}
                    onChange={(nextHhmm) => onUpdateFastingConfig({ notifyTime: nextHhmm })}
                    hourLabel={t.hourLabel}
                    minuteLabel={t.minuteLabel}
                    amLabel={t.amLabel}
                    pmLabel={t.pmLabel}
                    idPrefix="fasting-time"
                    amPmLayoutId="fastingTimePeriodGlow"
                  />
                </div>

                {/* Day Toggles */}
                <div className="space-y-2">
                  {[
                    { key: 'monday', label: t.fastingDayMonday },
                    { key: 'thursday', label: t.fastingDayThursday },
                    { key: 'whiteDays', label: t.fastingDayWhiteDays },
                  ].map(({ key, label }) => {
                    const active = fastingConfig.days[key as keyof typeof fastingConfig.days];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          onUpdateFastingConfig({
                            days: { ...fastingConfig.days, [key]: !active },
                          })
                        }
                        className="touch-pan-y select-none w-full p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        style={{
                          backgroundColor: active ? 'rgba(var(--accent-rgb), 0.12)' : 'var(--bg-surface)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        <span>{label}</span>
                        <span
                          className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'transparent',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: 'var(--accent-contrast)',
                          }}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Test Fasting Alert Button */}
            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={onTestFastingAlert}
                className="touch-pan-y select-none px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                style={{
                  backgroundColor: 'rgba(var(--accent-gold-rgb), 0.12)',
                  borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                  color: 'var(--accent-gold)',
                }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t.fastingTestNotificationBtn}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Browser Notifications Permission Row (hidden automatically inside Capacitor Android & preview iframe) */}
      {!isNative && !isInIframe && (
        <section className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Bell className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
            <div>
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                {t.browserAlertsTitle}
              </h2>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {permissionState === 'granted'
                  ? t.browserAlertsGranted
                  : permissionState === 'denied'
                    ? t.browserAlertsDenied
                    : t.browserAlertsPrompt}
              </p>
            </div>
          </div>

          {permissionState !== 'granted' && permissionState !== 'unsupported' && (
            <button
              type="button"
              onClick={onRequestPermission}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              style={{
                backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                borderColor: 'var(--accent)',
                color: 'var(--accent)',
              }}
            >
              {t.enableAlertsButton}
            </button>
          )}
        </section>
      )}

      {/* Native Android Notification Guidance Card (shown ONLY inside Capacitor APK) */}
      {isNative && (
        <section
          className="glass-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border"
          style={{
            borderColor:
              permissionState === 'granted' ? 'var(--border-luminous)' : 'rgba(var(--accent-gold-rgb), 0.35)',
          }}
        >
          <div className="flex items-start gap-3.5">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor:
                  permissionState === 'granted'
                    ? 'rgba(var(--accent-rgb), 0.14)'
                    : 'rgba(var(--accent-gold-rgb), 0.14)',
                borderColor:
                  permissionState === 'granted' ? 'var(--border-luminous)' : 'rgba(var(--accent-gold-rgb), 0.3)',
                color: permissionState === 'granted' ? 'var(--accent)' : 'var(--accent-gold)',
              }}
            >
              <Smartphone className="w-5 h-5" />
            </span>
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                {t.nativeAlertsGuideTitle}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {permissionState === 'granted' ? t.nativeAlertsGuideReady : t.nativeAlertsGuideDesc}
              </p>
            </div>
          </div>

          {permissionState !== 'granted' && (
            <button
              type="button"
              onClick={onRequestPermission}
              className="touch-pan-y select-none px-4 py-2.5 rounded-xl text-xs font-bold border whitespace-nowrap shrink-0 cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                borderColor: 'transparent',
                color: 'var(--accent-contrast)',
              }}
            >
              {t.nativeEnableAlertsButton}
            </button>
          )}
        </section>
      )}

      {/* Scheduled Reminders Header + Prominent Add Reminder CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.activeRemindersTitle}
          </h2>
          <span
            className="text-xs font-semibold tabular-nums"
            style={{ color: 'var(--text-muted)' }}
            dir="ltr"
          >
            ({reminders.length})
          </span>
        </div>

        <button
          type="button"
          onClick={() => setIsAdding(true)}
          className="min-h-[44px] px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
          style={{
            background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
            color: 'var(--accent-contrast)',
            boxShadow: '0 10px 26px -8px rgba(var(--accent-rgb), 0.5)',
          }}
        >
          <BellPlus className="w-4 h-4" />
          <span>{t.addReminderButton}</span>
        </button>
      </div>

      {/* Add New Reminder Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isAdding && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setIsAdding(false)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label={t.addReminderButton}
              >
                <motion.form
                  initial={{ opacity: 0, y: 24, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 16, scale: 0.98 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={handleSave}
                  className="w-[92vw] max-w-md max-h-[85dvh] flex flex-col overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Sticky Modal Header */}
                  <div
                    className="sticky top-0 z-30 shrink-0 backdrop-blur-xl px-5 sm:px-6 pt-3 pb-3.5 border-b"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="sm:hidden w-10 h-1 rounded-full mx-auto opacity-30 bg-current mb-2.5" aria-hidden="true" />

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                          style={{
                            backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                            borderColor: 'var(--border-luminous)',
                            color: 'var(--accent)',
                          }}
                        >
                          <BellPlus className="w-4 h-4" />
                        </span>
                        <h3 className="text-base font-bold leading-relaxed truncate" style={{ color: 'var(--text-primary)' }}>
                          {t.addReminderButton}
                        </h3>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsAdding(false)}
                        className="touch-pan-y select-none min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          color: 'var(--text-secondary)',
                        }}
                        aria-label={t.cancelLabel}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Scrollable Form Body */}
                  <div className="overflow-y-auto overscroll-contain flex-1 px-4 sm:px-6 pt-4 pb-8 space-y-5">
                    {/* 1. Curated Absolute Dhikr Categories */}
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold leading-relaxed" style={{ color: 'var(--accent)' }}>
                        {t.dhikrCategoryLabel}
                      </label>
                      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-2">
                        {/* Featured First Option: Auto (All Mixed) */}
                        <button
                          type="button"
                          onClick={() => setSelectedCategory('auto')}
                          className="touch-pan-y select-none min-h-[44px] col-span-1 min-[360px]:col-span-2 sm:col-span-3 flex items-center justify-between gap-2.5 p-3 rounded-xl border text-xs sm:text-sm font-bold leading-relaxed text-start cursor-pointer transition-all"
                          style={{
                            backgroundColor:
                              selectedCategory === 'auto' ? 'rgba(var(--accent-rgb), 0.18)' : 'var(--bg-surface)',
                            borderColor:
                              selectedCategory === 'auto' ? 'var(--accent)' : 'var(--border-subtle)',
                            color:
                              selectedCategory === 'auto' ? 'var(--accent)' : 'var(--text-primary)',
                          }}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <RefreshCw className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                            <span className="leading-relaxed">{t.absoluteCategories.auto}</span>
                          </span>
                          {selectedCategory === 'auto' && (
                            <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                          )}
                        </button>

                        {CATEGORY_LIST.map((cat) => {
                          const active = selectedCategory === cat;
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => setSelectedCategory(cat)}
                              className="touch-pan-y select-none min-h-[44px] p-2.5 rounded-xl border text-xs font-semibold leading-relaxed text-start cursor-pointer transition-all"
                              style={{
                                backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                color: active ? 'var(--accent)' : 'var(--text-primary)',
                              }}
                            >
                              {t.absoluteCategories[cat]}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {selectedCategory === 'custom' && (
                      <textarea
                        rows={3}
                        value={customText}
                        onChange={(e) => setCustomText(e.target.value)}
                        placeholder={t.reminderCustomPlaceholder}
                        dir="rtl"
                        className="w-full rounded-2xl border p-3.5 text-base font-amiri leading-relaxed focus:outline-none focus:ring-2"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                        required
                      />
                    )}

                    {/* 2. Tasbih Target Count Selector */}
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold leading-relaxed" style={{ color: 'var(--accent)' }}>
                        {t.tasbihCountSelectorLabel}
                      </label>
                      <div className="grid grid-cols-3 min-[380px]:grid-cols-6 gap-1.5">
                        {tasbihCountChoices.map((cnt) => {
                          const active = targetCountChoice === cnt;
                          return (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => setTargetCountChoice(cnt)}
                              className="touch-pan-y select-none relative min-h-[44px] py-2 px-1 rounded-xl border text-xs font-bold leading-relaxed cursor-pointer transition-colors tabular-nums"
                              style={{
                                borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                                backgroundColor: active ? 'transparent' : 'var(--bg-surface)',
                              }}
                              dir={cnt === 0 ? undefined : 'ltr'}
                            >
                              {active && (
                                <motion.span
                                  layoutId="reminderTargetGlow"
                                  transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                                  className="absolute inset-0 rounded-xl pointer-events-none"
                                  style={{
                                    backgroundColor: 'rgba(var(--accent-gold-rgb), 0.18)',
                                    boxShadow: '0 0 16px rgba(var(--accent-gold-rgb), 0.35)',
                                  }}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="relative z-10">{cnt === 0 ? t.tasbihCountAuto : cnt}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. Simplified & Expanded Frequency Selector */}
                    <div className="space-y-2.5">
                      <label className="block text-xs font-semibold leading-relaxed" style={{ color: 'var(--accent)' }}>
                        {t.reminderFrequencyLabel}
                      </label>

                      {/* Featured Smart Auto (Random) Option */}
                      <button
                        type="button"
                        onClick={() => setFrequency('smart-random')}
                        className="touch-pan-y select-none w-full min-h-[44px] flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-start cursor-pointer transition-all"
                        style={{
                          backgroundColor:
                            frequency === 'smart-random' ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                          borderColor:
                            frequency === 'smart-random' ? 'var(--accent)' : 'var(--border-subtle)',
                        }}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: 'rgba(var(--accent-rgb), 0.15)',
                              color: 'var(--accent)',
                            }}
                          >
                            <Shuffle className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div
                              className="text-xs sm:text-sm font-bold leading-relaxed"
                              style={{ color: frequency === 'smart-random' ? 'var(--accent)' : 'var(--text-primary)' }}
                            >
                              {t.freqSmartRandom}
                            </div>
                            <p className="text-[11px] opacity-80 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                              {t.freqSmartRandomDesc}
                            </p>
                          </div>
                        </div>
                        {frequency === 'smart-random' && (
                          <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                        )}
                      </button>

                      {/* Flexible Time Intervals Grid */}
                      <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                        {intervalOptions.map((opt) => {
                          const active = frequency === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setFrequency(opt.id)}
                              className="touch-pan-y select-none relative min-h-[44px] py-2.5 px-2 rounded-xl border text-xs font-semibold leading-relaxed cursor-pointer transition-colors"
                              style={{
                                backgroundColor: active ? 'transparent' : 'var(--bg-surface)',
                                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                              }}
                            >
                              {active && (
                                <motion.span
                                  layoutId="reminderIntervalGlow"
                                  transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                                  className="absolute inset-0 rounded-xl pointer-events-none"
                                  style={{
                                    backgroundColor: 'var(--accent)',
                                    boxShadow:
                                      '0 0 18px 1px rgba(var(--accent-rgb), 0.45), 0 0 8px rgba(var(--accent-gold-rgb), 0.35)',
                                  }}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="relative z-10">{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Daily Exact Time Option */}
                      <button
                        type="button"
                        onClick={() => setFrequency('daily')}
                        className="touch-pan-y select-none w-full flex items-center justify-between gap-3 p-3 rounded-2xl border text-start cursor-pointer transition-all"
                        style={{
                          backgroundColor:
                            frequency === 'daily' ? 'rgba(var(--accent-gold-rgb), 0.16)' : 'var(--bg-surface)',
                          borderColor:
                            frequency === 'daily' ? 'var(--accent-gold)' : 'var(--border-subtle)',
                        }}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <CalendarClock
                            className="w-4 h-4 shrink-0"
                            style={{ color: frequency === 'daily' ? 'var(--accent-gold)' : 'var(--text-secondary)' }}
                          />
                          <span
                            className="text-xs sm:text-sm font-bold leading-relaxed"
                            style={{ color: frequency === 'daily' ? 'var(--accent-gold)' : 'var(--text-primary)' }}
                          >
                            {t.freqDaily}
                          </span>
                        </span>
                        <span className="text-xs font-semibold tabular-nums shrink-0" style={{ color: 'var(--accent-gold)' }}>
                          {formatDisplayTime(dailyTime)}
                        </span>
                      </button>
                    </div>

                    {/* Custom Modern Digital Time Selector (No native <input type="time">) */}
                    {frequency === 'daily' && (
                      <div
                        className="rounded-2xl p-4 border space-y-4"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-luminous)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                            {t.dailyTimeLabel}
                          </span>
                          <span
                            className="text-sm font-bold tabular-nums shrink-0"
                            style={{ color: 'var(--accent-gold)' }}
                            dir="ltr"
                          >
                            {String(hour12).padStart(2, '0')}:{minute} {period === 'am' ? t.amLabel : t.pmLabel}
                          </span>
                        </div>

                        {/* Hour (1..12) + Minute (00..55) + AM/PM Quick Toggle */}
                        <DigitalTimePicker
                          value={dailyTime}
                          onChange={setDailyTime}
                          hourLabel={t.hourLabel}
                          minuteLabel={t.minuteLabel}
                          amLabel={t.amLabel}
                          pmLabel={t.pmLabel}
                          idPrefix="custom"
                          amPmLayoutId="dailyTimePeriodGlow"
                        />

                        {/* Best Recommended Time Presets */}
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-medium leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                            {t.bestTimesLabel}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {timePresets.map((preset) => {
                              const isSelected = dailyTime === preset.time;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  onClick={() => setDailyTime(preset.time)}
                                  className="touch-pan-y select-none relative px-3 py-1.5 rounded-xl border text-xs font-semibold leading-relaxed cursor-pointer transition-colors"
                                  style={{
                                    backgroundColor: isSelected ? 'transparent' : 'var(--bg-surface)',
                                    borderColor: isSelected ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                    color: isSelected ? 'var(--accent-gold)' : 'var(--text-secondary)',
                                  }}
                                >
                                  {isSelected && (
                                    <motion.span
                                      layoutId="reminderPresetGlow"
                                      transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                                      className="absolute inset-0 rounded-xl pointer-events-none"
                                      style={{
                                        backgroundColor: 'rgba(var(--accent-gold-rgb), 0.18)',
                                        boxShadow: '0 0 14px rgba(var(--accent-gold-rgb), 0.35)',
                                      }}
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="relative z-10">{preset.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Footer Actions */}
                    <div className="flex items-center justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => setIsAdding(false)}
                        className="touch-pan-y select-none min-h-[44px] px-4 py-2.5 rounded-xl text-xs font-medium border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        {t.cancelLabel}
                      </button>
                      <button
                        type="submit"
                        className="touch-pan-y select-none min-h-[44px] px-5 py-2.5 rounded-xl text-xs font-bold cursor-pointer transition-transform active:scale-[0.98]"
                        style={{
                          background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                          color: 'var(--accent-contrast)',
                        }}
                      >
                        {t.saveReminder}
                      </button>
                    </div>
                  </div>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Existing Reminder Rules List */}
      <div className="space-y-3">
        {reminders.map((rule) => {
          const countSummary =
            rule.targetCount && rule.targetCount > 0
              ? `${rule.targetCount} ${t.timesLabel}`
              : t.tasbihCountAuto;

          return (
            <div
              key={rule.id}
              className="glass-card rounded-2xl p-4 sm:p-5 flex items-start sm:items-center justify-between gap-3 sm:gap-4"
            >
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs leading-relaxed tabular-nums">
                  <span className="inline-flex items-center gap-1.5 font-semibold leading-relaxed" style={{ color: 'var(--accent)' }}>
                    {t.absoluteCategories[rule.category || 'baqiyat']}
                  </span>
                  <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 leading-relaxed" style={{ color: 'var(--accent-gold)' }}>
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>{getFrequencyLabel(rule)}</span>
                  </span>
                  <span aria-hidden="true" style={{ color: 'var(--text-muted)' }}>
                    ·
                  </span>
                  <span className="inline-flex items-center gap-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    <Repeat className="w-3 h-3 shrink-0" />
                    <span>{countSummary}</span>
                  </span>
                </div>

                {rule.category === 'custom' && rule.dhikrText && (
                  <p
                    dir="rtl"
                    className="font-amiri dhikr-text-scaled font-medium leading-relaxed"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {rule.dhikrText}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  onClick={() => onToggleReminder(rule.id)}
                  className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 flex items-center ${
                    rule.enabled ? 'justify-end' : 'justify-start'
                  }`}
                  style={{
                    backgroundColor: rule.enabled ? 'var(--accent)' : 'var(--border-subtle)',
                    boxShadow: rule.enabled ? '0 0 14px rgba(var(--accent-rgb), 0.4)' : 'none',
                  }}
                >
                  <motion.span
                    layout
                    transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                    className="block w-5 h-5 rounded-full bg-white shadow"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteReminder(rule.id)}
                  className="touch-pan-y select-none w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer hover:opacity-100 opacity-75"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label={t.deleteLabel}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
