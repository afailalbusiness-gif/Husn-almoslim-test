import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { AnimatePresence, motion } from 'motion/react';
import { WifiOff } from 'lucide-react';
import {
  isRtlLanguage,
  type AbsoluteDhikrCategory,
  type ActiveScreen,
  type AppSettings,
  type Chapter,
  type ChapterFilter,
  type DailyProgressMap,
  type DailyTasbihLog,
  type LocationSelection,
  type PopupAnimationOption,
  type PopupColorThemeOption,
  type PopupIconStyleOption,
  type PopupPositionOption,
  type PopupStyleOption,
  type ReminderFrequency,
  type ReminderRule,
  type SunnahAlertsConfig,
  type SunnahTimesConfig,
  type FastingReminderConfig,
  type UiStyleMode,
} from './types/hisn';
import { UiStyleProvider } from './contexts/UiStyleContext';
import { TRANSLATIONS } from './data/i18n';
import { pickAbsoluteDhikr, pickRandomTargetCount } from './data/absoluteAdhkar';
import { getDhikrMeaning } from './data/dhikrMeanings';
import {
  getCachedChapters,
  HISN_DATASET_URLS,
} from './services/hisnData';
import { TopBar } from './components/TopBar';
import { DashboardHeader } from './components/DashboardHeader';
import { ChapterGrid } from './components/ChapterGrid';
import { DhikrAudioDock } from './components/DhikrAudioDock';
import { useDhikrAudio } from './services/dhikrAudioPlayer';
import type { ActiveBannerAlert } from './components/FloatingBanner';
import type { FloatingTasbihState } from './components/FloatingTasbihOrb';
import { SplashScreen } from './components/SplashScreen';

const FloatingBanner = lazy(() =>
  import('./components/FloatingBanner').then((m) => ({ default: m.FloatingBanner }))
);

const ChapterReader = lazy(() =>
  import('./components/ChapterReader').then((m) => ({ default: m.ChapterReader }))
);
const FavoritesView = lazy(() =>
  import('./components/FavoritesView').then((m) => ({ default: m.FavoritesView }))
);
const RemindMeView = lazy(() =>
  import('./components/RemindMeView').then((m) => ({ default: m.RemindMeView }))
);
const QuickSettingsPanel = lazy(() =>
  import('./components/QuickSettingsPanel').then((m) => ({ default: m.QuickSettingsPanel }))
);
const FloatingTasbihOrb = lazy(() =>
  import('./components/FloatingTasbihOrb').then((m) => ({ default: m.FloatingTasbihOrb }))
);
const AnalyticsView = lazy(() =>
  import('./components/AnalyticsView').then((m) => ({ default: m.AnalyticsView }))
);
const ChallengeView = lazy(() =>
  import('./components/ChallengeView').then((m) => ({ default: m.ChallengeView }))
);
const NativeAuthRelay = lazy(() =>
  import('./components/NativeAuthRelay').then((m) => ({ default: m.NativeAuthRelay }))
);
const PermissionsModal = lazy(() =>
  import('./components/PermissionsModal').then((m) => ({ default: m.PermissionsModal }))
);

const SPLASH_SESSION_KEY = 'hisn_splash_seen_session';

const NATIVE_TASBIH_PRESET_ARABIC: Record<string, string> = {
  free: '',
  subhanallah: 'سُبْحَانَ اللَّهِ',
  alhamdulillah: 'الْحَمْدُ لِلَّهِ',
  allahuakbar: 'اللَّهُ أَكْبَرُ',
  tahlil: 'لَا إِلَهَ إِلَّا اللَّهُ',
  tasbih_bi_hamdih: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
  tawhid: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
  istighfar: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ',
  salawat: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
  hawqala: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
};

function readNativePermissionsQuick(): {
  overlay: boolean;
  notifications: boolean;
  exactAlarm: boolean;
} {
  const fallback = { overlay: true, notifications: true, exactAlarm: true };
  if (typeof window === 'undefined') return fallback;
  const bridge = (window as any).HisnNative;
  if (!bridge || typeof bridge.checkPermissionsStatus !== 'function') {
    return fallback;
  }
  try {
    const raw = bridge.checkPermissionsStatus();
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return {
      overlay: Boolean(parsed?.overlay),
      notifications: Boolean(parsed?.notifications),
      exactAlarm: Boolean(parsed?.exactAlarm),
    };
  } catch {
    return fallback;
  }
}
import {
  attachNativeActionListener,
  canDrawNativeOverlays,
  consumeNativePendingCompletedSessions,
  consumeNativePendingTasbih,
  fireImmediateNativePopup,
  getNativeTasbihState,
  hasHisnNativeBridge,
  initNativeNotifications,
  isNativePlatform,
  registerNativeTasbihAction,
  requestNativeNotificationPermission,
  scheduleNativeReminders,
  setNativePopupConfig,
  setNativePopupPosition,
  setNativeThemeConfig,
  showNativeStyledPopup,
  syncNativeTasbihState,
  toggleNativeTasbih,
  updateNativeTasbihProgress,
  type NativeTasbihState,
} from './services/nativeNotifications';
import { presetToRatio, writePersistedPopupRatio } from './utils/draggablePopup';
import type { User } from 'firebase/auth';
import { hexToRgbAndContrast, resolveNativeThemePalette } from './utils/themePalette';
import {
  EMPTY_SUNNAH_RECORD,
  getLocalDateKey,
  loadSunnahAlertsConfig,
  loadSunnahHistory,
  loadSunnahTimesConfig,
  saveSunnahAlertsConfig,
  saveSunnahHistory,
  saveSunnahTimesConfig,
  type DailySunnahRecord,
  type SunnahCheckKey,
  type SunnahHistoryMap,
} from './utils/sunnahStorage';
import { getUpcomingSunnahScheduleEvents, type GeoCoords } from './utils/solarTime';
import {
  DEFAULT_LOCATION,
  detectAutoLocation,
  detectLocationByTimezoneSync,
  loadSavedLocation,
  saveLocationSelection,
} from './utils/locationStorage';
import { useAutoHideBars } from './utils/useAutoHideBars';
import {
  FASTING_EVENT_COPY,
  getUpcomingFastingEvents,
  loadFastingConfig,
  saveFastingConfig,
} from './services/fastingService';
import { useOnlineStatus } from './utils/pwaInstall';
import {
  popTopOpenModal,
  useBackCloseHandler,
} from './utils/backNavigation';
import { attachGlobalTactileRipples } from './utils/tactileRipple';
import {
  loadAlertSoundConfig,
  loadDuhaSoundConfig,
  loadFridayHourSoundConfig,
  loadLastThirdSoundConfig,
  loadRawatibSoundConfig,
  loadWitrSoundConfig,
  playAlertSoundById,
  playConfiguredAlertSound,
  saveAlertSoundConfig,
  syncAllCustomAudioToNative,
} from './services/alertAudio';

const SETTINGS_KEY = 'hisn_settings_v1';
const PROGRESS_KEY = 'hisn_daily_progress_v1';
const TASBIH_LOG_KEY = 'hisn_daily_tasbih_v1';
const FAV_CHAPTERS_KEY = 'hisn_fav_chapters_v1';
const FAV_ADHKAR_KEY = 'hisn_fav_adhkar_v1';
const REMINDERS_KEY = 'hisn_reminders_v1';
const PERMISSIONS_SETUP_DONE_KEY = 'hisn_permissions_setup_done_v1';
const ORDER_MIGRATED_KEY = 'hisn_order_migrated_v5';

const OLD_TO_NEW_CHAPTER_ID: Record<number, number> = {
  1: 27,
  2: 28,
  3: 1,
  4: 6,
  5: 7,
  6: 8,
  7: 9,
  8: 10,
  9: 11,
  10: 12,
  11: 13,
  12: 14,
  13: 15,
  14: 2,
  15: 3,
  16: 4,
  17: 5,
  18: 16,
  19: 17,
  20: 18,
  21: 19,
  22: 20,
  23: 21,
  24: 22,
  25: 23,
  26: 24,
  27: 25,
  28: 26,
};

function remapChapterAndItem(chId: number, itemId: number): [number, number] {
  const newCh = OLD_TO_NEW_CHAPTER_ID[chId] ?? chId;
  let newItem = itemId;
  if (chId === 3) {
    if (itemId === 2) newItem = 3;
    else if (itemId === 3) newItem = 2;
  } else if (chId === 16) {
    if (itemId === 1) newItem = 2;
    else if (itemId === 2) newItem = 1;
  } else if (chId === 56) {
    if (itemId === 2) newItem = 3;
  }
  return [newCh, newItem];
}

function migrateChapterIdsToAuthenticOrder(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    if (localStorage.getItem(ORDER_MIGRATED_KEY)) return;

    const v4Done = localStorage.getItem('hisn_order_migrated_v4') === '1';

    if (!v4Done) {
      const favChRaw = localStorage.getItem(FAV_CHAPTERS_KEY);
      if (favChRaw) {
        const parsed = JSON.parse(favChRaw);
        if (Array.isArray(parsed)) {
          const mapped = Array.from(
            new Set(
              parsed
                .map((id) => Number(id))
                .filter((id) => Number.isFinite(id) && id > 0)
                .map((id) => OLD_TO_NEW_CHAPTER_ID[id] ?? id)
            )
          );
          localStorage.setItem(FAV_CHAPTERS_KEY, JSON.stringify(mapped));
        }
      }
    }

    const favAdhkarRaw = localStorage.getItem(FAV_ADHKAR_KEY);
    if (favAdhkarRaw) {
      const parsed = JSON.parse(favAdhkarRaw);
      if (Array.isArray(parsed)) {
        const mapped = Array.from(
          new Set(
            parsed
              .map((key) => {
                const match = String(key).match(/^(\d+)[:-](\d+)$/);
                if (!match) return String(key);
                const ch = Number(match[1]);
                const it = Number(match[2]);
                if (!Number.isFinite(ch) || !Number.isFinite(it)) return String(key);
                const [nCh, nIt] = v4Done ? [ch, it] : remapChapterAndItem(ch, it);
                if (nCh === 46 && nIt === 2) return null;
                return `${nCh}:${nIt}`;
              })
              .filter((k): k is string => Boolean(k))
          )
        );
        localStorage.setItem(FAV_ADHKAR_KEY, JSON.stringify(mapped));
      }
    }

    const progRaw = localStorage.getItem(PROGRESS_KEY);
    if (progRaw) {
      const parsed = JSON.parse(progRaw) as DailyProgressMap;
      if (parsed && parsed.counts && typeof parsed.counts === 'object') {
        const nextCounts: Record<string, number> = {};
        for (const [k, v] of Object.entries(parsed.counts)) {
          const match = k.match(/^(\d+)[:-](\d+)$/);
          if (match) {
            const ch = Number(match[1]);
            const it = Number(match[2]);
            if (Number.isFinite(ch) && Number.isFinite(it)) {
              const [nCh, nIt] = v4Done ? [ch, it] : remapChapterAndItem(ch, it);
              if (nCh === 46 && nIt === 2) continue;
              const nk = `${nCh}:${nIt}`;
              nextCounts[nk] = Math.max(nextCounts[nk] || 0, Number(v) || 0);
              continue;
            }
          }
          nextCounts[k] = Number(v) || 0;
        }
        localStorage.setItem(
          PROGRESS_KEY,
          JSON.stringify({ dateKey: parsed.dateKey, counts: nextCounts })
        );
      }
    }

    localStorage.removeItem('hisn_order_migrated_v4');
    localStorage.setItem(ORDER_MIGRATED_KEY, '1');
  } catch {
    // Ignore storage migration errors
  }
}

migrateChapterIdsToAuthenticOrder();

const isAndroidNative =
  typeof window !== 'undefined' && Boolean((window as any).HisnNative);

function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const VALID_POPUP_STYLES: PopupStyleOption[] = [
  'frosted-mist',
  'glass-card',
  'dynamic-island',
  'side-ribbon',
  'floating-bubble',
  'arch-mihrab',
  'royal-banner',
  'crystal-prism',
  'compact-ticker',
];

const VALID_POPUP_ANIMATIONS: PopupAnimationOption[] = [
  'slide-top',
  'glow-fade',
  'elastic-bounce',
  'center-expand',
  'bottom-rise',
  'side-glide',
  'flip-unfold',
  'ripple-bloom',
];

const VALID_POPUP_COLOR_THEMES: PopupColorThemeOption[] = [
  'theme',
  'emerald-gold',
  'midnight-sapphire',
  'desert-amber',
  'rose-pearl',
  'royal-violet',
  'ivory-gold',
];

const VALID_POPUP_ICON_STYLES: PopupIconStyleOption[] = [
  'bell',
  'gem',
  'crescent',
  'beads',
  'lantern',
  'star-eight',
];

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings> & { popupStyle?: string };
      const parsedStyle = parsed.popupStyle as PopupStyleOption | undefined;
      const isValidParsedStyle =
        Boolean(parsedStyle) && VALID_POPUP_STYLES.includes(parsedStyle as PopupStyleOption);
      const isCustomized = Boolean(parsed.popupStyleCustomized);

      const sanitizedStyle: PopupStyleOption =
        isCustomized && isValidParsedStyle
          ? (parsedStyle as PopupStyleOption)
          : 'frosted-mist';

      const sanitizedAnim: PopupAnimationOption = VALID_POPUP_ANIMATIONS.includes(
        parsed.popupAnimation as PopupAnimationOption
      )
        ? (parsed.popupAnimation as PopupAnimationOption)
        : 'slide-top';

      const sanitizedColorTheme: PopupColorThemeOption = VALID_POPUP_COLOR_THEMES.includes(
        parsed.popupColorTheme as PopupColorThemeOption
      )
        ? (parsed.popupColorTheme as PopupColorThemeOption)
        : 'theme';

      const sanitizedIconStyle: PopupIconStyleOption = VALID_POPUP_ICON_STYLES.includes(
        parsed.popupIconStyle as PopupIconStyleOption
      )
        ? (parsed.popupIconStyle as PopupIconStyleOption)
        : 'bell';

      const sanitizedDefaultTarget =
        typeof parsed.popupDefaultTarget === 'number' &&
        Number.isFinite(parsed.popupDefaultTarget) &&
        parsed.popupDefaultTarget >= 0
          ? Math.min(10000, Math.floor(parsed.popupDefaultTarget))
          : 0;

      const theme = parsed.theme || 'obsidian-titanium';
      const customAccent =
        theme !== 'obsidian-titanium' && parsed.customAccent === '#F59E0B'
          ? null
          : (parsed.customAccent ?? null);

      const rawUiStyle = (parsed as { uiStyle?: string }).uiStyle;
      const sanitizedUiStyle: UiStyleMode =
        rawUiStyle === 'ios-glass' || rawUiStyle === 'islamic-heritage'
          ? rawUiStyle
          : 'classic';

      return {
        theme: 'obsidian-titanium',
        language: 'ar',
        fontSizeStep: 1,
        autoAdvance: true,
        chapterLayout: 'grid-4',
        ...parsed,
        uiStyle: sanitizedUiStyle,
        customAccent,
        popupStyle: sanitizedStyle,
        popupStyleCustomized: isCustomized,
        popupAnimation: sanitizedAnim,
        popupColorTheme: sanitizedColorTheme,
        popupIconStyle: sanitizedIconStyle,
        popupDefaultTarget: sanitizedDefaultTarget,
        popupPosition:
          parsed.popupPosition === 'center' || parsed.popupPosition === 'bottom'
            ? parsed.popupPosition
            : 'top',
      };
    }
  } catch {
    // Default settings
  }
  return {
    theme: 'obsidian-titanium',
    customAccent: null,
    language: 'ar',
    fontSizeStep: 1,
    autoAdvance: true,
    popupStyle: 'frosted-mist',
    popupStyleCustomized: false,
    popupAnimation: 'slide-top',
    popupColorTheme: 'theme',
    popupIconStyle: 'bell',
    popupDefaultTarget: 0,
    popupPosition: 'top',
    chapterLayout: 'grid-4',
    uiStyle: 'classic',
  };
}

function loadProgress(): DailyProgressMap {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyProgressMap;
      if (parsed.dateKey === today && parsed.counts) {
        return parsed;
      }
    }
  } catch {
    // Reset for today
  }
  return { dateKey: today, counts: {} };
}

function loadTasbihLog(): DailyTasbihLog {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(TASBIH_LOG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DailyTasbihLog;
      if (parsed.dateKey === today) {
        return {
          dateKey: today,
          totalCount: Number(parsed.totalCount) || 0,
          completedSessions: Number(parsed.completedSessions) || 0,
        };
      }
    }
  } catch {
    // Reset for today
  }
  return { dateKey: today, totalCount: 0, completedSessions: 0 };
}

function loadStringOrNumberList<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as T[];
    }
  } catch {
    // Ignore
  }
  return fallback;
}

const DEFAULT_REMINDERS: ReminderRule[] = [
  {
    id: 'default-baqiyat',
    enabled: true,
    category: 'baqiyat',
    title: 'الباقيات الصالحات',
    dhikrText: '',
    isRandom: true,
    frequency: '30m',
    dailyTime: '09:00',
  },
  {
    id: 'default-salawat',
    enabled: true,
    category: 'salawat',
    title: 'الصلاة على النبي ﷺ',
    dhikrText: '',
    isRandom: true,
    frequency: '1h',
    dailyTime: '17:00',
  },
  {
    id: 'default-istighfar',
    enabled: false,
    category: 'istighfar',
    title: 'الاستغفار',
    dhikrText: '',
    isRandom: true,
    frequency: 'daily',
    dailyTime: '21:00',
  },
];

function loadReminders(): ReminderRule[] {
  const loaded = loadStringOrNumberList<ReminderRule>(REMINDERS_KEY, DEFAULT_REMINDERS);
  return loaded.map((r) => ({
    ...r,
    category: r.category || (r.isRandom ? 'baqiyat' : 'custom'),
  }));
}

function pickSmartDelayMs(): number {
  return (25 + Math.floor(Math.random() * 61)) * 60 * 1000;
}

const FLOATING_TASBIH_KEY = 'hisn_floating_tasbih_state_v1';

function loadFloatingTasbihState(): FloatingTasbihState {
  try {
    const raw = localStorage.getItem(FLOATING_TASBIH_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FloatingTasbihState>;
      return {
        enabled: isAndroidNative ? false : Boolean(parsed.enabled),
        count: Math.max(0, Number(parsed.count) || 0),
        target: Math.max(0, Number(parsed.target ?? 33) || 0),
        presetId: typeof parsed.presetId === 'string' ? parsed.presetId : 'free',
      };
    }
  } catch {
    // Default state
  }
  return {
    enabled: false,
    count: 0,
    target: 33,
    presetId: 'free',
  };
}

function loadAllDailyLogs(): Record<string, number> {
  try {
    const raw = localStorage.getItem('hisn_all_daily_logs_v1');
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function getIntervalMs(freq: ReminderFrequency): number {
  if (freq === 'smart-random') return pickSmartDelayMs();
  if (freq === '10m') return 10 * 60 * 1000;
  if (freq === '15m') return 15 * 60 * 1000;
  if (freq === '30m') return 30 * 60 * 1000;
  if (freq === '1h') return 60 * 60 * 1000;
  if (freq === '3h') return 3 * 60 * 60 * 1000;
  if (freq === '5h') return 5 * 60 * 60 * 1000;
  return 24 * 60 * 60 * 1000;
}

function parseScreenParam(search: string): ActiveScreen | null {
  try {
    const param = new URLSearchParams(search).get('screen');
    if (
      param === 'challenge' ||
      param === 'analytics' ||
      param === 'favorites' ||
      param === 'remind' ||
      param === 'chapters'
    ) {
      return param;
    }
  } catch {
    // Ignore malformed query string safely
  }
  return null;
}

export default function App() {
  const isNativeAuthRelayMode = useMemo(() => {
    if (typeof window === 'undefined' || hasHisnNativeBridge()) return false;
    try {
      return new URLSearchParams(window.location.search).get('native_auth') === '1';
    } catch {
      return false;
    }
  }, []);

  const initialData = useMemo(() => getCachedChapters(), []);

  const [chapters] = useState<Chapter[]>(initialData.chapters);
  const [isCompleteDataset] = useState<boolean>(initialData.isComplete);

  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [progress, setProgress] = useState<DailyProgressMap>(loadProgress);
  const [tasbihLog, setTasbihLog] = useState<DailyTasbihLog>(loadTasbihLog);
  const [allDailyLogs, setAllDailyLogs] = useState<Record<string, number>>(loadAllDailyLogs);
  const [floatingTasbih, setFloatingTasbih] = useState<FloatingTasbihState>(
    loadFloatingTasbihState
  );
  const [nativeFloatingTasbihVisible, setNativeFloatingTasbihVisible] = useState(false);

  const progressRef = useRef(progress);
  progressRef.current = progress;
  const tasbihLogRef = useRef(tasbihLog);
  tasbihLogRef.current = tasbihLog;
  const allDailyLogsRef = useRef(allDailyLogs);
  allDailyLogsRef.current = allDailyLogs;
  const firebaseUserRef = useRef<User | null>(null);
  const syncChallengeFnRef = useRef<
    typeof import('./services/challengeSync').syncChallengeScoresInBackground | null
  >(null);
  const lastNativePaletteRef = useRef<string>('');

  const floatingTasbihRef = useRef(floatingTasbih);
  useEffect(() => {
    floatingTasbihRef.current = floatingTasbih;
  }, [floatingTasbih]);

  useEffect(() => attachGlobalTactileRipples(), []);

  useEffect(() => {
    if (isAndroidNative || hasHisnNativeBridge()) {
      const win = window as Window & {
        requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        cancelIdleCallback?: (id: number) => void;
      };
      const runSync = () => {
        const cfg = loadAlertSoundConfig();
        saveAlertSoundConfig(cfg, '__KEEP__');
        void syncAllCustomAudioToNative();
      };
      if (typeof win.requestIdleCallback === 'function') {
        const idleId = win.requestIdleCallback(runSync, { timeout: 3500 });
        return () => win.cancelIdleCallback?.(idleId);
      }
      const timer = window.setTimeout(runSync, 2800);
      return () => window.clearTimeout(timer);
    }
  }, []);
  const [favoriteChapterIds, setFavoriteChapterIds] = useState<number[]>(() =>
    loadStringOrNumberList<number>(FAV_CHAPTERS_KEY, [27])
  );
  const [favoriteDhikrKeys, setFavoriteDhikrKeys] = useState<string[]>(() =>
    loadStringOrNumberList<string>(FAV_ADHKAR_KEY, [])
  );
  const [reminders, setReminders] = useState<ReminderRule[]>(loadReminders);

  const [activeScreen, setActiveScreen] = useState<ActiveScreen>(() => {
    if (typeof window !== 'undefined') {
      return parseScreenParam(window.location.search) ?? 'chapters';
    }
    return 'chapters';
  });
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null);
  const [audioJumpTarget, setAudioJumpTarget] = useState<{
    chapterId: number;
    dhikrId: number;
    token: number;
  } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ChapterFilter>('all');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [bannerAlert, setBannerAlert] = useState<ActiveBannerAlert | null>(null);
  const bannerAlertRef = useRef<ActiveBannerAlert | null>(null);
  bannerAlertRef.current = bannerAlert;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const lastBrowserAlertAtRef = useRef<number>(0);
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    try {
      return typeof sessionStorage === 'undefined' || sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [homeContentReady, setHomeContentReady] = useState<boolean>(() => !showSplash);

  useEffect(() => {
    if (homeContentReady) return;
    let rafId = 0;
    let timerId = 0;
    rafId = window.requestAnimationFrame(() => {
      timerId = window.setTimeout(() => setHomeContentReady(true), 40);
    });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [homeContentReady]);
  const [showPermissionsModal, setShowPermissionsModal] = useState<boolean>(() => {
    if (!isAndroidNative) return false;
    try {
      if (localStorage.getItem(PERMISSIONS_SETUP_DONE_KEY) === '1') return false;
      const permStatus = readNativePermissionsQuick();
      return (
        !permStatus.overlay ||
        !permStatus.notifications ||
        !permStatus.exactAlarm
      );
    } catch {
      return false;
    }
  });
  const [startupSweepDone, setStartupSweepDone] = useState(false);
  const [sunnahHistory, setSunnahHistory] = useState<SunnahHistoryMap>(loadSunnahHistory);
  const [sunnahAlerts, setSunnahAlerts] = useState<SunnahAlertsConfig>(loadSunnahAlertsConfig);
  const [sunnahTimes, setSunnahTimes] = useState<SunnahTimesConfig>(loadSunnahTimesConfig);
  const [fastingConfig, setFastingConfig] = useState<FastingReminderConfig>(loadFastingConfig);
  const [location, setLocation] = useState<LocationSelection>(
    () => loadSavedLocation() ?? detectLocationByTimezoneSync() ?? DEFAULT_LOCATION
  );

  const coords: GeoCoords = useMemo(
    () => ({
      lat: location.lat,
      lng: location.lng,
      tz: location.tz,
      countryCode: location.countryCode,
      calculationMethod: location.calculationMethod,
      adjustments: location.adjustments,
    }),
    [
      location.lat,
      location.lng,
      location.tz,
      location.countryCode,
      location.calculationMethod,
      location.adjustments,
    ]
  );

  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const isOnline = useOnlineStatus();

  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(() => {
    if (isNativePlatform()) return 'default';
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [sunnahSoundRevision, setSunnahSoundRevision] = useState(0);

  useEffect(() => {
    const onSunnahSoundUpdated = () => setSunnahSoundRevision((r) => r + 1);
    window.addEventListener('hisn-sunnah-sound-updated', onSunnahSoundUpdated);
    return () => window.removeEventListener('hisn-sunnah-sound-updated', onSunnahSoundUpdated);
  }, []);

  const t = TRANSLATIONS[settings.language];
  const barsVisible = useAutoHideBars(
    isSettingsOpen || showSplash || showPermissionsModal,
    `${activeScreen}-${selectedChapterId ?? 'none'}`
  );
  const audio = useDhikrAudio();

  const lastAudioChapterRef = useRef<number | null>(audio.activeTrack?.chapterId ?? null);

  // Auto-navigate reader ONLY when audio playback itself transitions to a different chapter
  useEffect(() => {
    const currentAudioChapterId = audio.activeTrack?.chapterId ?? null;
    const prevAudioChapterId = lastAudioChapterRef.current;
    lastAudioChapterRef.current = currentAudioChapterId;

    if (
      selectedChapterId !== null &&
      (audio.status === 'playing' || audio.status === 'loading') &&
      currentAudioChapterId !== null &&
      prevAudioChapterId !== null &&
      currentAudioChapterId !== prevAudioChapterId
    ) {
      setSelectedChapterId(currentAudioChapterId);
      setActiveScreen('chapters');
    }
  }, [audio.status, audio.activeTrack?.chapterId]);

  const handleCompletePermissionsSetup = useCallback(() => {
    setShowPermissionsModal(false);
    try {
      localStorage.setItem(PERMISSIONS_SETUP_DONE_KEY, '1');
    } catch {
      // Ignore storage error
    }
  }, []);

  // Register App-level overlays on the LIFO hardware-back close stack
  useBackCloseHandler(isSettingsOpen, () => setIsSettingsOpen(false));
  useBackCloseHandler(Boolean(bannerAlert), () => setBannerAlert(null));

  const [exitPromptVisible, setExitPromptVisible] = useState(false);
  const lastExitBackTapRef = useRef<number>(0);
  const exitPromptTimerRef = useRef<number | null>(null);
  const allowExitThroughRef = useRef(false);
  const navStateRef = useRef({ selectedChapterId, activeScreen, showSplash });
  navStateRef.current = { selectedChapterId, activeScreen, showSplash };

  useEffect(() => {
    return () => {
      if (exitPromptTimerRef.current !== null) {
        window.clearTimeout(exitPromptTimerRef.current);
      }
    };
  }, []);

  const handleStepBack = useCallback((source: 'native' | 'popstate'): 'consumed' | 'prompt_exit' | 'exit' => {
    if (navStateRef.current.showSplash) return 'consumed';

    // 1) Close topmost open modal / menu / drawer / popup first
    if (popTopOpenModal()) {
      return 'consumed';
    }

    // 2) Close active dhikr chapter reader and return to chapter list
    if (navStateRef.current.selectedChapterId !== null) {
      setSelectedChapterId(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return 'consumed';
    }

    // 3) Return from secondary tab (favorites / analytics / challenge / remind) to main chapters screen
    if (navStateRef.current.activeScreen !== 'chapters') {
      setActiveScreen('chapters');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return 'consumed';
    }

    // 4) On main home screen: require second press within 2 seconds before exiting
    const now = Date.now();
    if (now - lastExitBackTapRef.current < 2000) {
      lastExitBackTapRef.current = 0;
      setExitPromptVisible(false);
      if (exitPromptTimerRef.current !== null) {
        window.clearTimeout(exitPromptTimerRef.current);
        exitPromptTimerRef.current = null;
      }
      if (source === 'native') {
        void CapacitorApp.exitApp().catch(() => {});
      }
      return 'exit';
    }

    lastExitBackTapRef.current = now;
    setExitPromptVisible(true);
    if (exitPromptTimerRef.current !== null) {
      window.clearTimeout(exitPromptTimerRef.current);
    }
    exitPromptTimerRef.current = window.setTimeout(() => {
      setExitPromptVisible(false);
      exitPromptTimerRef.current = null;
    }, 2000);
    return 'prompt_exit';
  }, []);

  // Native Android Hardware Back Button & Deep Link Handler (@capacitor/app)
  useEffect(() => {
    if (!isNativePlatform()) return;
    let backHandle: { remove: () => Promise<void> } | null = null;
    let urlHandle: { remove: () => Promise<void> } | null = null;
    let mounted = true;

    void Promise.resolve(
      CapacitorApp.addListener('backButton', () => {
        handleStepBack('native');
      })
    )
      .then((handle) => {
        if (!mounted) {
          void handle.remove();
        } else {
          backHandle = handle;
        }
      })
      .catch(() => {});

    void Promise.resolve(
      CapacitorApp.addListener('appUrlOpen', (event) => {
        try {
          const parsed = new URL(event.url);
          const targetScreen = parseScreenParam(parsed.search);
          if (targetScreen) {
            setSelectedChapterId(null);
            setActiveScreen(targetScreen);
          }
        } catch {
          // Ignore invalid deep-link URLs
        }
      })
    )
      .then((handle) => {
        if (!mounted) {
          void handle.remove();
        } else {
          urlHandle = handle;
        }
      })
      .catch(() => {});

    return () => {
      mounted = false;
      if (backHandle) {
        void backHandle.remove();
      }
      if (urlHandle) {
        void urlHandle.remove();
      }
    };
  }, [handleStepBack]);

  // Browser / PWA History Back Button (pushState + popstate)
  useEffect(() => {
    if (isNativePlatform() || typeof window === 'undefined') return;

    const ensureGuardState = () => {
      if (allowExitThroughRef.current) return;
      const state = window.history.state as { hisnNavGuard?: boolean } | null;
      if (!state?.hisnNavGuard) {
        try {
          window.history.pushState({ hisnNavGuard: true }, '');
        } catch {
          // Ignore restricted history API calls
        }
      }
    };

    ensureGuardState();

    const onFirstInteraction = () => {
      ensureGuardState();
    };

    window.addEventListener('pointerdown', onFirstInteraction, { passive: true });
    window.addEventListener('keydown', onFirstInteraction, { passive: true });

    const onPopState = () => {
      if (allowExitThroughRef.current) return;
      const outcome = handleStepBack('popstate');
      if (outcome === 'exit') {
        allowExitThroughRef.current = true;
        window.setTimeout(() => {
          allowExitThroughRef.current = false;
        }, 400);
        if (window.history.length > 1) {
          window.history.back();
        }
        return;
      }
      // Keep the history guard active for subsequent back presses
      ensureGuardState();
      window.setTimeout(ensureGuardState, 0);
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('pointerdown', onFirstInteraction);
      window.removeEventListener('keydown', onFirstInteraction);
      window.removeEventListener('popstate', onPopState);
    };
  }, [handleStepBack]);

  // If the user has not chosen a country yet, refine timezone match with fast offline GPS once on startup
  useEffect(() => {
    const existing = loadSavedLocation();
    if (existing) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void detectAutoLocation((instantLoc) => {
        if (!active) return;
        setLocation(instantLoc);
      }).then((detected) => {
        if (!active) return;
        setLocation(detected);
        saveLocationSelection(detected);
      });
    }, 1200);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  const handleSelectLocation = useCallback((loc: LocationSelection) => {
    setLocation(loc);
    saveLocationSelection(loc);
  }, []);

  // Register Service Worker for offline PWA (deferred); on native APK, purge any stale SW left by older versions
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (isNativePlatform()) {
      const hadController = Boolean('serviceWorker' in navigator && navigator.serviceWorker.controller);
      const tasks: Promise<unknown>[] = [];
      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
        tasks.push(
          navigator.serviceWorker
            .getRegistrations()
            .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
            .catch(() => {})
        );
      }
      if (typeof caches !== 'undefined' && caches.keys) {
        tasks.push(
          caches
            .keys()
            .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
            .catch(() => {})
        );
      }
      if (hadController && tasks.length > 0) {
        Promise.allSettled(tasks).then(() => {
          try {
            if (!sessionStorage.getItem('hisn_native_sw_purged')) {
              sessionStorage.setItem('hisn_native_sw_purged', '1');
              window.location.reload();
            }
          } catch {
            // ignore storage errors
          }
        });
      }
      return;
    }
    if (!('serviceWorker' in navigator)) return;

    const idleCallback = (window as any).requestIdleCallback || ((cb: any) => window.setTimeout(cb, 2500));
    const swCancelId = idleCallback(() => {
      if (import.meta.env.DEV) {
        navigator.serviceWorker
          .getRegistrations()
          .then((regs) => {
            for (const reg of regs) void reg.unregister();
          })
          .catch(() => {});
        if (typeof caches !== 'undefined') {
          caches
            .keys()
            .then((keys) => {
              for (const key of keys) void caches.delete(key);
            })
            .catch(() => {});
        }
        return;
      }

      const sendWarmCache = (sw: ServiceWorker | null | undefined) => {
        if (!sw) return;
        try {
          const resourceUrls = performance
            .getEntriesByType('resource')
            .map((entry) => entry.name)
            .filter(
              (url) => url.startsWith(window.location.origin) && url.includes('/assets/')
            );
          const urls = Array.from(
            new Set([
              window.location.href,
              '/',
              '/index.html',
              '/manifest.json',
              '/manifest.webmanifest',
              '/icon.png',
              '/pwa-192x192.png',
              ...resourceUrls,
              ...HISN_DATASET_URLS,
            ])
          );
          sw.postMessage({ type: 'WARM_CACHE', urls });
        } catch {
          // Ignore performance API issues
        }
      };

      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          swRegRef.current = reg;
          const target = reg.active || reg.waiting || reg.installing;
          sendWarmCache(target);
          navigator.serviceWorker.ready.then((readyReg) => sendWarmCache(readyReg.active)).catch(() => {});
        })
        .catch(() => {
          // Fallback smoothly to in-app interactive banner
        });
    });

    return () => {
      if ((window as any).cancelIdleCallback) {
        (window as any).cancelIdleCallback(swCancelId);
      } else {
        window.clearTimeout(swCancelId);
      }
    };
  }, []);

  // Central unified tasbih recorder used by ChapterReader, Web FloatingTasbihOrb, FloatingBanner,
  // Service Worker actions, Capacitor LocalNotifications, and Android Native Overlays.
  const recordTasbih = useCallback(
    (rawDelta: number, rawSessionsDelta = 0, forceChallengeSync = false) => {
      const delta = Math.max(0, Math.floor(Number(rawDelta) || 0));
      const sessionsDelta = Math.max(0, Math.floor(Number(rawSessionsDelta) || 0));
      if (delta <= 0 && sessionsDelta <= 0) return;

      const today = getTodayDateKey();
      const prevLog = tasbihLogRef.current;
      const prevAllLogs = allDailyLogsRef.current;

      const baseLog: DailyTasbihLog =
        prevLog.dateKey === today
          ? prevLog
          : { dateKey: today, totalCount: 0, completedSessions: 0 };

      const currentTodayMax = Math.max(
        baseLog.totalCount,
        Math.max(0, Number(prevAllLogs[today]) || 0)
      );
      const nextTotal = currentTodayMax + delta;
      const nextLog: DailyTasbihLog = {
        dateKey: today,
        totalCount: nextTotal,
        completedSessions: baseLog.completedSessions + sessionsDelta,
      };
      const nextAllLogs: Record<string, number> = {
        ...prevAllLogs,
        [today]: nextTotal,
      };

      tasbihLogRef.current = nextLog;
      allDailyLogsRef.current = nextAllLogs;

      try {
        localStorage.setItem(TASBIH_LOG_KEY, JSON.stringify(nextLog));
        localStorage.setItem('hisn_all_daily_logs_v1', JSON.stringify(nextAllLogs));
        if (forceChallengeSync) {
          localStorage.setItem('hisn_pending_challenge_sync_v1', '1');
        }
      } catch {
        // Ignore storage error
      }

      setTasbihLog(nextLog);
      setAllDailyLogs(nextAllLogs);

      window.dispatchEvent(new CustomEvent('hisn-tasbih-synced', { detail: delta }));

      if (firebaseUserRef.current && syncChallengeFnRef.current) {
        void syncChallengeFnRef.current(firebaseUserRef.current, nextAllLogs, nextLog, {
          force: forceChallengeSync,
          defaultDisplayName: t.challengeYouDefaultName,
        });
      }
    },
    [t.challengeYouDefaultName]
  );

  // Record single tasbih tap (from Banner, Orb, Notification action, or Adhkar counter)
  const recordTasbihTap = useCallback(
    (isRoundCompleted: boolean) => {
      recordTasbih(1, isRoundCompleted ? 1 : 0, false);
    },
    [recordTasbih]
  );

  // Dynamically load Firebase Auth & background Challenge sync after startup paint/idle
  useEffect(() => {
    let active = true;
    let unsubscribe: (() => void) | null = null;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const bootFirebase = () => {
      if (!active) return;
      void Promise.all([
        import('firebase/auth'),
        import('./firebase'),
        import('./services/challengeSync'),
      ])
        .then(([authMod, fbMod, syncMod]) => {
          if (!active) return;
          syncChallengeFnRef.current = syncMod.syncChallengeScoresInBackground;
          unsubscribe = authMod.onAuthStateChanged(fbMod.auth, (user) => {
            firebaseUserRef.current = user;
            if (user) {
              void syncMod.syncChallengeScoresInBackground(
                user,
                allDailyLogsRef.current,
                tasbihLogRef.current,
                {
                  force: true,
                  defaultDisplayName: t.challengeYouDefaultName,
                }
              );
            }
          });
        })
        .catch(() => {
          // Ignore offline / deferred Firebase init errors safely
        });
    };

    let idleId: number | null = null;
    let timerId: number | null = null;
    if (typeof win.requestIdleCallback === 'function') {
      idleId = win.requestIdleCallback(bootFirebase, { timeout: 2000 });
    } else {
      timerId = window.setTimeout(bootFirebase, 1200);
    }

    return () => {
      active = false;
      if (idleId !== null) win.cancelIdleCallback?.(idleId);
      if (timerId !== null) window.clearTimeout(timerId);
      if (unsubscribe) unsubscribe();
    };
  }, [t.challengeYouDefaultName]);

  // Synchronize pending Android background/floating tasbihat on mount, resume, focus, live broadcast, and network reconnect
  useEffect(() => {
    const syncPendingFromAndroid = (fallbackDelta = 0) => {
      const hasAtomicBridge =
        typeof window !== 'undefined' &&
        typeof (window as any).HisnNative?.consumePendingTasbih === 'function';

      if (hasAtomicBridge) {
        const consumed = consumeNativePendingTasbih();
        const consumedSessions = consumeNativePendingCompletedSessions();
        if (consumed > 0 || consumedSessions > 0) {
          recordTasbih(consumed, consumedSessions, true);
        }
        return;
      }

      if (fallbackDelta > 0) {
        recordTasbih(fallbackDelta, 0, true);
      }
    };

    const applyNativeConfigSnapshot = (snapshot: NativeTasbihState | null) => {
      if (!snapshot) return;
      setNativeFloatingTasbihVisible(Boolean(snapshot.visible));
      if (snapshot.visible) {
        setFloatingTasbih((prev) => ({
          enabled: false,
          count: snapshot.count,
          target: snapshot.target,
          presetId: snapshot.presetId || prev.presetId,
        }));
      } else {
        setFloatingTasbih((prev) => ({
          ...prev,
          count: snapshot.count,
          target: snapshot.target,
          presetId: snapshot.presetId || prev.presetId,
        }));
      }
    };

    syncPendingFromAndroid(0);
    if (isAndroidNative || hasHisnNativeBridge()) {
      applyNativeConfigSnapshot(getNativeTasbihState());
    }

    const onNativeTasbihEvent = (event: Event) => {
      const customEvent = event as CustomEvent<number>;
      const detailDelta = Math.max(0, Math.floor(Number(customEvent?.detail) || 0));
      syncPendingFromAndroid(detailDelta);
    };

    const onNativeTasbihVisibility = (event: Event) => {
      const customEvent = event as CustomEvent<boolean>;
      if (typeof customEvent?.detail === 'boolean') {
        setNativeFloatingTasbihVisible(customEvent.detail);
        if (customEvent.detail) {
          setFloatingTasbih((prev) => (prev.enabled ? { ...prev, enabled: false } : prev));
        }
      }
    };

    const onNativeTasbihConfigChanged = (event: Event) => {
      const customEvent = event as CustomEvent<NativeTasbihState>;
      if (customEvent?.detail && typeof customEvent.detail === 'object') {
        applyNativeConfigSnapshot({
          visible: Boolean(customEvent.detail.visible),
          count: Math.max(0, Math.floor(Number(customEvent.detail.count) || 0)),
          target: Math.max(0, Math.floor(Number(customEvent.detail.target ?? 33) || 0)),
          presetId: customEvent.detail.presetId || 'free',
          dhikr: customEvent.detail.dhikr || '',
        });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncPendingFromAndroid(0);
      } else if (document.visibilityState === 'hidden' && firebaseUserRef.current && syncChallengeFnRef.current) {
        void syncChallengeFnRef.current(
          firebaseUserRef.current,
          allDailyLogsRef.current,
          tasbihLogRef.current,
          { force: true, defaultDisplayName: t.challengeYouDefaultName }
        );
      }
    };

    const onWindowFocus = () => {
      syncPendingFromAndroid(0);
    };

    const onOnlineReconnect = () => {
      if (firebaseUserRef.current && syncChallengeFnRef.current) {
        void syncChallengeFnRef.current(
          firebaseUserRef.current,
          allDailyLogsRef.current,
          tasbihLogRef.current,
          { force: true, defaultDisplayName: t.challengeYouDefaultName }
        );
      }
    };

    const onPageHide = () => {
      if (firebaseUserRef.current && syncChallengeFnRef.current) {
        void syncChallengeFnRef.current(
          firebaseUserRef.current,
          allDailyLogsRef.current,
          tasbihLogRef.current,
          { force: true, defaultDisplayName: t.challengeYouDefaultName }
        );
      }
    };

    window.addEventListener('hisn-native-tasbih', onNativeTasbihEvent);
    window.addEventListener('hisn-floating-tasbih-state', onNativeTasbihVisibility);
    window.addEventListener('hisn-tasbih-config-changed', onNativeTasbihConfigChanged);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('online', onOnlineReconnect);
    window.addEventListener('pagehide', onPageHide);

    let appStateHandle: { remove: () => Promise<void> } | null = null;
    let active = true;
    if (isNativePlatform()) {
      void Promise.resolve(
        CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            syncPendingFromAndroid(0);
          } else if (firebaseUserRef.current && syncChallengeFnRef.current) {
            void syncChallengeFnRef.current(
              firebaseUserRef.current,
              allDailyLogsRef.current,
              tasbihLogRef.current,
              { force: true, defaultDisplayName: t.challengeYouDefaultName }
            );
          }
        })
      )
        .then((handle) => {
          if (!active) {
            void handle.remove();
          } else {
            appStateHandle = handle;
          }
        })
        .catch(() => {});
    }

    return () => {
      active = false;
      window.removeEventListener('hisn-native-tasbih', onNativeTasbihEvent);
      window.removeEventListener('hisn-floating-tasbih-state', onNativeTasbihVisibility);
      window.removeEventListener('hisn-tasbih-config-changed', onNativeTasbihConfigChanged);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('focus', onWindowFocus);
      window.removeEventListener('online', onOnlineReconnect);
      window.removeEventListener('pagehide', onPageHide);
      if (appStateHandle) {
        void appStateHandle.remove();
      }
    };
  }, [recordTasbih, t.challengeYouDefaultName]);

  useEffect(() => {
    const processedSwTapKeys = new Set<string>();

    const handleSwPayload = (payload: {
      type?: string;
      alertId?: string;
      nextCount?: number;
      isCompleted?: boolean;
    }) => {
      if (payload?.type !== 'SW_TASBIH_TAP') return;
      const tapKey = `${payload.alertId || 'default'}:${Number(payload.nextCount) || 0}`;
      if (processedSwTapKeys.has(tapKey)) return;
      processedSwTapKeys.add(tapKey);
      if (processedSwTapKeys.size > 100) {
        const oldest = processedSwTapKeys.values().next().value;
        if (oldest) processedSwTapKeys.delete(oldest);
      }

      recordTasbihTap(Boolean(payload.isCompleted));
      if (isAndroidNative || hasHisnNativeBridge()) return;
      setBannerAlert((prev) => {
        if (!prev || (payload.alertId && prev.id !== payload.alertId)) return prev;
        return {
          ...prev,
          currentCount: Math.min(prev.targetCount, Number(payload.nextCount) || prev.currentCount + 1),
          completed: Boolean(payload.isCompleted),
        };
      });
    };

    let bc: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel('hisn_tasbih_channel');
      bc.onmessage = (event) => handleSwPayload(event.data);
    }

    const onSwMessage = (event: MessageEvent) => handleSwPayload(event.data);
    navigator.serviceWorker?.addEventListener('message', onSwMessage);

    return () => {
      bc?.close();
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
    };
  }, [recordTasbihTap]);

  // Initialize Capacitor Android Native Notifications permissions, and attach Capacitor listeners only when HisnNative bridge is absent
  useEffect(() => {
    if (!isNativePlatform()) return;

    let active = true;
    const tapTitle = t.tapNowLabel;
    void initNativeNotifications(tapTitle).then((perm) => {
      if (active) setPermissionState(perm);
    });

    if (isAndroidNative || hasHisnNativeBridge()) {
      return () => {
        active = false;
      };
    }

    const detach = attachNativeActionListener({
      onTasbihAction: (payload, notificationId) => {
        const nextCount = Math.min(payload.targetCount, (payload.currentCount || 0) + 1);
        const isCompleted = nextCount >= payload.targetCount;
        const resolvedMeaning =
          payload.meaning || getDhikrMeaning(payload.dhikrText, settings.language) || undefined;

        recordTasbihTap(isCompleted);

        setBannerAlert((prev) => {
          if (prev && prev.id === payload.alertId) {
            return {
              ...prev,
              currentCount: nextCount,
              completed: isCompleted,
            };
          }
          return {
            id: payload.alertId,
            categoryLabel: payload.categoryLabel,
            dhikrText: payload.dhikrText,
            meaning: resolvedMeaning,
            reference: payload.reference,
            targetCount: payload.targetCount,
            currentCount: nextCount,
            completed: isCompleted,
          };
        });

        void updateNativeTasbihProgress(
          notificationId,
          payload,
          nextCount,
          isCompleted,
          t.tasbihCompletedMessage,
          t.targetLabel,
          t.timesLabel
        );
      },
      onNotificationTap: (payload) => {
        const resolvedMeaning =
          payload.meaning || getDhikrMeaning(payload.dhikrText, settings.language) || undefined;

        setBannerAlert({
          id: payload.alertId,
          categoryLabel: payload.categoryLabel,
          dhikrText: payload.dhikrText,
          meaning: resolvedMeaning,
          reference: payload.reference,
          targetCount: payload.targetCount,
          currentCount: payload.currentCount,
          completed: payload.currentCount >= payload.targetCount,
        });
      },
      onNotificationReceived: (payload) => {
        const resolvedMeaning =
          payload.meaning || getDhikrMeaning(payload.dhikrText, settings.language) || undefined;

        setBannerAlert((prev) =>
          prev && prev.id === payload.alertId
            ? prev
            : {
                id: payload.alertId,
                categoryLabel: payload.categoryLabel,
                dhikrText: payload.dhikrText,
                meaning: resolvedMeaning,
                reference: payload.reference,
                targetCount: payload.targetCount,
                currentCount: payload.currentCount,
                completed: payload.currentCount >= payload.targetCount,
              }
        );

        const alertId = payload.alertId || '';
        if (payload.soundId) {
          void playAlertSoundById(payload.soundId as any);
        } else if (alertId.startsWith('sunnah-last-third')) {
          void playAlertSoundById(loadLastThirdSoundConfig().soundId);
        } else if (alertId.startsWith('sunnah-friday-hour')) {
          void playAlertSoundById(loadFridayHourSoundConfig().soundId);
        } else if (alertId.startsWith('sunnah-witr')) {
          void playAlertSoundById(loadWitrSoundConfig().soundId);
        } else if (alertId.startsWith('sunnah-duha')) {
          void playAlertSoundById(loadDuhaSoundConfig().soundId);
        } else if (alertId.startsWith('sunnah-rawatib')) {
          void playAlertSoundById(loadRawatibSoundConfig().soundId);
        } else if (alertId.startsWith('fasting-')) {
          void playAlertSoundById(loadFastingConfig().soundId || 'special');
        } else {
          void playConfiguredAlertSound();
        }
      },
    });

    return () => {
      active = false;
      detach();
    };
  }, [
    recordTasbihTap,
    settings.language,
    t.tapNowLabel,
    t.tasbihCompletedMessage,
    t.targetLabel,
    t.timesLabel,
  ]);

  // Keep native Android tasbih action button synchronized with active language (non-HisnNative Capacitor only)
  useEffect(() => {
    if (!isNativePlatform() || isAndroidNative || hasHisnNativeBridge()) return;
    void registerNativeTasbihAction(t.tapNowLabel);
  }, [t.tapNowLabel]);

  // Idle-prefetch the two most frequently opened secondary views for instant first tap
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const prefetch = () => {
      void import('./components/ChapterReader');
      void import('./components/RemindMeView');
      void import('./components/QuickSettingsPanel');
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(prefetch, { timeout: 2000 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(prefetch, 1100);
    return () => window.clearTimeout(timer);
  }, []);

  // Skip redundant synchronous localStorage writes on initial mount
  const didPersistRef = useRef(false);

  // Apply theme, custom accent color, RTL/LTR direction, and language
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
    root.dataset.uiStyle = settings.uiStyle || 'classic';
    root.lang = settings.language;
    root.dir = isRtlLanguage(settings.language) ? 'rtl' : 'ltr';

    const fontScales = [0.85, 1, 1.18, 1.38];
    const fontScale = fontScales[settings.fontSizeStep] ?? 1;
    root.style.setProperty('--dhikr-font-scale', String(fontScale));

    if (settings.customAccent) {
      const { rgb, contrast } = hexToRgbAndContrast(settings.customAccent);
      root.style.setProperty('--accent', settings.customAccent);
      root.style.setProperty('--accent-rgb', rgb);
      root.style.setProperty('--accent-contrast', contrast);
      root.style.setProperty('--border-luminous', `rgba(${rgb}, 0.28)`);
    } else {
      root.style.removeProperty('--accent');
      root.style.removeProperty('--accent-rgb');
      root.style.removeProperty('--accent-contrast');
      root.style.removeProperty('--border-luminous');
    }

    const palette = resolveNativeThemePalette(settings.theme, settings.customAccent);
    const serializedPalette = JSON.stringify(palette);
    if (lastNativePaletteRef.current !== serializedPalette) {
      lastNativePaletteRef.current = serializedPalette;
      setNativeThemeConfig(palette);
    }

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', palette.canvasHex);
    }

    const isLightTheme =
      settings.theme === 'pearl-light' ||
      settings.theme === 'frosted-crystal' ||
      settings.theme === 'desert-sand' ||
      settings.theme === 'lavender-mist';
    const colorSchemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (colorSchemeMeta) {
      colorSchemeMeta.setAttribute('content', isLightTheme ? 'only light' : 'only dark');
    }

    if (!didPersistRef.current) return;
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage error
    }
  }, [settings]);

  // Persist user data
  useEffect(() => {
    if (!didPersistRef.current) return;
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Ignore
    }
  }, [progress]);

  useEffect(() => {
    if (!didPersistRef.current) return;
    try {
      localStorage.setItem(TASBIH_LOG_KEY, JSON.stringify(tasbihLog));
      setAllDailyLogs((prev) => {
        const existing = Number(prev[tasbihLog.dateKey]) || 0;
        const resolved = Math.max(existing, tasbihLog.totalCount);
        if (prev[tasbihLog.dateKey] === resolved) return prev;
        const next = { ...prev, [tasbihLog.dateKey]: resolved };
        allDailyLogsRef.current = next;
        localStorage.setItem('hisn_all_daily_logs_v1', JSON.stringify(next));
        return next;
      });
    } catch {
      // Ignore
    }
  }, [tasbihLog]);

  useEffect(() => {
    if (!didPersistRef.current) return;
    try {
      localStorage.setItem(FLOATING_TASBIH_KEY, JSON.stringify(floatingTasbih));
    } catch {
      // Ignore
    }
  }, [floatingTasbih]);

  useEffect(() => {
    if (!didPersistRef.current) return;
    try {
      localStorage.setItem(FAV_CHAPTERS_KEY, JSON.stringify(favoriteChapterIds));
    } catch {
      // Ignore
    }
  }, [favoriteChapterIds]);

  useEffect(() => {
    if (!didPersistRef.current) return;
    try {
      localStorage.setItem(FAV_ADHKAR_KEY, JSON.stringify(favoriteDhikrKeys));
    } catch {
      // Ignore
    }
  }, [favoriteDhikrKeys]);

  useEffect(() => {
    if (!didPersistRef.current) return;
    try {
      localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
    } catch {
      // Ignore
    }
  }, [reminders]);

  useEffect(() => {
    if (!didPersistRef.current) return;
    saveSunnahHistory(sunnahHistory);
  }, [sunnahHistory]);

  useEffect(() => {
    if (!didPersistRef.current) return;
    saveSunnahAlertsConfig(sunnahAlerts);
  }, [sunnahAlerts]);

  useEffect(() => {
    if (!didPersistRef.current) return;
    saveSunnahTimesConfig(sunnahTimes);
  }, [sunnahTimes]);

  useEffect(() => {
    didPersistRef.current = true;
  }, []);

  const handleToggleSunnahAlert = useCallback((key: keyof SunnahAlertsConfig) => {
    setSunnahAlerts((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const handleUpdateSunnahTimes = useCallback((next: SunnahTimesConfig) => {
    setSunnahTimes(next);
  }, []);

  const fireAbsoluteNotification = useCallback(
    async (
      category: AbsoluteDhikrCategory,
      customText?: string,
      inAppOnly = false,
      overrideTargetCount?: number,
      previewAutoCloseMs?: number
    ) => {
      const picked = pickAbsoluteDhikr(category, customText, settings.language);
      const targetCount =
        overrideTargetCount && overrideTargetCount > 0
          ? overrideTargetCount
          : settings.popupDefaultTarget && settings.popupDefaultTarget > 0
          ? settings.popupDefaultTarget
          : pickRandomTargetCount();
      const categoryLabel = t.absoluteCategories[picked.category];
      const alertId = String(Date.now());

      const bodyText = picked.meaning ? `${picked.text}\n${picked.meaning}` : picked.text;

      // On Android with HisnNative bridge, show ONLY the native floating overlay popup and never open web banner
      if (isAndroidNative || hasHisnNativeBridge()) {
        (window as any).HisnNative?.showStyledPopup?.(
          settings.popupStyle,
          categoryLabel,
          bodyText,
          targetCount,
          settings.language
        );
        return;
      }

      // Prevent interrupting an active tasbih session or stacking overlapping non-preview popups & audio
      if (!inAppOnly) {
        const active = bannerAlertRef.current;
        if (active && !active.completed && active.currentCount > 0) {
          return;
        }
        if (Date.now() - lastBrowserAlertAtRef.current < 30_000) {
          return;
        }
        lastBrowserAlertAtRef.current = Date.now();
      }

      if (!inAppOnly && isNativePlatform()) {
        await fireImmediateNativePopup(
          {
            alertId,
            categoryLabel,
            dhikrText: picked.text,
            meaning: picked.meaning,
            reference: picked.reference,
            targetCount,
            currentCount: 0,
          },
          `${categoryLabel} · ${t.targetLabel}: ${targetCount} ${t.timesLabel}`
        );
        return;
      }

      setBannerAlert({
        id: alertId,
        categoryLabel,
        dhikrText: picked.text,
        meaning: picked.meaning,
        reference: picked.reference,
        targetCount,
        currentCount: 0,
        completed: false,
        ...(previewAutoCloseMs ? { previewAutoCloseMs } : {}),
      });
      void playConfiguredAlertSound();

      if (inAppOnly) return;

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        const reg =
          swRegRef.current ||
          (await navigator.serviceWorker?.getRegistration('/sw.js').catch(() => null));

        if (reg && 'showNotification' in reg) {
          try {
            await reg.showNotification(`${categoryLabel} · ${t.targetLabel}: ${targetCount}`, {
              body: picked.meaning ? `${picked.text}\n${picked.meaning}` : picked.text,
              tag: 'hisn-almuslim-tasbih',
              requireInteraction: true,
              data: {
                alertId,
                categoryLabel,
                dhikrText: picked.text,
                targetCount,
                currentCount: 0,
                tapLabelPrefix: t.tapNowLabel,
                completedMessage: t.tasbihCompletedMessage,
              },
              actions: [
                {
                  action: 'tasbih',
                  title: `${t.tapNowLabel} (0 / ${targetCount})`,
                },
              ],
            } as NotificationOptions);
            return;
          } catch {
            // Fallback to basic Notification API
          }
        }

        try {
          new Notification(`${categoryLabel} (${targetCount} ${t.timesLabel})`, {
            body: picked.meaning ? `${picked.text}\n${picked.meaning}` : picked.text,
            tag: 'hisn-almuslim-tasbih',
          });
        } catch {
          // In-app banner remains visible
        }
      }
    },
    [settings.language, settings.popupDefaultTarget, settings.popupStyle, t]
  );

  // Pre-schedule upcoming Dhikr + Sunnah & Golden Window alarms + Fasting reminders whenever rules/toggles/language change on Android
  useEffect(() => {
    if (!isNativePlatform() && !hasHisnNativeBridge()) return;
    setNativePopupConfig(
      settings.popupStyle,
      settings.popupAnimation,
      settings.language,
      settings.popupColorTheme || 'theme',
      settings.popupIconStyle || 'bell'
    );
    setNativePopupPosition(settings.popupPosition || 'top');
    void scheduleNativeReminders(
      reminders,
      t.absoluteCategories,
      t.targetLabel,
      t.timesLabel,
      settings.language,
      sunnahAlerts,
      coords,
      fastingConfig,
      settings.popupStyle,
      sunnahTimes,
      settings.popupDefaultTarget || 0
    );
  }, [
    reminders,
    sunnahAlerts,
    sunnahTimes,
    sunnahSoundRevision,
    coords,
    settings.language,
    settings.popupStyle,
    settings.popupAnimation,
    settings.popupColorTheme,
    settings.popupIconStyle,
    settings.popupDefaultTarget,
    settings.popupPosition,
    fastingConfig,
    t.absoluteCategories,
    t.targetLabel,
    t.timesLabel,
  ]);

  // Never auto-dismiss once user begins tapping tasbih; otherwise 2.2s after completion or 25s if untouched
  useEffect(() => {
    if (!bannerAlert) return;
    if (!bannerAlert.completed && bannerAlert.currentCount > 0 && !bannerAlert.previewAutoCloseMs) {
      return;
    }
    const delay = bannerAlert.completed ? 2200 : (bannerAlert.previewAutoCloseMs ?? 25000);
    const timer = window.setTimeout(() => setBannerAlert(null), delay);
    return () => window.clearTimeout(timer);
  }, [bannerAlert]);

  // Browser-only background reminder & Sunnah scheduler
  useEffect(() => {
    if (isNativePlatform() || hasHisnNativeBridge()) return;
    const checkReminders = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const currentHm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayKey = getTodayDateKey();

      // Never overwrite an active tasbih session or fire multiple overlapping popups together
      const activeSession = bannerAlertRef.current;
      const isUserDoingTasbih = Boolean(
        activeSession && !activeSession.completed && activeSession.currentCount > 0
      );
      let dispatchedThisTick =
        isUserDoingTasbih || nowMs - lastBrowserAlertAtRef.current < 30_000;

      let changed = false;
      const updated = reminders.map((rule) => {
        if (!rule.enabled) return rule;

        let shouldFire = false;
        if (rule.frequency === 'daily') {
          if (rule.dailyTime === currentHm) {
            const lastDate = rule.lastTriggeredAt
              ? new Date(rule.lastTriggeredAt)
              : null;
            const lastDateKey = lastDate
              ? `${lastDate.getFullYear()}-${String(lastDate.getMonth() + 1).padStart(2, '0')}-${String(lastDate.getDate()).padStart(2, '0')}`
              : '';
            if (lastDateKey !== todayKey) {
              shouldFire = true;
            }
          }
        } else {
          const intervalMs =
            rule.frequency === 'smart-random'
              ? rule.nextSmartDelayMs || pickSmartDelayMs()
              : getIntervalMs(rule.frequency);
          if (!rule.lastTriggeredAt) {
            changed = true;
            return {
              ...rule,
              lastTriggeredAt: nowMs,
              nextSmartDelayMs:
                rule.frequency === 'smart-random' ? intervalMs : rule.nextSmartDelayMs,
            };
          }
          if (nowMs - rule.lastTriggeredAt >= intervalMs) {
            shouldFire = true;
          }
        }

        if (shouldFire && !dispatchedThisTick) {
          dispatchedThisTick = true;
          changed = true;
          const cat: AbsoluteDhikrCategory = rule.category || 'baqiyat';
          void fireAbsoluteNotification(cat, rule.dhikrText, false, rule.targetCount);
          return {
            ...rule,
            lastTriggeredAt: nowMs,
            nextSmartDelayMs:
              rule.frequency === 'smart-random' ? pickSmartDelayMs() : rule.nextSmartDelayMs,
          };
        }
        return rule;
      });

      if (changed) {
        setReminders(updated);
      }

      // Check upcoming Sunnah & Golden Window events (1-minute grace window per event per day)
      const events = !dispatchedThisTick
        ? getUpcomingSunnahScheduleEvents(
            new Date(nowMs - 60000),
            coords,
            sunnahAlerts,
            settings.language,
            1,
            sunnahTimes
          )
        : [];
      if (events.length > 0 && !dispatchedThisTick) {
        let firedMap: Record<string, boolean> = {};
        try {
          firedMap = JSON.parse(localStorage.getItem('hisn_sunnah_fired_v1') || '{}');
        } catch {
          firedMap = {};
        }
        for (const ev of events) {
          const diff = nowMs - ev.at.getTime();
          if (diff >= 0 && diff <= 60000) {
            const dedupeKey = ev.idKey;
            if (!firedMap[dedupeKey]) {
              firedMap[dedupeKey] = true;
              dispatchedThisTick = true;
              lastBrowserAlertAtRef.current = nowMs;
              try {
                localStorage.setItem('hisn_sunnah_fired_v1', JSON.stringify(firedMap));
              } catch {
                // Ignore
              }
              const evMeaning = getDhikrMeaning(ev.dhikrArabic, settings.language) || undefined;
              const alertId = `sunnah-${ev.category}-${Date.now()}`;
              setBannerAlert({
                id: alertId,
                categoryLabel: ev.title,
                dhikrText: ev.dhikrArabic,
                meaning: evMeaning,
                reference: ev.body,
                targetCount: 3,
                currentCount: 0,
                completed: false,
              });
              const sunnahSoundId =
                ev.category === 'last-third'
                  ? loadLastThirdSoundConfig().soundId
                  : ev.category === 'friday-hour'
                  ? loadFridayHourSoundConfig().soundId
                  : ev.category === 'witr'
                  ? loadWitrSoundConfig().soundId
                  : ev.category === 'duha'
                  ? loadDuhaSoundConfig().soundId
                  : ev.category.startsWith('rawatib-')
                  ? loadRawatibSoundConfig().soundId
                  : fastingConfig.soundId || 'special';
              void playAlertSoundById(sunnahSoundId);
              if (
                typeof window !== 'undefined' &&
                'Notification' in window &&
                Notification.permission === 'granted'
              ) {
                try {
                  new Notification(ev.title, {
                    body: evMeaning ? `${ev.dhikrArabic}\n${evMeaning}` : ev.dhikrArabic,
                    tag: `hisn-sunnah-${ev.category}`,
                  });
                } catch {
                  // Banner stays shown
                }
              }
              break;
            }
          }
        }
      }

      // Check upcoming Voluntary Fasting events (1-minute grace window)
      if (fastingConfig.enabled && !dispatchedThisTick) {
        const fastingEvents = getUpcomingFastingEvents(
          new Date(nowMs - 60000),
          fastingConfig,
          settings.language,
          1
        );
        if (fastingEvents.length > 0) {
          let firedFastingMap: Record<string, boolean> = {};
          try {
            firedFastingMap = JSON.parse(localStorage.getItem('hisn_fasting_fired_v1') || '{}');
          } catch {
            firedFastingMap = {};
          }
          for (const ev of fastingEvents) {
            const diff = nowMs - ev.at.getTime();
            if (diff >= 0 && diff <= 60000) {
              const dedupeKey = ev.idKey;
              if (!firedFastingMap[dedupeKey]) {
                firedFastingMap[dedupeKey] = true;
                dispatchedThisTick = true;
                lastBrowserAlertAtRef.current = nowMs;
                try {
                  localStorage.setItem('hisn_fasting_fired_v1', JSON.stringify(firedFastingMap));
                } catch {
                  // Ignore
                }
                setBannerAlert({
                  id: `fasting-${Date.now()}`,
                  categoryLabel: ev.title,
                  dhikrText: ev.dhikrArabic,
                  reference: ev.body,
                  targetCount: 1,
                  currentCount: 0,
                  completed: false,
                });
                void playAlertSoundById(fastingConfig.soundId || 'special');
                if (
                  typeof window !== 'undefined' &&
                  'Notification' in window &&
                  Notification.permission === 'granted'
                ) {
                  try {
                    new Notification(ev.title, {
                      body: `${ev.body}\n${ev.dhikrArabic}`,
                      tag: 'hisn-fasting',
                    });
                  } catch {
                    // Banner stays shown
                  }
                }
                break;
              }
            }
          }
        }
      }
    };

    const interval = window.setInterval(checkReminders, 15000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkReminders();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reminders, sunnahAlerts, sunnahTimes, fastingConfig, coords, settings.language, fireAbsoluteNotification]);

  const morningEveningChapter = useMemo(
    () =>
      chapters.find((c) => c.title.includes('الصباح')) ??
      chapters[0],
    [chapters]
  );

  const morningEveningStats = useMemo(() => {
    const ch = morningEveningChapter;
    if (!ch) return { completed: 0, total: 1 };
    let completed = 0;
    for (const item of ch.items) {
      if ((progress.counts[`${ch.id}:${item.id}`] || 0) >= item.count) {
        completed++;
      }
    }
    return { completed, total: ch.items.length };
  }, [morningEveningChapter, progress]);

  const selectedChapter = useMemo(
    () => chapters.find((c) => c.id === selectedChapterId) ?? null,
    [chapters, selectedChapterId]
  );

  const handleUpdateSettings = (partial: Partial<AppSettings>) => {
    setSettings((prev) => {
      const isSwitchingTheme =
        partial.theme !== undefined &&
        partial.theme !== prev.theme &&
        !('customAccent' in partial);
      return {
        ...prev,
        ...partial,
        ...(isSwitchingTheme ? { customAccent: null } : {}),
      };
    });
  };

  const handleTapDhikr = (chapterId: number, dhikrId: number, targetCount: number) => {
    const today = getTodayDateKey();
    const baseCounts = progressRef.current.dateKey === today ? progressRef.current.counts : {};
    const key = `${chapterId}:${dhikrId}`;
    const prevVal = baseCounts[key] || 0;
    if (prevVal >= targetCount) return;

    const nextVal = Math.min(targetCount, prevVal + 1);
    const nextProgress: DailyProgressMap = {
      dateKey: today,
      counts: { ...baseCounts, [key]: nextVal },
    };
    progressRef.current = nextProgress;
    setProgress(nextProgress);
    recordTasbih(1, nextVal >= targetCount ? 1 : 0, false);
  };

  const handleResetChapter = (chapterId: number) => {
    const today = getTodayDateKey();
    setProgress((prev) => {
      const nextCounts = { ...(prev.dateKey === today ? prev.counts : {}) };
      for (const key of Object.keys(nextCounts)) {
        if (key.startsWith(`${chapterId}:`)) {
          delete nextCounts[key];
        }
      }
      return { dateKey: today, counts: nextCounts };
    });
  };

  const handleToggleFavoriteChapter = (id: number) => {
    setFavoriteChapterIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleFavoriteDhikr = (key: string) => {
    setFavoriteDhikrKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleRequestNotificationPermission = async (): Promise<NotificationPermission | 'unsupported'> => {
    try {
      const res = await requestNativeNotificationPermission();
      setPermissionState(res);
      if (res === 'granted' && (isNativePlatform() || hasHisnNativeBridge())) {
        if (isNativePlatform()) {
          await initNativeNotifications(t.tapNowLabel);
        }
        await scheduleNativeReminders(
          reminders,
          t.absoluteCategories,
          t.targetLabel,
          t.timesLabel,
          settings.language,
          sunnahAlerts,
          coords,
          fastingConfig,
          settings.popupStyle,
          sunnahTimes,
          settings.popupDefaultTarget || 0
        );
      }
      return res;
    } catch {
      return permissionState;
    }
  };

  const handleAddReminder = (rule: Omit<ReminderRule, 'id'>) => {
    const newRule: ReminderRule = {
      ...rule,
      id: `rem-${Date.now()}`,
      lastTriggeredAt: Date.now(),
      nextSmartDelayMs: rule.frequency === 'smart-random' ? pickSmartDelayMs() : undefined,
    };
    setReminders((prev) => [newRule, ...prev]);
  };

  const handleToggleReminder = (id: string) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleDeleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const handleTestPopup = (category?: AbsoluteDhikrCategory) => {
    const pool: Exclude<AbsoluteDhikrCategory, 'custom'>[] = [
      'baqiyat',
      'salawat',
      'istighfar',
      'hawqala',
      'jawami',
    ];
    const chosen = category ?? pool[Math.floor(Math.random() * pool.length)];
    void fireAbsoluteNotification(chosen, undefined, true);
  };

  const handleBannerTasbihTap = () => {
    if (!bannerAlert || bannerAlert.completed) return;

    const nextCount = Math.min(bannerAlert.targetCount, bannerAlert.currentCount + 1);
    const isCompleted = nextCount >= bannerAlert.targetCount;

    if (
      typeof navigator !== 'undefined' &&
      'vibrate' in navigator &&
      localStorage.getItem('hisn_vibration_enabled_v1') !== 'false'
    ) {
      navigator.vibrate(isCompleted ? [45, 45, 70] : 32);
    }

    recordTasbihTap(isCompleted);

    setBannerAlert((prev) =>
      prev
        ? {
            ...prev,
            currentCount: nextCount,
            completed: isCompleted,
          }
        : null
    );
  };

  const handleBannerChangeTarget = useCallback(
    (nextTarget: number) => {
      if (!Number.isFinite(nextTarget) || nextTarget < 1) return;
      const clampedTarget = Math.min(10000, Math.floor(nextTarget));
      setBannerAlert((prev) => {
        if (!prev) return null;
        const isCompleted = prev.currentCount >= clampedTarget;
        return {
          ...prev,
          targetCount: clampedTarget,
          completed: isCompleted,
        };
      });
    },
    []
  );

  const handleSelectScreen = (screen: ActiveScreen) => {
    setActiveScreen(screen);
    setSelectedChapterId(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenChapter = (ch: Chapter) => {
    setAudioJumpTarget(null);
    setSelectedChapterId(ch.id);
    setActiveScreen('chapters');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleJumpToActiveAudio = useCallback((chapterId: number, dhikrId: number) => {
    setIsSettingsOpen(false);
    setActiveScreen('chapters');
    setSelectedChapterId(chapterId);
    setAudioJumpTarget({ chapterId, dhikrId, token: Date.now() });
  }, []);

  const triggerStudioPreview = useCallback(
    (
      next: AppSettings,
      opts?: { liveUpdate?: boolean; replayAnim?: boolean; autoCloseMs?: number }
    ) => {
      const target =
        next.popupDefaultTarget && next.popupDefaultTarget > 0
          ? next.popupDefaultTarget
          : bannerAlertRef.current?.targetCount || 10;
      const replayAnim = opts?.replayAnim ?? false;
      const liveUpdate = opts?.liveUpdate ?? !replayAnim;
      const autoCloseMs = opts?.autoCloseMs ?? 0;

      setNativePopupConfig(
        next.popupStyle,
        next.popupAnimation,
        next.language,
        next.popupColorTheme || 'theme',
        next.popupIconStyle || 'bell'
      );

      if (isAndroidNative || hasHisnNativeBridge()) {
        const bridge = (window as any).HisnNative;
        const title = t.absoluteCategories['baqiyat'];
        const body = 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ';
        if (typeof bridge?.previewStyledPopup === 'function') {
          bridge.previewStyledPopup(
            next.popupStyle,
            next.popupAnimation,
            next.popupColorTheme || 'theme',
            next.popupIconStyle || 'bell',
            title,
            body,
            target,
            next.language,
            liveUpdate,
            autoCloseMs
          );
          return;
        }
        if (replayAnim && autoCloseMs > 0 && typeof bridge?.previewPopupAnimation === 'function') {
          bridge.previewPopupAnimation(
            next.popupStyle,
            next.popupAnimation,
            title,
            body,
            target,
            next.language
          );
          return;
        }
        bridge?.showStyledPopup?.(
          next.popupStyle,
          title,
          body,
          target,
          next.language
        );
        return;
      }

      const existing = bannerAlertRef.current;
      if (existing) {
        setBannerAlert((prev) =>
          prev
            ? {
                ...prev,
                targetCount:
                  next.popupDefaultTarget && next.popupDefaultTarget > 0
                    ? next.popupDefaultTarget
                    : prev.targetCount,
                completed:
                  prev.currentCount >=
                  (next.popupDefaultTarget && next.popupDefaultTarget > 0
                    ? next.popupDefaultTarget
                    : prev.targetCount),
                previewAutoCloseMs: autoCloseMs > 0 ? autoCloseMs : undefined,
                animNonce: replayAnim ? (prev.animNonce ?? 0) + 1 : prev.animNonce ?? 0,
              }
            : null
        );
        return;
      }

      void fireAbsoluteNotification(
        'baqiyat',
        undefined,
        true,
        next.popupDefaultTarget && next.popupDefaultTarget > 0 ? next.popupDefaultTarget : undefined,
        autoCloseMs > 0 ? autoCloseMs : undefined
      );
    },
    [fireAbsoluteNotification, t.absoluteCategories]
  );

  const handleUpdatePopupSettings = (
    style: PopupStyleOption,
    anim: PopupAnimationOption
  ) => {
    const curr = settingsRef.current;
    const next: AppSettings = {
      ...curr,
      popupStyle: style,
      popupStyleCustomized: true,
      popupAnimation: anim,
    };
    settingsRef.current = next;
    setSettings(next);
    triggerStudioPreview(next, { liveUpdate: true, replayAnim: false, autoCloseMs: 0 });
  };

  const handleUpdatePopupExtras = useCallback(
    (partial: {
      popupColorTheme?: PopupColorThemeOption;
      popupIconStyle?: PopupIconStyleOption;
      popupDefaultTarget?: number;
    }) => {
      const curr = settingsRef.current;
      const next: AppSettings = { ...curr, ...partial };
      settingsRef.current = next;
      setSettings(next);
      triggerStudioPreview(next, { liveUpdate: true, replayAnim: false, autoCloseMs: 0 });
    },
    [triggerStudioPreview]
  );

  const handleChangePopupPosition = useCallback(
    (pos: PopupPositionOption, preview = false) => {
      if (preview) {
        writePersistedPopupRatio(presetToRatio(pos));
      }
      const curr = settingsRef.current;
      const next: AppSettings = { ...curr, popupPosition: pos };
      settingsRef.current = next;
      setSettings(next);
      setNativePopupPosition(pos);
      if (preview) {
        triggerStudioPreview(next, { liveUpdate: true, replayAnim: false, autoCloseMs: 0 });
      }
    },
    [triggerStudioPreview]
  );

  const handlePreviewEntryExit = useCallback(
    (animId?: PopupAnimationOption, autoCloseAfterPreview = false) => {
      const curr = settingsRef.current;
      const targetAnim = animId ?? curr.popupAnimation;
      const next: AppSettings =
        targetAnim !== curr.popupAnimation ? { ...curr, popupAnimation: targetAnim } : curr;
      if (next !== curr) {
        settingsRef.current = next;
        setSettings(next);
      }
      triggerStudioPreview(next, {
        liveUpdate: false,
        replayAnim: true,
        autoCloseMs: autoCloseAfterPreview ? 2400 : 0,
      });
    },
    [triggerStudioPreview]
  );

  const viewKey = selectedChapter ? 'reader' : activeScreen;

  const handleDismissSplash = useCallback(() => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // Ignore storage error
    }
    setShowSplash(false);
  }, []);

  const handleStartupSweepComplete = useCallback(() => {
    setStartupSweepDone(true);
  }, []);

  const todayKey = getLocalDateKey();
  const todaySunnah: DailySunnahRecord = sunnahHistory[todayKey] ?? EMPTY_SUNNAH_RECORD;

  const pushTasbihToNative = useCallback((nextState: FloatingTasbihState) => {
    if (!isAndroidNative && !hasHisnNativeBridge()) return;
    syncNativeTasbihState({
      count: nextState.count,
      target: nextState.target,
      presetId: nextState.presetId,
      dhikr: NATIVE_TASBIH_PRESET_ARABIC[nextState.presetId] ?? '',
    });
  }, []);

  const handleToggleFloatingTasbih = useCallback(() => {
    if (isAndroidNative || hasHisnNativeBridge()) {
      if (canDrawNativeOverlays()) {
        pushTasbihToNative(floatingTasbihRef.current);
        setFloatingTasbih((prev) => (prev.enabled ? { ...prev, enabled: false } : prev));
        toggleNativeTasbih();
        return;
      }
    }
    setFloatingTasbih((prev) => ({ ...prev, enabled: !prev.enabled }));
  }, [pushTasbihToNative]);

  const handleFloatingTasbihIncrement = useCallback(() => {
    const current = floatingTasbihRef.current;
    const nextCount = current.count + 1;
    const reachedTarget = current.target > 0 && nextCount % current.target === 0;
    const nextState: FloatingTasbihState = { ...current, count: nextCount };
    floatingTasbihRef.current = nextState;
    setFloatingTasbih(nextState);
    pushTasbihToNative(nextState);
    recordTasbihTap(reachedTarget);
  }, [pushTasbihToNative, recordTasbihTap]);

  const handleFloatingTasbihDecrement = useCallback(() => {
    const current = floatingTasbihRef.current;
    if (current.count <= 0) return;
    const nextState: FloatingTasbihState = {
      ...current,
      count: Math.max(0, current.count - 1),
    };
    floatingTasbihRef.current = nextState;
    setFloatingTasbih(nextState);
    pushTasbihToNative(nextState);
  }, [pushTasbihToNative]);

  const handleFloatingTasbihReset = useCallback(() => {
    const nextState: FloatingTasbihState = { ...floatingTasbihRef.current, count: 0 };
    floatingTasbihRef.current = nextState;
    setFloatingTasbih(nextState);
    pushTasbihToNative(nextState);
  }, [pushTasbihToNative]);

  const handleFloatingTasbihTarget = useCallback(
    (target: number) => {
      const sanitized = Math.max(0, target);
      const nextState: FloatingTasbihState = { ...floatingTasbihRef.current, target: sanitized };
      floatingTasbihRef.current = nextState;
      setFloatingTasbih(nextState);
      pushTasbihToNative(nextState);
    },
    [pushTasbihToNative]
  );

  const handleFloatingTasbihPreset = useCallback(
    (presetId: string) => {
      const nextState: FloatingTasbihState = { ...floatingTasbihRef.current, presetId };
      floatingTasbihRef.current = nextState;
      setFloatingTasbih(nextState);
      pushTasbihToNative(nextState);
    },
    [pushTasbihToNative]
  );

  const handleToggleSunnah = useCallback((key: SunnahCheckKey) => {
    const keyToday = getLocalDateKey();
    setSunnahHistory((prev) => {
      const current = prev[keyToday] ?? EMPTY_SUNNAH_RECORD;
      const next: SunnahHistoryMap = {
        ...prev,
        [keyToday]: {
          ...current,
          [key]: !current[key],
        },
      };
      saveSunnahHistory(next);
      return next;
    });
  }, []);

  const handleUpdateFastingConfig = useCallback((partial: Partial<FastingReminderConfig>) => {
    setFastingConfig((prev) => {
      const next: FastingReminderConfig = {
        ...prev,
        ...partial,
        days: partial.days ? { ...prev.days, ...partial.days } : prev.days,
      };
      saveFastingConfig(next);
      return next;
    });
  }, []);

  const handleTestFastingAlert = useCallback(() => {
    const copy = FASTING_EVENT_COPY.monday[settings.language] ?? FASTING_EVENT_COPY.monday.ar;
    const fastingSound = fastingConfig.soundId || 'special';
    if (isAndroidNative || hasHisnNativeBridge()) {
      showNativeStyledPopup(
        settings.popupStyle,
        copy.title,
        copy.dhikrArabic,
        1,
        settings.language,
        fastingSound
      );
      return;
    }
    setBannerAlert({
      id: `fasting-preview-${Date.now()}`,
      categoryLabel: copy.title,
      dhikrText: copy.dhikrArabic,
      reference: copy.body,
      targetCount: 1,
      currentCount: 0,
      completed: false,
    });
    void playAlertSoundById(fastingSound);
  }, [fastingConfig.soundId, settings.language, settings.popupStyle]);

  if (isNativeAuthRelayMode) {
    return (
      <Suspense fallback={null}>
        <NativeAuthRelay />
      </Suspense>
    );
  }

  return (
    <UiStyleProvider value={settings.uiStyle || 'classic'}>
    <div className="min-h-[100dvh] w-full max-w-[100vw] overflow-x-hidden flex flex-col pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))]">
      <AnimatePresence initial={false}>
        {showSplash && (
          <SplashScreen
            t={t}
            language={settings.language}
            onComplete={handleDismissSplash}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!showSplash && showPermissionsModal && (
          <Suspense fallback={null}>
            <PermissionsModal
              isOpen={showPermissionsModal}
              language={settings.language}
              onComplete={handleCompletePermissionsSetup}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {!isAndroidNative && !hasHisnNativeBridge() && (
        <Suspense fallback={null}>
          <FloatingBanner
            alert={bannerAlert}
            t={t}
            language={settings.language}
            popupStyle={settings.popupStyle}
            popupAnimation={settings.popupAnimation}
            popupColorTheme={settings.popupColorTheme || 'theme'}
            popupIconStyle={settings.popupIconStyle || 'bell'}
            popupPosition={settings.popupPosition || 'top'}
            onChangePopupPosition={(pos) => handleChangePopupPosition(pos, false)}
            onChangeTarget={handleBannerChangeTarget}
            onDismiss={() => setBannerAlert(null)}
            onTapTasbih={handleBannerTasbihTap}
          />
        </Suspense>
      )}

      {!nativeFloatingTasbihVisible && floatingTasbih.enabled && (
        <Suspense fallback={null}>
          <FloatingTasbihOrb
            t={t}
            language={settings.language}
            state={floatingTasbih}
            onIncrement={handleFloatingTasbihIncrement}
            onDecrement={handleFloatingTasbihDecrement}
            onReset={handleFloatingTasbihReset}
            onChangeTarget={handleFloatingTasbihTarget}
            onChangePreset={handleFloatingTasbihPreset}
            onHide={() => setFloatingTasbih((prev) => ({ ...prev, enabled: false }))}
          />
        </Suspense>
      )}

      <TopBar
        t={t}
        language={settings.language}
        onSelectLanguage={(lang) => handleUpdateSettings({ language: lang })}
        activeScreen={activeScreen}
        onSelectScreen={handleSelectScreen}
        onOpenSettings={() => setIsSettingsOpen((v) => !v)}
        isSettingsOpen={isSettingsOpen}
        barsVisible={barsVisible}
        favoritesCount={favoriteChapterIds.length + favoriteDhikrKeys.length}
        activeRemindersCount={reminders.filter((r) => r.enabled).length}
        floatingTasbihEnabled={nativeFloatingTasbihVisible || floatingTasbih.enabled}
        onToggleFloatingTasbih={handleToggleFloatingTasbih}
        location={location}
        onSelectLocation={handleSelectLocation}
        introReady={!showSplash}
        uiStyle={settings.uiStyle || 'classic'}
      />

      {/* Subtle Offline Toast Pill (Web / PWA) */}
      {!isOnline && !isNativePlatform() && (
        <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2">
          <div
            className="rounded-xl px-3.5 py-2 border text-xs flex items-center gap-2"
            style={{
              backgroundColor: 'rgba(var(--accent-rgb), 0.1)',
              borderColor: 'var(--border-luminous)',
              color: 'var(--accent)',
            }}
          >
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>{t.offlineToast}</span>
          </div>
        </div>
      )}

      {isSettingsOpen && (
        <Suspense fallback={null}>
          <QuickSettingsPanel
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            settings={settings}
            chapters={chapters}
            onUpdateSettings={handleUpdateSettings}
            t={t}
          />
        </Suspense>
      )}

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-28">
        {homeContentReady && (
        <div
          className={!selectedChapter && activeScreen === 'chapters' ? undefined : 'hidden'}
          aria-hidden={Boolean(selectedChapter || activeScreen !== 'chapters')}
        >
          <DashboardHeader
            t={t}
            language={settings.language}
            location={location}
            onOpenLocationPicker={() => {
              window.dispatchEvent(new CustomEvent('hisn-open-country-picker'));
            }}
            morningCompletedCount={morningEveningStats.completed}
            morningTotalCount={morningEveningStats.total}
            eveningCompletedCount={morningEveningStats.completed}
            eveningTotalCount={morningEveningStats.total}
            todaySunnah={todaySunnah}
            onToggleSunnah={handleToggleSunnah}
            startupReady={!showSplash && !showPermissionsModal}
            skipStartupSweep={startupSweepDone}
            onStartupSweepComplete={handleStartupSweepComplete}
            onOpenMorningEvening={() => {
              if (morningEveningChapter) handleOpenChapter(morningEveningChapter);
            }}
          />
          <ChapterGrid
            t={t}
            language={settings.language}
            layoutMode={settings.chapterLayout || 'grid-4'}
            chapters={chapters}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            activeFilter={activeFilter}
            onFilterChange={setActiveFilter}
            favoriteChapterIds={favoriteChapterIds}
            onToggleFavoriteChapter={handleToggleFavoriteChapter}
            onSelectChapter={handleOpenChapter}
            onTapDhikr={handleTapDhikr}
            onChangeLayoutMode={(mode) => handleUpdateSettings({ chapterLayout: mode })}
            progress={progress}
            isCompleteDataset={isCompleteDataset}
          />
        </div>
        )}

        {(selectedChapter || activeScreen !== 'chapters') && (
          <Suspense fallback={null}>
            <motion.div
              key={viewKey}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
            >
              {selectedChapter ? (
                <ChapterReader
                  t={t}
                  language={settings.language}
                  chapter={selectedChapter}
                  allChapters={chapters}
                  progress={progress}
                  fontSizeStep={settings.fontSizeStep}
                  autoAdvance={settings.autoAdvance}
                  isChapterFavorite={favoriteChapterIds.includes(selectedChapter.id)}
                  favoriteDhikrKeys={favoriteDhikrKeys}
                  audioJumpTarget={audioJumpTarget}
                  onBack={() => {
                    setAudioJumpTarget(null);
                    setSelectedChapterId(null);
                  }}
                  onSelectChapter={handleOpenChapter}
                  onTapDhikr={handleTapDhikr}
                  onResetChapter={handleResetChapter}
                  onToggleFavoriteChapter={handleToggleFavoriteChapter}
                  onToggleFavoriteDhikr={handleToggleFavoriteDhikr}
                  onChangeFontSize={(step) => handleUpdateSettings({ fontSizeStep: step })}
                  onToggleAutoAdvance={() =>
                    handleUpdateSettings({ autoAdvance: !settings.autoAdvance })
                  }
                />
              ) : activeScreen === 'favorites' ? (
                <FavoritesView
                  t={t}
                  language={settings.language}
                  chapters={chapters}
                  favoriteChapterIds={favoriteChapterIds}
                  favoriteDhikrKeys={favoriteDhikrKeys}
                  onSelectChapter={handleOpenChapter}
                  onToggleFavoriteChapter={handleToggleFavoriteChapter}
                  onToggleFavoriteDhikr={handleToggleFavoriteDhikr}
                />
              ) : activeScreen === 'analytics' ? (
                <AnalyticsView
                  t={t}
                  language={settings.language}
                  allLogs={allDailyLogs}
                  todayLog={tasbihLog}
                  sunnahHistory={sunnahHistory}
                />
              ) : activeScreen === 'challenge' ? (
                <ChallengeView
                  t={t}
                  todayLog={tasbihLog}
                  allLogs={allDailyLogs}
                />
              ) : activeScreen === 'remind' ? (
                <RemindMeView
                  t={t}
                  language={settings.language}
                  reminders={reminders}
                  tasbihLog={tasbihLog}
                  popupStyle={settings.popupStyle}
                  popupAnimation={settings.popupAnimation}
                  popupColorTheme={settings.popupColorTheme || 'theme'}
                  popupIconStyle={settings.popupIconStyle || 'bell'}
                  popupDefaultTarget={settings.popupDefaultTarget || 0}
                  popupPosition={settings.popupPosition || 'top'}
                  onUpdatePopupSettings={handleUpdatePopupSettings}
                  onUpdatePopupExtras={handleUpdatePopupExtras}
                  onChangePopupPosition={handleChangePopupPosition}
                  onPreviewEntryExitAnimation={handlePreviewEntryExit}
                  permissionState={permissionState}
                  onRequestPermission={handleRequestNotificationPermission}
                  onAddReminder={handleAddReminder}
                  onToggleReminder={handleToggleReminder}
                  onDeleteReminder={handleDeleteReminder}
                  onTestPopup={handleTestPopup}
                  sunnahAlerts={sunnahAlerts}
                  onToggleSunnahAlert={handleToggleSunnahAlert}
                  sunnahTimes={sunnahTimes}
                  onUpdateSunnahTimes={handleUpdateSunnahTimes}
                  floatingTasbihEnabled={
                    nativeFloatingTasbihVisible || floatingTasbih.enabled
                  }
                  onToggleFloatingTasbih={handleToggleFloatingTasbih}
                  fastingConfig={fastingConfig}
                  onUpdateFastingConfig={handleUpdateFastingConfig}
                  onTestFastingAlert={handleTestFastingAlert}
                />
              ) : null}
            </motion.div>
          </Suspense>
        )}
      </main>

      <DhikrAudioDock
        language={settings.language}
        onJumpToTrack={handleJumpToActiveAudio}
        barsVisible={barsVisible}
        uiStyle={settings.uiStyle || 'classic'}
      />

      {/* Press Back Again to Exit Confirmation Toast */}
      <AnimatePresence>
        {exitPromptVisible && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="status"
            aria-live="polite"
            className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] inset-x-0 z-[70] flex justify-center px-4 pointer-events-none"
          >
            <div
              className="glass-strong rounded-2xl px-4 py-2.5 border text-xs sm:text-sm font-semibold shadow-2xl"
              style={{
                backgroundColor: 'var(--bg-surface-strong)',
                borderColor: 'var(--border-luminous)',
                color: 'var(--text-primary)',
                boxShadow: '0 10px 28px -6px rgba(0, 0, 0, 0.65), 0 0 16px rgba(var(--accent-rgb), 0.28)',
              }}
            >
              {t.pressBackAgainToExit}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </UiStyleProvider>
  );
}
