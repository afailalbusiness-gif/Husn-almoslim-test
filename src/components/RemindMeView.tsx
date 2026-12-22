import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Activity,
  ArrowDownToLine,
  ArrowUpFromLine,
  Award,
  BellOff,
  BellRing,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  CloudRain,
  Crown,
  Disc,
  Droplets,
  Eye,
  FileAudio,
  Gem,
  Maximize2,
  Moon,
  MoveHorizontal,
  Palette,
  Play,
  Radio,
  RefreshCw,
  RotateCw,
  Settings,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Square,
  Sun,
  SunMedium,
  Trash2,
  Upload,
  Vibrate,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AbsoluteDhikrCategory,
  DailyTasbihLog,
  FastingReminderConfig,
  FloatingTasbihShapeOption,
  LanguageCode,
  PopupAnimationOption,
  PopupColorThemeOption,
  PopupIconStyleOption,
  PopupPositionOption,
  PopupStyleOption,
  RawatibCustomTimes,
  ReminderFrequency,
  ReminderRule,
  SunnahAlertsConfig,
  SunnahTimesConfig,
} from '../types/hisn';
import type { Translations } from '../data/i18n';
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';
import { FLOATING_TASBIH_SHAPES, FloatingTasbihShapePreview } from './FloatingTasbihOrb';
import {
  openNativeAppSettings,
  openNativeOverlayNoticeSettings,
} from '../services/nativeNotifications';
import {
  readNativePermissionsStatus,
  type NativePermissionsStatus,
} from './PermissionsModal';
import {
  BUILT_IN_ALERT_SOUNDS,
  clearCustomAudioFile,
  loadAlertSoundConfig,
  loadDuhaSoundConfig,
  loadFridayHourSoundConfig,
  loadLastThirdSoundConfig,
  loadRawatibSoundConfig,
  loadWitrSoundConfig,
  playAlertSoundById,
  saveAlertSoundConfig,
  saveDuhaSoundConfig,
  saveFridayHourSoundConfig,
  saveLastThirdSoundConfig,
  saveRawatibSoundConfig,
  saveWitrSoundConfig,
  stopAlertSoundPlayback,
  uploadCustomAlertAudio,
  uploadDuhaCustomAudio,
  uploadFridayCustomAudio,
  uploadLastThirdCustomAudio,
  uploadRawatibCustomAudio,
  uploadSpecialCustomAudio,
  uploadWitrCustomAudio,
  type AlertSoundConfig,
  type AlertSoundId,
  type DuhaSoundConfig,
  type FridayHourSoundConfig,
  type LastThirdSoundConfig,
  type RawatibSoundConfig,
  type WitrSoundConfig,
} from '../services/alertAudio';

interface RemindMeViewProps {
  t: Translations;
  language: LanguageCode;
  reminders: ReminderRule[];
  tasbihLog: DailyTasbihLog;
  popupStyle: PopupStyleOption;
  popupAnimation: PopupAnimationOption;
  popupColorTheme?: PopupColorThemeOption;
  popupIconStyle?: PopupIconStyleOption;
  popupDefaultTarget?: number;
  popupPosition?: PopupPositionOption;
  onUpdatePopupSettings: (style: PopupStyleOption, anim: PopupAnimationOption) => void;
  onUpdatePopupExtras?: (partial: {
    popupColorTheme?: PopupColorThemeOption;
    popupIconStyle?: PopupIconStyleOption;
    popupDefaultTarget?: number;
  }) => void;
  onChangePopupPosition?: (pos: PopupPositionOption, preview?: boolean) => void;
  onPreviewEntryExitAnimation?: (
    animId?: PopupAnimationOption,
    autoCloseAfterPreview?: boolean
  ) => void;
  permissionState: NotificationPermission | 'unsupported';
  onRequestPermission: () => Promise<NotificationPermission | 'unsupported' | void> | void;
  onAddReminder: (rule: Omit<ReminderRule, 'id'>) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onTestPopup: (category?: AbsoluteDhikrCategory) => void;
  sunnahAlerts: SunnahAlertsConfig;
  onToggleSunnahAlert: (key: keyof SunnahAlertsConfig) => void;
  sunnahTimes: SunnahTimesConfig;
  onUpdateSunnahTimes: (next: SunnahTimesConfig) => void;
  floatingTasbihEnabled: boolean;
  onToggleFloatingTasbih: () => void;
  floatingTasbihShape?: FloatingTasbihShapeOption;
  onChangeFloatingTasbihShape?: (shape: FloatingTasbihShapeOption) => void;
  fastingConfig: FastingReminderConfig;
  onUpdateFastingConfig: (partial: Partial<FastingReminderConfig>) => void;
  onTestFastingAlert: () => void;
}

const VIBRATION_STORAGE_KEY = 'hisn_vibration_enabled_v1';

const isAndroidNative =
  typeof window !== 'undefined' && Boolean((window as any).HisnNative);

function loadVibrationEnabled(): boolean {
  try {
    const raw = localStorage.getItem(VIBRATION_STORAGE_KEY);
    if (raw === 'false') return false;
  } catch {
    // Default enabled
  }
  return true;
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
  'glass-card',
  'dynamic-island',
  'side-ribbon',
  'floating-bubble',
  'arch-mihrab',
  'royal-banner',
  'crystal-prism',
  'compact-ticker',
];

const POPUP_ANIMATIONS: PopupAnimationOption[] = [
  'slide-top',
  'glow-fade',
  'elastic-bounce',
  'center-expand',
  'bottom-rise',
  'side-glide',
  'flip-unfold',
  'ripple-bloom',
];

const POPUP_COLOR_THEMES: Array<{
  id: PopupColorThemeOption;
  surface: string;
  accent: string;
  gold: string;
}> = [
  { id: 'theme', surface: 'var(--bg-surface-strong)', accent: 'var(--accent)', gold: 'var(--accent-gold)' },
  { id: 'emerald-gold', surface: '#0B241E', accent: '#10B981', gold: '#F59E0B' },
  { id: 'midnight-sapphire', surface: '#0E172E', accent: '#38BDF8', gold: '#FBBF24' },
  { id: 'desert-amber', surface: '#25190E', accent: '#F59E0B', gold: '#FDE68A' },
  { id: 'rose-pearl', surface: '#27121E', accent: '#F472B6', gold: '#FCD34D' },
  { id: 'royal-violet', surface: '#1C1330', accent: '#A78BFA', gold: '#F59E0B' },
  { id: 'ivory-gold', surface: '#FBF7EE', accent: '#B45309', gold: '#047857' },
];

const POPUP_ICON_STYLES: PopupIconStyleOption[] = [
  'bell',
  'gem',
  'crescent',
  'beads',
  'lantern',
  'star-eight',
];

const POPUP_TARGET_SUGGESTIONS = [0, 5, 10, 15, 20, 30, 33, 50, 100];

const PopupIconMiniGlyph: React.FC<{ iconId: PopupIconStyleOption; active: boolean }> = ({
  iconId,
  active,
}) => {
  const color = active ? 'var(--accent)' : 'var(--text-secondary)';
  const gold = 'var(--accent-gold)';
  if (iconId === 'bell') return <BellRing className="w-3.5 h-3.5" style={{ color }} />;
  if (iconId === 'gem') return <Gem className="w-3.5 h-3.5" style={{ color }} />;
  if (iconId === 'crescent') return <Moon className="w-3.5 h-3.5" style={{ color }} />;
  if (iconId === 'beads') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
        <circle cx="12" cy="10" r="6" stroke={color} strokeWidth="1.9" strokeDasharray="2 2.2" strokeLinecap="round" />
        <circle cx="12" cy="16" r="1.8" fill={gold} />
      </svg>
    );
  }
  if (iconId === 'lantern') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
        <path d="M12 2.5v2M9 6.5h6l1.5 3.5-1.5 7H9l-1.5-7L9 6.5ZM9.5 19.5h5" stroke={color} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="12" r="1.6" fill={gold} />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="1.5" stroke={color} strokeWidth="1.6" />
      <rect x="6" y="6" width="12" height="12" rx="1.5" transform="rotate(45 12 12)" stroke={gold} strokeWidth="1.4" />
      <circle cx="12" cy="12" r="1.7" fill={color} />
    </svg>
  );
};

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
        <rect x="8" y="6" width="28" height="9" rx="4.5" fill="var(--bg-surface-strong)" stroke={stroke} strokeWidth="1.2" />
        <circle cx="13" cy="10.5" r="2" fill="var(--accent)" />
        <line x1="18" y1="10.5" x2="31" y2="10.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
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

  if (styleId === 'arch-mihrab') {
    return (
      <svg viewBox="0 0 44 32" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="40" height="28" rx="6" fill="rgba(var(--accent-rgb), 0.06)" stroke={stroke} strokeOpacity="0.28" />
        <path d="M9 26V13.5C9 8.8 14.5 5.5 22 5.5C29.5 5.5 35 8.8 35 13.5V26Z" fill="rgba(var(--accent-rgb), 0.16)" stroke={gold} strokeWidth="1.2" />
        <line x1="15" y1="15" x2="29" y2="15" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        <line x1="17" y1="19.5" x2="27" y2="19.5" stroke={gold} strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }

  if (styleId === 'royal-banner') {
    return (
      <svg viewBox="0 0 44 32" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="40" height="28" rx="6" fill="rgba(var(--accent-rgb), 0.06)" stroke={stroke} strokeOpacity="0.28" />
        <rect x="5" y="6" width="34" height="19" rx="3" fill="rgba(var(--accent-gold-rgb), 0.14)" stroke={gold} strokeWidth="1.2" />
        <rect x="5" y="6" width="34" height="4" rx="1.5" fill={gold} fillOpacity="0.45" />
        <line x1="11" y1="15" x2="33" y2="15" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        <rect x="15" y="19" width="14" height="3.5" rx="1.75" fill={gold} />
      </svg>
    );
  }

  if (styleId === 'crystal-prism') {
    return (
      <svg viewBox="0 0 44 32" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="40" height="28" rx="6" fill="rgba(var(--accent-rgb), 0.06)" stroke={stroke} strokeOpacity="0.28" />
        <polygon points="10,6 34,6 38,16 34,26 10,26 6,16" fill="rgba(var(--accent-rgb), 0.16)" stroke={stroke} strokeWidth="1.2" />
        <line x1="13" y1="14" x2="31" y2="14" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        <line x1="16" y1="19" x2="28" y2="19" stroke={gold} strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }

  if (styleId === 'compact-ticker') {
    return (
      <svg viewBox="0 0 44 32" className="w-11 h-8 shrink-0" aria-hidden="true">
        <rect x="2" y="2" width="40" height="28" rx="6" fill="rgba(var(--accent-rgb), 0.06)" stroke={stroke} strokeOpacity="0.28" />
        <rect x="5" y="10" width="34" height="12" rx="6" fill="rgba(var(--accent-rgb), 0.18)" stroke={stroke} strokeWidth="1.2" />
        <circle cx="10.5" cy="16" r="2.6" fill={gold} />
        <line x1="16" y1="16" x2="28" y2="16" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="33.5" cy="16" r="2.8" fill={stroke} />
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
  if (animId === 'bottom-rise') return <ArrowUpFromLine className="w-4 h-4 shrink-0" style={{ color }} />;
  if (animId === 'side-glide') return <MoveHorizontal className="w-4 h-4 shrink-0" style={{ color }} />;
  if (animId === 'flip-unfold') return <RotateCw className="w-4 h-4 shrink-0" style={{ color }} />;
  if (animId === 'ripple-bloom') return <SunMedium className="w-4 h-4 shrink-0" style={{ color }} />;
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
  language,
  reminders,
  tasbihLog,
  popupStyle,
  popupAnimation,
  popupColorTheme = 'theme',
  popupIconStyle = 'bell',
  popupDefaultTarget = 0,
  popupPosition = 'top',
  onUpdatePopupSettings,
  onUpdatePopupExtras,
  onChangePopupPosition,
  onPreviewEntryExitAnimation,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onTestPopup,
  sunnahAlerts,
  onToggleSunnahAlert,
  sunnahTimes,
  onUpdateSunnahTimes,
  floatingTasbihEnabled,
  onToggleFloatingTasbih,
  floatingTasbihShape = 'golden-rosary',
  onChangeFloatingTasbihShape,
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
  const [customReminderTargetInput, setCustomReminderTargetInput] = useState('');
  const [customPopupTargetInput, setCustomPopupTargetInput] = useState('');
  const [isSettingsShapeOpen, setIsSettingsShapeOpen] = useState(false);

  const [isPopupStudioOpen, setIsPopupStudioOpen] = useState(false);
  const [isAlertSoundOpen, setIsAlertSoundOpen] = useState(false);
  const [isFastingSoundOpen, setIsFastingSoundOpen] = useState(false);
  const [isLastThirdSoundOpen, setIsLastThirdSoundOpen] = useState(false);
  const [isFridaySoundOpen, setIsFridaySoundOpen] = useState(false);
  const [isWitrSoundOpen, setIsWitrSoundOpen] = useState(false);
  const [isDuhaSoundOpen, setIsDuhaSoundOpen] = useState(false);
  const [isRawatibSoundOpen, setIsRawatibSoundOpen] = useState(false);
  const [activeTimePanel, setActiveTimePanel] = useState<
    null | 'fasting' | 'lastThird' | 'friday' | 'witr' | 'duha' | 'rawatib'
  >(null);
  const [rawatibSlotKey, setRawatibSlotKey] = useState<keyof RawatibCustomTimes>('fajr');
  const [isTasbihLogOpen, setIsTasbihLogOpen] = useState(false);
  const [vibrationEnabled, setVibrationEnabled] = useState<boolean>(loadVibrationEnabled);
  const [soundConfig, setSoundConfig] = useState<AlertSoundConfig>(loadAlertSoundConfig);
  const [lastThirdSoundConfig, setLastThirdSoundConfig] = useState<LastThirdSoundConfig>(
    loadLastThirdSoundConfig
  );
  const [fridaySoundConfig, setFridaySoundConfig] = useState<FridayHourSoundConfig>(
    loadFridayHourSoundConfig
  );
  const [witrSoundConfig, setWitrSoundConfig] = useState<WitrSoundConfig>(
    loadWitrSoundConfig
  );
  const [duhaSoundConfig, setDuhaSoundConfig] = useState<DuhaSoundConfig>(
    loadDuhaSoundConfig
  );
  const [rawatibSoundConfig, setRawatibSoundConfig] = useState<RawatibSoundConfig>(
    loadRawatibSoundConfig
  );
  const [playingSoundId, setPlayingSoundId] = useState<AlertSoundId | null>(null);
  const [audioUploadError, setAudioUploadError] = useState<string | null>(null);
  const [specialAudioError, setSpecialAudioError] = useState<string | null>(null);
  const [lastThirdAudioError, setLastThirdAudioError] = useState<string | null>(null);
  const [fridayAudioError, setFridayAudioError] = useState<string | null>(null);
  const [witrAudioError, setWitrAudioError] = useState<string | null>(null);
  const [duhaAudioError, setDuhaAudioError] = useState<string | null>(null);
  const [rawatibAudioError, setRawatibAudioError] = useState<string | null>(null);
  const [permStatus, setPermStatus] = useState<NativePermissionsStatus>(() => readNativePermissionsStatus());
  const [overlayNoticeWebFeedback, setOverlayNoticeWebFeedback] = useState(false);
  const audioFileInputRef = useRef<HTMLInputElement | null>(null);
  const specialAudioFileInputRef = useRef<HTMLInputElement | null>(null);
  const lastThirdAudioFileInputRef = useRef<HTMLInputElement | null>(null);
  const fridayAudioFileInputRef = useRef<HTMLInputElement | null>(null);
  const witrAudioFileInputRef = useRef<HTMLInputElement | null>(null);
  const duhaAudioFileInputRef = useRef<HTMLInputElement | null>(null);
  const rawatibAudioFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isAndroidNative) return;
    const syncPerms = () => setPermStatus(readNativePermissionsStatus());
    syncPerms();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncPerms();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', syncPerms);
    window.addEventListener('hisn-permissions-changed', syncPerms);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', syncPerms);
      window.removeEventListener('hisn-permissions-changed', syncPerms);
    };
  }, []);

  useEffect(() => {
    return () => {
      stopAlertSoundPlayback();
    };
  }, []);

  const handleToggleAlertSoundEnabled = () => {
    const next: AlertSoundConfig = {
      ...soundConfig,
      enabled: !soundConfig.enabled,
    };
    setSoundConfig(next);
    saveAlertSoundConfig(next, '__KEEP__');
    if (!next.enabled) {
      stopAlertSoundPlayback();
      setPlayingSoundId(null);
    } else if (next.soundId !== 'silent') {
      setPlayingSoundId(next.soundId);
      void playAlertSoundById(next.soundId, () => {
        setPlayingSoundId((curr) => (curr === next.soundId ? null : curr));
      });
    }
  };

  const handleSelectAlertSound = (id: AlertSoundId) => {
    const next: AlertSoundConfig = {
      ...soundConfig,
      enabled: true,
      soundId: id,
    };
    setSoundConfig(next);
    setAudioUploadError(null);
    saveAlertSoundConfig(next, '__KEEP__');
    if (id === 'silent') {
      stopAlertSoundPlayback();
      setPlayingSoundId(null);
      return;
    }
    setPlayingSoundId(id);
    void playAlertSoundById(id, () => {
      setPlayingSoundId((curr) => (curr === id ? null : curr));
    });
  };

  const handlePreviewToggle = (e: React.MouseEvent, id: AlertSoundId) => {
    e.stopPropagation();
    if (playingSoundId === id) {
      stopAlertSoundPlayback();
      setPlayingSoundId(null);
      return;
    }
    setPlayingSoundId(id);
    void playAlertSoundById(id, () => {
      setPlayingSoundId((curr) => (curr === id ? null : curr));
    });
  };

  const handleUploadCustomAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setAudioUploadError(null);
    const result = await uploadCustomAlertAudio(file);
    if (!result.ok) {
      setAudioUploadError(
        result.reason === 'too_large' ? t.alertSoundErrorTooLarge : t.alertSoundErrorInvalid
      );
      return;
    }
    setSoundConfig(result.config);
    setPlayingSoundId('custom');
    void playAlertSoundById('custom', () => {
      setPlayingSoundId((curr) => (curr === 'custom' ? null : curr));
    });
  };

  const handleRemoveCustomAudio = async (e: React.MouseEvent) => {
    e.stopPropagation();
    stopAlertSoundPlayback();
    setPlayingSoundId(null);
    setAudioUploadError(null);
    const next = await clearCustomAudioFile();
    setSoundConfig(next);
  };

  const renderBuiltInSoundIcon = (id: Exclude<AlertSoundId, 'custom'>, active: boolean) => {
    const color = active ? 'var(--accent)' : 'var(--text-secondary)';
    if (id === 'waterdrop') return <Droplets className="w-4 h-4 shrink-0" style={{ color }} />;
    if (id === 'double-dew') return <Sparkles className="w-4 h-4 shrink-0" style={{ color }} />;
    if (id === 'wood-tap') return <Disc className="w-4 h-4 shrink-0" style={{ color }} />;
    if (id === 'bamboo-knock') return <Waves className="w-4 h-4 shrink-0" style={{ color }} />;
    if (id === 'soft-pulse') return <Activity className="w-4 h-4 shrink-0" style={{ color }} />;
    if (id === 'crisp-signal') return <Radio className="w-4 h-4 shrink-0" style={{ color }} />;
    if (id === 'clear-ping') return <BellRing className="w-4 h-4 shrink-0" style={{ color }} />;
    if (id === 'breeze') return <Wind className="w-4 h-4 shrink-0" style={{ color }} />;
    if (id === 'rain-stream') return <CloudRain className="w-4 h-4 shrink-0" style={{ color }} />;
    return <VolumeX className="w-4 h-4 shrink-0" style={{ color }} />;
  };

  const handleToggleVibration = () => {
    const next = !vibrationEnabled;
    setVibrationEnabled(next);
    try {
      localStorage.setItem(VIBRATION_STORAGE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
    if (isAndroidNative) {
      (window as any).HisnNative?.setVibrationEnabled?.(next);
    } else if (next && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(40);
      } catch {
        // Ignore blocked vibration on desktop
      }
    }
  };

  const handlePreviewStyledPopup = () => {
    if (isAndroidNative) {
      const bridge = (window as any).HisnNative;
      const target = popupDefaultTarget > 0 ? popupDefaultTarget : 10;
      const title = t.absoluteCategories.baqiyat;
      const body = 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ';
      if (typeof bridge?.previewStyledPopup === 'function') {
        bridge.previewStyledPopup(
          popupStyle,
          popupAnimation,
          popupColorTheme,
          popupIconStyle,
          title,
          body,
          target,
          language,
          false,
          0
        );
        return;
      }
      bridge?.showStyledPopup?.(popupStyle, title, body, target, language);
      return;
    }
    onTestPopup('baqiyat');
  };

  useBodyScrollLock(
    isAdding ||
      isFastingSoundOpen ||
      isLastThirdSoundOpen ||
      isFridaySoundOpen ||
      isWitrSoundOpen ||
      isDuhaSoundOpen ||
      isRawatibSoundOpen
  );
  useBackCloseHandler(isAdding, () => setIsAdding(false));
  useBackCloseHandler(isFastingSoundOpen, () => {
    setIsFastingSoundOpen(false);
    setActiveTimePanel(null);
  });
  useBackCloseHandler(isLastThirdSoundOpen, () => {
    setIsLastThirdSoundOpen(false);
    setActiveTimePanel(null);
  });
  useBackCloseHandler(isFridaySoundOpen, () => {
    setIsFridaySoundOpen(false);
    setActiveTimePanel(null);
  });
  useBackCloseHandler(isWitrSoundOpen, () => {
    setIsWitrSoundOpen(false);
    setActiveTimePanel(null);
  });
  useBackCloseHandler(isDuhaSoundOpen, () => {
    setIsDuhaSoundOpen(false);
    setActiveTimePanel(null);
  });
  useBackCloseHandler(isRawatibSoundOpen, () => {
    setIsRawatibSoundOpen(false);
    setActiveTimePanel(null);
  });

  const intervalOptions: { id: ReminderFrequency; label: string }[] = [
    { id: '10m', label: t.freq10m },
    { id: '15m', label: t.freq15m },
    { id: '30m', label: t.freq30m },
    { id: '1h', label: t.freq1h },
    { id: '3h', label: t.freq3h },
    { id: '5h', label: t.freq5h },
  ];

  const tasbihCountChoices = [0, 3, 5, 7, 10, 15, 20, 30, 33, 50, 100];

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

  const renderSingleTimePanel = (opts: {
    panelKey: 'fasting' | 'lastThird' | 'friday' | 'witr' | 'duha';
    mode: 'auto' | 'custom';
    customTime: string;
    onChangeMode: (nextMode: 'auto' | 'custom') => void;
    onChangeTime: (nextTime: string) => void;
    tone?: 'accent' | 'gold';
    autoHint: string;
    customLabel?: string;
  }) => {
    const isGold = opts.tone === 'gold';
    const toneColor = isGold ? 'var(--accent-gold)' : 'var(--accent)';
    const toneBg = isGold ? 'rgba(var(--accent-gold-rgb), 0.16)' : 'rgba(var(--accent-rgb), 0.16)';
    const toneBorder = isGold ? 'rgba(var(--accent-gold-rgb), 0.4)' : 'var(--border-luminous)';

    return (
      <AnimatePresence initial={false}>
        {activeTimePanel === opts.panelKey && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div
              className="mt-1 p-3.5 rounded-2xl border space-y-3"
              style={{
                backgroundColor: 'var(--subtle-inset)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-xs font-bold flex items-center gap-1.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Clock className="w-3.5 h-3.5" style={{ color: toneColor }} />
                  <span>توقيت التذكير</span>
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-lg border text-[11px] font-bold tabular-nums"
                  style={{
                    backgroundColor: opts.mode === 'custom' ? toneBg : 'var(--bg-surface)',
                    borderColor: opts.mode === 'custom' ? toneBorder : 'var(--border-subtle)',
                    color: opts.mode === 'custom' ? toneColor : 'var(--text-secondary)',
                  }}
                  dir={opts.mode === 'custom' ? 'ltr' : undefined}
                >
                  {opts.mode === 'custom' ? formatDisplayTime(opts.customTime) : 'تلقائي'}
                </span>
              </div>

              <div
                className="relative grid grid-cols-2 gap-2 p-1 rounded-2xl border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                {(['auto', 'custom'] as const).map((modeKey) => {
                  const active = opts.mode === modeKey;
                  return (
                    <button
                      key={modeKey}
                      type="button"
                      onClick={() => opts.onChangeMode(modeKey)}
                      className="touch-pan-y select-none relative py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold leading-snug text-center transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      style={{
                        color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId={`modalTimeModeGlow-${opts.panelKey}`}
                          transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                          className="absolute inset-0 rounded-xl pointer-events-none"
                          style={{
                            backgroundColor: isGold ? 'var(--accent-gold)' : 'var(--accent)',
                            boxShadow: isGold
                              ? '0 0 18px 1px rgba(var(--accent-gold-rgb), 0.45)'
                              : '0 0 18px 1px rgba(var(--accent-rgb), 0.45), 0 0 8px rgba(var(--accent-gold-rgb), 0.3)',
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-center gap-1.5">
                        {modeKey === 'auto' ? (
                          <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{modeKey === 'auto' ? 'تلقائي (حسب الفلك)' : 'تخصيص الوقت'}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {opts.mode === 'auto' ? (
                <p className="text-[11px] leading-relaxed px-1" style={{ color: 'var(--text-secondary)' }}>
                  {opts.autoHint}
                </p>
              ) : (
                <div className="space-y-2.5 pt-1 border-t border-[var(--border-subtle)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      {opts.customLabel || 'وقت التنبيه المخصص'}
                    </span>
                    <span className="text-xs font-bold tabular-nums" style={{ color: toneColor }} dir="ltr">
                      {formatDisplayTime(opts.customTime)}
                    </span>
                  </div>
                  <DigitalTimePicker
                    value={opts.customTime}
                    onChange={opts.onChangeTime}
                    hourLabel={t.hourLabel}
                    minuteLabel={t.minuteLabel}
                    amLabel={t.amLabel}
                    pmLabel={t.pmLabel}
                    idPrefix={`modal-time-${opts.panelKey}`}
                    amPmLayoutId={`modal-ampm-${opts.panelKey}`}
                  />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  const renderRawatibTimePanel = () => {
    const rawatibSlots: { key: keyof RawatibCustomTimes; short: string; label: string }[] = [
      { key: 'fajr', short: 'الفجر', label: 'سنة الفجر القبلية' },
      { key: 'dhuhrPre', short: 'الظهر ق', label: 'سنة الظهر القبلية' },
      { key: 'dhuhrPost', short: 'الظهر ب', label: 'سنة الظهر البعدية' },
      { key: 'maghrib', short: 'المغرب', label: 'سنة المغرب البعدية' },
      { key: 'isha', short: 'العشاء', label: 'سنة العشاء البعدية' },
    ];
    const activeSlot = rawatibSlots.find((s) => s.key === rawatibSlotKey) || rawatibSlots[0];
    const activeTime = sunnahTimes.rawatibTimes[activeSlot.key];

    return (
      <AnimatePresence initial={false}>
        {activeTimePanel === 'rawatib' && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="overflow-hidden"
          >
            <div
              className="mt-1 p-3.5 rounded-2xl border space-y-3"
              style={{
                backgroundColor: 'var(--subtle-inset)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-xs font-bold flex items-center gap-1.5"
                  style={{ color: 'var(--text-primary)' }}
                >
                  <Clock className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>توقيت تذكير السنن الرواتب</span>
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-lg border text-[11px] font-bold"
                  style={{
                    backgroundColor:
                      sunnahTimes.rawatibMode === 'custom'
                        ? 'rgba(var(--accent-rgb), 0.16)'
                        : 'var(--bg-surface)',
                    borderColor:
                      sunnahTimes.rawatibMode === 'custom'
                        ? 'var(--border-luminous)'
                        : 'var(--border-subtle)',
                    color: sunnahTimes.rawatibMode === 'custom' ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  {sunnahTimes.rawatibMode === 'custom' ? 'مخصص (5 أوقات)' : 'تلقائي'}
                </span>
              </div>

              <div
                className="relative grid grid-cols-2 gap-2 p-1 rounded-2xl border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                {(['auto', 'custom'] as const).map((modeKey) => {
                  const active = sunnahTimes.rawatibMode === modeKey;
                  return (
                    <button
                      key={modeKey}
                      type="button"
                      onClick={() => onUpdateSunnahTimes({ ...sunnahTimes, rawatibMode: modeKey })}
                      className="touch-pan-y select-none relative py-2 px-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                      style={{
                        color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                      }}
                    >
                      {active && (
                        <motion.span
                          layoutId="modalTimeModeGlow-rawatib"
                          transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                          className="absolute inset-0 rounded-xl pointer-events-none"
                          style={{
                            backgroundColor: 'var(--accent)',
                            boxShadow:
                              '0 0 18px 1px rgba(var(--accent-rgb), 0.45), 0 0 8px rgba(var(--accent-gold-rgb), 0.3)',
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10 flex items-center gap-1.5">
                        {modeKey === 'auto' ? (
                          <CalendarClock className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        <span>{modeKey === 'auto' ? 'تلقائي (حسب الفلك)' : 'تخصيص الأوقات'}</span>
                      </span>
                    </button>
                  );
                })}
              </div>

              {sunnahTimes.rawatibMode === 'auto' ? (
                <p className="text-[11px] leading-relaxed px-1" style={{ color: 'var(--text-secondary)' }}>
                  يُنَبِّهُ تلقائياً لـ 12 ركعة حول مواقيت الفجر والظهر والمغرب والعشاء حسب موقعك.
                </p>
              ) : (
                <div className="space-y-3 pt-1 border-t border-[var(--border-subtle)]">
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                    {rawatibSlots.map((slot) => {
                      const active = rawatibSlotKey === slot.key;
                      return (
                        <button
                          key={slot.key}
                          type="button"
                          onClick={() => setRawatibSlotKey(slot.key)}
                          className="touch-pan-y select-none py-1.5 px-2 rounded-xl border text-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: active ? 'var(--accent)' : 'var(--text-secondary)',
                          }}
                        >
                          <div className="text-[11px] font-bold leading-tight whitespace-nowrap">{slot.short}</div>
                          <div className="text-[10px] font-semibold tabular-nums opacity-85 mt-0.5" dir="ltr">
                            {sunnahTimes.rawatibTimes[slot.key]}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      {activeSlot.label}
                    </span>
                    <span className="text-xs font-bold tabular-nums" style={{ color: 'var(--accent)' }} dir="ltr">
                      {formatDisplayTime(activeTime)}
                    </span>
                  </div>

                  <DigitalTimePicker
                    value={activeTime}
                    onChange={(nextHhmm) =>
                      onUpdateSunnahTimes({
                        ...sunnahTimes,
                        rawatibTimes: {
                          ...sunnahTimes.rawatibTimes,
                          [activeSlot.key]: nextHhmm,
                        },
                      })
                    }
                    hourLabel={t.hourLabel}
                    minuteLabel={t.minuteLabel}
                    amLabel={t.amLabel}
                    pmLabel={t.pmLabel}
                    idPrefix={`modal-time-rawatib-${activeSlot.key}`}
                    amPmLayoutId="modal-ampm-rawatib"
                  />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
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
      <section className="glass-panel rounded-3xl p-6 sm:p-8 flex items-start gap-4">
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
        <div className="space-y-1.5 min-w-0">
          <h1 className="heading-fluid font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.remindTitle}
          </h1>
          <p className="text-sm leading-relaxed max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            {t.remindSubtitle}
          </p>
          <p className="text-xs inline-flex items-center gap-1.5 pt-0.5" style={{ color: 'var(--accent)' }}>
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>{t.absoluteFilterNote}</span>
          </p>
        </div>
      </section>

      {/* Collapsible Accordion: Pop-up Customization Studio (Collapsed by Default) */}
      <section className="glass-panel rounded-3xl overflow-hidden">
        <div
          role="button"
          tabIndex={0}
          data-no-ripple="true"
          aria-expanded={isPopupStudioOpen}
          onClick={() => setIsPopupStudioOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsPopupStudioOpen((prev) => !prev);
            }
          }}
          className="w-full p-5 sm:px-7 sm:py-5 flex items-center justify-between gap-3 cursor-pointer select-none hover-surface"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
                borderColor: 'var(--border-luminous)',
                color: 'var(--accent)',
              }}
            >
              <Palette className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                {t.popupStudioTitle}
              </h2>
              <p className="text-[11px] sm:text-xs font-medium mt-0.5 whitespace-normal break-words leading-snug" style={{ color: 'var(--accent)' }}>
                {t.popupStyles[popupStyle]} · {t.popupColorThemes[popupColorTheme]} · {t.popupAnimations[popupAnimation]}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePreviewStyledPopup();
              }}
              className="touch-pan-y select-none min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95"
              style={{
                backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                borderColor: 'rgba(var(--accent-gold-rgb), 0.36)',
                color: 'var(--accent-gold)',
              }}
            >
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span>{t.previewBtnLabel}</span>
            </button>

            <ChevronDown
              className={`w-5 h-5 transition-transform duration-200 ${isPopupStudioOpen ? 'rotate-180' : ''}`}
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
          </div>
        </div>

        <AnimatePresence initial={false}>
          {isPopupStudioOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div className="px-5 pb-6 sm:px-7 sm:pb-7 pt-2 border-t space-y-6" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
                  {t.popupStudioSubtitle}
                </p>

                {/* 1. Four Ultra-Modern Pop-up Templates */}
                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-start" style={{ color: 'var(--accent)' }}>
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
                          className="touch-pan-y select-none relative overflow-hidden w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-start cursor-pointer transition-all active:scale-[0.98]"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <PopupStyleMiniIcon styleId={styleId} active={active} />
                            <div className="min-w-0 flex-1 space-y-0.5 text-start">
                              <div
                                className="text-xs sm:text-sm font-bold leading-snug text-start"
                                style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                              >
                                {t.popupStyles[styleId]}
                              </div>
                              <p
                                className="text-[11px] leading-snug opacity-80 text-start"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {t.popupStyleDescs[styleId]}
                              </p>
                            </div>
                          </div>
                          <span
                            className="w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--accent)' : 'transparent',
                              borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                              color: active ? 'var(--accent-contrast)' : 'transparent',
                            }}
                            aria-hidden="true"
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Creative Pop-up Color Palette */}
                <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <label className="block text-xs font-semibold text-start" style={{ color: 'var(--accent)' }}>
                    {t.popupColorThemeLabel}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {POPUP_COLOR_THEMES.map((pal) => {
                      const active = popupColorTheme === pal.id;
                      return (
                        <button
                          key={pal.id}
                          type="button"
                          onClick={() => onUpdatePopupExtras?.({ popupColorTheme: pal.id })}
                          className="touch-pan-y select-none flex items-center gap-2.5 p-2.5 rounded-2xl border text-start cursor-pointer transition-all active:scale-[0.98]"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: active ? 'var(--accent)' : 'var(--text-primary)',
                          }}
                        >
                          <span
                            className="w-7 h-7 rounded-xl border shrink-0 flex items-center justify-center relative overflow-hidden"
                            style={{
                              background: pal.surface,
                              borderColor: pal.accent,
                            }}
                            aria-hidden="true"
                          >
                            <span
                              className="w-3 h-3 rounded-full"
                              style={{
                                background: `linear-gradient(135deg, ${pal.accent}, ${pal.gold})`,
                              }}
                            />
                          </span>
                          <span className="text-[11px] font-bold leading-snug line-clamp-2 flex-1">
                            {t.popupColorThemes[pal.id] || pal.id}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Creative Pop-up Icon Shape */}
                <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <label className="block text-xs font-semibold text-start" style={{ color: 'var(--accent)' }}>
                    {t.popupIconStyleLabel}
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {POPUP_ICON_STYLES.map((iconId) => {
                      const active = popupIconStyle === iconId;
                      return (
                        <button
                          key={iconId}
                          type="button"
                          onClick={() => onUpdatePopupExtras?.({ popupIconStyle: iconId })}
                          className="touch-pan-y select-none min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-2xl border text-start cursor-pointer transition-all active:scale-[0.98]"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: active ? 'var(--accent)' : 'var(--text-primary)',
                          }}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-7 h-7 rounded-xl border flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: active ? 'rgba(var(--accent-rgb), 0.18)' : 'var(--bg-canvas)',
                                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                              }}
                            >
                              <PopupIconMiniGlyph iconId={iconId} active={active} />
                            </span>
                            <span className="text-[11px] font-bold leading-snug truncate">
                              {t.popupIconStyles[iconId] || iconId}
                            </span>
                          </div>
                          {active && <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Entrance & Exit Animations */}
                <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-start" style={{ color: 'var(--accent)' }}>
                      {t.popupAnimationStyleLabel}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        if (onPreviewEntryExitAnimation) {
                          onPreviewEntryExitAnimation(popupAnimation, true);
                        } else {
                          onUpdatePopupSettings(popupStyle, popupAnimation);
                        }
                      }}
                      className="touch-pan-y select-none min-h-[30px] px-2.5 py-1 rounded-xl text-[11px] font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-transform active:scale-95 shrink-0"
                      style={{
                        backgroundColor: 'rgba(var(--accent-gold-rgb), 0.12)',
                        borderColor: 'rgba(var(--accent-gold-rgb), 0.32)',
                        color: 'var(--accent-gold)',
                      }}
                    >
                      <Play className="w-3 h-3 shrink-0" />
                      <span>{t.popupAnimationPreviewBtn}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {POPUP_ANIMATIONS.map((animId) => {
                      const active = popupAnimation === animId;
                      return (
                        <button
                          key={animId}
                          type="button"
                          onClick={() => {
                            if (onPreviewEntryExitAnimation) {
                              onPreviewEntryExitAnimation(animId, false);
                            } else {
                              onUpdatePopupSettings(popupStyle, animId);
                            }
                          }}
                          className="touch-pan-y select-none relative overflow-hidden w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-start cursor-pointer transition-all active:scale-[0.98]"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.15)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span
                              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 transition-colors"
                              style={{
                                backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.16)' : 'rgba(var(--accent-rgb), 0.06)',
                                borderColor: active ? 'rgba(var(--accent-gold-rgb), 0.48)' : 'var(--border-subtle)',
                              }}
                            >
                              <AnimationMiniIcon animId={animId} active={active} />
                            </span>
                            <div className="min-w-0 flex-1 space-y-0.5 text-start">
                              <div
                                className="text-xs sm:text-sm font-bold leading-snug text-start"
                                style={{ color: active ? 'var(--accent-gold)' : 'var(--text-primary)' }}
                              >
                                {t.popupAnimations[animId]}
                              </div>
                              <p
                                className="text-[11px] leading-snug opacity-80 text-start"
                                style={{ color: 'var(--text-secondary)' }}
                              >
                                {t.popupAnimationDescs[animId]}
                              </p>
                            </div>
                          </div>
                          <span
                            className="w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--accent-gold)' : 'transparent',
                              borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                              color: active ? 'var(--accent-contrast)' : 'transparent',
                            }}
                            aria-hidden="true"
                          >
                            {active && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 5. Suggested Popup Tasbih Count Presets (5, 10, 15, 20, 30, 33, 50, 100...) */}
                <div className="space-y-2.5 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="space-y-0.5">
                    <label className="block text-xs font-semibold text-start" style={{ color: 'var(--accent)' }}>
                      {t.popupDefaultTargetLabel}
                    </label>
                    <p className="text-[11px] opacity-80 text-start" style={{ color: 'var(--text-secondary)' }}>
                      {t.popupDefaultTargetHint}
                    </p>
                  </div>
                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5" dir="ltr">
                    {POPUP_TARGET_SUGGESTIONS.map((cnt) => {
                      const active = (popupDefaultTarget || 0) === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => {
                            setCustomPopupTargetInput('');
                            onUpdatePopupExtras?.({ popupDefaultTarget: cnt });
                          }}
                          className="touch-pan-y select-none min-h-[40px] py-1.5 px-1 rounded-xl border text-xs font-bold cursor-pointer tabular-nums transition-all active:scale-95"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.18)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                            color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                          }}
                          dir={cnt === 0 ? undefined : 'ltr'}
                        >
                          {cnt === 0 ? t.tasbihCountAuto : cnt}
                        </button>
                      );
                    })}
                    <input
                      type="number"
                      min={1}
                      max={10000}
                      value={customPopupTargetInput}
                      onChange={(e) => {
                        const valStr = e.target.value;
                        setCustomPopupTargetInput(valStr);
                        const num = Math.floor(Number(valStr));
                        if (Number.isFinite(num) && num >= 1 && num <= 10000) {
                          onUpdatePopupExtras?.({ popupDefaultTarget: num });
                        }
                      }}
                      placeholder="..."
                      className="min-h-[40px] py-1.5 px-1.5 rounded-xl border text-xs font-bold text-center tabular-nums focus:outline-none focus:ring-1"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor:
                          popupDefaultTarget > 0 && !POPUP_TARGET_SUGGESTIONS.includes(popupDefaultTarget)
                            ? 'var(--accent-gold)'
                            : 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>
                </div>

                {/* 6. Vertical Screen Position Control (Top / Center / Bottom) */}
                <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="text-xs font-semibold text-start" style={{ color: 'var(--accent)' }}>
                      {t.popupPositionLabel}
                    </label>
                    <span className="text-[11px] opacity-75" style={{ color: 'var(--text-muted)' }}>
                      {t.popupDragHint}
                    </span>
                  </div>
                  <div
                    className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl border"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    {(['top', 'center', 'bottom'] as PopupPositionOption[]).map((posId) => {
                      const active = popupPosition === posId;
                      return (
                        <button
                          key={posId}
                          type="button"
                          onClick={() => onChangePopupPosition?.(posId, true)}
                          aria-pressed={active}
                          className="touch-pan-y select-none min-h-[44px] py-2 px-2 rounded-xl text-xs font-bold flex flex-col items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'transparent',
                            border: active ? '1px solid var(--accent)' : '1px solid transparent',
                            color: active ? 'var(--accent)' : 'var(--text-secondary)',
                          }}
                        >
                          <span
                            className={`w-8 h-6 rounded-md border flex flex-col px-1 py-1 ${
                              posId === 'top'
                                ? 'justify-start'
                                : posId === 'center'
                                ? 'justify-center'
                                : 'justify-end'
                            }`}
                            style={{
                              borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                              backgroundColor: 'var(--bg-surface)',
                            }}
                            aria-hidden="true"
                          >
                            <span
                              className="w-full h-1.5 rounded-full"
                              style={{
                                backgroundColor: active ? 'var(--accent)' : 'var(--text-muted)',
                              }}
                            />
                          </span>
                          <span className="leading-snug">{t.popupPositions[posId]}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Vibration On Alert Toggle Switch Card */}
      <section
        className="glass-card rounded-2xl p-4 sm:px-5 flex items-center justify-between gap-3 border"
        style={{ borderColor: vibrationEnabled ? 'var(--border-luminous)' : 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
            style={{
              backgroundColor: vibrationEnabled ? 'rgba(var(--accent-rgb), 0.14)' : 'var(--bg-surface)',
              borderColor: vibrationEnabled ? 'var(--border-luminous)' : 'var(--border-subtle)',
              color: vibrationEnabled ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <Vibrate className="w-5 h-5" />
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <h2 className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {t.vibrationAlertTitle}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.vibrationAlertDesc}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={vibrationEnabled}
          aria-label={t.vibrationAlertTitle}
          onClick={handleToggleVibration}
          className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
            vibrationEnabled ? 'justify-end' : 'justify-start'
          }`}
          style={{
            backgroundColor: vibrationEnabled ? 'var(--accent)' : 'var(--switch-off-bg)',
            boxShadow: vibrationEnabled ? '0 0 14px rgba(var(--accent-rgb), 0.4)' : 'none',
          }}
        >
          <motion.span
            layout
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className="block w-5 h-5 rounded-full bg-white shadow"
          />
        </button>
      </section>

      {/* Floating Tasbih Toggle Switch Card */}
      <section
        className="glass-card rounded-2xl p-4 sm:px-5 flex items-center justify-between gap-3 border"
        style={{ borderColor: floatingTasbihEnabled ? 'var(--border-luminous)' : 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <span
            className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 transition-colors"
            style={{
              backgroundColor: floatingTasbihEnabled
                ? 'rgba(var(--accent-gold-rgb), 0.16)'
                : 'var(--bg-surface)',
              borderColor: floatingTasbihEnabled
                ? 'rgba(var(--accent-gold-rgb), 0.35)'
                : 'var(--border-subtle)',
              color: floatingTasbihEnabled ? 'var(--accent-gold)' : 'var(--text-secondary)',
            }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" aria-hidden="true">
              <circle
                cx="12"
                cy="10"
                r="6.5"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeDasharray="2 2.1"
                strokeLinecap="round"
              />
              <circle cx="12" cy="16.5" r="1.9" fill="currentColor" />
              <path
                d="M12 18.4v2.6m-1.1-.4 1.1-2.2 1.1 2.2"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="12" cy="10" r="1.6" fill="currentColor" opacity="0.45" />
            </svg>
          </span>
          <div className="min-w-0 flex-1 space-y-0.5">
            <h2 className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {t.floatingTasbihTitle}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.floatingTasbihSubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={floatingTasbihEnabled}
          aria-label={floatingTasbihEnabled ? t.floatingTasbihHideBtn : t.floatingTasbihShowBtn}
          onClick={onToggleFloatingTasbih}
          className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
            floatingTasbihEnabled ? 'justify-end' : 'justify-start'
          }`}
          style={{
            backgroundColor: floatingTasbihEnabled ? 'var(--accent-gold)' : 'var(--switch-off-bg)',
            boxShadow: floatingTasbihEnabled ? '0 0 14px rgba(var(--accent-gold-rgb), 0.4)' : 'none',
          }}
        >
          <motion.span
            layout
            transition={{ type: 'spring', stiffness: 520, damping: 34 }}
            className="block w-5 h-5 rounded-full bg-white shadow"
          />
        </button>
      </section>

      {floatingTasbihEnabled && (
        <section
          className="glass-card rounded-2xl p-4 sm:px-5 space-y-3 border"
          style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.35)' }}
        >
          <button
            type="button"
            onClick={() => setIsSettingsShapeOpen(!isSettingsShapeOpen)}
            className="w-full flex items-center justify-between text-xs font-bold cursor-pointer py-1"
            style={{ color: 'var(--text-primary)' }}
          >
            <div className="flex items-center gap-2.5">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                style={{
                  backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                  borderColor: 'rgba(var(--accent-gold-rgb), 0.45)',
                  color: 'var(--accent-gold)',
                }}
              >
                <FloatingTasbihShapePreview shapeId={floatingTasbihShape} className="w-5 h-5" />
              </span>
              <div className="text-start">
                <h3 className="text-xs font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {t.floatingTasbihShapeLabel}
                </h3>
                <p className="text-[11px] font-semibold" style={{ color: 'var(--accent-gold)' }}>
                  {FLOATING_TASBIH_SHAPES.find((s) => s.id === floatingTasbihShape)?.title[language] ??
                    FLOATING_TASBIH_SHAPES.find((s) => s.id === floatingTasbihShape)?.title.ar}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5" style={{ color: 'var(--accent-gold)' }}>
              <span className="text-xs font-semibold">
                {isSettingsShapeOpen ? (language === 'ar' ? 'إخفاء' : 'Hide') : (language === 'ar' ? 'تخصيص الشكل' : 'Customize')}
              </span>
              {isSettingsShapeOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </button>

          <AnimatePresence>
            {isSettingsShapeOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden pt-2"
              >
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {FLOATING_TASBIH_SHAPES.map((shape) => {
                    const isSelected = floatingTasbihShape === shape.id;
                    return (
                      <button
                        key={shape.id}
                        type="button"
                        onClick={() => onChangeFloatingTasbihShape?.(shape.id)}
                        className={`touch-pan-y select-none p-3 rounded-2xl border text-start flex items-center gap-3 cursor-pointer transition-all ${
                          isSelected ? 'scale-[1.02] shadow-md ring-1 ring-[var(--accent-gold)]' : 'hover:scale-[1.01]'
                        }`}
                        style={{
                          backgroundColor: isSelected
                            ? 'rgba(var(--accent-gold-rgb), 0.14)'
                            : 'var(--bg-surface)',
                          borderColor: isSelected ? 'var(--accent-gold)' : 'var(--border-subtle)',
                          boxShadow: isSelected
                            ? '0 6px 18px -4px rgba(var(--accent-gold-rgb), 0.35)'
                            : undefined,
                        }}
                      >
                        <div
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                          style={{
                            backgroundColor: isSelected
                              ? 'rgba(var(--accent-gold-rgb), 0.22)'
                              : 'var(--bg-canvas)',
                            borderColor: isSelected
                              ? 'var(--accent-gold)'
                              : 'var(--border-subtle)',
                            color: isSelected ? 'var(--accent-gold)' : 'var(--text-secondary)',
                          }}
                        >
                          <FloatingTasbihShapePreview shapeId={shape.id} className="w-6 h-6" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div
                            className="text-xs font-bold truncate leading-tight"
                            style={{ color: isSelected ? 'var(--accent-gold)' : 'var(--text-primary)' }}
                          >
                            {shape.title[language] ?? shape.title.ar}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}

      {(isAndroidNative || floatingTasbihEnabled) && (
        <section
          className="glass-card rounded-2xl p-4 sm:px-5 space-y-3 border"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex items-start gap-3.5">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 mt-0.5"
              style={{
                backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
                borderColor: 'var(--border-luminous)',
                color: 'var(--accent)',
              }}
            >
              <BellOff className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1 space-y-1.5 text-start">
              <h2 className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
                {t.overlayNoticeGuideTitle}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t.overlayNoticeGuideDesc}
              </p>
              <div className="space-y-1 pt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                <p>{t.overlayNoticeStep1}</p>
                <p>{t.overlayNoticeStep2}</p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              const opened = openNativeOverlayNoticeSettings();
              if (!opened) {
                setOverlayNoticeWebFeedback(true);
              }
            }}
            className="touch-pan-y select-none w-full min-h-[44px] py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.99]"
            style={{
              backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
              borderColor: 'var(--border-luminous)',
              color: 'var(--accent)',
            }}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>{t.overlayNoticeOpenBtn}</span>
          </button>

          {overlayNoticeWebFeedback && !isAndroidNative && (
            <p className="text-[11px] leading-relaxed text-center" style={{ color: 'var(--text-secondary)' }}>
              {t.overlayNoticeWebHint}
            </p>
          )}
        </section>
      )}

      {isAndroidNative && (!permStatus.overlay || permStatus.isMiui) && (
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => {
              if (!permStatus.overlay) {
                (window as any).HisnNative?.openOverlaySettings?.();
              } else {
                openNativeAppSettings();
              }
              window.setTimeout(() => setPermStatus(readNativePermissionsStatus()), 450);
            }}
            className="w-full min-h-[44px] py-3 px-4 rounded-2xl glass-card border text-xs font-semibold flex flex-col items-center justify-center gap-1 cursor-pointer transition-colors"
            style={{
              borderColor: !permStatus.overlay
                ? 'var(--accent)'
                : 'rgba(var(--accent-gold-rgb), 0.38)',
              color: !permStatus.overlay ? 'var(--accent)' : 'var(--accent-gold)',
              backgroundColor: !permStatus.overlay
                ? 'rgba(var(--accent-rgb), 0.12)'
                : 'rgba(var(--accent-gold-rgb), 0.08)',
            }}
          >
            <div className="flex items-center justify-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {!permStatus.overlay
                  ? 'تفعيل إذن الظهور فوق التطبيقات (مطلوب للمسبحة العائمة)'
                  : 'إعدادات أذونات التطبيق والنوافذ العائمة'}
              </span>
            </div>
            {permStatus.isMiui && (
              <span className="text-[11px] font-normal leading-snug opacity-90 text-center" style={{ color: 'var(--text-secondary)' }}>
                لهواتف شاومي/MIUI: اضغط هنا وتأكد من تفعيل &quot;عرض النوافذ المنبثقة أثناء العمل في الخلفية&quot;.
              </span>
            )}
          </button>
        </div>
      )}

      {/* Collapsible Alert Sound Selection Pocket (Collapsed by Default) */}
      <section className="glass-panel rounded-3xl overflow-hidden">
        <div
          role="button"
          tabIndex={0}
          data-no-ripple="true"
          aria-expanded={isAlertSoundOpen}
          onClick={() => setIsAlertSoundOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsAlertSoundOpen((prev) => !prev);
            }
          }}
          className="w-full p-5 sm:px-7 sm:py-5 flex items-center justify-between gap-3 cursor-pointer select-none hover-surface"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 transition-colors"
              style={{
                backgroundColor: soundConfig.enabled
                  ? 'rgba(var(--accent-rgb), 0.14)'
                  : 'var(--bg-surface)',
                borderColor: soundConfig.enabled
                  ? 'var(--border-luminous)'
                  : 'var(--border-subtle)',
                color: soundConfig.enabled ? 'var(--accent)' : 'var(--text-muted)',
              }}
            >
              {soundConfig.enabled && soundConfig.soundId !== 'silent' ? (
                <Volume2 className="w-5 h-5" />
              ) : (
                <VolumeX className="w-5 h-5" />
              )}
            </span>
            <div className="min-w-0 flex-1 space-y-0.5 text-start">
              <h2
                className="text-sm sm:text-base font-bold leading-snug text-start"
                style={{ color: 'var(--text-primary)' }}
              >
                {t.alertSoundSectionTitle}
              </h2>
              <p
                className="text-[11px] sm:text-xs leading-relaxed text-start"
                style={{ color: 'var(--text-secondary)' }}
              >
                {t.alertSoundSectionSubtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={soundConfig.enabled}
              aria-label={t.alertSoundSectionTitle}
              onClick={(e) => {
                e.stopPropagation();
                handleToggleAlertSoundEnabled();
              }}
              className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
                soundConfig.enabled ? 'justify-end' : 'justify-start'
              }`}
              style={{
                backgroundColor: soundConfig.enabled ? 'var(--accent)' : 'var(--switch-off-bg)',
                boxShadow: soundConfig.enabled ? '0 0 14px rgba(var(--accent-rgb), 0.4)' : 'none',
              }}
            >
              <motion.span
                layout
                transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                className="block w-5 h-5 rounded-full bg-white shadow"
              />
            </button>

            <ChevronDown
              className={`w-5 h-5 shrink-0 transition-transform duration-200 ${isAlertSoundOpen ? 'rotate-180' : ''}`}
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
          </div>
        </div>

        <input
          ref={audioFileInputRef}
          type="file"
          accept="audio/*"
          onChange={handleUploadCustomAudio}
          className="hidden"
          aria-label={t.alertSoundUploadBtn}
        />

        <AnimatePresence initial={false}>
          {isAlertSoundOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div
                className={`px-5 pb-6 sm:px-7 sm:pb-7 pt-3 border-t space-y-2.5 transition-opacity ${
                  soundConfig.enabled ? 'opacity-100' : 'opacity-65'
                }`}
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {BUILT_IN_ALERT_SOUNDS.map((soundId) => {
                  const active = soundConfig.enabled && soundConfig.soundId === soundId;
                  const isPlaying = playingSoundId === soundId;
                  const copy = t.alertSoundOptions[soundId];
                  return (
                    <div
                      key={soundId}
                      role="button"
                      tabIndex={0}
                      onClick={() => handleSelectAlertSound(soundId)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectAlertSound(soundId);
                        }
                      }}
                      aria-pressed={active}
                      className="touch-pan-y select-none relative overflow-hidden glass-card rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 border cursor-pointer transition-all"
                      style={{
                        backgroundColor: active ? 'rgba(var(--accent-rgb), 0.12)' : undefined,
                        borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 transition-colors"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                            borderColor: active ? 'rgba(var(--accent-rgb), 0.42)' : 'var(--border-subtle)',
                          }}
                        >
                          {renderBuiltInSoundIcon(soundId, active)}
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5 text-start">
                          <div
                            className="text-xs sm:text-sm font-bold leading-snug text-start"
                            style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                          >
                            {copy.title}
                          </div>
                          <p
                            className="text-[11px] sm:text-xs leading-relaxed text-start"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {copy.desc}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {soundId !== 'silent' && (
                          <button
                            type="button"
                            onClick={(e) => handlePreviewToggle(e, soundId)}
                            className="touch-pan-y select-none min-w-[40px] min-h-[40px] px-2.5 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold cursor-pointer transition-transform active:scale-95"
                            style={{
                              backgroundColor: isPlaying
                                ? 'rgba(var(--accent-gold-rgb), 0.18)'
                                : 'var(--bg-surface)',
                              borderColor: isPlaying
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                              color: isPlaying ? 'var(--accent-gold)' : 'var(--text-secondary)',
                            }}
                            aria-label={isPlaying ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                            title={isPlaying ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                          >
                            {isPlaying ? (
                              <Square className="w-3.5 h-3.5 fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 fill-current" />
                            )}
                          </button>
                        )}

                        <span
                          className="w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--accent)' : 'transparent',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: 'var(--accent-contrast)',
                          }}
                          aria-hidden="true"
                        >
                          {active && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Custom Uploaded Phone Audio Option (Shown when a file is stored) */}
                {soundConfig.customFileName && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectAlertSound('custom')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectAlertSound('custom');
                      }
                    }}
                    aria-pressed={soundConfig.enabled && soundConfig.soundId === 'custom'}
                    className="touch-pan-y select-none relative overflow-hidden glass-card rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-3 border cursor-pointer transition-all"
                    style={{
                      backgroundColor:
                        soundConfig.enabled && soundConfig.soundId === 'custom'
                          ? 'rgba(var(--accent-gold-rgb), 0.14)'
                          : undefined,
                      borderColor:
                        soundConfig.enabled && soundConfig.soundId === 'custom'
                          ? 'var(--accent-gold)'
                          : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 transition-colors"
                        style={{
                          backgroundColor:
                            soundConfig.enabled && soundConfig.soundId === 'custom'
                              ? 'rgba(var(--accent-gold-rgb), 0.16)'
                              : 'var(--bg-surface)',
                          borderColor:
                            soundConfig.enabled && soundConfig.soundId === 'custom'
                              ? 'rgba(var(--accent-gold-rgb), 0.45)'
                              : 'var(--border-subtle)',
                        }}
                      >
                        <FileAudio
                          className="w-4 h-4 shrink-0"
                          style={{
                            color:
                              soundConfig.enabled && soundConfig.soundId === 'custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                        />
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5 text-start">
                        <div
                          className="text-xs sm:text-sm font-bold leading-snug text-start"
                          style={{
                            color:
                              soundConfig.enabled && soundConfig.soundId === 'custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-primary)',
                          }}
                        >
                          {t.alertSoundCustomLabel}
                        </div>
                        <p
                          className="text-[11px] sm:text-xs leading-relaxed truncate text-start"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {soundConfig.customFileName}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => handlePreviewToggle(e, 'custom')}
                        className="touch-pan-y select-none min-w-[40px] min-h-[40px] px-2.5 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                        style={{
                          backgroundColor:
                            playingSoundId === 'custom'
                              ? 'rgba(var(--accent-gold-rgb), 0.2)'
                              : 'var(--bg-surface)',
                          borderColor:
                            playingSoundId === 'custom'
                              ? 'var(--accent-gold)'
                              : 'var(--border-subtle)',
                          color:
                            playingSoundId === 'custom'
                              ? 'var(--accent-gold)'
                              : 'var(--text-secondary)',
                        }}
                        aria-label={
                          playingSoundId === 'custom' ? t.alertSoundStopBtn : t.alertSoundPreviewBtn
                        }
                      >
                        {playingSoundId === 'custom' ? (
                          <Square className="w-3.5 h-3.5 fill-current" />
                        ) : (
                          <Play className="w-3.5 h-3.5 fill-current" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleRemoveCustomAudio}
                        className="touch-pan-y select-none min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer opacity-75 hover:opacity-100 transition-opacity"
                        style={{ color: 'var(--text-muted)' }}
                        aria-label={t.alertSoundRemoveCustom}
                        title={t.alertSoundRemoveCustom}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <span
                        className="w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors"
                        style={{
                          backgroundColor:
                            soundConfig.enabled && soundConfig.soundId === 'custom'
                              ? 'var(--accent-gold)'
                              : 'transparent',
                          borderColor:
                            soundConfig.enabled && soundConfig.soundId === 'custom'
                              ? 'var(--accent-gold)'
                              : 'var(--border-subtle)',
                          color: 'var(--accent-contrast)',
                        }}
                        aria-hidden="true"
                      >
                        {soundConfig.enabled && soundConfig.soundId === 'custom' && (
                          <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                        )}
                      </span>
                    </div>
                  </div>
                )}

                {/* Upload Custom Audio From Device Card (Clean Vertical Stack) */}
                <button
                  type="button"
                  onClick={() => audioFileInputRef.current?.click()}
                  className="touch-pan-y select-none relative overflow-hidden w-full glass-card rounded-2xl p-4 flex flex-col gap-3.5 border text-start cursor-pointer transition-all active:scale-[0.99]"
                  style={{
                    borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                    backgroundColor: 'rgba(var(--accent-gold-rgb), 0.08)',
                  }}
                >
                  <div className="flex items-center gap-3.5 w-full min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
                      style={{
                        backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                        borderColor: 'rgba(var(--accent-gold-rgb), 0.38)',
                        color: 'var(--accent-gold)',
                      }}
                    >
                      <FileAudio className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5 text-start">
                      <div
                        className="text-xs sm:text-sm font-bold leading-snug text-start"
                        style={{ color: 'var(--accent-gold)' }}
                      >
                        {soundConfig.customFileName ? t.alertSoundReplaceBtn : t.alertSoundUploadBtn}
                      </div>
                      <p
                        className="text-[11px] sm:text-xs leading-relaxed text-start"
                        style={{ color: 'var(--text-secondary)' }}
                      >
                        {t.alertSoundUploadSub}
                      </p>
                    </div>
                  </div>

                  <div
                    className="w-full min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold flex items-center justify-center gap-2"
                    style={{
                      backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.38)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    <span>{soundConfig.customFileName ? t.alertSoundReplaceBtn : t.alertSoundUploadBtn}</span>
                  </div>
                </button>

                {audioUploadError && (
                  <div
                    className="px-3.5 py-2.5 rounded-2xl border text-xs font-medium text-start"
                    style={{
                      backgroundColor: 'var(--danger-bg)',
                      borderColor: 'var(--danger-border)',
                      color: 'var(--danger-text)',
                    }}
                  >
                    {audioUploadError}
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* Collapsible Compact Daily Notification Tasbih Log Accordion (Collapsed by Default) */}
      <section className="glass-card rounded-2xl overflow-hidden">
        <button
          type="button"
          data-no-ripple="true"
          aria-expanded={isTasbihLogOpen}
          onClick={() => setIsTasbihLogOpen((prev) => !prev)}
          className="w-full p-4 sm:px-5 flex items-center justify-between gap-3 text-start cursor-pointer select-none hover-surface"
        >
          <div className="flex items-center gap-3.5 min-w-0 flex-1">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                borderColor: 'rgba(var(--accent-gold-rgb), 0.28)',
                color: 'var(--accent-gold)',
              }}
            >
              <Award className="w-5 h-5" />
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold leading-snug" style={{ color: 'var(--text-primary)' }}>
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

          <ChevronDown
            className={`w-5 h-5 shrink-0 transition-transform duration-200 ${isTasbihLogOpen ? 'rotate-180' : ''}`}
            style={{ color: 'var(--text-muted)' }}
            aria-hidden="true"
          />
        </button>

        <AnimatePresence initial={false}>
          {isTasbihLogOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden"
            >
              <div
                className="px-4 pb-4 sm:px-5 pt-3 border-t flex items-center gap-2 flex-wrap"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                {(['baqiyat', 'salawat', 'istighfar', 'hawqala'] as AbsoluteDhikrCategory[]).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onTestPopup(cat)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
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
            </motion.div>
          )}
        </AnimatePresence>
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
              <BookOpen className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {t.sunnahRawatib12Title}
                </div>
                <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t.sunnahRawatib12Desc}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setRawatibAudioError(null);
                  setActiveTimePanel(null);
                  setIsRawatibSoundOpen(true);
                }}
                className="touch-pan-y select-none w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                style={{
                  backgroundColor: isRawatibSoundOpen
                    ? 'rgba(var(--accent-rgb), 0.18)'
                    : 'var(--bg-surface)',
                  borderColor: isRawatibSoundOpen
                    ? 'var(--accent)'
                    : 'var(--border-subtle)',
                  color: 'var(--accent)',
                }}
                aria-label="إعدادات صوت السنن الرواتب"
                title="إعدادات صوت السنن الرواتب"
              >
                <Settings className="w-4 h-4" />
              </button>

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
                  backgroundColor: sunnahAlerts.rawatib12 ? 'var(--accent)' : 'var(--switch-off-bg)',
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
          </div>

          {/* Duha Prayer */}
          <div
            className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 border"
            style={{ borderColor: sunnahAlerts.duha ? 'rgba(var(--accent-gold-rgb), 0.4)' : 'var(--border-subtle)' }}
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <Sun className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {t.sunnahDuhaTitle}
                </div>
                <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t.sunnahDuhaDesc}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDuhaAudioError(null);
                  setActiveTimePanel(null);
                  setIsDuhaSoundOpen(true);
                }}
                className="touch-pan-y select-none w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                style={{
                  backgroundColor: isDuhaSoundOpen
                    ? 'rgba(var(--accent-gold-rgb), 0.18)'
                    : 'var(--bg-surface)',
                  borderColor: isDuhaSoundOpen
                    ? 'var(--accent-gold)'
                    : 'var(--border-subtle)',
                  color: 'var(--accent-gold)',
                }}
                aria-label="إعدادات صوت صلاة الضحى"
                title="إعدادات صوت صلاة الضحى"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={sunnahAlerts.duha}
                aria-label={t.sunnahDuhaTitle}
                onClick={() => onToggleSunnahAlert('duha')}
                className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
                  sunnahAlerts.duha ? 'justify-end' : 'justify-start'
                }`}
                style={{
                  backgroundColor: sunnahAlerts.duha ? 'var(--accent-gold)' : 'var(--switch-off-bg)',
                  boxShadow: sunnahAlerts.duha ? '0 0 14px rgba(var(--accent-gold-rgb), 0.4)' : 'none',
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

          {/* Witr Prayer */}
          <div
            className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 border"
            style={{ borderColor: sunnahAlerts.witr ? 'var(--border-luminous)' : 'var(--border-subtle)' }}
          >
            <div className="flex items-start gap-3 min-w-0 flex-1">
              <Moon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
              <div className="min-w-0 space-y-0.5">
                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                  {t.sunnahWitrTitle}
                </div>
                <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t.sunnahWitrDesc}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setWitrAudioError(null);
                  setActiveTimePanel(null);
                  setIsWitrSoundOpen(true);
                }}
                className="touch-pan-y select-none w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                style={{
                  backgroundColor: isWitrSoundOpen
                    ? 'rgba(var(--accent-gold-rgb), 0.18)'
                    : 'var(--bg-surface)',
                  borderColor: isWitrSoundOpen
                    ? 'var(--accent-gold)'
                    : 'var(--border-subtle)',
                  color: 'var(--accent-gold)',
                }}
                aria-label="إعدادات صوت صلاة الوتر"
                title="إعدادات صوت صلاة الوتر"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={sunnahAlerts.witr}
                aria-label={t.sunnahWitrTitle}
                onClick={() => onToggleSunnahAlert('witr')}
                className={`touch-pan-y select-none relative w-12 h-7 rounded-full transition-colors duration-200 cursor-pointer p-1 shrink-0 flex items-center ${
                  sunnahAlerts.witr ? 'justify-end' : 'justify-start'
                }`}
                style={{
                  backgroundColor: sunnahAlerts.witr ? 'var(--accent)' : 'var(--switch-off-bg)',
                  boxShadow: sunnahAlerts.witr ? '0 0 14px rgba(var(--accent-rgb), 0.4)' : 'none',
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
                <Clock className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {t.sunnahFridayHourTitle}
                  </div>
                  <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {t.sunnahFridayHourDesc}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setFridayAudioError(null);
                    setActiveTimePanel(null);
                    setIsFridaySoundOpen(true);
                  }}
                  className="touch-pan-y select-none w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: isFridaySoundOpen
                      ? 'rgba(var(--accent-gold-rgb), 0.18)'
                      : 'var(--bg-surface)',
                    borderColor: isFridaySoundOpen
                      ? 'var(--accent-gold)'
                      : 'var(--border-subtle)',
                    color: 'var(--accent-gold)',
                  }}
                  aria-label="إعدادات صوت ساعة الاستجابة يوم الجمعة"
                  title="إعدادات صوت ساعة الاستجابة يوم الجمعة"
                >
                  <Settings className="w-4 h-4" />
                </button>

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
                    backgroundColor: sunnahAlerts.fridayHour ? 'var(--accent-gold)' : 'var(--switch-off-bg)',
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
            </div>

            {/* Last Third of Night */}
            <div
              className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 border"
              style={{
                borderColor: sunnahAlerts.lastThirdNight ? 'var(--border-luminous)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <Moon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent)' }} />
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {t.sunnahLastThirdTitle}
                  </div>
                  <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {t.sunnahLastThirdDesc}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setLastThirdAudioError(null);
                    setActiveTimePanel(null);
                    setIsLastThirdSoundOpen(true);
                  }}
                  className="touch-pan-y select-none w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                  style={{
                    backgroundColor: isLastThirdSoundOpen
                      ? 'rgba(var(--accent-rgb), 0.18)'
                      : 'var(--bg-surface)',
                    borderColor: isLastThirdSoundOpen
                      ? 'var(--accent)'
                      : 'var(--border-subtle)',
                    color: 'var(--accent)',
                  }}
                  aria-label="إعدادات صوت الثلث الأخير من الليل"
                  title="إعدادات صوت الثلث الأخير من الليل"
                >
                  <Settings className="w-4 h-4" />
                </button>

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
                    backgroundColor: sunnahAlerts.lastThirdNight ? 'var(--accent)' : 'var(--switch-off-bg)',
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
        </div>
      </section>

      {/* Voluntary Fasting Reminder (Mon & Thu & White Days) Compact Card */}
      <section
        className="glass-card rounded-2xl p-4 flex items-center justify-between gap-3 border"
        style={{
          borderColor: fastingConfig.enabled ? 'rgba(var(--accent-gold-rgb), 0.4)' : 'var(--border-subtle)',
        }}
      >
        <div className="flex items-start gap-3 min-w-0 flex-1">
          <Moon className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-gold)' }} />
          <div className="min-w-0 space-y-0.5">
            <h2 className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
              {t.fastingReminderTitle}
            </h2>
            <p className="text-[11px] sm:text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.fastingReminderSubtitle}
            </p>
          </div>
        </div>

        {/* Settings Icon + Toggle Switch */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSpecialAudioError(null);
              setActiveTimePanel(null);
              setIsFastingSoundOpen(true);
            }}
            className="touch-pan-y select-none w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
            style={{
              backgroundColor: isFastingSoundOpen
                ? 'rgba(var(--accent-gold-rgb), 0.18)'
                : 'var(--bg-surface)',
              borderColor: isFastingSoundOpen
                ? 'var(--accent-gold)'
                : 'var(--border-subtle)',
              color: 'var(--accent-gold)',
            }}
            aria-label="إعدادات تنبيه صيام التطوع"
            title="إعدادات تنبيه صيام التطوع"
          >
            <Settings className="w-4 h-4" />
          </button>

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
              backgroundColor: fastingConfig.enabled ? 'var(--accent-gold)' : 'var(--switch-off-bg)',
              boxShadow: fastingConfig.enabled ? '0 0 14px rgba(var(--accent-gold-rgb), 0.4)' : 'none',
            }}
          >
            <motion.span
              layout
              transition={{ type: 'spring', stiffness: 520, damping: 34 }}
              className="block w-5 h-5 rounded-full bg-white shadow"
            />
          </button>
        </div>
      </section>

      {/* Fasting & Sunnah Alert Sound Settings Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isFastingSoundOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => {
                  setIsFastingSoundOpen(false);
                  setActiveTimePanel(null);
                }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label="إعدادات صوت تنبيه الصيام والسنن"
              >
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 14, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[92vw] max-w-md overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Modal Header */}
                  <div
                    className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                          borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        <Moon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                          إعدادات تنبيه الصيام
                        </h3>
                        <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          الصوت، أيام الصيام، وتوقيت التذكير
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsFastingSoundOpen(false);
                        setActiveTimePanel(null);
                      }}
                      className="touch-pan-y select-none min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label={t.cancelLabel}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body: Sound Tracks + Compact Time, Mute & Upload Icon Buttons */}
                  <div className="p-5 space-y-4 max-h-[75dvh] overflow-y-auto">
                    <div className="space-y-2.5">
                      {[
                        { id: 'special' as const, title: 'تَذْكِيرٌ بِمَوْعِدِ الْغَدِ' },
                        { id: 'special2' as const, title: 'اسْتَعِدَّ لِلْغَدِ' },
                        { id: 'special3' as const, title: 'غَدٌ مُخْتَلِفٌ' },
                      ].map((sOpt) => {
                        const active = (fastingConfig.soundId || 'special') === sOpt.id;
                        const isPlaying = playingSoundId === sOpt.id;
                        return (
                          <div
                            key={sOpt.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              onUpdateFastingConfig({ soundId: sOpt.id });
                              setSpecialAudioError(null);
                              setPlayingSoundId(sOpt.id);
                              void playAlertSoundById(sOpt.id, () => {
                                setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onUpdateFastingConfig({ soundId: sOpt.id });
                                setSpecialAudioError(null);
                                setPlayingSoundId(sOpt.id);
                                void playAlertSoundById(sOpt.id, () => {
                                  setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                });
                              }
                            }}
                            className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'rgba(var(--accent-rgb), 0.14)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                                style={{
                                  backgroundColor: active ? 'rgba(var(--accent-rgb), 0.2)' : 'var(--bg-surface-strong)',
                                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                                }}
                              >
                                <FileAudio className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                                  {sOpt.title}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isPlaying) {
                                    stopAlertSoundPlayback();
                                    setPlayingSoundId(null);
                                  } else {
                                    setPlayingSoundId(sOpt.id);
                                    void playAlertSoundById(sOpt.id, () => {
                                      setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                    });
                                  }
                                }}
                                className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                                style={{
                                  backgroundColor: isPlaying ? 'var(--accent)' : 'var(--bg-surface-strong)',
                                  borderColor: isPlaying ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: isPlaying ? 'var(--accent-contrast)' : 'var(--text-primary)',
                                }}
                                aria-label={isPlaying ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                              >
                                {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              </button>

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
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Compact Toolbar: Time Button + Mute Button + Upload Audio Button */}
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 flex items-center gap-2">
                        {fastingConfig.soundId === 'special-silent' && (
                          <span className="text-[11px] font-semibold leading-snug" style={{ color: 'var(--text-secondary)' }}>
                            بدون صوت (صامت)
                          </span>
                        )}
                        {fastingConfig.soundId === 'special-custom' && (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (playingSoundId === 'special-custom') {
                                  stopAlertSoundPlayback();
                                  setPlayingSoundId(null);
                                } else {
                                  setPlayingSoundId('special-custom');
                                  void playAlertSoundById('special-custom', () => {
                                    setPlayingSoundId((curr) => (curr === 'special-custom' ? null : curr));
                                  });
                                }
                              }}
                              className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer"
                              style={{
                                backgroundColor: playingSoundId === 'special-custom' ? 'var(--accent-gold)' : 'var(--bg-surface)',
                                borderColor: 'rgba(var(--accent-gold-rgb), 0.38)',
                                color: playingSoundId === 'special-custom' ? 'var(--accent-contrast)' : 'var(--accent-gold)',
                              }}
                              aria-label={playingSoundId === 'special-custom' ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                            >
                              {playingSoundId === 'special-custom' ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                            </button>
                            <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--accent-gold)' }}>
                              {fastingConfig.customFileName || 'ملف صوتي مخصص'}
                            </span>
                          </div>
                        )}
                        {fastingConfig.mode === 'custom' &&
                          fastingConfig.soundId !== 'special-custom' &&
                          fastingConfig.soundId !== 'special-silent' && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums truncate"
                              style={{ color: 'var(--accent)' }}
                              dir="ltr"
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              {formatDisplayTime(fastingConfig.notifyTime)}
                            </span>
                          )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTimePanel((prev) => (prev === 'fasting' ? null : 'fasting'))
                          }
                          aria-expanded={activeTimePanel === 'fasting'}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              activeTimePanel === 'fasting' || fastingConfig.mode === 'custom'
                                ? 'rgba(var(--accent-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              activeTimePanel === 'fasting' || fastingConfig.mode === 'custom'
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                            color:
                              activeTimePanel === 'fasting' || fastingConfig.mode === 'custom'
                                ? 'var(--accent)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="تخصيص وقت التذكير"
                          title="تخصيص وقت التذكير"
                        >
                          <Clock className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            stopAlertSoundPlayback();
                            setPlayingSoundId(null);
                            setSpecialAudioError(null);
                            onUpdateFastingConfig({ soundId: 'special-silent' });
                          }}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              fastingConfig.soundId === 'special-silent'
                                ? 'rgba(var(--accent-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              fastingConfig.soundId === 'special-silent'
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                            color:
                              fastingConfig.soundId === 'special-silent'
                                ? 'var(--accent)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="بدون صوت"
                          title="بدون صوت"
                        >
                          <VolumeX className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => specialAudioFileInputRef.current?.click()}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              fastingConfig.soundId === 'special-custom'
                                ? 'rgba(var(--accent-gold-rgb), 0.2)'
                                : 'var(--bg-surface)',
                            borderColor:
                              fastingConfig.soundId === 'special-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              fastingConfig.soundId === 'special-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="رفع ملف صوتي من الجهاز"
                          title="رفع ملف صوتي من الجهاز"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Compact Fasting Days Selector */}
                    <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                          أيام التذكير بصيام التطوع
                        </span>
                        <button
                          type="button"
                          onClick={onTestFastingAlert}
                          className="touch-pan-y select-none px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-transform active:scale-95"
                          style={{
                            backgroundColor: 'rgba(var(--accent-gold-rgb), 0.12)',
                            borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                            color: 'var(--accent-gold)',
                          }}
                        >
                          <Eye className="w-3 h-3" />
                          <span>{t.previewBtnLabel}</span>
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {[
                          { key: 'monday', short: 'الإثنين', full: t.fastingDayMonday },
                          { key: 'thursday', short: 'الخميس', full: t.fastingDayThursday },
                          { key: 'whiteDays', short: 'الأيام البيض', full: t.fastingDayWhiteDays },
                        ].map(({ key, short, full }) => {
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
                              aria-label={full}
                              title={full}
                              className="touch-pan-y select-none flex-1 min-w-fit py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                              style={{
                                backgroundColor: active ? 'rgba(var(--accent-rgb), 0.14)' : 'var(--bg-surface)',
                                borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                color: active ? 'var(--accent)' : 'var(--text-secondary)',
                              }}
                            >
                              <span
                                className="w-3.5 h-3.5 rounded flex items-center justify-center shrink-0 border"
                                style={{
                                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: 'var(--accent-contrast)',
                                }}
                              >
                                {active && <Check className="w-2.5 h-2.5" />}
                              </span>
                              <span>{short}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {renderSingleTimePanel({
                      panelKey: 'fasting',
                      mode: fastingConfig.mode,
                      customTime: fastingConfig.notifyTime,
                      onChangeMode: (nextMode) => onUpdateFastingConfig({ mode: nextMode }),
                      onChangeTime: (nextTime) => onUpdateFastingConfig({ notifyTime: nextTime }),
                      tone: 'accent',
                      autoHint: 'يُنَبِّهُ تلقائياً ليلة الإثنين والخميس والأيام البيض بعد المغرب حسب موقعك.',
                      customLabel: t.fastingNotifyTimeLabel,
                    })}

                    {specialAudioError && (
                      <div
                        className="px-3.5 py-2 rounded-xl border text-xs font-medium text-start"
                        style={{
                          backgroundColor: 'var(--danger-bg)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger-text)',
                        }}
                      >
                        {specialAudioError}
                      </div>
                    )}
                  </div>

                  <input
                    ref={specialAudioFileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setSpecialAudioError(null);
                      const res = await uploadSpecialCustomAudio(file);
                      if (!res.ok) {
                        setSpecialAudioError(
                          res.reason === 'too_large' ? t.alertSoundErrorTooLarge : t.alertSoundErrorInvalid
                        );
                        return;
                      }
                      onUpdateFastingConfig({ soundId: 'special-custom', customFileName: res.fileName });
                      setPlayingSoundId('special-custom');
                      void playAlertSoundById('special-custom', () => {
                        setPlayingSoundId((curr) => (curr === 'special-custom' ? null : curr));
                      });
                    }}
                    className="hidden"
                    aria-label="رفع ملف صوتي"
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Last Third of Night Alert Sound Settings Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isLastThirdSoundOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => {
                  setIsLastThirdSoundOpen(false);
                  setActiveTimePanel(null);
                }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label="إعدادات صوت تنبيه الثلث الأخير من الليل"
              >
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 14, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[92vw] max-w-md overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Modal Header */}
                  <div
                    className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                          borderColor: 'var(--border-luminous)',
                          color: 'var(--accent)',
                        }}
                      >
                        <Moon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                          {t.sunnahLastThirdTitle}
                        </h3>
                        <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          صوت تنبيه الثلث الأخير من الليل
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsLastThirdSoundOpen(false);
                        setActiveTimePanel(null);
                      }}
                      className="touch-pan-y select-none min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label={t.cancelLabel}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body: 4 Last Third Tracks + Compact Time, Mute & Upload Icon Buttons */}
                  <div className="p-5 space-y-4 max-h-[75dvh] overflow-y-auto">
                    <div className="space-y-2.5">
                      {[
                        { id: 'last-third-1' as const, title: 'سُكُونُ الْأَسْحَارِ' },
                        { id: 'last-third-2' as const, title: 'خَلْوَةٌ هَادِئَةٌ' },
                        { id: 'last-third-3' as const, title: 'مَوْعِدٌ خَاصٌّ' },
                        { id: 'last-third-4' as const, title: 'نَسَمَاتُ السَّحَرِ' },
                      ].map((sOpt) => {
                        const active = (lastThirdSoundConfig.soundId || 'last-third-1') === sOpt.id;
                        const isPlaying = playingSoundId === sOpt.id;
                        return (
                          <div
                            key={sOpt.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              const next: LastThirdSoundConfig = {
                                ...lastThirdSoundConfig,
                                soundId: sOpt.id,
                              };
                              setLastThirdSoundConfig(next);
                              saveLastThirdSoundConfig(next);
                              setLastThirdAudioError(null);
                              setPlayingSoundId(sOpt.id);
                              void playAlertSoundById(sOpt.id, () => {
                                setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                const next: LastThirdSoundConfig = {
                                  ...lastThirdSoundConfig,
                                  soundId: sOpt.id,
                                };
                                setLastThirdSoundConfig(next);
                                saveLastThirdSoundConfig(next);
                                setLastThirdAudioError(null);
                                setPlayingSoundId(sOpt.id);
                                void playAlertSoundById(sOpt.id, () => {
                                  setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                });
                              }
                            }}
                            className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'rgba(var(--accent-rgb), 0.14)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                                style={{
                                  backgroundColor: active ? 'rgba(var(--accent-rgb), 0.2)' : 'var(--bg-surface-strong)',
                                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                                }}
                              >
                                <FileAudio className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                                  {sOpt.title}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isPlaying) {
                                    stopAlertSoundPlayback();
                                    setPlayingSoundId(null);
                                  } else {
                                    setPlayingSoundId(sOpt.id);
                                    void playAlertSoundById(sOpt.id, () => {
                                      setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                    });
                                  }
                                }}
                                className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                                style={{
                                  backgroundColor: isPlaying ? 'var(--accent)' : 'var(--bg-surface-strong)',
                                  borderColor: isPlaying ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: isPlaying ? 'var(--accent-contrast)' : 'var(--text-primary)',
                                }}
                                aria-label={isPlaying ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                              >
                                {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              </button>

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
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Compact Toolbar: Time Button + Mute Button + Upload Audio Button */}
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 flex items-center gap-2">
                        {lastThirdSoundConfig.soundId === 'last-third-silent' && (
                          <span className="text-[11px] font-semibold leading-snug" style={{ color: 'var(--text-secondary)' }}>
                            بدون صوت (صامت)
                          </span>
                        )}
                        {lastThirdSoundConfig.soundId === 'last-third-custom' && (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (playingSoundId === 'last-third-custom') {
                                  stopAlertSoundPlayback();
                                  setPlayingSoundId(null);
                                } else {
                                  setPlayingSoundId('last-third-custom');
                                  void playAlertSoundById('last-third-custom', () => {
                                    setPlayingSoundId((curr) => (curr === 'last-third-custom' ? null : curr));
                                  });
                                }
                              }}
                              className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer"
                              style={{
                                backgroundColor: playingSoundId === 'last-third-custom' ? 'var(--accent-gold)' : 'var(--bg-surface)',
                                borderColor: 'rgba(var(--accent-gold-rgb), 0.38)',
                                color: playingSoundId === 'last-third-custom' ? 'var(--accent-contrast)' : 'var(--accent-gold)',
                              }}
                              aria-label={playingSoundId === 'last-third-custom' ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                            >
                              {playingSoundId === 'last-third-custom' ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                            </button>
                            <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--accent-gold)' }}>
                              {lastThirdSoundConfig.customFileName || 'ملف صوتي مخصص'}
                            </span>
                          </div>
                        )}
                        {sunnahTimes.lastThirdNight.mode === 'custom' &&
                          lastThirdSoundConfig.soundId !== 'last-third-custom' &&
                          lastThirdSoundConfig.soundId !== 'last-third-silent' && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums truncate"
                              style={{ color: 'var(--accent)' }}
                              dir="ltr"
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              {formatDisplayTime(sunnahTimes.lastThirdNight.customTime)}
                            </span>
                          )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTimePanel((prev) => (prev === 'lastThird' ? null : 'lastThird'))
                          }
                          aria-expanded={activeTimePanel === 'lastThird'}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              activeTimePanel === 'lastThird' || sunnahTimes.lastThirdNight.mode === 'custom'
                                ? 'rgba(var(--accent-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              activeTimePanel === 'lastThird' || sunnahTimes.lastThirdNight.mode === 'custom'
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                            color:
                              activeTimePanel === 'lastThird' || sunnahTimes.lastThirdNight.mode === 'custom'
                                ? 'var(--accent)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="تخصيص وقت التذكير"
                          title="تخصيص وقت التذكير"
                        >
                          <Clock className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            stopAlertSoundPlayback();
                            setPlayingSoundId(null);
                            setLastThirdAudioError(null);
                            const next: LastThirdSoundConfig = {
                              ...lastThirdSoundConfig,
                              soundId: 'last-third-silent',
                            };
                            setLastThirdSoundConfig(next);
                            saveLastThirdSoundConfig(next);
                          }}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              lastThirdSoundConfig.soundId === 'last-third-silent'
                                ? 'rgba(var(--accent-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              lastThirdSoundConfig.soundId === 'last-third-silent'
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                            color:
                              lastThirdSoundConfig.soundId === 'last-third-silent'
                                ? 'var(--accent)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="بدون صوت"
                          title="بدون صوت"
                        >
                          <VolumeX className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => lastThirdAudioFileInputRef.current?.click()}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              lastThirdSoundConfig.soundId === 'last-third-custom'
                                ? 'rgba(var(--accent-gold-rgb), 0.2)'
                                : 'var(--bg-surface)',
                            borderColor:
                              lastThirdSoundConfig.soundId === 'last-third-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              lastThirdSoundConfig.soundId === 'last-third-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="رفع ملف صوتي من الجهاز"
                          title="رفع ملف صوتي من الجهاز"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {renderSingleTimePanel({
                      panelKey: 'lastThird',
                      mode: sunnahTimes.lastThirdNight.mode,
                      customTime: sunnahTimes.lastThirdNight.customTime,
                      onChangeMode: (nextMode) =>
                        onUpdateSunnahTimes({
                          ...sunnahTimes,
                          lastThirdNight: { ...sunnahTimes.lastThirdNight, mode: nextMode },
                        }),
                      onChangeTime: (nextTime) =>
                        onUpdateSunnahTimes({
                          ...sunnahTimes,
                          lastThirdNight: { ...sunnahTimes.lastThirdNight, customTime: nextTime },
                        }),
                      tone: 'accent',
                      autoHint: 'يُحسَب تلقائياً في بداية الثلث الأخير من الليل بين المغرب والفجر حسب موقعك.',
                      customLabel: 'وقت تذكير الثلث الأخير',
                    })}

                    {lastThirdAudioError && (
                      <div
                        className="px-3.5 py-2 rounded-xl border text-xs font-medium text-start"
                        style={{
                          backgroundColor: 'var(--danger-bg)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger-text)',
                        }}
                      >
                        {lastThirdAudioError}
                      </div>
                    )}
                  </div>

                  <input
                    ref={lastThirdAudioFileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setLastThirdAudioError(null);
                      const res = await uploadLastThirdCustomAudio(file);
                      if (!res.ok) {
                        setLastThirdAudioError(
                          res.reason === 'too_large' ? t.alertSoundErrorTooLarge : t.alertSoundErrorInvalid
                        );
                        return;
                      }
                      const next: LastThirdSoundConfig = {
                        soundId: 'last-third-custom',
                        customFileName: res.fileName,
                      };
                      setLastThirdSoundConfig(next);
                      saveLastThirdSoundConfig(next);
                      setPlayingSoundId('last-third-custom');
                      void playAlertSoundById('last-third-custom', () => {
                        setPlayingSoundId((curr) => (curr === 'last-third-custom' ? null : curr));
                      });
                    }}
                    className="hidden"
                    aria-label="رفع ملف صوتي"
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Friday Hour Alert Sound Settings Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isFridaySoundOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => {
                  setIsFridaySoundOpen(false);
                  setActiveTimePanel(null);
                }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label="إعدادات صوت تنبيه ساعة الاستجابة يوم الجمعة"
              >
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 14, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[92vw] max-w-md overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Modal Header */}
                  <div
                    className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                          borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        <Clock className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                          {t.sunnahFridayHourTitle}
                        </h3>
                        <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          صوت تنبيه ساعة الاستجابة يوم الجمعة
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsFridaySoundOpen(false);
                        setActiveTimePanel(null);
                      }}
                      className="touch-pan-y select-none min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label={t.cancelLabel}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body: 4 Friday Hour Tracks + Compact Time, Mute & Upload Icon Buttons */}
                  <div className="p-5 space-y-4 max-h-[75dvh] overflow-y-auto">
                    <div className="space-y-2.5">
                      {[
                        { id: 'friday-hour-1' as const, title: 'أَبْوَابٌ مَفْتُوحَةٌ' },
                        { id: 'friday-hour-2' as const, title: 'لَحْظَةُ قُرْبٍ' },
                        { id: 'friday-hour-3' as const, title: 'سَاعَةُ الْأُمْنِيَاتِ' },
                        { id: 'friday-hour-4' as const, title: 'اغْتَنِمْ هَذِهِ السَّاعَةَ' },
                      ].map((sOpt) => {
                        const active = (fridaySoundConfig.soundId || 'friday-hour-1') === sOpt.id;
                        const isPlaying = playingSoundId === sOpt.id;
                        return (
                          <div
                            key={sOpt.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              const next: FridayHourSoundConfig = {
                                ...fridaySoundConfig,
                                soundId: sOpt.id,
                              };
                              setFridaySoundConfig(next);
                              saveFridayHourSoundConfig(next);
                              setFridayAudioError(null);
                              setPlayingSoundId(sOpt.id);
                              void playAlertSoundById(sOpt.id, () => {
                                setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                const next: FridayHourSoundConfig = {
                                  ...fridaySoundConfig,
                                  soundId: sOpt.id,
                                };
                                setFridaySoundConfig(next);
                                saveFridayHourSoundConfig(next);
                                setFridayAudioError(null);
                                setPlayingSoundId(sOpt.id);
                                void playAlertSoundById(sOpt.id, () => {
                                  setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                });
                              }
                            }}
                            className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.14)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                                style={{
                                  backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.2)' : 'var(--bg-surface-strong)',
                                  borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                                }}
                              >
                                <FileAudio className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                                  {sOpt.title}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isPlaying) {
                                    stopAlertSoundPlayback();
                                    setPlayingSoundId(null);
                                  } else {
                                    setPlayingSoundId(sOpt.id);
                                    void playAlertSoundById(sOpt.id, () => {
                                      setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                    });
                                  }
                                }}
                                className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                                style={{
                                  backgroundColor: isPlaying ? 'var(--accent-gold)' : 'var(--bg-surface-strong)',
                                  borderColor: isPlaying ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: isPlaying ? 'var(--accent-contrast)' : 'var(--text-primary)',
                                }}
                                aria-label={isPlaying ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                              >
                                {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              </button>

                              <span
                                className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: active ? 'var(--accent-gold)' : 'transparent',
                                  borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: 'var(--accent-contrast)',
                                }}
                              >
                                {active && <Check className="w-3.5 h-3.5" />}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Compact Toolbar: Time Button + Mute Button + Upload Audio Button */}
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 flex items-center gap-2">
                        {fridaySoundConfig.soundId === 'friday-hour-silent' && (
                          <span className="text-[11px] font-semibold leading-snug" style={{ color: 'var(--text-secondary)' }}>
                            بدون صوت (صامت)
                          </span>
                        )}
                        {fridaySoundConfig.soundId === 'friday-hour-custom' && (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (playingSoundId === 'friday-hour-custom') {
                                  stopAlertSoundPlayback();
                                  setPlayingSoundId(null);
                                } else {
                                  setPlayingSoundId('friday-hour-custom');
                                  void playAlertSoundById('friday-hour-custom', () => {
                                    setPlayingSoundId((curr) => (curr === 'friday-hour-custom' ? null : curr));
                                  });
                                }
                              }}
                              className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer"
                              style={{
                                backgroundColor: playingSoundId === 'friday-hour-custom' ? 'var(--accent-gold)' : 'var(--bg-surface)',
                                borderColor: 'rgba(var(--accent-gold-rgb), 0.38)',
                                color: playingSoundId === 'friday-hour-custom' ? 'var(--accent-contrast)' : 'var(--accent-gold)',
                              }}
                              aria-label={playingSoundId === 'friday-hour-custom' ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                            >
                              {playingSoundId === 'friday-hour-custom' ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                            </button>
                            <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--accent-gold)' }}>
                              {fridaySoundConfig.customFileName || 'ملف صوتي مخصص'}
                            </span>
                          </div>
                        )}
                        {sunnahTimes.fridayHour.mode === 'custom' &&
                          fridaySoundConfig.soundId !== 'friday-hour-custom' &&
                          fridaySoundConfig.soundId !== 'friday-hour-silent' && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums truncate"
                              style={{ color: 'var(--accent-gold)' }}
                              dir="ltr"
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              {formatDisplayTime(sunnahTimes.fridayHour.customTime)}
                            </span>
                          )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTimePanel((prev) => (prev === 'friday' ? null : 'friday'))
                          }
                          aria-expanded={activeTimePanel === 'friday'}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              activeTimePanel === 'friday' || sunnahTimes.fridayHour.mode === 'custom'
                                ? 'rgba(var(--accent-gold-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              activeTimePanel === 'friday' || sunnahTimes.fridayHour.mode === 'custom'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              activeTimePanel === 'friday' || sunnahTimes.fridayHour.mode === 'custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="تخصيص وقت التذكير"
                          title="تخصيص وقت التذكير"
                        >
                          <Clock className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            stopAlertSoundPlayback();
                            setPlayingSoundId(null);
                            setFridayAudioError(null);
                            const next: FridayHourSoundConfig = {
                              ...fridaySoundConfig,
                              soundId: 'friday-hour-silent',
                            };
                            setFridaySoundConfig(next);
                            saveFridayHourSoundConfig(next);
                          }}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              fridaySoundConfig.soundId === 'friday-hour-silent'
                                ? 'rgba(var(--accent-gold-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              fridaySoundConfig.soundId === 'friday-hour-silent'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              fridaySoundConfig.soundId === 'friday-hour-silent'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="بدون صوت"
                          title="بدون صوت"
                        >
                          <VolumeX className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => fridayAudioFileInputRef.current?.click()}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              fridaySoundConfig.soundId === 'friday-hour-custom'
                                ? 'rgba(var(--accent-gold-rgb), 0.2)'
                                : 'var(--bg-surface)',
                            borderColor:
                              fridaySoundConfig.soundId === 'friday-hour-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              fridaySoundConfig.soundId === 'friday-hour-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="رفع ملف صوتي من الجهاز"
                          title="رفع ملف صوتي من الجهاز"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {renderSingleTimePanel({
                      panelKey: 'friday',
                      mode: sunnahTimes.fridayHour.mode,
                      customTime: sunnahTimes.fridayHour.customTime,
                      onChangeMode: (nextMode) =>
                        onUpdateSunnahTimes({
                          ...sunnahTimes,
                          fridayHour: { ...sunnahTimes.fridayHour, mode: nextMode },
                        }),
                      onChangeTime: (nextTime) =>
                        onUpdateSunnahTimes({
                          ...sunnahTimes,
                          fridayHour: { ...sunnahTimes.fridayHour, customTime: nextTime },
                        }),
                      tone: 'gold',
                      autoHint: 'يُنَبِّهُ تلقائياً كل جمعة قبل أذان المغرب بساعة حسب موقعك.',
                      customLabel: 'وقت تذكير ساعة الاستجابة',
                    })}

                    {fridayAudioError && (
                      <div
                        className="px-3.5 py-2 rounded-xl border text-xs font-medium text-start"
                        style={{
                          backgroundColor: 'var(--danger-bg)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger-text)',
                        }}
                      >
                        {fridayAudioError}
                      </div>
                    )}
                  </div>

                  <input
                    ref={fridayAudioFileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setFridayAudioError(null);
                      const res = await uploadFridayCustomAudio(file);
                      if (!res.ok) {
                        setFridayAudioError(
                          res.reason === 'too_large' ? t.alertSoundErrorTooLarge : t.alertSoundErrorInvalid
                        );
                        return;
                      }
                      const next: FridayHourSoundConfig = {
                        soundId: 'friday-hour-custom',
                        customFileName: res.fileName,
                      };
                      setFridaySoundConfig(next);
                      saveFridayHourSoundConfig(next);
                      setPlayingSoundId('friday-hour-custom');
                      void playAlertSoundById('friday-hour-custom', () => {
                        setPlayingSoundId((curr) => (curr === 'friday-hour-custom' ? null : curr));
                      });
                    }}
                    className="hidden"
                    aria-label="رفع ملف صوتي"
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Witr Alert Sound Settings Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isWitrSoundOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => {
                  setIsWitrSoundOpen(false);
                  setActiveTimePanel(null);
                }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label="إعدادات صوت تنبيه صلاة الوتر"
              >
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 14, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[92vw] max-w-md overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Modal Header */}
                  <div
                    className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                          borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        <Moon className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                          صلاة الوتر
                        </h3>
                        <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          صوت تنبيه صلاة الوتر
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsWitrSoundOpen(false);
                        setActiveTimePanel(null);
                      }}
                      className="touch-pan-y select-none min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label={t.cancelLabel}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body: 2 Witr Tracks + Compact Time, Mute & Upload Icon Buttons */}
                  <div className="p-5 space-y-4 max-h-[75dvh] overflow-y-auto">
                    <div className="space-y-2.5">
                      {[
                        { id: 'witr-1' as const, title: 'مِسْكُ الْخِتَامِ' },
                        { id: 'witr-2' as const, title: 'خِتَامُ يَوْمِكَ' },
                      ].map((sOpt) => {
                        const active = (witrSoundConfig.soundId || 'witr-1') === sOpt.id;
                        const isPlaying = playingSoundId === sOpt.id;
                        return (
                          <div
                            key={sOpt.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              const next: WitrSoundConfig = {
                                ...witrSoundConfig,
                                soundId: sOpt.id,
                              };
                              setWitrSoundConfig(next);
                              saveWitrSoundConfig(next);
                              setWitrAudioError(null);
                              setPlayingSoundId(sOpt.id);
                              void playAlertSoundById(sOpt.id, () => {
                                setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                const next: WitrSoundConfig = {
                                  ...witrSoundConfig,
                                  soundId: sOpt.id,
                                };
                                setWitrSoundConfig(next);
                                saveWitrSoundConfig(next);
                                setWitrAudioError(null);
                                setPlayingSoundId(sOpt.id);
                                void playAlertSoundById(sOpt.id, () => {
                                  setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                });
                              }
                            }}
                            className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.14)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                                style={{
                                  backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.2)' : 'var(--bg-surface-strong)',
                                  borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                                }}
                              >
                                <FileAudio className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                                  {sOpt.title}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isPlaying) {
                                    stopAlertSoundPlayback();
                                    setPlayingSoundId(null);
                                  } else {
                                    setPlayingSoundId(sOpt.id);
                                    void playAlertSoundById(sOpt.id, () => {
                                      setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                    });
                                  }
                                }}
                                className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                                style={{
                                  backgroundColor: isPlaying ? 'var(--accent-gold)' : 'var(--bg-surface-strong)',
                                  borderColor: isPlaying ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: isPlaying ? 'var(--accent-contrast)' : 'var(--text-primary)',
                                }}
                                aria-label={isPlaying ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                              >
                                {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              </button>

                              <span
                                className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: active ? 'var(--accent-gold)' : 'transparent',
                                  borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: 'var(--accent-contrast)',
                                }}
                              >
                                {active && <Check className="w-3.5 h-3.5" />}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Compact Toolbar: Time Button + Mute Button + Upload Audio Button */}
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 flex items-center gap-2">
                        {witrSoundConfig.soundId === 'witr-silent' && (
                          <span className="text-[11px] font-semibold leading-snug" style={{ color: 'var(--text-secondary)' }}>
                            بدون صوت (صامت)
                          </span>
                        )}
                        {witrSoundConfig.soundId === 'witr-custom' && (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (playingSoundId === 'witr-custom') {
                                  stopAlertSoundPlayback();
                                  setPlayingSoundId(null);
                                } else {
                                  setPlayingSoundId('witr-custom');
                                  void playAlertSoundById('witr-custom', () => {
                                    setPlayingSoundId((curr) => (curr === 'witr-custom' ? null : curr));
                                  });
                                }
                              }}
                              className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer"
                              style={{
                                backgroundColor: playingSoundId === 'witr-custom' ? 'var(--accent-gold)' : 'var(--bg-surface)',
                                borderColor: 'rgba(var(--accent-gold-rgb), 0.38)',
                                color: playingSoundId === 'witr-custom' ? 'var(--accent-contrast)' : 'var(--accent-gold)',
                              }}
                              aria-label={playingSoundId === 'witr-custom' ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                            >
                              {playingSoundId === 'witr-custom' ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                            </button>
                            <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--accent-gold)' }}>
                              {witrSoundConfig.customFileName || 'ملف صوتي مخصص'}
                            </span>
                          </div>
                        )}
                        {sunnahTimes.witr.mode === 'custom' &&
                          witrSoundConfig.soundId !== 'witr-custom' &&
                          witrSoundConfig.soundId !== 'witr-silent' && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums truncate"
                              style={{ color: 'var(--accent-gold)' }}
                              dir="ltr"
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              {formatDisplayTime(sunnahTimes.witr.customTime)}
                            </span>
                          )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTimePanel((prev) => (prev === 'witr' ? null : 'witr'))
                          }
                          aria-expanded={activeTimePanel === 'witr'}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              activeTimePanel === 'witr' || sunnahTimes.witr.mode === 'custom'
                                ? 'rgba(var(--accent-gold-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              activeTimePanel === 'witr' || sunnahTimes.witr.mode === 'custom'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              activeTimePanel === 'witr' || sunnahTimes.witr.mode === 'custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="تخصيص وقت التذكير"
                          title="تخصيص وقت التذكير"
                        >
                          <Clock className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            stopAlertSoundPlayback();
                            setPlayingSoundId(null);
                            setWitrAudioError(null);
                            const next: WitrSoundConfig = {
                              ...witrSoundConfig,
                              soundId: 'witr-silent',
                            };
                            setWitrSoundConfig(next);
                            saveWitrSoundConfig(next);
                          }}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              witrSoundConfig.soundId === 'witr-silent'
                                ? 'rgba(var(--accent-gold-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              witrSoundConfig.soundId === 'witr-silent'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              witrSoundConfig.soundId === 'witr-silent'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="بدون صوت"
                          title="بدون صوت"
                        >
                          <VolumeX className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => witrAudioFileInputRef.current?.click()}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              witrSoundConfig.soundId === 'witr-custom'
                                ? 'rgba(var(--accent-gold-rgb), 0.2)'
                                : 'var(--bg-surface)',
                            borderColor:
                              witrSoundConfig.soundId === 'witr-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              witrSoundConfig.soundId === 'witr-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="رفع ملف صوتي من الجهاز"
                          title="رفع ملف صوتي من الجهاز"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {renderSingleTimePanel({
                      panelKey: 'witr',
                      mode: sunnahTimes.witr.mode,
                      customTime: sunnahTimes.witr.customTime,
                      onChangeMode: (nextMode) =>
                        onUpdateSunnahTimes({
                          ...sunnahTimes,
                          witr: { ...sunnahTimes.witr, mode: nextMode },
                        }),
                      onChangeTime: (nextTime) =>
                        onUpdateSunnahTimes({
                          ...sunnahTimes,
                          witr: { ...sunnahTimes.witr, customTime: nextTime },
                        }),
                      tone: 'gold',
                      autoHint: 'يُنَبِّهُ تلقائياً بعد صلاة العشاء بساعتين حسب موقعك.',
                      customLabel: 'وقت تذكير صلاة الوتر',
                    })}

                    {witrAudioError && (
                      <div
                        className="px-3.5 py-2 rounded-xl border text-xs font-medium text-start"
                        style={{
                          backgroundColor: 'var(--danger-bg)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger-text)',
                        }}
                      >
                        {witrAudioError}
                      </div>
                    )}
                  </div>

                  <input
                    ref={witrAudioFileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setWitrAudioError(null);
                      const res = await uploadWitrCustomAudio(file);
                      if (!res.ok) {
                        setWitrAudioError(
                          res.reason === 'too_large' ? t.alertSoundErrorTooLarge : t.alertSoundErrorInvalid
                        );
                        return;
                      }
                      const next: WitrSoundConfig = {
                        soundId: 'witr-custom',
                        customFileName: res.fileName,
                      };
                      setWitrSoundConfig(next);
                      saveWitrSoundConfig(next);
                      setPlayingSoundId('witr-custom');
                      void playAlertSoundById('witr-custom', () => {
                        setPlayingSoundId((curr) => (curr === 'witr-custom' ? null : curr));
                      });
                    }}
                    className="hidden"
                    aria-label="رفع ملف صوتي"
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Duha Alert Sound Settings Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isDuhaSoundOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => {
                  setIsDuhaSoundOpen(false);
                  setActiveTimePanel(null);
                }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label="إعدادات صوت تنبيه صلاة الضحى"
              >
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 14, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[92vw] max-w-md overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Modal Header */}
                  <div
                    className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                          borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        <Sun className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                          {t.sunnahDuhaTitle}
                        </h3>
                        <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          صوت تنبيه صلاة الضحى
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsDuhaSoundOpen(false);
                        setActiveTimePanel(null);
                      }}
                      className="touch-pan-y select-none min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label={t.cancelLabel}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body: 2 Duha Tracks + Compact Time, Mute & Upload Icon Buttons */}
                  <div className="p-5 space-y-4 max-h-[75dvh] overflow-y-auto">
                    <div className="space-y-2.5">
                      {[
                        { id: 'duha-1' as const, title: 'إِشْرَاقَةُ الصَّبَاحِ' },
                        { id: 'duha-2' as const, title: 'نُورُ الصَّبَاحِ' },
                      ].map((sOpt) => {
                        const active = (duhaSoundConfig.soundId || 'duha-1') === sOpt.id;
                        const isPlaying = playingSoundId === sOpt.id;
                        return (
                          <div
                            key={sOpt.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              const next: DuhaSoundConfig = {
                                ...duhaSoundConfig,
                                soundId: sOpt.id,
                              };
                              setDuhaSoundConfig(next);
                              saveDuhaSoundConfig(next);
                              setDuhaAudioError(null);
                              setPlayingSoundId(sOpt.id);
                              void playAlertSoundById(sOpt.id, () => {
                                setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                const next: DuhaSoundConfig = {
                                  ...duhaSoundConfig,
                                  soundId: sOpt.id,
                                };
                                setDuhaSoundConfig(next);
                                saveDuhaSoundConfig(next);
                                setDuhaAudioError(null);
                                setPlayingSoundId(sOpt.id);
                                void playAlertSoundById(sOpt.id, () => {
                                  setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                });
                              }
                            }}
                            className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.14)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                                style={{
                                  backgroundColor: active ? 'rgba(var(--accent-gold-rgb), 0.2)' : 'var(--bg-surface-strong)',
                                  borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                                }}
                              >
                                <FileAudio className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                                  {sOpt.title}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isPlaying) {
                                    stopAlertSoundPlayback();
                                    setPlayingSoundId(null);
                                  } else {
                                    setPlayingSoundId(sOpt.id);
                                    void playAlertSoundById(sOpt.id, () => {
                                      setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                    });
                                  }
                                }}
                                className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                                style={{
                                  backgroundColor: isPlaying ? 'var(--accent-gold)' : 'var(--bg-surface-strong)',
                                  borderColor: isPlaying ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: isPlaying ? 'var(--accent-contrast)' : 'var(--text-primary)',
                                }}
                                aria-label={isPlaying ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                              >
                                {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              </button>

                              <span
                                className="w-5 h-5 rounded-md border flex items-center justify-center shrink-0"
                                style={{
                                  backgroundColor: active ? 'var(--accent-gold)' : 'transparent',
                                  borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: 'var(--accent-contrast)',
                                }}
                              >
                                {active && <Check className="w-3.5 h-3.5" />}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Compact Toolbar: Time Button + Mute Button + Upload Audio Button */}
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 flex items-center gap-2">
                        {duhaSoundConfig.soundId === 'duha-silent' && (
                          <span className="text-[11px] font-semibold leading-snug" style={{ color: 'var(--text-secondary)' }}>
                            بدون صوت (صامت)
                          </span>
                        )}
                        {duhaSoundConfig.soundId === 'duha-custom' && (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (playingSoundId === 'duha-custom') {
                                  stopAlertSoundPlayback();
                                  setPlayingSoundId(null);
                                } else {
                                  setPlayingSoundId('duha-custom');
                                  void playAlertSoundById('duha-custom', () => {
                                    setPlayingSoundId((curr) => (curr === 'duha-custom' ? null : curr));
                                  });
                                }
                              }}
                              className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer"
                              style={{
                                backgroundColor: playingSoundId === 'duha-custom' ? 'var(--accent-gold)' : 'var(--bg-surface)',
                                borderColor: 'rgba(var(--accent-gold-rgb), 0.38)',
                                color: playingSoundId === 'duha-custom' ? 'var(--accent-contrast)' : 'var(--accent-gold)',
                              }}
                              aria-label={playingSoundId === 'duha-custom' ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                            >
                              {playingSoundId === 'duha-custom' ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                            </button>
                            <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--accent-gold)' }}>
                              {duhaSoundConfig.customFileName || 'ملف صوتي مخصص'}
                            </span>
                          </div>
                        )}
                        {sunnahTimes.duha.mode === 'custom' &&
                          duhaSoundConfig.soundId !== 'duha-custom' &&
                          duhaSoundConfig.soundId !== 'duha-silent' && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums truncate"
                              style={{ color: 'var(--accent-gold)' }}
                              dir="ltr"
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              {formatDisplayTime(sunnahTimes.duha.customTime)}
                            </span>
                          )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTimePanel((prev) => (prev === 'duha' ? null : 'duha'))
                          }
                          aria-expanded={activeTimePanel === 'duha'}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              activeTimePanel === 'duha' || sunnahTimes.duha.mode === 'custom'
                                ? 'rgba(var(--accent-gold-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              activeTimePanel === 'duha' || sunnahTimes.duha.mode === 'custom'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              activeTimePanel === 'duha' || sunnahTimes.duha.mode === 'custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="تخصيص وقت التذكير"
                          title="تخصيص وقت التذكير"
                        >
                          <Clock className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            stopAlertSoundPlayback();
                            setPlayingSoundId(null);
                            setDuhaAudioError(null);
                            const next: DuhaSoundConfig = {
                              ...duhaSoundConfig,
                              soundId: 'duha-silent',
                            };
                            setDuhaSoundConfig(next);
                            saveDuhaSoundConfig(next);
                          }}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              duhaSoundConfig.soundId === 'duha-silent'
                                ? 'rgba(var(--accent-gold-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              duhaSoundConfig.soundId === 'duha-silent'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              duhaSoundConfig.soundId === 'duha-silent'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="بدون صوت"
                          title="بدون صوت"
                        >
                          <VolumeX className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => duhaAudioFileInputRef.current?.click()}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              duhaSoundConfig.soundId === 'duha-custom'
                                ? 'rgba(var(--accent-gold-rgb), 0.2)'
                                : 'var(--bg-surface)',
                            borderColor:
                              duhaSoundConfig.soundId === 'duha-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              duhaSoundConfig.soundId === 'duha-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="رفع ملف صوتي من الجهاز"
                          title="رفع ملف صوتي من الجهاز"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {renderSingleTimePanel({
                      panelKey: 'duha',
                      mode: sunnahTimes.duha.mode,
                      customTime: sunnahTimes.duha.customTime,
                      onChangeMode: (nextMode) =>
                        onUpdateSunnahTimes({
                          ...sunnahTimes,
                          duha: { ...sunnahTimes.duha, mode: nextMode },
                        }),
                      onChangeTime: (nextTime) =>
                        onUpdateSunnahTimes({
                          ...sunnahTimes,
                          duha: { ...sunnahTimes.duha, customTime: nextTime },
                        }),
                      tone: 'gold',
                      autoHint: 'يُنَبِّهُ تلقائياً بعد شروق الشمس بنصف ساعة حسب موقعك.',
                      customLabel: 'وقت تذكير صلاة الضحى',
                    })}

                    {duhaAudioError && (
                      <div
                        className="px-3.5 py-2 rounded-xl border text-xs font-medium text-start"
                        style={{
                          backgroundColor: 'var(--danger-bg)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger-text)',
                        }}
                      >
                        {duhaAudioError}
                      </div>
                    )}
                  </div>

                  <input
                    ref={duhaAudioFileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setDuhaAudioError(null);
                      const res = await uploadDuhaCustomAudio(file);
                      if (!res.ok) {
                        setDuhaAudioError(
                          res.reason === 'too_large' ? t.alertSoundErrorTooLarge : t.alertSoundErrorInvalid
                        );
                        return;
                      }
                      const next: DuhaSoundConfig = {
                        soundId: 'duha-custom',
                        customFileName: res.fileName,
                      };
                      setDuhaSoundConfig(next);
                      saveDuhaSoundConfig(next);
                      setPlayingSoundId('duha-custom');
                      void playAlertSoundById('duha-custom', () => {
                        setPlayingSoundId((curr) => (curr === 'duha-custom' ? null : curr));
                      });
                    }}
                    className="hidden"
                    aria-label="رفع ملف صوتي"
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Rawatib 12 Alert Sound Settings Modal */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isRawatibSoundOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => {
                  setIsRawatibSoundOpen(false);
                  setActiveTimePanel(null);
                }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label="إعدادات صوت تنبيه السنن الرواتب"
              >
                <motion.div
                  initial={{ opacity: 0, y: 20, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 14, scale: 0.97 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[92vw] max-w-md overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Modal Header */}
                  <div
                    className="px-5 py-3.5 border-b flex items-center justify-between gap-3"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                          borderColor: 'var(--border-luminous)',
                          color: 'var(--accent)',
                        }}
                      >
                        <BookOpen className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm sm:text-base font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                          {t.sunnahRawatib12Title}
                        </h3>
                        <p className="text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                          صوت تنبيه السنن الرواتب الـ 12
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsRawatibSoundOpen(false);
                        setActiveTimePanel(null);
                      }}
                      className="touch-pan-y select-none min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label={t.cancelLabel}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Modal Body: 4 Rawatib Tracks + Compact Time, Mute & Upload Icon Buttons */}
                  <div className="p-5 space-y-4 max-h-[75dvh] overflow-y-auto">
                    <div className="space-y-2.5">
                      {[
                        { id: 'rawatib-1' as const, title: 'لَحْظَةُ سَكِينَةٍ' },
                        { id: 'rawatib-2' as const, title: 'فَاصِلٌ لِرُوحِكَ' },
                        { id: 'rawatib-3' as const, title: 'دَقِيقَتَانِ لِنَفْسِكَ' },
                        { id: 'rawatib-4' as const, title: 'مَوْعِدُكَ الْمُعْتَادُ' },
                      ].map((sOpt) => {
                        const active = (rawatibSoundConfig.soundId || 'rawatib-1') === sOpt.id;
                        const isPlaying = playingSoundId === sOpt.id;
                        return (
                          <div
                            key={sOpt.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => {
                              const next: RawatibSoundConfig = {
                                ...rawatibSoundConfig,
                                soundId: sOpt.id,
                              };
                              setRawatibSoundConfig(next);
                              saveRawatibSoundConfig(next);
                              setRawatibAudioError(null);
                              setPlayingSoundId(sOpt.id);
                              void playAlertSoundById(sOpt.id, () => {
                                setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                              });
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                const next: RawatibSoundConfig = {
                                  ...rawatibSoundConfig,
                                  soundId: sOpt.id,
                                };
                                setRawatibSoundConfig(next);
                                saveRawatibSoundConfig(next);
                                setRawatibAudioError(null);
                                setPlayingSoundId(sOpt.id);
                                void playAlertSoundById(sOpt.id, () => {
                                  setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                });
                              }
                            }}
                            className="glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 border cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'rgba(var(--accent-rgb), 0.14)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                                style={{
                                  backgroundColor: active ? 'rgba(var(--accent-rgb), 0.2)' : 'var(--bg-surface-strong)',
                                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: active ? 'var(--accent)' : 'var(--text-secondary)',
                                }}
                              >
                                <FileAudio className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                                  {sOpt.title}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (isPlaying) {
                                    stopAlertSoundPlayback();
                                    setPlayingSoundId(null);
                                  } else {
                                    setPlayingSoundId(sOpt.id);
                                    void playAlertSoundById(sOpt.id, () => {
                                      setPlayingSoundId((curr) => (curr === sOpt.id ? null : curr));
                                    });
                                  }
                                }}
                                className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
                                style={{
                                  backgroundColor: isPlaying ? 'var(--accent)' : 'var(--bg-surface-strong)',
                                  borderColor: isPlaying ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: isPlaying ? 'var(--accent-contrast)' : 'var(--text-primary)',
                                }}
                                aria-label={isPlaying ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                              >
                                {isPlaying ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                              </button>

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
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Compact Toolbar: Time Button + Mute Button + Upload Audio Button */}
                    <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
                      <div className="min-w-0 flex-1 flex items-center gap-2">
                        {rawatibSoundConfig.soundId === 'rawatib-silent' && (
                          <span className="text-[11px] font-semibold leading-snug" style={{ color: 'var(--text-secondary)' }}>
                            بدون صوت (صامت)
                          </span>
                        )}
                        {rawatibSoundConfig.soundId === 'rawatib-custom' && (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                if (playingSoundId === 'rawatib-custom') {
                                  stopAlertSoundPlayback();
                                  setPlayingSoundId(null);
                                } else {
                                  setPlayingSoundId('rawatib-custom');
                                  void playAlertSoundById('rawatib-custom', () => {
                                    setPlayingSoundId((curr) => (curr === 'rawatib-custom' ? null : curr));
                                  });
                                }
                              }}
                              className="w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer"
                              style={{
                                backgroundColor: playingSoundId === 'rawatib-custom' ? 'var(--accent-gold)' : 'var(--bg-surface)',
                                borderColor: 'rgba(var(--accent-gold-rgb), 0.38)',
                                color: playingSoundId === 'rawatib-custom' ? 'var(--accent-contrast)' : 'var(--accent-gold)',
                              }}
                              aria-label={playingSoundId === 'rawatib-custom' ? t.alertSoundStopBtn : t.alertSoundPreviewBtn}
                            >
                              {playingSoundId === 'rawatib-custom' ? (
                                <Square className="w-3 h-3 fill-current" />
                              ) : (
                                <Play className="w-3 h-3 fill-current" />
                              )}
                            </button>
                            <span className="text-[11px] font-semibold truncate" style={{ color: 'var(--accent-gold)' }}>
                              {rawatibSoundConfig.customFileName || 'ملف صوتي مخصص'}
                            </span>
                          </div>
                        )}
                        {sunnahTimes.rawatibMode === 'custom' &&
                          rawatibSoundConfig.soundId !== 'rawatib-custom' &&
                          rawatibSoundConfig.soundId !== 'rawatib-silent' && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold truncate"
                              style={{ color: 'var(--accent)' }}
                            >
                              <Clock className="w-3 h-3 shrink-0" />
                              أوقات مخصصة (5)
                            </span>
                          )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveTimePanel((prev) => (prev === 'rawatib' ? null : 'rawatib'))
                          }
                          aria-expanded={activeTimePanel === 'rawatib'}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              activeTimePanel === 'rawatib' || sunnahTimes.rawatibMode === 'custom'
                                ? 'rgba(var(--accent-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              activeTimePanel === 'rawatib' || sunnahTimes.rawatibMode === 'custom'
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                            color:
                              activeTimePanel === 'rawatib' || sunnahTimes.rawatibMode === 'custom'
                                ? 'var(--accent)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="تخصيص أوقات التذكير"
                          title="تخصيص أوقات التذكير"
                        >
                          <Clock className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            stopAlertSoundPlayback();
                            setPlayingSoundId(null);
                            setRawatibAudioError(null);
                            const next: RawatibSoundConfig = {
                              ...rawatibSoundConfig,
                              soundId: 'rawatib-silent',
                            };
                            setRawatibSoundConfig(next);
                            saveRawatibSoundConfig(next);
                          }}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              rawatibSoundConfig.soundId === 'rawatib-silent'
                                ? 'rgba(var(--accent-rgb), 0.18)'
                                : 'var(--bg-surface)',
                            borderColor:
                              rawatibSoundConfig.soundId === 'rawatib-silent'
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                            color:
                              rawatibSoundConfig.soundId === 'rawatib-silent'
                                ? 'var(--accent)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="بدون صوت"
                          title="بدون صوت"
                        >
                          <VolumeX className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => rawatibAudioFileInputRef.current?.click()}
                          className="touch-pan-y select-none w-10 h-10 rounded-xl border flex items-center justify-center cursor-pointer transition-all active:scale-95"
                          style={{
                            backgroundColor:
                              rawatibSoundConfig.soundId === 'rawatib-custom'
                                ? 'rgba(var(--accent-gold-rgb), 0.2)'
                                : 'var(--bg-surface)',
                            borderColor:
                              rawatibSoundConfig.soundId === 'rawatib-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color:
                              rawatibSoundConfig.soundId === 'rawatib-custom'
                                ? 'var(--accent-gold)'
                                : 'var(--text-secondary)',
                          }}
                          aria-label="رفع ملف صوتي من الجهاز"
                          title="رفع ملف صوتي من الجهاز"
                        >
                          <Upload className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {renderRawatibTimePanel()}

                    {rawatibAudioError && (
                      <div
                        className="px-3.5 py-2 rounded-xl border text-xs font-medium text-start"
                        style={{
                          backgroundColor: 'var(--danger-bg)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger-text)',
                        }}
                      >
                        {rawatibAudioError}
                      </div>
                    )}
                  </div>

                  <input
                    ref={rawatibAudioFileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setRawatibAudioError(null);
                      const res = await uploadRawatibCustomAudio(file);
                      if (!res.ok) {
                        setRawatibAudioError(
                          res.reason === 'too_large' ? t.alertSoundErrorTooLarge : t.alertSoundErrorInvalid
                        );
                        return;
                      }
                      const next: RawatibSoundConfig = {
                        soundId: 'rawatib-custom',
                        customFileName: res.fileName,
                      };
                      setRawatibSoundConfig(next);
                      saveRawatibSoundConfig(next);
                      setPlayingSoundId('rawatib-custom');
                      void playAlertSoundById('rawatib-custom', () => {
                        setPlayingSoundId((curr) => (curr === 'rawatib-custom' ? null : curr));
                      });
                    }}
                    className="hidden"
                    aria-label="رفع ملف صوتي"
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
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
          <BellRing className="w-4 h-4" />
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
                    className="sticky top-0 z-30 shrink-0 px-5 sm:px-6 pt-3 pb-3.5 border-b"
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
                          <BellRing className="w-4 h-4" />
                        </span>
                        <h3 className="text-sm sm:text-base font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--text-primary)' }}>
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
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                        {tasbihCountChoices.map((cnt) => {
                          const active = targetCountChoice === cnt;
                          return (
                            <button
                              key={cnt}
                              type="button"
                              onClick={() => {
                                setCustomReminderTargetInput('');
                                setTargetCountChoice(cnt);
                              }}
                              className="touch-pan-y select-none relative min-h-[42px] py-2 px-1 rounded-xl border text-xs font-bold leading-relaxed cursor-pointer transition-colors tabular-nums"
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
                        <input
                          type="number"
                          min={1}
                          max={100000}
                          value={customReminderTargetInput}
                          onChange={(e) => {
                            const raw = e.target.value;
                            setCustomReminderTargetInput(raw);
                            const num = Math.floor(Number(raw));
                            if (Number.isFinite(num) && num >= 1 && num <= 100000) {
                              setTargetCountChoice(num);
                            }
                          }}
                          placeholder="..."
                          className="min-h-[42px] py-2 px-1.5 rounded-xl border text-xs font-bold text-center tabular-nums focus:outline-none focus:ring-1"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor:
                              targetCountChoice > 0 && !tasbihCountChoices.includes(targetCountChoice)
                                ? 'var(--accent-gold)'
                                : 'var(--border-subtle)',
                            color: 'var(--text-primary)',
                          }}
                        />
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
                  <span className="inline-flex items-center gap-1.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    <span
                      className="inline-block w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: 'var(--accent-gold)',
                        boxShadow: '0 0 8px rgba(var(--accent-gold-rgb), 0.8)',
                      }}
                      aria-hidden="true"
                    />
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
                    backgroundColor: rule.enabled ? 'var(--accent)' : 'var(--switch-off-bg)',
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
