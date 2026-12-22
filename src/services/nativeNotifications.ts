import { Capacitor } from '@capacitor/core';
import {
  LocalNotifications,
  type ActionPerformed,
  type LocalNotificationSchema,
} from '@capacitor/local-notifications';
import type {
  AbsoluteDhikrCategory,
  LanguageCode,
  PopupStyleOption,
  ReminderFrequency,
  ReminderRule,
  SunnahAlertsConfig,
  SunnahTimesConfig,
} from '../types/hisn';
import { pickAbsoluteDhikr, pickRandomTargetCount } from '../data/absoluteAdhkar';
import { getDhikrMeaning } from '../data/dhikrMeanings';
import { getUpcomingSunnahScheduleEvents } from '../utils/solarTime';
import { getUpcomingFastingEvents } from './fastingService';
import {
  loadDuhaSoundConfig,
  loadFridayHourSoundConfig,
  loadLastThirdSoundConfig,
  loadRawatibSoundConfig,
  loadWitrSoundConfig,
} from './alertAudio';
import type { FastingReminderConfig } from '../types/hisn';
import type { NativeThemePalette } from '../utils/themePalette';

export const NATIVE_POPUP_CHANNEL_ID = 'hisn_popup_channel';
export const NATIVE_ACTION_TYPE_ID = 'HISN_TASBIH_ACTIONS';
export const NATIVE_TASBIH_ACTION_ID = 'tasbih_plus_one';

const MAX_PRE_SCHEDULED_COUNT = 32;
const SCHEDULE_ID_OFFSET = 10000;
const SUNNAH_SCHEDULE_OFFSET = 20000;
const MAX_SUNNAH_PRE_SCHEDULED = 28;
const FASTING_SCHEDULE_OFFSET = 30000;
const MAX_FASTING_PRE_SCHEDULED = 14;

export interface NativeNotificationPayload {
  alertId: string;
  categoryLabel: string;
  dhikrText: string;
  meaning?: string;
  reference?: string;
  targetCount: number;
  currentCount: number;
  soundId?: string;
}

export function isNativePlatform(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export const isAndroidNative =
  typeof window !== 'undefined' && Boolean((window as any).HisnNative);

/**
 * Checks if running within Android native environment with HisnNative bridge
 */
export function hasHisnNativeBridge(): boolean {
  return (
    isAndroidNative ||
    (typeof window !== 'undefined' && Boolean((window as any).HisnNative))
  );
}

export interface NativeTasbihState {
  visible: boolean;
  count: number;
  target: number;
  presetId: string;
  dhikr: string;
}

/**
 * Checks whether Android system overlay permission ("Display over other apps") is granted.
 */
export function canDrawNativeOverlays(): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = (window as any).HisnNative;
  if (!bridge?.checkPermissionsStatus) return false;
  try {
    const parsed = JSON.parse(String(bridge.checkPermissionsStatus()));
    return Boolean(parsed?.overlay);
  } catch {
    return false;
  }
}

/**
 * Reads current floating tasbih state (visibility, count, target, presetId, dhikr) from Android SharedPreferences.
 */
export function getNativeTasbihState(): NativeTasbihState | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as any).HisnNative;
  if (!bridge?.getTasbihState) return null;
  try {
    const parsed = JSON.parse(String(bridge.getTasbihState()));
    return {
      visible: Boolean(parsed?.visible),
      count: Math.max(0, Math.floor(Number(parsed?.count) || 0)),
      target: Math.max(0, Math.floor(Number(parsed?.target ?? 33) || 0)),
      presetId: typeof parsed?.presetId === 'string' && parsed.presetId ? parsed.presetId : 'free',
      dhikr: typeof parsed?.dhikr === 'string' ? parsed.dhikr : '',
    };
  } catch {
    return null;
  }
}

/**
 * Pushes updated floating tasbih configuration/count from the in-app orb to Android native preferences & active overlay.
 */
export function syncNativeTasbihState(state: {
  count: number;
  target: number;
  presetId: string;
  dhikr: string;
  shapeStyle?: string;
}): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = (window as any).HisnNative;
  if (!bridge) return false;
  try {
    if (bridge.setTasbihStateWithShape && state.shapeStyle) {
      bridge.setTasbihStateWithShape(
        Math.max(0, Math.floor(Number(state.count) || 0)),
        Math.max(0, Math.floor(Number(state.target) || 0)),
        state.presetId || 'free',
        state.dhikr || '',
        state.shapeStyle
      );
      return true;
    }
    if (bridge.setTasbihState) {
      bridge.setTasbihState(
        Math.max(0, Math.floor(Number(state.count) || 0)),
        Math.max(0, Math.floor(Number(state.target) || 0)),
        state.presetId || 'free',
        state.dhikr || ''
      );
      if (bridge.setTasbihShape && state.shapeStyle) {
        bridge.setTasbihShape(state.shapeStyle);
      }
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Sets only the floating tasbih shape in Android native overlay and preferences.
 */
export function setNativeTasbihShape(shapeStyle: string): boolean {
  if (typeof window === 'undefined') return false;
  const bridge = (window as any).HisnNative;
  if (!bridge?.setTasbihShape) return false;
  try {
    bridge.setTasbihShape(shapeStyle);
    return true;
  } catch {
    return false;
  }
}

/**
 * Launches or toggles the floating independent tasbih orb over all Android applications
 * or prompts for "Display over other apps" system permission.
 */
export function launchNativeTasbih(): boolean {
  return toggleNativeTasbih();
}

/**
 * Toggles the floating tasbih orb on/off from the app, notifications, or quick settings
 * while preserving the user's tasbih count.
 */
export function toggleNativeTasbih(): boolean {
  if (typeof window !== 'undefined') {
    const bridge = (window as any).HisnNative;
    if (bridge?.toggleTasbih) {
      try {
        bridge.toggleTasbih();
        return true;
      } catch {
        return false;
      }
    }
    if (bridge?.launchTasbih) {
      try {
        bridge.launchTasbih();
        return true;
      } catch {
        return false;
      }
    }
  }
  return false;
}

/**
 * Hides/pauses the floating tasbih overlay while preserving the count in SharedPreferences.
 */
export function stopNativeTasbih(): boolean {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.stopTasbih) {
    try {
      (window as any).HisnNative.stopTasbih();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Shows the interactive popup capsule preview on screen
 */
export function showNativeCapsule(title = 'سُنة الظهر القبلية (4 ركعات)'): boolean {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.showCapsule) {
    try {
      (window as any).HisnNative.showCapsule(title);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Shows styled popup via Android HisnNative bridge matching MainActivity.showStyledPopup(template, title, body, target)
 */
export function showNativeStyledPopup(
  template: string,
  title: string,
  body: string,
  targetCount: number,
  language: LanguageCode = 'ar',
  soundId?: string
): boolean {
  if (typeof window !== 'undefined') {
    const bridge = (window as any).HisnNative;
    if (soundId && typeof bridge?.showStyledPopupWithSound === 'function') {
      try {
        bridge.showStyledPopupWithSound(
          template,
          title,
          body,
          Math.max(0, Math.round(targetCount)),
          language,
          soundId
        );
        return true;
      } catch {
        // Fallback below
      }
    }
    if (bridge?.showStyledPopup) {
      try {
        bridge.showStyledPopup(
          template,
          title,
          body,
          Math.max(0, Math.round(targetCount)),
          language
        );
        return true;
      } catch {
        return false;
      }
    }
  }
  return false;
}

/**
 * Sets popup style & language configuration on Android HisnNative bridge if supported
 */
export function setNativePopupConfig(
  template: string,
  animation: string,
  language: LanguageCode = 'ar',
  colorTheme = 'theme',
  iconStyle = 'bell'
): boolean {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.setPopupConfig) {
    const bridge = (window as any).HisnNative;
    try {
      bridge.setPopupConfig(template, animation, language, colorTheme, iconStyle);
      return true;
    } catch {
      try {
        bridge.setPopupConfig(template, animation, language);
        return true;
      } catch {
        return false;
      }
    }
  }
  return false;
}

/**
 * Optionally forwards popup vertical placement (top/center/bottom) to native overlay bridge
 */
export function setNativePopupPosition(position: 'top' | 'center' | 'bottom'): boolean {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.setPopupPosition) {
    try {
      (window as any).HisnNative.setPopupPosition(position);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Pushes the active theme & custom accent color palette to Android native floating overlays
 */
export function setNativeThemeConfig(palette: NativeThemePalette): boolean {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.setThemeConfig) {
    try {
      (window as any).HisnNative.setThemeConfig(JSON.stringify(palette));
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Opens Android app settings (useful for enabling overlay permission on MIUI/Xiaomi/Huawei)
 */
export function openNativeAppSettings(): boolean {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.openAppSettings) {
    try {
      (window as any).HisnNative.openAppSettings();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Opens Android System notification settings for the "Displaying over other apps" banner.
 */
export function openNativeOverlayNoticeSettings(): boolean {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.openOverlayNoticeSettings) {
    try {
      (window as any).HisnNative.openOverlayNoticeSettings();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Opens a URL in the user's default external browser (e.g. Chrome) from Android Native bridge
 */
export function openExternalBrowser(url: string): boolean {
  if (typeof window !== 'undefined') {
    const bridge = (window as any).HisnNative;
    if (bridge && typeof bridge.openExternalUrl === 'function') {
      try {
        bridge.openExternalUrl(url);
        return true;
      } catch {
        // Fall back to window.open
      }
    }
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
      return true;
    } catch {
      return false;
    }
  }
  return false;
}


/**
 * Atomically reads and resets pending background/overlay tasbih counts from Android SharedPreferences
 */
export function consumeNativePendingTasbih(): number {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.consumePendingTasbih) {
    try {
      const count = Number((window as any).HisnNative.consumePendingTasbih());
      return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
    } catch {
      return 0;
    }
  }
  return 0;
}

/**
 * Atomically reads and resets pending completed tasbih rounds from Android SharedPreferences
 */
export function consumeNativePendingCompletedSessions(): number {
  if (
    typeof window !== 'undefined' &&
    typeof (window as any).HisnNative?.consumePendingCompletedSessions === 'function'
  ) {
    try {
      const count = Number((window as any).HisnNative.consumePendingCompletedSessions());
      return Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
    } catch {
      return 0;
    }
  }
  return 0;
}

/**
 * Requests Android SCHEDULE_EXACT_ALARM permission in system settings
 */
export function requestNativeExactAlarm(): boolean {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.requestExactAlarm) {
    try {
      (window as any).HisnNative.requestExactAlarm();
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Schedules an exact Android AlarmManager capsule notification at target millisecond timestamp (int id)
 */
export function scheduleExactCapsuleBridge(id: number, targetTimestamp: number, title: string): boolean {
  if (typeof window !== 'undefined' && (window as any).HisnNative?.scheduleExactCapsule) {
    try {
      (window as any).HisnNative.scheduleExactCapsule(
        Math.floor(id),
        Math.floor(targetTimestamp),
        title
      );
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

/**
 * Schedules a styled exact Android AlarmManager popup matching MainActivity.scheduleExactPopup(int id, long triggerAtMillis, String template, String title, String body, int target)
 */
export function scheduleExactPopupBridge(
  id: number,
  targetTimestamp: number,
  template: string,
  title: string,
  body: string,
  targetCount: number,
  language: LanguageCode = 'ar',
  soundId?: string
): boolean {
  if (typeof window !== 'undefined') {
    const bridge = (window as any).HisnNative;
    if (soundId && typeof bridge?.scheduleExactPopupWithSound === 'function') {
      try {
        bridge.scheduleExactPopupWithSound(
          Math.floor(id),
          Math.floor(targetTimestamp),
          template,
          title,
          body,
          Math.max(0, Math.round(targetCount)),
          language,
          soundId
        );
        return true;
      } catch {
        // Fallback below
      }
    }
    if (bridge?.scheduleExactPopup) {
      try {
        bridge.scheduleExactPopup(
          Math.floor(id),
          Math.floor(targetTimestamp),
          template,
          title,
          body,
          Math.max(0, Math.round(targetCount)),
          language
        );
        return true;
      } catch {
        return false;
      }
    }
  }
  return scheduleExactCapsuleBridge(id, targetTimestamp, title);
}

export async function requestNativeNotificationPermission(): Promise<NotificationPermission> {
  if (!isNativePlatform()) {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.requestPermission();
    }
    return 'denied';
  }

  try {
    const status = await LocalNotifications.requestPermissions();
    if (status.display === 'granted') return 'granted';
    if (status.display === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'default';
  }
}

export async function checkNativeNotificationPermission(): Promise<NotificationPermission> {
  if (!isNativePlatform()) {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'denied';
  }

  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') return 'granted';
    if (status.display === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'default';
  }
}

export async function registerNativeTasbihAction(tapTitle = 'سبّح الآن'): Promise<void> {
  if (!isNativePlatform() || hasHisnNativeBridge()) return;
  try {
    await LocalNotifications.registerActionTypes({
      types: [
        {
          id: NATIVE_ACTION_TYPE_ID,
          actions: [
            {
              id: NATIVE_TASBIH_ACTION_ID,
              title: tapTitle,
              foreground: false,
            },
          ],
        },
      ],
    });
  } catch {
    // Ignore if platform rejects action registration
  }
}

export async function initNativeNotifications(
  tapTitle = 'سبّح الآن'
): Promise<NotificationPermission> {
  if (!isNativePlatform()) {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  }

  let perm: NotificationPermission = 'default';
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') {
      perm = 'granted';
    } else {
      const requested = await LocalNotifications.requestPermissions();
      perm =
        requested.display === 'granted'
          ? 'granted'
          : requested.display === 'denied'
            ? 'denied'
            : 'default';
    }
  } catch {
    // Continue creating channel & action types
  }

  if (hasHisnNativeBridge()) {
    await cancelAllScheduledNativeReminders();
    return perm;
  }

  try {
    await LocalNotifications.createChannel({
      id: NATIVE_POPUP_CHANNEL_ID,
      name: 'تنبيهات ذَكِّرني والسنن العائمة',
      description: 'إشعارات الأذكار والسنن الرواتب وأوقات الإجابة أعلى الشاشة',
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true,
      lightColor: '#10b981',
    });
  } catch {
    // Channel may not be supported on iOS/web
  }

  await registerNativeTasbihAction(tapTitle);

  return perm;
}

function getFrequencyIntervalMs(freq: ReminderFrequency): number {
  if (freq === 'smart-random') {
    return (25 + Math.floor(Math.random() * 61)) * 60 * 1000;
  }
  if (freq === '10m') return 10 * 60 * 1000;
  if (freq === '15m') return 15 * 60 * 1000;
  if (freq === '30m') return 30 * 60 * 1000;
  if (freq === '1h') return 60 * 60 * 1000;
  if (freq === '3h') return 3 * 60 * 60 * 1000;
  if (freq === '5h') return 5 * 60 * 60 * 1000;
  return 24 * 60 * 60 * 1000;
}

function getInitialFireTimestamp(rule: ReminderRule, nowMs: number): number {
  if (rule.frequency === 'daily') {
    const [hhRaw, mmRaw] = (rule.dailyTime || '09:00').split(':');
    const hh = Number(hhRaw) || 9;
    const mm = Number(mmRaw) || 0;
    const candidate = new Date(nowMs);
    candidate.setHours(hh, mm, 0, 0);
    if (candidate.getTime() <= nowMs + 5000) {
      candidate.setDate(candidate.getDate() + 1);
    }
    return candidate.getTime();
  }
  return nowMs + getFrequencyIntervalMs(rule.frequency);
}

export function cancelNativeExactAlarmRanges(): void {
  if (typeof window === 'undefined') return;
  const bridge = (window as any).HisnNative;
  if (typeof bridge?.cancelExactAlarmRange === 'function') {
    try {
      bridge.cancelExactAlarmRange(SCHEDULE_ID_OFFSET, MAX_PRE_SCHEDULED_COUNT);
      bridge.cancelExactAlarmRange(SUNNAH_SCHEDULE_OFFSET, MAX_SUNNAH_PRE_SCHEDULED);
      bridge.cancelExactAlarmRange(FASTING_SCHEDULE_OFFSET, MAX_FASTING_PRE_SCHEDULED);
    } catch {
      // Ignore AlarmManager cancel errors
    }
  }
}

export async function cancelAllScheduledNativeReminders(): Promise<void> {
  cancelNativeExactAlarmRanges();
  if (!isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    if (pending.notifications && pending.notifications.length > 0) {
      await LocalNotifications.cancel({ notifications: pending.notifications });
    }
  } catch {
    try {
      await LocalNotifications.cancelAll();
    } catch {
      // Ignore
    }
  }
}

export async function scheduleNativeReminders(
  reminders: ReminderRule[],
  categoryLabels: Record<AbsoluteDhikrCategory, string>,
  targetLabel: string,
  timesLabel: string,
  language: LanguageCode = 'ar',
  sunnahAlerts?: SunnahAlertsConfig,
  coords?: { lat: number; lng: number } | null,
  fastingConfig?: FastingReminderConfig,
  popupStyle: PopupStyleOption = 'glass-card',
  sunnahTimes?: SunnahTimesConfig,
  defaultPopupTarget = 0
): Promise<void> {
  const isCapacitor = isNativePlatform();
  const isBridge = hasHisnNativeBridge();
  if (!isCapacitor && !isBridge) return;

  await cancelAllScheduledNativeReminders();

  type ScheduledCandidate = {
    notifId: number;
    fireAtMs: number;
    titleText: string;
    bodyText: string;
    nativeBodyText: string;
    largeBody: string;
    categoryLabel: string;
    targetCount: number;
    soundId?: string;
    withActions: boolean;
    extra: NativeNotificationPayload;
  };

  const candidates: ScheduledCandidate[] = [];
  const activeRules = reminders.filter((r) => r.enabled);
  const now = new Date();
  const nowMs = now.getTime();

  if (activeRules.length > 0) {
    const cursors = activeRules.map((rule) => ({
      rule,
      nextAt: getInitialFireTimestamp(rule, nowMs),
      intervalMs: getFrequencyIntervalMs(rule.frequency),
    }));

    for (let i = 0; i < MAX_PRE_SCHEDULED_COUNT; i++) {
      cursors.sort((a, b) => a.nextAt - b.nextAt);
      const chosenCursor = cursors[0];
      const fireAtMs = chosenCursor.nextAt;
      chosenCursor.nextAt +=
        chosenCursor.rule.frequency === 'smart-random'
          ? getFrequencyIntervalMs('smart-random')
          : chosenCursor.intervalMs;

      const category: AbsoluteDhikrCategory = chosenCursor.rule.category || 'baqiyat';
      const picked = pickAbsoluteDhikr(category, chosenCursor.rule.dhikrText, language);
      const targetCount =
        chosenCursor.rule.targetCount && chosenCursor.rule.targetCount > 0
          ? chosenCursor.rule.targetCount
          : defaultPopupTarget > 0
          ? defaultPopupTarget
          : pickRandomTargetCount();
      const categoryLabel = categoryLabels[picked.category] || categoryLabels.baqiyat;
      const notifId = SCHEDULE_ID_OFFSET + i;
      const alertId = `native-${notifId}-${fireAtMs}`;
      const titleText = `${categoryLabel} · ${targetLabel}: ${targetCount} ${timesLabel}`;
      const nativeBodyText = picked.meaning ? `${picked.text}\n${picked.meaning}` : picked.text;
      const bodyText = nativeBodyText;

      candidates.push({
        notifId,
        fireAtMs,
        titleText,
        bodyText,
        nativeBodyText,
        largeBody: picked.reference ? `${bodyText}\n(${picked.reference})` : bodyText,
        categoryLabel,
        targetCount,
        withActions: true,
        extra: {
          alertId,
          categoryLabel,
          dhikrText: picked.text,
          meaning: picked.meaning,
          reference: picked.reference,
          targetCount,
          currentCount: 0,
        },
      });
    }
  }

  if (sunnahAlerts) {
    const sunnahEvents = getUpcomingSunnahScheduleEvents(
      now,
      coords,
      sunnahAlerts,
      language,
      3,
      sunnahTimes
    ).slice(0, MAX_SUNNAH_PRE_SCHEDULED);

    const lastThirdSound = loadLastThirdSoundConfig().soundId;
    const fridaySound = loadFridayHourSoundConfig().soundId;
    const witrSound = loadWitrSoundConfig().soundId;
    const duhaSound = loadDuhaSoundConfig().soundId;
    const rawatibSound = loadRawatibSoundConfig().soundId;

    sunnahEvents.forEach((ev, idx) => {
      const notifId = SUNNAH_SCHEDULE_OFFSET + idx;
      const meaning = getDhikrMeaning(ev.dhikrArabic, language) ?? undefined;
      const alertId = `sunnah-${ev.idKey}`;
      const dedicatedSoundId =
        ev.category === 'last-third'
          ? lastThirdSound
          : ev.category === 'friday-hour'
          ? fridaySound
          : ev.category === 'witr'
          ? witrSound
          : ev.category === 'duha'
          ? duhaSound
          : ev.category.startsWith('rawatib-')
          ? rawatibSound
          : 'rawatib-1';

      candidates.push({
        notifId,
        fireAtMs: ev.at.getTime(),
        titleText: ev.title,
        bodyText: ev.body,
        nativeBodyText: ev.dhikrArabic,
        largeBody: `${ev.body}\n\n${ev.dhikrArabic}${meaning ? `\n${meaning}` : ''}`,
        categoryLabel: ev.title,
        targetCount: 3,
        soundId: dedicatedSoundId,
        withActions: true,
        extra: {
          alertId,
          categoryLabel: ev.title,
          dhikrText: ev.dhikrArabic,
          meaning,
          reference: ev.body,
          targetCount: 3,
          currentCount: 0,
          soundId: dedicatedSoundId,
        },
      });
    });
  }

  if (fastingConfig?.enabled) {
    const fastingEvents = getUpcomingFastingEvents(
      now,
      fastingConfig,
      language,
      14
    ).slice(0, MAX_FASTING_PRE_SCHEDULED);
    const fastingSoundId = fastingConfig.soundId || 'special';

    fastingEvents.forEach((ev, idx) => {
      const notifId = FASTING_SCHEDULE_OFFSET + idx;
      const alertId = `fasting-${ev.idKey}`;

      candidates.push({
        notifId,
        fireAtMs: ev.at.getTime(),
        titleText: ev.title,
        bodyText: ev.body,
        nativeBodyText: ev.dhikrArabic,
        largeBody: `${ev.body}\n\n${ev.dhikrArabic}`,
        categoryLabel: ev.title,
        targetCount: 1,
        soundId: fastingSoundId,
        withActions: false,
        extra: {
          alertId,
          categoryLabel: ev.title,
          dhikrText: ev.dhikrArabic,
          reference: ev.body,
          targetCount: 1,
          currentCount: 0,
          soundId: fastingSoundId,
        },
      });
    });
  }

  // Sort chronologically and guarantee minimum 90-second spacing so alarms never fire simultaneously
  const MIN_ALARM_GAP_MS = 90_000;
  candidates.sort((a, b) => a.fireAtMs - b.fireAtMs);
  let lastScheduledAt = 0;
  const notifications: LocalNotificationSchema[] = [];

  for (const item of candidates) {
    if (lastScheduledAt > 0 && item.fireAtMs - lastScheduledAt < MIN_ALARM_GAP_MS) {
      item.fireAtMs = lastScheduledAt + MIN_ALARM_GAP_MS;
    }
    lastScheduledAt = item.fireAtMs;

    scheduleExactPopupBridge(
      item.notifId,
      item.fireAtMs,
      popupStyle,
      item.categoryLabel,
      item.nativeBodyText,
      item.targetCount,
      language,
      item.soundId
    );

    notifications.push({
      id: item.notifId,
      title: item.titleText,
      body: item.bodyText,
      largeBody: item.largeBody,
      channelId: NATIVE_POPUP_CHANNEL_ID,
      actionTypeId: item.withActions ? NATIVE_ACTION_TYPE_ID : undefined,
      foreground: true,
      autoCancel: true,
      schedule: {
        at: new Date(item.fireAtMs),
        allowWhileIdle: true,
      },
      extra: item.extra,
    });
  }

  if (!isCapacitor || isBridge || notifications.length === 0) return;

  try {
    await LocalNotifications.schedule({ notifications });
  } catch {
    try {
      await LocalNotifications.schedule({
        notifications: notifications.map((n) => ({
          ...n,
          isExactNotification: false,
        })),
      });
    } catch {
      // Ignore scheduling errors gracefully
    }
  }
}

export async function fireImmediateNativePopup(
  payload: NativeNotificationPayload,
  title: string
): Promise<boolean> {
  if (!isNativePlatform() || hasHisnNativeBridge()) return false;

  const immediateId = Math.floor(1000 + (Date.now() % 8000));
  const bodyText = payload.meaning
    ? `${payload.dhikrText}\n${payload.meaning}`
    : payload.dhikrText;
  const notification: LocalNotificationSchema = {
    id: immediateId,
    title,
    body: bodyText,
    largeBody: payload.reference
      ? `${bodyText}\n(${payload.reference})`
      : bodyText,
    channelId: NATIVE_POPUP_CHANNEL_ID,
    actionTypeId: NATIVE_ACTION_TYPE_ID,
    foreground: true,
    autoCancel: true,
    schedule: {
      at: new Date(Date.now() + 180),
      allowWhileIdle: true,
    },
    extra: payload,
  };

  try {
    await LocalNotifications.schedule({ notifications: [notification] });
    return true;
  } catch {
    try {
      await LocalNotifications.schedule({
        notifications: [{ ...notification, isExactNotification: false }],
      });
      return true;
    } catch {
      return false;
    }
  }
}

export async function updateNativeTasbihProgress(
  notificationId: number,
  payload: NativeNotificationPayload,
  nextCount: number,
  isCompleted: boolean,
  completedMessage: string,
  targetLabel: string,
  timesLabel: string
): Promise<void> {
  if (!isNativePlatform() || hasHisnNativeBridge()) return;

  try {
    await LocalNotifications.cancel({ notifications: [{ id: notificationId }] });
  } catch {
    // Ignore
  }

  const updatedPayload: NativeNotificationPayload = {
    ...payload,
    currentCount: nextCount,
  };

  const bodyText = payload.meaning
    ? `${payload.dhikrText}\n${payload.meaning}`
    : payload.dhikrText;

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: notificationId,
          title: isCompleted
            ? `${completedMessage} (${nextCount} / ${payload.targetCount})`
            : `${payload.categoryLabel} · ${nextCount} / ${payload.targetCount}`,
          body: bodyText,
          largeBody: `${bodyText}\n(${targetLabel}: ${nextCount} / ${payload.targetCount} ${timesLabel})`,
          channelId: NATIVE_POPUP_CHANNEL_ID,
          actionTypeId: isCompleted ? undefined : NATIVE_ACTION_TYPE_ID,
          foreground: true,
          autoCancel: true,
          schedule: {
            at: new Date(Date.now() + 80),
            allowWhileIdle: true,
          },
          extra: updatedPayload,
        },
      ],
    });
  } catch {
    try {
      await LocalNotifications.schedule({
        notifications: [
          {
            id: notificationId,
            title: isCompleted
              ? `${completedMessage} (${nextCount} / ${payload.targetCount})`
              : `${payload.categoryLabel} · ${nextCount} / ${payload.targetCount}`,
            body: bodyText,
            channelId: NATIVE_POPUP_CHANNEL_ID,
            actionTypeId: isCompleted ? undefined : NATIVE_ACTION_TYPE_ID,
            foreground: true,
            autoCancel: true,
            isExactNotification: false,
            schedule: {
              at: new Date(Date.now() + 80),
              allowWhileIdle: true,
            },
            extra: updatedPayload,
          },
        ],
      });
    } catch {
      // Ignore
    }
  }
}

export function attachNativeActionListener(callbacks: {
  onTasbihAction: (payload: NativeNotificationPayload, notificationId: number) => void;
  onNotificationTap: (payload: NativeNotificationPayload) => void;
  onNotificationReceived?: (payload: NativeNotificationPayload) => void;
}): () => void {
  if (!isNativePlatform()) {
    return () => {};
  }

  let removed = false;
  let actionHandleRef: { remove: () => Promise<void> } | null = null;
  let receivedHandleRef: { remove: () => Promise<void> } | null = null;

  const extractPayload = (notification?: LocalNotificationSchema): NativeNotificationPayload => {
    const rawExtra = (notification?.extra || {}) as Partial<NativeNotificationPayload>;
    return {
      alertId: rawExtra.alertId || String(notification?.id || Date.now()),
      categoryLabel: rawExtra.categoryLabel || notification?.title || 'ذَكِّرني',
      dhikrText: rawExtra.dhikrText || notification?.body || '',
      meaning: rawExtra.meaning,
      reference: rawExtra.reference,
      targetCount: Number(rawExtra.targetCount) || 10,
      currentCount: Number(rawExtra.currentCount) || 0,
      soundId: typeof rawExtra.soundId === 'string' ? rawExtra.soundId : undefined,
    };
  };

  LocalNotifications.addListener(
    'localNotificationActionPerformed',
    (event: ActionPerformed) => {
      const payload = extractPayload(event.notification);
      if (event.actionId === NATIVE_TASBIH_ACTION_ID) {
        callbacks.onTasbihAction(payload, event.notification.id);
      } else {
        callbacks.onNotificationTap(payload);
      }
    }
  )
    .then((handle) => {
      if (removed) {
        void handle.remove();
      } else {
        actionHandleRef = handle;
      }
    })
    .catch(() => {
      // Ignore listener setup failure on unsupported runtimes
    });

  if (callbacks.onNotificationReceived) {
    LocalNotifications.addListener(
      'localNotificationReceived',
      (notification: LocalNotificationSchema) => {
        callbacks.onNotificationReceived?.(extractPayload(notification));
      }
    )
      .then((handle) => {
        if (removed) {
          void handle.remove();
        } else {
          receivedHandleRef = handle;
        }
      })
      .catch(() => {
        // Ignore
      });
  }

  return () => {
    removed = true;
    if (actionHandleRef) void actionHandleRef.remove();
    if (receivedHandleRef) void receivedHandleRef.remove();
  };
}
