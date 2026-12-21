import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  Madhab,
  PrayerTimes,
} from 'adhan';
import type { LocationSelection, PrayerCalculationMethodId, PrayerTimeAdjustments } from '../types/hisn';
import { COUNTRIES, findCountryByCode, type WorldCountry } from '../data/worldCountries';
import { findCitiesByCountry, findNearestCity, type MajorCity } from '../data/majorCities';

export interface GeoCoords {
  lat: number;
  lng: number;
  tz?: string;
  countryCode?: string;
  calculationMethod?: PrayerCalculationMethodId;
  adjustments?: PrayerTimeAdjustments;
}

export interface ResolvedDayPrayerTimes {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  sunset: Date;
  maghrib: Date;
  isha: Date;
  source: 'aladhan' | 'adhan-offline';
  tz: string;
  methodId: PrayerCalculationMethodId;
}

const DEFAULT_LAT = 24.7136;
const DEFAULT_LNG = 46.6753;
const DEFAULT_TZ = 'Asia/Riyadh';
const DEFAULT_METHOD: PrayerCalculationMethodId = 'umm_al_qura';
const CACHE_STORAGE_KEY = 'hisn_prayer_cache_v4';

// Official AlAdhan API calculation method codes
export const ALADHAN_METHOD_IDS: Record<PrayerCalculationMethodId, number> = {
  karachi: 1,
  isna: 2,
  mwl: 3,
  umm_al_qura: 4,
  egyptian: 5,
  tehran: 7,
  kuwait: 9,
  qatar: 10,
  singapore: 11,
  france: 12,
  turkey: 13,
  russia: 14,
  dubai: 16,
  tunisia: 18,
  algeria: 19,
  morocco: 21,
  portugal: 22,
  jordan: 23,
};

export function resolveValidTz(tz?: string): string | undefined {
  if (!tz) return undefined;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return undefined;
  }
}

/**
 * Calculates exact timezone offset in minutes for a given Date and IANA timezone
 * using the platform's updated IANA tzdata via Intl.DateTimeFormat.
 */
export function getTzOffsetMinutes(date: Date, tz?: string): number {
  const validTz = resolveValidTz(tz);
  if (!validTz) return -date.getTimezoneOffset();
  try {
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: validTz,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
      hour12: false,
    });
    const parts = dtf.formatToParts(date);
    const y = Number(parts.find((p) => p.type === 'year')?.value ?? date.getUTCFullYear());
    const m = Number(parts.find((p) => p.type === 'month')?.value ?? date.getUTCMonth() + 1);
    const d = Number(parts.find((p) => p.type === 'day')?.value ?? date.getUTCDate());
    const rawH = Number(parts.find((p) => p.type === 'hour')?.value ?? date.getUTCHours());
    const h = rawH === 24 ? 0 : rawH;
    const min = Number(parts.find((p) => p.type === 'minute')?.value ?? date.getUTCMinutes());
    const sec = Number(parts.find((p) => p.type === 'second')?.value ?? date.getUTCSeconds());
    const asUtc = Date.UTC(y, m - 1, d, h, min, sec);
    return Math.round((asUtc - date.getTime()) / 60000);
  } catch {
    return -date.getTimezoneOffset();
  }
}

export function formatHmInTz(d: Date, tz?: string): string {
  const validTz = resolveValidTz(tz);
  if (!validTz) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: validTz,
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(d);
    const hh = parts.find((p) => p.type === 'hour')?.value ?? '00';
    const mm = parts.find((p) => p.type === 'minute')?.value ?? '00';
    return `${hh === '24' ? '00' : hh}:${mm}`;
  } catch {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}

export function resolveCountryMethodId(
  countryCode?: string,
  explicitMethod?: PrayerCalculationMethodId
): PrayerCalculationMethodId {
  if (explicitMethod) return explicitMethod;
  const matched = countryCode ? findCountryByCode(countryCode) : undefined;
  if (matched?.calculationMethod) return matched.calculationMethod;

  const code = countryCode?.toUpperCase();
  if (!code) return DEFAULT_METHOD;
  if (code === 'SA' || code === 'YE' || code === 'BH' || code === 'OM') return 'umm_al_qura';
  if (code === 'AE') return 'dubai';
  if (code === 'KW') return 'kuwait';
  if (code === 'QA') return 'qatar';
  if (code === 'MA') return 'morocco';
  if (code === 'DZ') return 'algeria';
  if (code === 'TN') return 'tunisia';
  if (code === 'JO' || code === 'PS') return 'jordan';
  if (code === 'TR' || code === 'AZ') return 'turkey';
  if (code === 'FR') return 'france';
  if (code === 'PT') return 'portugal';
  if (code === 'RU') return 'russia';
  if (code === 'ID' || code === 'MY' || code === 'SG' || code === 'BN') return 'singapore';
  if (code === 'PK' || code === 'IN' || code === 'BD' || code === 'AF') return 'karachi';
  if (code === 'US' || code === 'CA' || code === 'MX') return 'isna';
  if (code === 'IR') return 'tehran';
  if (
    code === 'EG' ||
    code === 'SD' ||
    code === 'LY' ||
    code === 'LB' ||
    code === 'SY' ||
    code === 'IQ' ||
    code === 'SO' ||
    code === 'DJ' ||
    code === 'KM' ||
    code === 'NG'
  ) {
    return 'egyptian';
  }
  return 'mwl';
}

export function resolveEffectiveGeo(coords?: GeoCoords | null): {
  lat: number;
  lng: number;
  tz: string;
  countryCode?: string;
  methodId: PrayerCalculationMethodId;
  adjustments?: PrayerTimeAdjustments;
} {
  const matched = coords?.countryCode ? findCountryByCode(coords.countryCode) : undefined;
  const lat = coords?.lat ?? matched?.lat ?? DEFAULT_LAT;
  const lng = coords?.lng ?? matched?.lng ?? DEFAULT_LNG;
  const tz =
    resolveValidTz(coords?.tz) ??
    resolveValidTz(matched?.tz) ??
    (typeof Intl !== 'undefined'
      ? resolveValidTz(Intl.DateTimeFormat().resolvedOptions().timeZone)
      : undefined) ??
    DEFAULT_TZ;
  const methodId = resolveCountryMethodId(coords?.countryCode, coords?.calculationMethod);

  return {
    lat,
    lng,
    tz,
    countryCode: coords?.countryCode ?? matched?.code,
    methodId,
    adjustments: coords?.adjustments,
  };
}

export function resolveAdhanCalculationParams(
  methodId: PrayerCalculationMethodId
): CalculationParameters {
  switch (methodId) {
    case 'umm_al_qura':
      return CalculationMethod.UmmAlQura();
    case 'dubai':
      return CalculationMethod.Dubai();
    case 'kuwait':
      return CalculationMethod.Kuwait();
    case 'qatar':
      return CalculationMethod.Qatar();
    case 'egyptian':
      return CalculationMethod.Egyptian();
    case 'turkey':
      return CalculationMethod.Turkey();
    case 'singapore':
      return CalculationMethod.Singapore();
    case 'karachi': {
      const p = CalculationMethod.Karachi();
      p.madhab = Madhab.Hanafi;
      return p;
    }
    case 'isna':
      return CalculationMethod.NorthAmerica();
    case 'tehran':
      return CalculationMethod.Tehran();
    case 'morocco': {
      // Ministry of Habous & Islamic Affairs (Morocco): Fajr 19°, Isha 17°, +5 min Dhuhr/Maghrib
      const p = new CalculationParameters('Other', 19, 17);
      p.methodAdjustments = { fajr: 0, sunrise: 0, dhuhr: 5, asr: 0, maghrib: 5, isha: 0 };
      return p;
    }
    case 'algeria': {
      return new CalculationParameters('Other', 18, 17);
    }
    case 'tunisia': {
      return new CalculationParameters('Other', 18, 18);
    }
    case 'jordan': {
      const p = new CalculationParameters('Other', 18, 18);
      p.methodAdjustments = { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 5, isha: 0 };
      return p;
    }
    case 'france': {
      return new CalculationParameters('Other', 12, 12);
    }
    case 'russia': {
      return new CalculationParameters('Other', 16, 15);
    }
    case 'portugal': {
      const p = new CalculationParameters('Other', 18, 17);
      p.methodAdjustments = { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 3, isha: 0 };
      return p;
    }
    case 'mwl':
    default:
      return CalculationMethod.MuslimWorldLeague();
  }
}

export function getCalendarYmdInTz(
  date: Date,
  tz?: string
): { year: number; month: number; day: number } {
  const offsetMin = getTzOffsetMinutes(date, tz);
  const wall = new Date(date.getTime() + offsetMin * 60000);
  return {
    year: wall.getUTCFullYear(),
    month: wall.getUTCMonth() + 1,
    day: wall.getUTCDate(),
  };
}

/**
 * Converts a wall-clock date & time in the selected country's IANA timezone
 * into a precise UTC epoch Date, independent of the user's device timezone.
 */
export function zonedWallTimeToDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  tz: string
): Date {
  let utcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  try {
    const validTz = resolveValidTz(tz);
    if (validTz) {
      const dtf = new Intl.DateTimeFormat('en-CA', {
        timeZone: validTz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      });
      for (let i = 0; i < 2; i++) {
        const parts = dtf.formatToParts(new Date(utcMs));
        const y2 = Number(parts.find((p) => p.type === 'year')?.value ?? year);
        const m2 = Number(parts.find((p) => p.type === 'month')?.value ?? month);
        const d2 = Number(parts.find((p) => p.type === 'day')?.value ?? day);
        const h2Raw = Number(parts.find((p) => p.type === 'hour')?.value ?? hour);
        const min2 = Number(parts.find((p) => p.type === 'minute')?.value ?? minute);
        const s2 = Number(parts.find((p) => p.type === 'second')?.value ?? 0);
        const h2 = h2Raw === 24 ? 0 : h2Raw;
        const desired = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
        const observed = Date.UTC(y2, m2 - 1, d2, h2, min2, s2, 0);
        const diff = desired - observed;
        if (diff === 0) break;
        utcMs += diff;
      }
    }
  } catch {
    // Fallback to UTC estimate
  }
  return new Date(utcMs);
}

interface StoredPrayerTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Sunset?: string;
  Maghrib: string;
  Isha: string;
}

const memoryCache = new Map<string, StoredPrayerTimings>();
const inFlightRequests = new Map<string, Promise<StoredPrayerTimings | null>>();
const listeners = new Set<() => void>();
let localCacheLoaded = false;

function ensureLocalCacheLoaded(): void {
  if (localCacheLoaded || typeof window === 'undefined') return;
  localCacheLoaded = true;
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, StoredPrayerTimings>;
    for (const [k, v] of Object.entries(parsed)) {
      if (v && v.Fajr && v.Sunrise && v.Dhuhr && v.Asr && v.Maghrib && v.Isha) {
        memoryCache.set(k, v);
      }
    }
  } catch {
    // Ignore cache parse error
  }
}

function persistMemoryCache(): void {
  if (typeof window === 'undefined') return;
  try {
    const entries = Array.from(memoryCache.entries()).slice(-24);
    const obj: Record<string, StoredPrayerTimings> = {};
    for (const [k, v] of entries) {
      obj[k] = v;
    }
    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // Ignore storage quota error
  }
}

function shiftCalendarYmd(
  ymd: { year: number; month: number; day: number },
  dayOffset: number
): { year: number; month: number; day: number } {
  const utc = new Date(Date.UTC(ymd.year, ymd.month - 1, ymd.day + dayOffset));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

function buildCacheKey(
  ymd: { year: number; month: number; day: number },
  lat: number,
  lng: number,
  tz: string,
  methodId: PrayerCalculationMethodId
): string {
  const y = ymd.year;
  const m = String(ymd.month).padStart(2, '0');
  const d = String(ymd.day).padStart(2, '0');
  return `${y}-${m}-${d}|${lat.toFixed(3)}|${lng.toFixed(3)}|${tz}|${methodId}`;
}

function parseHm(value: string): { hour: number; minute: number } | null {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (Number.isNaN(hour) || Number.isNaN(minute)) return null;
  return { hour, minute };
}

function resolveTimingsToDates(
  timings: StoredPrayerTimings,
  ymd: { year: number; month: number; day: number },
  tz: string,
  methodId: PrayerCalculationMethodId,
  adjustments?: PrayerTimeAdjustments
): ResolvedDayPrayerTimes | null {
  const fajrHm = parseHm(timings.Fajr);
  const sunriseHm = parseHm(timings.Sunrise);
  const dhuhrHm = parseHm(timings.Dhuhr);
  const asrHm = parseHm(timings.Asr);
  const sunsetHm = parseHm(timings.Sunset || timings.Maghrib);
  const maghribHm = parseHm(timings.Maghrib);
  const ishaHm = parseHm(timings.Isha);
  if (!fajrHm || !sunriseHm || !dhuhrHm || !asrHm || !maghribHm || !ishaHm) return null;

  let fajr = zonedWallTimeToDate(ymd.year, ymd.month, ymd.day, fajrHm.hour, fajrHm.minute, tz);
  let sunrise = zonedWallTimeToDate(ymd.year, ymd.month, ymd.day, sunriseHm.hour, sunriseHm.minute, tz);
  let dhuhr = zonedWallTimeToDate(ymd.year, ymd.month, ymd.day, dhuhrHm.hour, dhuhrHm.minute, tz);
  let asr = zonedWallTimeToDate(ymd.year, ymd.month, ymd.day, asrHm.hour, asrHm.minute, tz);
  let sunset = sunsetHm
    ? zonedWallTimeToDate(ymd.year, ymd.month, ymd.day, sunsetHm.hour, sunsetHm.minute, tz)
    : zonedWallTimeToDate(ymd.year, ymd.month, ymd.day, maghribHm.hour, maghribHm.minute, tz);
  let maghrib = zonedWallTimeToDate(ymd.year, ymd.month, ymd.day, maghribHm.hour, maghribHm.minute, tz);
  let isha = zonedWallTimeToDate(ymd.year, ymd.month, ymd.day, ishaHm.hour, ishaHm.minute, tz);

  if (adjustments) {
    if (adjustments.fajr) fajr = new Date(fajr.getTime() + adjustments.fajr * 60000);
    if (adjustments.sunrise) sunrise = new Date(sunrise.getTime() + adjustments.sunrise * 60000);
    if (adjustments.dhuhr) dhuhr = new Date(dhuhr.getTime() + adjustments.dhuhr * 60000);
    if (adjustments.asr) asr = new Date(asr.getTime() + adjustments.asr * 60000);
    if (adjustments.sunset) sunset = new Date(sunset.getTime() + adjustments.sunset * 60000);
    if (adjustments.maghrib) maghrib = new Date(maghrib.getTime() + adjustments.maghrib * 60000);
    if (adjustments.isha) isha = new Date(isha.getTime() + adjustments.isha * 60000);
  }

  return {
    fajr,
    sunrise,
    dhuhr,
    asr,
    sunset,
    maghrib,
    isha,
    source: 'aladhan',
    tz,
    methodId,
  };
}

/**
 * Synchronous day calculation: returns live/cached AlAdhan official timings for the selected
 * country's exact IANA timezone when available, seamlessly falling back to local `adhan` astronomical
 * calculations configured with the country's official calculation method and timezone.
 */
export function getDayPrayerTimes(
  baseDate: Date,
  dayOffset: number,
  coords?: GeoCoords | null
): ResolvedDayPrayerTimes {
  ensureLocalCacheLoaded();
  const geo = resolveEffectiveGeo(coords);
  const baseYmd = getCalendarYmdInTz(baseDate, geo.tz);
  const targetYmd = shiftCalendarYmd(baseYmd, dayOffset);
  const key = buildCacheKey(targetYmd, geo.lat, geo.lng, geo.tz, geo.methodId);

  const cached = memoryCache.get(key);
  if (cached) {
    const resolved = resolveTimingsToDates(cached, targetYmd, geo.tz, geo.methodId, coords?.adjustments);
    if (resolved) return resolved;
  }

  // Offline / immediate fallback using astronomical `adhan` library with exact country method
  // Noon local avoids any browser-local DST midnight skip while preserving exact (Y, M, D).
  const targetCalendarDate = new Date(targetYmd.year, targetYmd.month - 1, targetYmd.day, 12, 0, 0);
  const adhanCoords = new Coordinates(geo.lat, geo.lng);
  const params = resolveAdhanCalculationParams(geo.methodId);
  const pt = new PrayerTimes(adhanCoords, targetCalendarDate, params);

  let fajr = pt.fajr;
  let sunrise = pt.sunrise;
  let dhuhr = pt.dhuhr;
  let asr = pt.asr;
  let sunset = pt.sunset ?? pt.maghrib;
  let maghrib = pt.maghrib;
  let isha = pt.isha;

  const adj = coords?.adjustments;
  if (adj) {
    if (adj.fajr) fajr = new Date(fajr.getTime() + adj.fajr * 60000);
    if (adj.sunrise) sunrise = new Date(sunrise.getTime() + adj.sunrise * 60000);
    if (adj.dhuhr) dhuhr = new Date(dhuhr.getTime() + adj.dhuhr * 60000);
    if (adj.asr) asr = new Date(asr.getTime() + adj.asr * 60000);
    if (adj.sunset) sunset = new Date(sunset.getTime() + adj.sunset * 60000);
    if (adj.maghrib) maghrib = new Date(maghrib.getTime() + adj.maghrib * 60000);
    if (adj.isha) isha = new Date(isha.getTime() + adj.isha * 60000);
  }

  return {
    fajr,
    sunrise,
    dhuhr,
    asr,
    sunset,
    maghrib,
    isha,
    source: 'adhan-offline',
    tz: geo.tz,
    methodId: geo.methodId,
  };
}

async function fetchSingleAladhanDay(
  ymd: { year: number; month: number; day: number },
  lat: number,
  lng: number,
  tz: string,
  methodId: PrayerCalculationMethodId
): Promise<StoredPrayerTimings | null> {
  ensureLocalCacheLoaded();
  const key = buildCacheKey(ymd, lat, lng, tz, methodId);
  const existing = memoryCache.get(key);
  if (existing) return existing;

  const inflight = inFlightRequests.get(key);
  if (inflight) return inflight;

  const dd = String(ymd.day).padStart(2, '0');
  const mm = String(ymd.month).padStart(2, '0');
  const yyyy = ymd.year;
  const aladhanMethod = ALADHAN_METHOD_IDS[methodId] ?? 3;
  const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${lat}&longitude=${lng}&method=${aladhanMethod}&timezonestring=${encodeURIComponent(tz)}`;

  const req = (async (): Promise<StoredPrayerTimings | null> => {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal });
      window.clearTimeout(timeout);
      if (!res.ok) return null;
      const json = (await res.json()) as {
        code?: number;
        data?: { timings?: Partial<StoredPrayerTimings & { Sunset?: string }> };
      };
      const t = json?.data?.timings;
      if (!t?.Fajr || !t?.Sunrise || !t?.Dhuhr || !t?.Asr || !t?.Maghrib || !t?.Isha) {
        return null;
      }

      const clean: StoredPrayerTimings = {
        Fajr: t.Fajr,
        Sunrise: t.Sunrise,
        Dhuhr: t.Dhuhr,
        Asr: t.Asr,
        Sunset: t.Sunset || t.Maghrib,
        Maghrib: t.Maghrib,
        Isha: t.Isha,
      };
      memoryCache.set(key, clean);
      persistMemoryCache();
      listeners.forEach((cb) => {
        try {
          cb();
        } catch {
          // Ignore listener failure
        }
      });
      return clean;
    } catch {
      return null;
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, req);
  return req;
}

export async function prefetchPrayerTimesForLocation(
  coords?: GeoCoords | null,
  referenceDate: Date = new Date()
): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  const geo = resolveEffectiveGeo(coords);
  const baseYmd = getCalendarYmdInTz(referenceDate, geo.tz);
  await Promise.all([
    fetchSingleAladhanDay(baseYmd, geo.lat, geo.lng, geo.tz, geo.methodId),
    fetchSingleAladhanDay(shiftCalendarYmd(baseYmd, 1), geo.lat, geo.lng, geo.tz, geo.methodId),
    fetchSingleAladhanDay(shiftCalendarYmd(baseYmd, -1), geo.lat, geo.lng, geo.tz, geo.methodId),
  ]);
}

export function subscribePrayerTimes(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const TIMEZONE_ALIAS_COUNTRY_MAP: Record<string, string> = {
  'Europe/Kiev': 'UA',
  'Asia/Calcutta': 'IN',
  'Asia/Saigon': 'VN',
  'Asia/Rangoon': 'MM',
  'Asia/Katmandu': 'NP',
  'Africa/Asmera': 'ER',
  'America/Buenos_Aires': 'AR',
  'America/Los_Angeles': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Phoenix': 'US',
  'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US',
  'America/Detroit': 'US',
  'America/Vancouver': 'CA',
  'America/Edmonton': 'CA',
  'America/Winnipeg': 'CA',
  'America/Halifax': 'CA',
  'America/Montreal': 'CA',
  'Australia/Melbourne': 'AU',
  'Australia/Brisbane': 'AU',
  'Australia/Perth': 'AU',
  'Australia/Adelaide': 'AU',
  'Asia/Dubai': 'AE',
  'Asia/Jeddah': 'SA',
  'Asia/Makassar': 'ID',
  'Asia/Jayapura': 'ID',
  'Europe/Yekaterinburg': 'RU',
  'Asia/Novosibirsk': 'RU',
  'Asia/Vladivostok': 'RU',
};

export function matchCountryByTimezone(tz?: string): WorldCountry | undefined {
  if (!tz) return undefined;
  const direct = COUNTRIES.find((c) => c.tz === tz);
  if (direct) return direct;
  const aliasCode = TIMEZONE_ALIAS_COUNTRY_MAP[tz];
  if (aliasCode) return findCountryByCode(aliasCode);
  return undefined;
}

export function findNearestCountryByCoords(lat: number, lng: number): WorldCountry {
  let best = COUNTRIES[0];
  let bestDist = Number.POSITIVE_INFINITY;
  const toRad = Math.PI / 180;
  const lat1 = lat * toRad;

  for (const country of COUNTRIES) {
    const dLat = (country.lat - lat) * toRad;
    const dLng = (country.lng - lng) * toRad;
    const lat2 = country.lat * toRad;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    const dist = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (dist < bestDist) {
      bestDist = dist;
      best = country;
    }
  }
  return best;
}

export function detectLocationByTimezoneSync(): LocationSelection | null {
  const browserTz =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
  const matched = matchCountryByTimezone(browserTz);
  if (!matched) return null;
  const nearestCity = findNearestCity(matched.lat, matched.lng, matched.code);
  return {
    mode: 'auto',
    countryCode: matched.code,
    nameAr: matched.ar,
    nameEn: matched.en,
    cityId: nearestCity?.id,
    cityNameAr: nearestCity?.ar,
    cityNameEn: nearestCity?.en,
    lat: nearestCity?.lat ?? matched.lat,
    lng: nearestCity?.lng ?? matched.lng,
    tz: browserTz || nearestCity?.tz || matched.tz,
    calculationMethod: matched.calculationMethod,
  };
}

/**
 * 100% Offline-First Auto Location Detection:
 * 1. Synchronously matches device IANA timezone against bundled countries (0ms, no internet).
 * 2. Requests high-accuracy offline GPS (timeout 6000ms, enableHighAccuracy: true) and resolves
 *    exact astronomical coordinates + nearest city and country for local calculation.
 * 3. Only tries secondary IP lookup if GPS fails AND browser reports online status.
 * 4. Never fails or returns null when offline.
 */
export async function detectLocationOfflineFirst(
  onInstantMatch?: (loc: LocationSelection) => void
): Promise<LocationSelection> {
  const browserTz =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;

  // Step 1: 0ms Offline IANA Timezone Match
  const tzLocation = detectLocationByTimezoneSync();
  if (tzLocation) {
    onInstantMatch?.(tzLocation);
  }

  // Step 2: High Accuracy Offline Device Satellite/Network GPS (6000ms timeout)
  if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
    const gpsLoc = await new Promise<LocationSelection | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          const nearestCountry = findNearestCountryByCoords(lat, lng);
          const nearestCity = findNearestCity(lat, lng, nearestCountry.code);
          const tzFromCountryOrDevice =
            tzLocation?.countryCode === nearestCountry.code
              ? browserTz || nearestCity?.tz || nearestCountry.tz
              : nearestCity?.tz || nearestCountry.tz || browserTz;
          resolve({
            mode: 'auto',
            countryCode: nearestCountry.code,
            nameAr: nearestCountry.ar,
            nameEn: nearestCountry.en,
            cityId: nearestCity?.id,
            cityNameAr: nearestCity?.ar,
            cityNameEn: nearestCity?.en,
            lat,
            lng,
            tz: tzFromCountryOrDevice,
            calculationMethod: nearestCountry.calculationMethod,
          });
        },
        () => resolve(null),
        { timeout: 6000, maximumAge: 60000, enableHighAccuracy: true }
      );
    });
    if (gpsLoc) return gpsLoc;
  }

  // Step 3: Secondary Network IP Lookup (only if online and GPS failed/unavailable)
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3500);
      const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
        signal: controller.signal,
      });
      window.clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as {
          country_code?: string;
          country?: string;
          city?: string;
          latitude?: string;
          longitude?: string;
          timezone?: string;
        };
        const lat = Number(data.latitude);
        const lng = Number(data.longitude);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
          const matchedCountry =
            findCountryByCode(data.country_code) ?? findNearestCountryByCoords(lat, lng);
          const nearestCity = findNearestCity(lat, lng, matchedCountry.code);
          return {
            mode: 'auto',
            countryCode: matchedCountry.code,
            nameAr: matchedCountry.ar,
            nameEn: matchedCountry.en ?? data.country,
            cityId: nearestCity?.id,
            cityNameAr: nearestCity?.ar ?? data.city,
            cityNameEn: nearestCity?.en ?? data.city,
            lat,
            lng,
            tz: data.timezone || nearestCity?.tz || matchedCountry.tz || browserTz,
            calculationMethod: matchedCountry.calculationMethod,
          };
        }
      }
    } catch {
      // Offline or blocked — continue to guaranteed offline fallback
    }
  }

  // Step 4: Guaranteed Offline Result (never fails)
  if (tzLocation) return tzLocation;

  const fallback = COUNTRIES[0];
  const nearestCity = findNearestCity(fallback.lat, fallback.lng, fallback.code);
  return {
    mode: 'country',
    countryCode: fallback.code,
    nameAr: fallback.ar,
    nameEn: fallback.en,
    cityId: nearestCity?.id,
    cityNameAr: nearestCity?.ar,
    cityNameEn: nearestCity?.en,
    lat: fallback.lat,
    lng: fallback.lng,
    tz: fallback.tz,
    calculationMethod: fallback.calculationMethod,
  };
}
