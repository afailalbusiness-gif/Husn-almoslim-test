export type SunnahCheckKey =
  | 'fajr'
  | 'dhuhrPre'
  | 'dhuhrPost'
  | 'maghrib'
  | 'isha'
  | 'duha'
  | 'witr'
  | 'asrWindow';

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

export function loadSunnahHistory(): SunnahHistoryMap {
  try {
    const raw = localStorage.getItem(SUNNAH_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<DailySunnahRecord>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const clean: SunnahHistoryMap = {};
    for (const [dateKey, rec] of Object.entries(parsed)) {
      if (rec && typeof rec === 'object') {
        clean[dateKey] = {
          ...EMPTY_SUNNAH_RECORD,
          ...rec,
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
  duhaAndWitr: boolean;
  fridayHour: boolean;
  lastThirdNight: boolean;
}

export const SUNNAH_ALERTS_STORAGE_KEY = 'hisn_sunnah_alerts_v1';

export const DEFAULT_SUNNAH_ALERTS: SunnahAlertsState = {
  rawatib12: true,
  duhaAndWitr: true,
  fridayHour: true,
  lastThirdNight: false,
};

export function loadSunnahAlertsConfig(): SunnahAlertsState {
  try {
    const raw = localStorage.getItem(SUNNAH_ALERTS_STORAGE_KEY);
    if (!raw) return DEFAULT_SUNNAH_ALERTS;
    const parsed = JSON.parse(raw) as Partial<SunnahAlertsState>;
    return {
      rawatib12: parsed.rawatib12 ?? DEFAULT_SUNNAH_ALERTS.rawatib12,
      duhaAndWitr: parsed.duhaAndWitr ?? DEFAULT_SUNNAH_ALERTS.duhaAndWitr,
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

