export type ThemeId =
  | 'royal-emerald'
  | 'midnight-blue'
  | 'warm-gold'
  | 'pearl-light'
  | 'cosmic-nebula'
  | 'frosted-crystal'
  | 'digital-aurora'
  | 'obsidian-titanium'
  | 'desert-sand'
  | 'lavender-mist'
  | 'andalus-teal'
  | 'forest-moss'
  | 'rose-dusk'
  | 'night-charcoal';

export type LanguageCode = 'ar' | 'en' | 'fr' | 'es' | 'tr' | 'ur' | 'id';

export function isRtlLanguage(lang: LanguageCode): boolean {
  return lang === 'ar' || lang === 'ur';
}

export type ActiveScreen = 'chapters' | 'favorites' | 'remind' | 'analytics' | 'challenge';

export type ChapterFilter =
  | 'all'
  | 'morning-evening'
  | 'prayer'
  | 'daily-life'
  | 'protection';

export interface DhikrItem {
  id: number;
  bookNumber?: number;
  text: string;
  count: number;
  reference?: string;
  audio?: string;
}

export interface Chapter {
  id: number;
  title: string;
  categoryGroup: ChapterFilter;
  items: DhikrItem[];
}

export type ReminderFrequency =
  | 'smart-random'
  | '10m'
  | '15m'
  | '30m'
  | '1h'
  | '3h'
  | '5h'
  | 'daily';

export type AbsoluteDhikrCategory =
  | 'auto'
  | 'baqiyat'
  | 'salawat'
  | 'istighfar'
  | 'hawqala'
  | 'jawami'
  | 'custom';

export interface ReminderRule {
  id: string;
  enabled: boolean;
  category: AbsoluteDhikrCategory;
  title: string;
  dhikrText: string;
  isRandom: boolean;
  frequency: ReminderFrequency;
  dailyTime: string; // HH:mm (24h)
  targetCount?: number; // 0 or undefined = smart random target
  lastTriggeredAt?: number;
  nextSmartDelayMs?: number;
}

export interface SunnahAlertsConfig {
  rawatib12: boolean;
  duha: boolean;
  witr: boolean;
  fridayHour: boolean;
  lastThirdNight: boolean;
}

export interface SunnahCardTimeSetting {
  mode: 'auto' | 'custom';
  customTime: string; // HH:mm (24h)
}

export interface RawatibCustomTimes {
  fajr: string;
  dhuhrPre: string;
  dhuhrPost: string;
  maghrib: string;
  isha: string;
}

export interface SunnahTimesConfig {
  rawatibMode: 'auto' | 'custom';
  rawatibTimes: RawatibCustomTimes;
  duha: SunnahCardTimeSetting;
  witr: SunnahCardTimeSetting;
  fridayHour: SunnahCardTimeSetting;
  lastThirdNight: SunnahCardTimeSetting;
}

export interface FastingReminderDays {
  monday: boolean;
  thursday: boolean;
  whiteDays: boolean;
}

export interface FastingReminderConfig {
  enabled: boolean;
  mode: 'auto' | 'custom';
  notifyTime: string; // HH:mm (24h)
  days: FastingReminderDays;
  soundId: 'special' | 'special2' | 'special3' | 'special-silent' | 'special-custom';
  customFileName?: string | null;
}

export interface DailyTasbihLog {
  dateKey: string; // YYYY-MM-DD
  totalCount: number;
  completedSessions: number;
}

export interface DailyProgressMap {
  dateKey: string; // YYYY-MM-DD
  counts: Record<string, number>; // `${chapterId}:${dhikrId}` -> completed taps
}

export type PopupStyleOption =
  | 'dynamic-island'
  | 'glass-card'
  | 'side-ribbon'
  | 'floating-bubble'
  | 'arch-mihrab'
  | 'royal-banner'
  | 'crystal-prism'
  | 'compact-ticker';

export type PopupAnimationOption =
  | 'slide-top'
  | 'glow-fade'
  | 'elastic-bounce'
  | 'center-expand'
  | 'bottom-rise'
  | 'side-glide'
  | 'flip-unfold'
  | 'ripple-bloom';

export type PopupColorThemeOption =
  | 'theme'
  | 'emerald-gold'
  | 'midnight-sapphire'
  | 'desert-amber'
  | 'rose-pearl'
  | 'royal-violet'
  | 'ivory-gold';

export type PopupIconStyleOption =
  | 'bell'
  | 'gem'
  | 'crescent'
  | 'beads'
  | 'lantern'
  | 'star-eight';

export type PopupPositionOption = 'top' | 'center' | 'bottom';

export type ChapterLayoutMode = 'grid-4' | 'grid-2' | 'list';

export type UiStyleMode = 'classic' | 'ios-glass' | 'islamic-heritage';

export type PrayerCalculationMethodId =
  | 'umm_al_qura'
  | 'egyptian'
  | 'dubai'
  | 'kuwait'
  | 'qatar'
  | 'jordan'
  | 'morocco'
  | 'algeria'
  | 'tunisia'
  | 'turkey'
  | 'france'
  | 'russia'
  | 'singapore'
  | 'karachi'
  | 'isna'
  | 'tehran'
  | 'portugal'
  | 'mwl';

export interface PrayerTimeAdjustments {
  fajr?: number; // +/- minutes
  sunrise?: number;
  dhuhr?: number;
  asr?: number;
  sunset?: number;
  maghrib?: number;
  isha?: number;
}

export interface LocationSelection {
  mode: 'auto' | 'country';
  countryCode?: string;
  nameAr?: string;
  nameEn?: string;
  cityId?: string;
  cityNameAr?: string;
  cityNameEn?: string;
  lat: number;
  lng: number;
  tz?: string;
  calculationMethod?: PrayerCalculationMethodId;
  adjustments?: PrayerTimeAdjustments;
}

export type FloatingTasbihShapeOption =
  | 'classic-ring'
  | 'golden-rosary'
  | 'modern-capsule'
  | 'digital-tally'
  | 'arabesque-octagram'
  | 'lotus-mihrab';

export interface AppSettings {
  theme: ThemeId;
  customAccent: string | null;
  language: LanguageCode;
  fontSizeStep: number; // 0..3
  autoAdvance: boolean;
  popupStyle: PopupStyleOption;
  popupStyleCustomized?: boolean;
  popupAnimation: PopupAnimationOption;
  popupColorTheme?: PopupColorThemeOption;
  popupIconStyle?: PopupIconStyleOption;
  popupDefaultTarget?: number; // 0 = auto random
  popupPosition?: PopupPositionOption;
  floatingTasbihShape?: FloatingTasbihShapeOption;
  chapterLayout?: ChapterLayoutMode;
  uiStyle?: UiStyleMode;
}
