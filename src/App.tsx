import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  AbsoluteDhikrCategory,
  ActiveScreen,
  AppSettings,
  Chapter,
  ChapterFilter,
  DailyProgressMap,
  DailyTasbihLog,
  LanguageCode,
  PopupAnimationOption,
  PopupStyleOption,
  ReminderFrequency,
  ReminderRule,
} from './types/hisn';
import { TRANSLATIONS } from './data/i18n';
import { pickAbsoluteDhikr, pickRandomTargetCount } from './data/absoluteAdhkar';
import { fetchAndCacheHisnChapters, getCachedChapters } from './services/hisnData';
import { TopBar } from './components/TopBar';
import { DashboardHeader } from './components/DashboardHeader';
import { ChapterGrid } from './components/ChapterGrid';
import { ChapterReader } from './components/ChapterReader';
import { FavoritesView } from './components/FavoritesView';
import { RemindMeView } from './components/RemindMeView';
import { QuickSettingsPanel } from './components/QuickSettingsPanel';
import { FloatingBanner, type ActiveBannerAlert } from './components/FloatingBanner';
import { AnalyticsView } from './components/AnalyticsView';
import { ChallengeView } from './components/ChallengeView';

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

function getIntervalMs(freq: ReminderFrequency): number {
  if (freq === '15m') return 15 * 60 * 1000;
  if (freq === '30m') return 30 * 60 * 1000;
  if (freq === '1h') return 60 * 60 * 1000;
  return 24 * 60 * 60 * 1000;
}

export default function App() {
  const initialData = useMemo(() => getCachedChapters(), []);

  const [chapters, setChapters] = useState<Chapter[]>(initialData.chapters);
  const [isCompleteDataset, setIsCompleteDataset] = useState<boolean>(initialData.isComplete);

  const [settings, setSettings] = useState<AppSettings>(loadSettings);
  const [progress, setProgress] = useState<DailyProgressMap>(loadProgress);
  const [tasbihLog, setTasbihLog] = useState<DailyTasbihLog>(loadTasbihLog);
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

  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const t = TRANSLATIONS[settings.language];

  // Register Service Worker for interactive OS Notification Actions
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => {
        swRegRef.current = reg;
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
    root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';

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
    } catch {
      // Ignore
    }
  }, [tasbihLog]);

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

  const fireAbsoluteNotification = useCallback(
    async (category: AbsoluteDhikrCategory, customText?: string) => {
      const picked = pickAbsoluteDhikr(category, customText);
      const targetCount = pickRandomTargetCount();
      const categoryLabel = t.absoluteCategories[picked.category];
      const alertId = String(Date.now());

      setBannerAlert({
        id: alertId,
        categoryLabel,
        dhikrText: picked.text,
        reference: picked.reference,
        targetCount,
        currentCount: 0,
        completed: false,
      });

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
              body: picked.text,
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
            body: picked.text,
            tag: 'hisn-almuslim-tasbih',
          });
        } catch {
          // In-app banner remains visible
        }
      }
    },
    [t]
  );

  // Auto-dismiss banner: 2.2s after completion, or 25s if untouched
  useEffect(() => {
    if (!bannerAlert) return;
    const delay = bannerAlert.completed ? 2200 : 25000;
    const timer = window.setTimeout(() => setBannerAlert(null), delay);
    return () => window.clearTimeout(timer);
  }, [bannerAlert]);

  // Background reminder scheduler (strictly using absolute adhkar pool)
  useEffect(() => {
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
          const intervalMs = getIntervalMs(rule.frequency);
          if (!rule.lastTriggeredAt) {
            changed = true;
            return { ...rule, lastTriggeredAt: nowMs };
          }
          if (nowMs - rule.lastTriggeredAt >= intervalMs) {
            shouldFire = true;
          }
        }

        if (shouldFire) {
          changed = true;
          const cat: AbsoluteDhikrCategory = rule.category || 'baqiyat';
          void fireAbsoluteNotification(cat, rule.dhikrText);
          return { ...rule, lastTriggeredAt: nowMs };
        }
        return rule;
      });

      if (changed) {
        setReminders(updated);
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
  }, [reminders, fireAbsoluteNotification]);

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
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    try {
      const res = await Notification.requestPermission();
      setPermissionState(res);
    } catch {
      // Ignore permission rejection
    }
  };

  const handleAddReminder = (rule: Omit<ReminderRule, 'id'>) => {
    const newRule: ReminderRule = {
      ...rule,
      id: `rem-${Date.now()}`,
      lastTriggeredAt: Date.now(),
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
  };

  const handleCycleLanguage = () => {
    const order: LanguageCode[] = ['ar', 'en', 'fr'];
    const next = order[(order.indexOf(settings.language) + 1) % order.length];
    handleUpdateSettings({ language: next });
  };

  const viewKey = selectedChapter ? `reader-${selectedChapter.id}` : activeScreen;
  const slideOffset = settings.language === 'ar' ? -28 : 28;

  return (
    <div className="min-h-screen flex flex-col pb-20 md:pb-12">
      <FloatingBanner
        alert={bannerAlert}
        t={t}
        popupStyle={settings.popupStyle}
        popupAnimation={settings.popupAnimation}
        onDismiss={() => setBannerAlert(null)}
        onTapTasbih={handleBannerTasbihTap}
      />

      <TopBar
        t={t}
        language={settings.language}
        onCycleLanguage={handleCycleLanguage}
        activeScreen={activeScreen}
        onSelectScreen={handleSelectScreen}
        onOpenSettings={() => setIsSettingsOpen((v) => !v)}
        isSettingsOpen={isSettingsOpen}
        favoritesCount={favoriteChapterIds.length + favoriteDhikrKeys.length}
        activeRemindersCount={reminders.filter((r) => r.enabled).length}
      />

      <QuickSettingsPanel
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        t={t}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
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
                allLogs={JSON.parse(localStorage.getItem('hisn_all_daily_logs_v1') || '{}')}
                todayLog={tasbihLog}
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
