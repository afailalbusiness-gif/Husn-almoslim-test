export type ThemeId =
  | 'royal-emerald'
  | 'midnight-blue'
  | 'warm-gold'
  | 'pearl-light'
  | 'cosmic-nebula'
  | 'frosted-crystal'
  | 'digital-aurora'
  | 'obsidian-titanium';

export type LanguageCode = 'ar' | 'en' | 'fr';

export type ActiveScreen = 'chapters' | 'favorites' | 'remind' | 'analytics' | 'challenge';

export type ChapterFilter =
  | 'all'
  | 'morning-evening'
  | 'prayer'
  | 'daily-life'
  | 'protection';

export interface DhikrItem {
  id: number;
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

export type ReminderFrequency = '15m' | '30m' | '1h' | 'daily';

export type AbsoluteDhikrCategory =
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
  dailyTime: string; // HH:mm
  lastTriggeredAt?: number;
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
  | 'islamic-frame'
  | 'floating-bubble';

export type PopupAnimationOption = 'slide-top' | 'glow-fade' | 'elastic-bounce' | 'center-expand';

export interface AppSettings {
  theme: ThemeId;
  customAccent: string | null;
  language: LanguageCode;
  fontSizeStep: number; // 0..3
  autoAdvance: boolean;
  popupStyle: PopupStyleOption;
  popupAnimation: PopupAnimationOption;
}
