import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  type PopupAnimationOption,
  type PopupStyleOption,
  type ReminderFrequency,
  type ReminderRule,
  type SunnahAlertsConfig,
  type FastingReminderConfig,
} from './types/hisn';
import { TRANSLATIONS } from './data/i18n';
import { pickAbsoluteDhikr, pickRandomTargetCount } from './data/absoluteAdhkar';
import { getDhikrMeaning } from './data/dhikrMeanings';
import {
  fetchAndCacheHisnChapters,
  getCachedChapters,
  HISN_DATASET_URLS,
} from './services/hisnData';
import { TopBar } from './components/TopBar';
import { DashboardHeader } from './components/DashboardHeader';
import { ChapterGrid } from './components/ChapterGrid';
import { ChapterReader } from './components/ChapterReader';
import { FavoritesView } from './components/FavoritesView';
import { RemindMeView } from './components/RemindMeView';
import { QuickSettingsPanel } from './components/QuickSettingsPanel';
import { FloatingBanner, type ActiveBannerAlert } from './components/FloatingBanner';
import {
  FloatingTasbihOrb,
  type FloatingTasbihState,
} from './components/FloatingTasbihOrb';
import { AnalyticsView } from './components/AnalyticsView';
import { ChallengeView } from './components/ChallengeView';
import { SplashScreen } from './components/SplashScreen';
import {
  attachNativeActionListener,
  fireImmediateNativePopup,
  initNativeNotifications,
  isNativePlatform,
  registerNativeTasbihAction,
  requestNativeNotificationPermission,
  scheduleNativeReminders,
  updateNativeTasbihProgress,
} from './services/nativeNotifications';
import {
  EMPTY_SUNNAH_RECORD,
  getLocalDateKey,
  loadSunnahAlertsConfig,
  loadSunnahHistory,
  saveSunnahAlertsConfig,
  saveSunnahHistory,
  type DailySunnahRecord,
  type SunnahCheckKey,
  type SunnahHistoryMap,
} from './utils/sunnahStorage';
import { getUpcomingSunnahScheduleEvents } from './utils/solarTime';
import {
  FASTING_EVENT_COPY,
  getUpcomingFastingEvents,
  loadFastingConfig,
  saveFastingConfig,
} from './services/fastingService';
import { useOnlineStatus } from './utils/pwaInstall';

const SETTINGS_KEY = 'hisn_settings_v1';
const PROGRESS_KEY = 'hisn_daily_progress_v1';
const TASBIH_LOG_KEY = 'hisn_daily_tasbih_v1';
const FAV_CHAPTERS_KEY = 'hisn_fav_chapters_v1';
const FAV_ADHKAR_KEY = 'hisn_fav_adhkar_v1';
const REMINDERS_KEY = 'hisn_reminders_v1';

function getTodayDateKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function hexToRgbAndContrast(hex: string): { rgb: string; contrast: string } {
  const cleaned = hex.replace('#', '');
  const full =
    cleaned.length === 3
      ? cleaned
          .split('')
          .map((c) => c + c)
          .join('')
      : cleaned;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return {
    rgb: `${r}, ${g}, ${b}`,
    contrast: luminance > 0.62 ? '#0a1410' : '#ffffff',
  };
}

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      return {
        theme: 'royal-emerald',
        customAccent: null,
        language: 'ar',
        fontSizeStep: 1,
        autoAdvance: true,
        popupStyle: 'dynamic-island',
        popupAnimation: 'slide-top',
        ...JSON.parse(raw),
      };
    }
  } catch {
    // Default settings
  }
  return {
    theme: 'royal-emerald',
    customAccent: null,
    language: 'ar',
    fontSizeStep: 1,
    autoAdvance: true,
    popupStyle: 'dynamic-island',
    popupAnimation: 'slide-top',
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
        enabled: Boolean(parsed.enabled),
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

export default function App() {
  const initialData = useMemo(() => getCachedChapters(), []);

  const [chapters, setChapters] = useState<Chapter[]>(initialData.chapters);
  const [isCompleteDataset, setIsCompleteDataset] = useState<boolean>(initialData.isComplete);

  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [progress, setProgress] = useState<DailyProgressMap>(loadProgress);
  const [tasbihLog, setTasbihLog] = useState<DailyTasbihLog>(loadTasbihLog);
  const [allDailyLogs, setAllDailyLogs] = useState<Record<string, number>>(loadAllDailyLogs);
  const [floatingTasbih, setFloatingTasbih] = useState<FloatingTasbihState>(
    loadFloatingTasbihState
  );
  const floatingTasbihRef = useRef(floatingTasbih);
  useEffect(() => {
    floatingTasbihRef.current = floatingTasbih;
  }, [floatingTasbih]);
  const [favoriteChapterIds, setFavoriteChapterIds] = useState<number[]>(() =>
    loadStringOrNumberList<number>(FAV_CHAPTERS_KEY, [1])
  );
  const [favoriteDhikrKeys, setFavoriteDhikrKeys] = useState<string[]>(() =>
    loadStringOrNumberList<string>(FAV_ADHKAR_KEY, [])
  );
  const [reminders, setReminders] = useState<ReminderRule[]>(loadReminders);

  const [activeScreen, setActiveScreen] = useState<ActiveScreen>('chapters');
  const [selectedChapterId, setSelectedChapterId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<ChapterFilter>('all');
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [bannerAlert, setBannerAlert] = useState<ActiveBannerAlert | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const [startupSweepDone, setStartupSweepDone] = useState(false);
  const [sunnahHistory, setSunnahHistory] = useState<SunnahHistoryMap>(loadSunnahHistory);
  const [sunnahAlerts, setSunnahAlerts] = useState<SunnahAlertsConfig>(loadSunnahAlertsConfig);
  const [fastingConfig, setFastingConfig] = useState<FastingReminderConfig>(loadFastingConfig);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(() => {
    try {
      const raw = localStorage.getItem('hisn_user_coords_v1');
      return raw ? (JSON.parse(raw) as { lat: number; lng: number }) : null;
    } catch {
      return null;
    }
  });

  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);
  const isOnline = useOnlineStatus();

  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(() => {
    if (isNativePlatform()) return 'default';
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const t = TRANSLATIONS[settings.language];

  // Silently capture geolocation once to keep solar/Sunnah scheduling accurate
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setCoords(nextCoords);
        try {
          localStorage.setItem('hisn_user_coords_v1', JSON.stringify(nextCoords));
        } catch {
          // Ignore storage limit
        }
      },
      () => {
        // Keep regional default smoothly
      },
      { timeout: 4000, maximumAge: 3600000 }
    );
  }, []);

  // Register Service Worker for offline PWA + interactive Web OS Notification Actions
  useEffect(() => {
    if (isNativePlatform()) return;
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;

    const sendWarmCache = (sw: ServiceWorker | null | undefined) => {
      if (!sw) return;
      try {
        const resourceUrls = performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((url) => url.startsWith(window.location.origin) || url.includes('fonts.googleapis.com'));
        const urls = Array.from(
          new Set([
            window.location.href,
            '/',
            '/index.html',
            '/manifest.webmanifest',
            '/icon.svg',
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
  }, []);

  // Record tasbih taps from Service Worker notification actions
  const recordTasbihTap = useCallback((isRoundCompleted: boolean) => {
    const today = getTodayDateKey();
    setTasbihLog((prev) => {
      const base =
        prev.dateKey === today
          ? prev
          : { dateKey: today, totalCount: 0, completedSessions: 0 };
      return {
        dateKey: today,
        totalCount: base.totalCount + 1,
        completedSessions: base.completedSessions + (isRoundCompleted ? 1 : 0),
      };
    });
  }, []);

  useEffect(() => {
    const handleSwPayload = (payload: {
      type?: string;
      alertId?: string;
      nextCount?: number;
      isCompleted?: boolean;
    }) => {
      if (payload?.type !== 'SW_TASBIH_TAP') return;
      recordTasbihTap(Boolean(payload.isCompleted));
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

  // Initialize Capacitor Android Native Notifications channel, permissions, action types, and listeners
  useEffect(() => {
    if (!isNativePlatform()) return;

    let active = true;
    const tapTitle = `${t.tapNowLabel} +1`;
    void initNativeNotifications(tapTitle).then((perm) => {
      if (active) setPermissionState(perm);
    });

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
        setBannerAlert({
          id: payload.alertId,
          categoryLabel: payload.categoryLabel,
          dhikrText: payload.dhikrText,
          meaning: payload.meaning || getDhikrMeaning(payload.dhikrText, settings.language) || undefined,
          reference: payload.reference,
          targetCount: payload.targetCount,
          currentCount: payload.currentCount,
          completed: payload.currentCount >= payload.targetCount,
        });
      },
      onNotificationReceived: (payload) => {
        setBannerAlert((prev) =>
          prev && prev.id === payload.alertId
            ? prev
            : {
                id: payload.alertId,
                categoryLabel: payload.categoryLabel,
                dhikrText: payload.dhikrText,
                meaning: payload.meaning || getDhikrMeaning(payload.dhikrText, settings.language) || undefined,
                reference: payload.reference,
                targetCount: payload.targetCount,
                currentCount: payload.currentCount,
                completed: payload.currentCount >= payload.targetCount,
              }
        );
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

  // Keep native Android tasbih action button synchronized with active language
  useEffect(() => {
    if (!isNativePlatform()) return;
    void registerNativeTasbihAction(`${t.tapNowLabel} +1`);
  }, [t.tapNowLabel]);

  // Fetch complete 132-chapter GitHub JSON dataset and cache offline
  useEffect(() => {
    let active = true;
    fetchAndCacheHisnChapters().then((res) => {
      if (!active) return;
      setChapters(res.chapters);
      setIsCompleteDataset(res.isComplete);
    });
    return () => {
      active = false;
    };
  }, []);

  // Apply theme, custom accent color, RTL/LTR direction, and language
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme;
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

    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage error
    }
  }, [settings]);

  // Persist user data
  useEffect(() => {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch {
      // Ignore
    }
  }, [progress]);

  useEffect(() => {
    try {
      localStorage.setItem(TASBIH_LOG_KEY, JSON.stringify(tasbihLog));
      setAllDailyLogs((prev) => {
        const next = { ...prev, [tasbihLog.dateKey]: tasbihLog.totalCount };
        localStorage.setItem('hisn_all_daily_logs_v1', JSON.stringify(next));
        return next;
      });
    } catch {
      // Ignore
    }
  }, [tasbihLog]);

  useEffect(() => {
    try {
      localStorage.setItem(FLOATING_TASBIH_KEY, JSON.stringify(floatingTasbih));
    } catch {
      // Ignore
    }
  }, [floatingTasbih]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_CHAPTERS_KEY, JSON.stringify(favoriteChapterIds));
    } catch {
      // Ignore
    }
  }, [favoriteChapterIds]);

  useEffect(() => {
    try {
      localStorage.setItem(FAV_ADHKAR_KEY, JSON.stringify(favoriteDhikrKeys));
    } catch {
      // Ignore
    }
  }, [favoriteDhikrKeys]);

  useEffect(() => {
    try {
      localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
    } catch {
      // Ignore
    }
  }, [reminders]);

  useEffect(() => {
    saveSunnahHistory(sunnahHistory);
  }, [sunnahHistory]);

  useEffect(() => {
    saveSunnahAlertsConfig(sunnahAlerts);
  }, [sunnahAlerts]);

  const handleToggleSunnahAlert = useCallback((key: keyof SunnahAlertsConfig) => {
    setSunnahAlerts((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  }, []);

  const fireAbsoluteNotification = useCallback(
    async (
      category: AbsoluteDhikrCategory,
      customText?: string,
      inAppOnly = false,
      overrideTargetCount?: number
    ) => {
      const picked = pickAbsoluteDhikr(category, customText, settings.language);
      const targetCount =
        overrideTargetCount && overrideTargetCount > 0
          ? overrideTargetCount
          : pickRandomTargetCount();
      const categoryLabel = t.absoluteCategories[picked.category];
      const alertId = String(Date.now());

      setBannerAlert({
        id: alertId,
        categoryLabel,
        dhikrText: picked.text,
        meaning: picked.meaning,
        reference: picked.reference,
        targetCount,
        currentCount: 0,
        completed: false,
      });

      if (inAppOnly) return;

      if (isNativePlatform()) {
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
    [settings.language, t]
  );

  // Pre-schedule upcoming Dhikr + Sunnah & Golden Window alarms + Fasting reminders whenever rules/toggles/language change on Android
  useEffect(() => {
    if (!isNativePlatform()) return;
    void scheduleNativeReminders(
      reminders,
      t.absoluteCategories,
      t.targetLabel,
      t.timesLabel,
      settings.language,
      sunnahAlerts,
      coords,
      fastingConfig
    );
  }, [reminders, sunnahAlerts, coords, settings.language, fastingConfig, t.absoluteCategories, t.targetLabel, t.timesLabel]);

  // Auto-dismiss banner: 2.2s after completion, or 25s if untouched
  useEffect(() => {
    if (!bannerAlert) return;
    const delay = bannerAlert.completed ? 2200 : 25000;
    const timer = window.setTimeout(() => setBannerAlert(null), delay);
    return () => window.clearTimeout(timer);
  }, [bannerAlert]);

  // Browser-only background reminder & Sunnah scheduler
  useEffect(() => {
    if (isNativePlatform()) return;
    const checkReminders = () => {
      const now = new Date();
      const nowMs = now.getTime();
      const currentHm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const todayKey = getTodayDateKey();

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

        if (shouldFire) {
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
      const events = getUpcomingSunnahScheduleEvents(
        new Date(nowMs - 60000),
        coords,
        sunnahAlerts,
        settings.language,
        1
      );
      if (events.length > 0) {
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
      if (fastingConfig.enabled) {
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
  }, [reminders, sunnahAlerts, fastingConfig, coords, settings.language, fireAbsoluteNotification]);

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
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  const handleTapDhikr = (chapterId: number, dhikrId: number, targetCount: number) => {
    const today = getTodayDateKey();
    setProgress((prev) => {
      const baseCounts = prev.dateKey === today ? prev.counts : {};
      const key = `${chapterId}:${dhikrId}`;
      const nextVal = Math.min(targetCount, (baseCounts[key] || 0) + 1);
      return {
        dateKey: today,
        counts: { ...baseCounts, [key]: nextVal },
      };
    });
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

  const handleRequestNotificationPermission = async () => {
    try {
      const res = await requestNativeNotificationPermission();
      setPermissionState(res);
      if (res === 'granted' && isNativePlatform()) {
        await initNativeNotifications(`${t.tapNowLabel} +1`);
        await scheduleNativeReminders(
          reminders,
          t.absoluteCategories,
          t.targetLabel,
          t.timesLabel,
          settings.language,
          sunnahAlerts,
          coords,
          fastingConfig
        );
      }
    } catch {
      // Ignore permission rejection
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
    void fireAbsoluteNotification(chosen);
  };

  const handleBannerTasbihTap = () => {
    if (!bannerAlert || bannerAlert.completed) return;

    const nextCount = Math.min(bannerAlert.targetCount, bannerAlert.currentCount + 1);
    const isCompleted = nextCount >= bannerAlert.targetCount;

    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(isCompleted ? [24, 40, 28] : 14);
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

  const handleSelectScreen = (screen: ActiveScreen) => {
    setActiveScreen(screen);
    setSelectedChapterId(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenChapter = (ch: Chapter) => {
    setSelectedChapterId(ch.id);
    setActiveScreen('chapters');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdatePopupSettings = (
    style: PopupStyleOption,
    anim: PopupAnimationOption
  ) => {
    setSettings((prev) => ({ ...prev, popupStyle: style, popupAnimation: anim }));
    void fireAbsoluteNotification('baqiyat', undefined, true);
  };

  const viewKey = selectedChapter ? `reader-${selectedChapter.id}` : activeScreen;
  const slideOffset = isRtlLanguage(settings.language) ? -28 : 28;

  const handleDismissSplash = useCallback(() => {
    setShowSplash(false);
  }, []);

  const handleStartupSweepComplete = useCallback(() => {
    setStartupSweepDone(true);
  }, []);

  const todayKey = getLocalDateKey();
  const todaySunnah: DailySunnahRecord = sunnahHistory[todayKey] ?? EMPTY_SUNNAH_RECORD;

  const handleToggleFloatingTasbih = useCallback(() => {
    setFloatingTasbih((prev) => ({ ...prev, enabled: !prev.enabled }));
  }, []);

  const handleFloatingTasbihIncrement = useCallback(() => {
    const current = floatingTasbihRef.current;
    const nextCount = current.count + 1;
    const reachedTarget = current.target > 0 && nextCount % current.target === 0;
    floatingTasbihRef.current = { ...current, count: nextCount };
    setFloatingTasbih((prev) => ({ ...prev, count: prev.count + 1 }));
    recordTasbihTap(reachedTarget);
  }, [recordTasbihTap]);

  const handleFloatingTasbihReset = useCallback(() => {
    floatingTasbihRef.current = { ...floatingTasbihRef.current, count: 0 };
    setFloatingTasbih((prev) => ({ ...prev, count: 0 }));
  }, []);

  const handleFloatingTasbihTarget = useCallback((target: number) => {
    const sanitized = Math.max(0, target);
    floatingTasbihRef.current = { ...floatingTasbihRef.current, target: sanitized };
    setFloatingTasbih((prev) => ({ ...prev, target: sanitized }));
  }, []);

  const handleFloatingTasbihPreset = useCallback((presetId: string) => {
    floatingTasbihRef.current = { ...floatingTasbihRef.current, presetId };
    setFloatingTasbih((prev) => ({ ...prev, presetId }));
  }, []);

  const handleToggleSunnah = useCallback((key: SunnahCheckKey) => {
    const keyToday = getLocalDateKey();
    setSunnahHistory((prev) => {
      const current = prev[keyToday] ?? EMPTY_SUNNAH_RECORD;
      return {
        ...prev,
        [keyToday]: {
          ...current,
          [key]: !current[key],
        },
      };
    });
  }, []);

  const handleSetSunnahBatch = useCallback((updates: Partial<DailySunnahRecord>) => {
    const keyToday = getLocalDateKey();
    setSunnahHistory((prev) => {
      const current = prev[keyToday] ?? EMPTY_SUNNAH_RECORD;
      return {
        ...prev,
        [keyToday]: {
          ...current,
          ...updates,
        },
      };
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
    setBannerAlert({
      id: `fasting-preview-${Date.now()}`,
      categoryLabel: copy.title,
      dhikrText: copy.dhikrArabic,
      reference: copy.body,
      targetCount: 1,
      currentCount: 0,
      completed: false,
    });
  }, [settings.language]);

  return (
    <div className="min-h-screen flex flex-col pb-24">
      <AnimatePresence>
        {showSplash && (
          <SplashScreen
            t={t}
            language={settings.language}
            onComplete={handleDismissSplash}
          />
        )}
      </AnimatePresence>

      <FloatingBanner
        alert={bannerAlert}
        t={t}
        language={settings.language}
        popupStyle={settings.popupStyle}
        popupAnimation={settings.popupAnimation}
        onDismiss={() => setBannerAlert(null)}
        onTapTasbih={handleBannerTasbihTap}
      />

      <FloatingTasbihOrb
        t={t}
        language={settings.language}
        state={floatingTasbih}
        onIncrement={handleFloatingTasbihIncrement}
        onReset={handleFloatingTasbihReset}
        onChangeTarget={handleFloatingTasbihTarget}
        onChangePreset={handleFloatingTasbihPreset}
        onHide={() => setFloatingTasbih((prev) => ({ ...prev, enabled: false }))}
      />

      <TopBar
        t={t}
        language={settings.language}
        onSelectLanguage={(lang) => handleUpdateSettings({ language: lang })}
        activeScreen={activeScreen}
        onSelectScreen={handleSelectScreen}
        onOpenSettings={() => setIsSettingsOpen((v) => !v)}
        isSettingsOpen={isSettingsOpen}
        favoritesCount={favoriteChapterIds.length + favoriteDhikrKeys.length}
        activeRemindersCount={reminders.filter((r) => r.enabled).length}
        floatingTasbihEnabled={floatingTasbih.enabled}
        onToggleFloatingTasbih={handleToggleFloatingTasbih}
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

      <QuickSettingsPanel
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        t={t}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5 pb-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={viewKey}
            initial={{ opacity: 0, x: slideOffset, filter: 'blur(6px)' }}
            animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
            exit={{ opacity: 0, x: -slideOffset, filter: 'blur(5px)' }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            style={{
              willChange: 'transform, opacity, filter',
            }}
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
                onBack={() => setSelectedChapterId(null)}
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
              />
            ) : activeScreen === 'remind' ? (
              <RemindMeView
                t={t}
                reminders={reminders}
                tasbihLog={tasbihLog}
                popupStyle={settings.popupStyle}
                popupAnimation={settings.popupAnimation}
                onUpdatePopupSettings={handleUpdatePopupSettings}
                permissionState={permissionState}
                onRequestPermission={handleRequestNotificationPermission}
                onAddReminder={handleAddReminder}
                onToggleReminder={handleToggleReminder}
                onDeleteReminder={handleDeleteReminder}
                onTestPopup={handleTestPopup}
                sunnahAlerts={sunnahAlerts}
                onToggleSunnahAlert={handleToggleSunnahAlert}
                floatingTasbihEnabled={floatingTasbih.enabled}
                onToggleFloatingTasbih={handleToggleFloatingTasbih}
                fastingConfig={fastingConfig}
                onUpdateFastingConfig={handleUpdateFastingConfig}
                onTestFastingAlert={handleTestFastingAlert}
              />
            ) : (
              <>
                <DashboardHeader
                  t={t}
                  language={settings.language}
                  morningCompletedCount={morningEveningStats.completed}
                  morningTotalCount={morningEveningStats.total}
                  eveningCompletedCount={morningEveningStats.completed}
                  eveningTotalCount={morningEveningStats.total}
                  todaySunnah={todaySunnah}
                  onToggleSunnah={handleToggleSunnah}
                  onSetSunnahBatch={handleSetSunnahBatch}
                  startupReady={!showSplash}
                  skipStartupSweep={startupSweepDone}
                  onStartupSweepComplete={handleStartupSweepComplete}
                  onOpenMorningEvening={() => {
                    if (morningEveningChapter) handleOpenChapter(morningEveningChapter);
                  }}
                />
                <ChapterGrid
                  t={t}
                  language={settings.language}
                  chapters={chapters}
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  activeFilter={activeFilter}
                  onFilterChange={setActiveFilter}
                  favoriteChapterIds={favoriteChapterIds}
                  onToggleFavoriteChapter={handleToggleFavoriteChapter}
                  onSelectChapter={handleOpenChapter}
                  progress={progress}
                  isCompleteDataset={isCompleteDataset}
                />
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
