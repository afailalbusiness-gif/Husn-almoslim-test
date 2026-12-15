import type { SunnahTimesConfig } from '../types/hisn';

export type SunnahCheckKey =
  | 'fajr'
  | 'dhuhrPre'
  | 'dhuhrPost'
  | 'maghrib'
  | 'isha'
  | 'duha'
  | 'witr'
  | 'asrWindow';

export type UniqueSunnahSlotId =
  | 'fajr_pre'
  | 'dhuhr_pre'
  | 'dhuhr_post'
  | 'maghrib_post'
  | 'isha_post'
  | 'duha'
  | 'witr'
  | 'asr_window';

export const SUNNAH_KEY_TO_UNIQUE_SLOT: Record<SunnahCheckKey, UniqueSunnahSlotId> = {
  fajr: 'fajr_pre',
  dhuhrPre: 'dhuhr_pre',
  dhuhrPost: 'dhuhr_post',
  maghrib: 'maghrib_post',
  isha: 'isha_post',
  duha: 'duha',
  witr: 'witr',
  asrWindow: 'asr_window',
};

const UNIQUE_SLOT_TO_SUNNAH_KEY: Record<UniqueSunnahSlotId, SunnahCheckKey> = {
  fajr_pre: 'fajr',
  dhuhr_pre: 'dhuhrPre',
  dhuhr_post: 'dhuhrPost',
  maghrib_post: 'maghrib',
  isha_post: 'isha',
  duha: 'duha',
  witr: 'witr',
  asr_window: 'asrWindow',
};

export interface DailySunnahRecord {
  fajr: boolean;
  dhuhrPre: boolean;
  dhuhrPost: boolean;
  maghrib: boolean;
  isha: boolean;
  duha: boolean;
  witr: boolean;
  asrWindow?: boolean;
}

export type SunnahHistoryMap = Record<string, DailySunnahRecord>;

export const SUNNAH_STORAGE_KEY = 'hisn_sunnah_rawatib_v1';
export const SUNNAH_UNIQUE_STORAGE_KEY = 'hisn_sunnah_unique_v2';

export const EMPTY_SUNNAH_RECORD: DailySunnahRecord = {
  fajr: false,
  dhuhrPre: false,
  dhuhrPost: false,
  maghrib: false,
  isha: false,
  duha: false,
  witr: false,
  asrWindow: false,
};

export function getLocalDateKey(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getSunnahUniqueId(dateKey: string, key: SunnahCheckKey): string {
  return `${dateKey}:${SUNNAH_KEY_TO_UNIQUE_SLOT[key]}`;
}

export function loadSunnahHistory(): SunnahHistoryMap {
  try {
    const clean: SunnahHistoryMap = {};

    // First load canonical per-prayer unique IDs (`YYYY-MM-DD:slot_id`)
    const uniqueRaw = localStorage.getItem(SUNNAH_UNIQUE_STORAGE_KEY);
    if (uniqueRaw) {
      const parsedUnique = JSON.parse(uniqueRaw) as Record<string, boolean>;
      if (parsedUnique && typeof parsedUnique === 'object') {
        for (const [compoundId, checked] of Object.entries(parsedUnique)) {
          if (!checked) continue;
          const sepIdx = compoundId.indexOf(':');
          if (sepIdx <= 0) continue;
          const dateKey = compoundId.slice(0, sepIdx);
          const slotId = compoundId.slice(sepIdx + 1) as UniqueSunnahSlotId;
          const mappedKey = UNIQUE_SLOT_TO_SUNNAH_KEY[slotId];
          if (!mappedKey) continue;
          if (!clean[dateKey]) {
            clean[dateKey] = { ...EMPTY_SUNNAH_RECORD };
          }
          clean[dateKey][mappedKey] = true;
        }
        return clean;
      }
    }

    // Legacy fallback migration (`hisn_sunnah_rawatib_v1`)
    const raw = localStorage.getItem(SUNNAH_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<DailySunnahRecord>>;
    if (!parsed || typeof parsed !== 'object') return {};
    for (const [dateKey, rec] of Object.entries(parsed)) {
      if (rec && typeof rec === 'object') {
        clean[dateKey] = {
          fajr: Boolean(rec.fajr),
          dhuhrPre: Boolean(rec.dhuhrPre),
          dhuhrPost: Boolean(rec.dhuhrPost),
          maghrib: Boolean(rec.maghrib),
          isha: Boolean(rec.isha),
          duha: Boolean(rec.duha),
          witr: Boolean(rec.witr),
          asrWindow: Boolean(rec.asrWindow),
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

export function saveSunnahHistory(history: SunnahHistoryMap): void {
  try {
    const uniqueMap: Record<string, boolean> = {};
    for (const [dateKey, rec] of Object.entries(history)) {
      if (!rec) continue;
      (Object.keys(SUNNAH_KEY_TO_UNIQUE_SLOT) as SunnahCheckKey[]).forEach((key) => {
        if (rec[key]) {
          uniqueMap[getSunnahUniqueId(dateKey, key)] = true;
        }
      });
    }
    localStorage.setItem(SUNNAH_UNIQUE_STORAGE_KEY, JSON.stringify(uniqueMap));
    localStorage.setItem(SUNNAH_STORAGE_KEY, JSON.stringify(history));
  } catch {
    // Ignore storage quota errors
  }
}

export function getRawatibRakats(record?: Partial<DailySunnahRecord> | null): number {
  if (!record) return 0;
  return (
    (record.fajr ? 2 : 0) +
    (record.dhuhrPre ? 4 : 0) +
    (record.dhuhrPost ? 2 : 0) +
    (record.maghrib ? 2 : 0) +
    (record.isha ? 2 : 0)
  );
}

export interface SunnahAlertsState {
  rawatib12: boolean;
  duha: boolean;
  witr: boolean;
  fridayHour: boolean;
  lastThirdNight: boolean;
}

export const SUNNAH_ALERTS_STORAGE_KEY = 'hisn_sunnah_alerts_v1';
const SUNNAH_ALERTS_ALL_ENABLED_MIGRATION_KEY = 'hisn_sunnah_all_enabled_v2';

export const DEFAULT_SUNNAH_ALERTS: SunnahAlertsState = {
  rawatib12: true,
  duha: true,
  witr: true,
  fridayHour: true,
  lastThirdNight: true,
};

export function loadSunnahAlertsConfig(): SunnahAlertsState {
  try {
    const raw = localStorage.getItem(SUNNAH_ALERTS_STORAGE_KEY);
    const migrated = localStorage.getItem(SUNNAH_ALERTS_ALL_ENABLED_MIGRATION_KEY) === '1';
    if (!raw) {
      if (!migrated) {
        localStorage.setItem(SUNNAH_ALERTS_ALL_ENABLED_MIGRATION_KEY, '1');
        saveSunnahAlertsConfig(DEFAULT_SUNNAH_ALERTS);
      }
      return DEFAULT_SUNNAH_ALERTS;
    }
    const parsed = JSON.parse(raw) as Partial<SunnahAlertsState> & { duhaAndWitr?: boolean };
    if (!migrated) {
      const activated: SunnahAlertsState = {
        rawatib12: true,
        duha: true,
        witr: true,
        fridayHour: true,
        lastThirdNight: true,
      };
      localStorage.setItem(SUNNAH_ALERTS_ALL_ENABLED_MIGRATION_KEY, '1');
      saveSunnahAlertsConfig(activated);
      return activated;
    }
    return {
      rawatib12: parsed.rawatib12 ?? DEFAULT_SUNNAH_ALERTS.rawatib12,
      duha: parsed.duha ?? parsed.duhaAndWitr ?? DEFAULT_SUNNAH_ALERTS.duha,
      witr: parsed.witr ?? parsed.duhaAndWitr ?? DEFAULT_SUNNAH_ALERTS.witr,
      fridayHour: parsed.fridayHour ?? DEFAULT_SUNNAH_ALERTS.fridayHour,
      lastThirdNight: parsed.lastThirdNight ?? DEFAULT_SUNNAH_ALERTS.lastThirdNight,
    };
  } catch {
    return DEFAULT_SUNNAH_ALERTS;
  }
}

export function saveSunnahAlertsConfig(config: SunnahAlertsState): void {
  try {
    localStorage.setItem(SUNNAH_ALERTS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}

export const SUNNAH_TIMES_STORAGE_KEY = 'hisn_sunnah_times_v1';

export const DEFAULT_SUNNAH_TIMES: SunnahTimesConfig = {
  rawatibMode: 'auto',
  rawatibTimes: {
    fajr: '05:15',
    dhuhrPre: '12:10',
    dhuhrPost: '12:45',
    maghrib: '18:20',
    isha: '19:45',
  },
  duha: { mode: 'auto', customTime: '08:30' },
  witr: { mode: 'auto', customTime: '22:00' },
  fridayHour: { mode: 'auto', customTime: '17:00' },
  lastThirdNight: { mode: 'auto', customTime: '03:00' },
};

function sanitizeHhmm(raw: unknown, fallback: string): string {
  return typeof raw === 'string' && /^\d{2}:\d{2}$/.test(raw) ? raw : fallback;
}

function sanitizeCardTime(
  raw: unknown,
  fallback: { mode: 'auto' | 'custom'; customTime: string }
): { mode: 'auto' | 'custom'; customTime: string } {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as { mode?: unknown; customTime?: unknown };
  return {
    mode: obj.mode === 'custom' ? 'custom' : 'auto',
    customTime: sanitizeHhmm(obj.customTime, fallback.customTime),
  };
}

export function loadSunnahTimesConfig(): SunnahTimesConfig {
  try {
    const raw = localStorage.getItem(SUNNAH_TIMES_STORAGE_KEY);
    if (!raw) return DEFAULT_SUNNAH_TIMES;
    const parsed = JSON.parse(raw) as Partial<SunnahTimesConfig>;
    const rt = parsed.rawatibTimes;
    return {
      rawatibMode: parsed.rawatibMode === 'custom' ? 'custom' : 'auto',
      rawatibTimes: {
        fajr: sanitizeHhmm(rt?.fajr, DEFAULT_SUNNAH_TIMES.rawatibTimes.fajr),
        dhuhrPre: sanitizeHhmm(rt?.dhuhrPre, DEFAULT_SUNNAH_TIMES.rawatibTimes.dhuhrPre),
        dhuhrPost: sanitizeHhmm(rt?.dhuhrPost, DEFAULT_SUNNAH_TIMES.rawatibTimes.dhuhrPost),
        maghrib: sanitizeHhmm(rt?.maghrib, DEFAULT_SUNNAH_TIMES.rawatibTimes.maghrib),
        isha: sanitizeHhmm(rt?.isha, DEFAULT_SUNNAH_TIMES.rawatibTimes.isha),
      },
      duha: sanitizeCardTime(parsed.duha, DEFAULT_SUNNAH_TIMES.duha),
      witr: sanitizeCardTime(parsed.witr, DEFAULT_SUNNAH_TIMES.witr),
      fridayHour: sanitizeCardTime(parsed.fridayHour, DEFAULT_SUNNAH_TIMES.fridayHour),
      lastThirdNight: sanitizeCardTime(parsed.lastThirdNight, DEFAULT_SUNNAH_TIMES.lastThirdNight),
    };
  } catch {
    return DEFAULT_SUNNAH_TIMES;
  }
}

export function saveSunnahTimesConfig(config: SunnahTimesConfig): void {
  try {
    localStorage.setItem(SUNNAH_TIMES_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors
  }
}
