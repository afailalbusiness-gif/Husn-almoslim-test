import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
  SunnahTimes,
  type CalculationParameters,
} from 'adhan';

export interface GeoCoords {
  lat: number;
  lng: number;
  tz?: string;
  countryCode?: string;
}

export interface SolarCycleState {
  isDaylight: boolean;
  isMorningPeriod: boolean; // Auto-switch Morning (03:00 - 15:00) vs Evening (15:00 - 03:00)
  progressPercent: number; // 0 to 100
  sunriseTime: Date;
  sunsetTime: Date;
  remainingHours: number;
  remainingMinutes: number;
  remainingSeconds: number;
  sunriseFormatted: string;
  sunsetFormatted: string;
}

export type DailyPrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export interface PrayerCountdownState {
  nextPrayerKey: DailyPrayerKey;
  nextAdhanTime: Date;
  nextIqamahTime: Date;
  nextIqamahFormatted: string;
  isBetweenAdhanAndIqamah: boolean;
  countdownText: string; // HH:MM:SS
  timesFormatted: {
    fajr: string;
    sunrise: string;
    dhuhr: string;
    asr: string;
    maghrib: string;
    isha: string;
  };
}

const DEFAULT_LAT = 24.7136;
const DEFAULT_LNG = 46.6753;

const IQAMAH_OFFSET_MINUTES: Record<DailyPrayerKey, number> = {
  fajr: 20,
  dhuhr: 15,
  asr: 15,
  maghrib: 10,
  isha: 15,
};

function resolveValidTz(tz?: string): string | undefined {
  if (!tz) return undefined;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return undefined;
  }
}

function resolveCalculationParams(countryCode?: string): CalculationParameters {
  const code = countryCode?.toUpperCase();
  if (!code) return CalculationMethod.UmmAlQura();

  if (code === 'SA' || code === 'YE' || code === 'BH' || code === 'OM') {
    return CalculationMethod.UmmAlQura();
  }
  if (code === 'AE') return CalculationMethod.Dubai();
  if (code === 'KW') return CalculationMethod.Kuwait();
  if (code === 'QA') return CalculationMethod.Qatar();
  if (
    code === 'EG' ||
    code === 'SD' ||
    code === 'LY' ||
    code === 'DZ' ||
    code === 'TN' ||
    code === 'MA' ||
    code === 'MR' ||
    code === 'PS' ||
    code === 'JO' ||
    code === 'SY' ||
    code === 'LB' ||
    code === 'IQ' ||
    code === 'SO' ||
    code === 'DJ' ||
    code === 'KM' ||
    code === 'NG'
  ) {
    return CalculationMethod.Egyptian();
  }
  if (code === 'TR' || code === 'AZ') return CalculationMethod.Turkey();
  if (code === 'ID' || code === 'MY' || code === 'SG' || code === 'BN') {
    return CalculationMethod.Singapore();
  }
  if (code === 'PK' || code === 'IN' || code === 'BD' || code === 'AF') {
    const params = CalculationMethod.Karachi();
    params.madhab = Madhab.Hanafi;
    return params;
  }
  if (code === 'US' || code === 'CA') return CalculationMethod.NorthAmerica();
  if (code === 'IR') return CalculationMethod.Tehran();

  return CalculationMethod.MuslimWorldLeague();
}

function getCalendarYmdInTz(date: Date, tz?: string): { year: number; month: number; day: number } {
  const validTz = resolveValidTz(tz);
  if (!validTz) {
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: validTz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const year = Number(parts.find((p) => p.type === 'year')?.value ?? date.getFullYear());
    const month = Number(parts.find((p) => p.type === 'month')?.value ?? date.getMonth() + 1);
    const day = Number(parts.find((p) => p.type === 'day')?.value ?? date.getDate());
    return { year, month, day };
  } catch {
    return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
  }
}

function getLocalClockInTz(date: Date, tz?: string): { hour24: number; minute: number; isFriday: boolean } {
  const validTz = resolveValidTz(tz);
  if (!validTz) {
    return { hour24: date.getHours(), minute: date.getMinutes(), isFriday: date.getDay() === 5 };
  }
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: validTz,
      hour12: false,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).formatToParts(date);
    const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
    const hourRaw = Number(parts.find((p) => p.type === 'hour')?.value ?? date.getHours());
    const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? date.getMinutes());
    return {
      hour24: hourRaw === 24 ? 0 : hourRaw,
      minute,
      isFriday: weekday.toLowerCase().startsWith('fri'),
    };
  } catch {
    return { hour24: date.getHours(), minute: date.getMinutes(), isFriday: date.getDay() === 5 };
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

function format12hPartsInTz(d: Date, tz?: string): { time: string; period: 'am' | 'pm' } {
  const validTz = resolveValidTz(tz);
  let h24 = d.getHours();
  let m = String(d.getMinutes()).padStart(2, '0');
  if (validTz) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: validTz,
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
      }).formatToParts(d);
      const rawH = Number(parts.find((p) => p.type === 'hour')?.value ?? h24);
      h24 = rawH === 24 ? 0 : rawH;
      m = parts.find((p) => p.type === 'minute')?.value ?? m;
    } catch {
      // Fallback to local
    }
  }
  const period: 'am' | 'pm' = h24 >= 12 ? 'pm' : 'am';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return {
    time: `${String(h12).padStart(2, '0')}:${m}`,
    period,
  };
}

function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function computePrayerTimesForDayOffset(
  baseDate: Date,
  dayOffset: number,
  coords?: GeoCoords | null
): PrayerTimes {
  const lat = coords?.lat ?? DEFAULT_LAT;
  const lng = coords?.lng ?? DEFAULT_LNG;
  const ymd = getCalendarYmdInTz(baseDate, coords?.tz);
  const targetCalendarDate = new Date(ymd.year, ymd.month - 1, ymd.day + dayOffset);
  const adhanCoords = new Coordinates(lat, lng);
  const params = resolveCalculationParams(coords?.countryCode);
  return new PrayerTimes(adhanCoords, targetCalendarDate, params);
}

export function getSolarCycleState(
  now: Date,
  coords?: GeoCoords | null
): SolarCycleState {
  const todayPrayers = computePrayerTimesForDayOffset(now, 0, coords);
  const sunrise = todayPrayers.sunrise;
  const sunset = todayPrayers.maghrib;

  const nowMs = now.getTime();
  const sunriseMs = sunrise.getTime();
  const sunsetMs = sunset.getTime();

  const isDaylight = nowMs >= sunriseMs && nowMs < sunsetMs;
  const { hour24 } = getLocalClockInTz(now, coords?.tz);
  // Morning Adhkar period: 03:00 until 15:00 local country time
  const isMorningPeriod = hour24 >= 3 && hour24 < 15;

  let progressPercent = 0;
  let remainingMs = 0;

  if (isDaylight) {
    const totalDayMs = Math.max(1, sunsetMs - sunriseMs);
    const elapsedMs = nowMs - sunriseMs;
    progressPercent = Math.min(100, Math.max(0, (elapsedMs / totalDayMs) * 100));
    remainingMs = Math.max(0, sunsetMs - nowMs);
  } else {
    let nightStartMs: number;
    let nightEndMs: number;
    if (nowMs >= sunsetMs) {
      nightStartMs = sunsetMs;
      const tomorrowPrayers = computePrayerTimesForDayOffset(now, 1, coords);
      nightEndMs = tomorrowPrayers.sunrise.getTime();
    } else {
      const yesterdayPrayers = computePrayerTimesForDayOffset(now, -1, coords);
      nightStartMs = yesterdayPrayers.maghrib.getTime();
      nightEndMs = sunriseMs;
    }
    const totalNightMs = Math.max(1, nightEndMs - nightStartMs);
    const elapsedNightMs = nowMs - nightStartMs;
    progressPercent = Math.min(100, Math.max(0, (elapsedNightMs / totalNightMs) * 100));
    remainingMs = Math.max(0, nightEndMs - nowMs);
  }

  const totalSeconds = Math.floor(remainingMs / 1000);
  const remainingHours = Math.floor(totalSeconds / 3600);
  const remainingMinutes = Math.floor((totalSeconds % 3600) / 60);
  const remainingSeconds = totalSeconds % 60;

  return {
    isDaylight,
    isMorningPeriod,
    progressPercent,
    sunriseTime: sunrise,
    sunsetTime: sunset,
    remainingHours,
    remainingMinutes,
    remainingSeconds,
    sunriseFormatted: formatHmInTz(sunrise, coords?.tz),
    sunsetFormatted: formatHmInTz(sunset, coords?.tz),
  };
}

export function getPrayerCountdownState(
  now: Date,
  coords?: GeoCoords | null
): PrayerCountdownState {
  const todayPrayers = computePrayerTimesForDayOffset(now, 0, coords);
  const tomorrowPrayers = computePrayerTimesForDayOffset(now, 1, coords);
  const nowMs = now.getTime();

  const candidates: { key: DailyPrayerKey; adhan: Date }[] = [
    { key: 'fajr', adhan: todayPrayers.fajr },
    { key: 'dhuhr', adhan: todayPrayers.dhuhr },
    { key: 'asr', adhan: todayPrayers.asr },
    { key: 'maghrib', adhan: todayPrayers.maghrib },
    { key: 'isha', adhan: todayPrayers.isha },
    { key: 'fajr', adhan: tomorrowPrayers.fajr },
  ];

  let chosen = candidates[candidates.length - 1];
  let chosenIqamah = new Date(
    chosen.adhan.getTime() + IQAMAH_OFFSET_MINUTES[chosen.key] * 60_000
  );

  for (const c of candidates) {
    const iqamahAt = new Date(c.adhan.getTime() + IQAMAH_OFFSET_MINUTES[c.key] * 60_000);
    if (iqamahAt.getTime() > nowMs) {
      chosen = c;
      chosenIqamah = iqamahAt;
      break;
    }
  }

  const isBetweenAdhanAndIqamah =
    nowMs >= chosen.adhan.getTime() && nowMs < chosenIqamah.getTime();

  return {
    nextPrayerKey: chosen.key,
    nextAdhanTime: chosen.adhan,
    nextIqamahTime: chosenIqamah,
    nextIqamahFormatted: formatHmInTz(chosenIqamah, coords?.tz),
    isBetweenAdhanAndIqamah,
    countdownText: formatCountdownMs(chosenIqamah.getTime() - nowMs),
    timesFormatted: {
      fajr: formatHmInTz(todayPrayers.fajr, coords?.tz),
      sunrise: formatHmInTz(todayPrayers.sunrise, coords?.tz),
      dhuhr: formatHmInTz(todayPrayers.dhuhr, coords?.tz),
      asr: formatHmInTz(todayPrayers.asr, coords?.tz),
      maghrib: formatHmInTz(todayPrayers.maghrib, coords?.tz),
      isha: formatHmInTz(todayPrayers.isha, coords?.tz),
    },
  };
}

export type GoldenWindowType =
  | 'fajr'
  | 'duha'
  | 'dhuhr'
  | 'asr'
  | 'maghrib'
  | 'isha-night';

export interface GoldenWindowState {
  type: GoldenWindowType;
  dhuhrStage: 'pre' | 'post';
  isFriday: boolean;
  isLastThirdActive: boolean;
  duhaStartFormatted: string;
  duhaEndFormatted: string;
  lastThirdTimeFormatted12h: { time: string; period: 'am' | 'pm' };
  countdownText: string; // HH:MM:SS for dir="ltr"
}

export function getGoldenWindowState(
  now: Date,
  _solar: SolarCycleState,
  coords?: GeoCoords | null
): GoldenWindowState {
  const todayPrayers = computePrayerTimesForDayOffset(now, 0, coords);
  const nowMs = now.getTime();

  const fajrMs = todayPrayers.fajr.getTime();
  const sunriseMs = todayPrayers.sunrise.getTime();
  const duhaStartMs = sunriseMs + 15 * 60 * 1000;
  const dhuhrMs = todayPrayers.dhuhr.getTime();
  const duhaEndMs = dhuhrMs - 10 * 60 * 1000;
  const dhuhrPostTransitionMs = dhuhrMs + (IQAMAH_OFFSET_MINUTES.dhuhr + 3) * 60 * 1000;
  const asrMs = todayPrayers.asr.getTime();
  const maghribMs = todayPrayers.maghrib.getTime();
  const ishaMs = todayPrayers.isha.getTime();

  let nightStartMs: number;
  let nightEndMs: number;
  let lastThirdStartMs: number;

  if (nowMs >= maghribMs) {
    const sunnahTonight = new SunnahTimes(todayPrayers);
    nightStartMs = maghribMs;
    const tomorrowPrayers = computePrayerTimesForDayOffset(now, 1, coords);
    nightEndMs = tomorrowPrayers.fajr.getTime();
    lastThirdStartMs = sunnahTonight.lastThirdOfTheNight.getTime();
  } else {
    const yesterdayPrayers = computePrayerTimesForDayOffset(now, -1, coords);
    const sunnahLastNight = new SunnahTimes(yesterdayPrayers);
    nightStartMs = yesterdayPrayers.maghrib.getTime();
    nightEndMs = fajrMs;
    lastThirdStartMs = sunnahLastNight.lastThirdOfTheNight.getTime();
  }

  const { isFriday } = getLocalClockInTz(now, coords?.tz);
  const isLastThirdActive = nowMs >= lastThirdStartMs && nowMs < nightEndMs && nowMs >= nightStartMs;

  let type: GoldenWindowType;
  let dhuhrStage: 'pre' | 'post' = 'pre';
  let countdownMs = 0;

  if (nowMs >= fajrMs && nowMs < duhaStartMs) {
    type = 'fajr';
    countdownMs = Math.max(0, sunriseMs - nowMs);
  } else if (nowMs >= duhaStartMs && nowMs < duhaEndMs) {
    type = 'duha';
    countdownMs = Math.max(0, duhaEndMs - nowMs);
  } else if (nowMs >= duhaEndMs && nowMs < asrMs) {
    type = 'dhuhr';
    dhuhrStage = nowMs >= dhuhrPostTransitionMs ? 'post' : 'pre';
    countdownMs = Math.max(0, asrMs - nowMs);
  } else if (nowMs >= asrMs && nowMs < maghribMs) {
    type = 'asr';
    countdownMs = Math.max(0, maghribMs - nowMs);
  } else if (nowMs >= maghribMs && nowMs < ishaMs) {
    type = 'maghrib';
    countdownMs = Math.max(0, ishaMs - nowMs);
  } else {
    type = 'isha-night';
    countdownMs = isLastThirdActive
      ? Math.max(0, nightEndMs - nowMs)
      : Math.max(0, lastThirdStartMs - nowMs);
  }

  return {
    type,
    dhuhrStage,
    isFriday,
    isLastThirdActive,
    duhaStartFormatted: formatHmInTz(new Date(duhaStartMs), coords?.tz),
    duhaEndFormatted: formatHmInTz(new Date(duhaEndMs), coords?.tz),
    lastThirdTimeFormatted12h: format12hPartsInTz(new Date(lastThirdStartMs), coords?.tz),
    countdownText: formatCountdownMs(countdownMs),
  };
}

export type SunnahAlertCategory =
  | 'rawatib-fajr'
  | 'rawatib-dhuhr-pre'
  | 'rawatib-dhuhr-post'
  | 'rawatib-maghrib'
  | 'rawatib-isha'
  | 'duha'
  | 'witr'
  | 'friday-hour'
  | 'last-third';

export interface ScheduledSunnahEvent {
  idKey: string;
  category: SunnahAlertCategory;
  at: Date;
  title: string;
  body: string;
  dhikrArabic: string;
}

const SUNNAH_ALERT_COPY: Record<
  SunnahAlertCategory,
  Record<
    'ar' | 'en' | 'fr' | 'es' | 'tr' | 'ur' | 'id',
    { title: string; body: string; dhikrArabic: string }
  >
> = {
  'rawatib-fajr': {
    ar: {
      title: 'السنن الرواتب · سُنّة الفجر',
      body: 'ركعتا الفجر خيرٌ من الدنيا وما فيها — بادر بأداء ركعتين قبل الفريضة.',
      dhikrArabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً.',
    },
    en: {
      title: 'Rawatib Sunnah · Fajr (2 Rak‘ahs)',
      body: 'The two Sunnah rak‘ahs before Fajr are better than the entire world and all it contains.',
      dhikrArabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً.',
    },
    fr: {
      title: 'Sunna Rawatib · Fajr (2 Rak‘at)',
      body: 'Les deux unités avant le Fajr valent mieux que ce monde et tout ce qu’il contient.',
      dhikrArabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً.',
    },
    es: {
      title: 'Sunnah Rawatib · Fajr (2 Rakaat)',
      body: 'Las dos rakaat antes del Fajr son mejores que el mundo y cuanto contiene.',
      dhikrArabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً.',
    },
    tr: {
      title: 'Revâtib Sünnet · Sabah (2 Rekât)',
      body: 'Sabah namazının iki rekât sünneti dünyadan ve içindekilerden daha hayırlıdır.',
      dhikrArabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً.',
    },
    ur: {
      title: 'سننِ رواتب · سنتِ فجر (2 رکعت)',
      body: 'فجر کی دو رکعت سنت دنیا و مافیہا سے بہتر ہے۔',
      dhikrArabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً.',
    },
    id: {
      title: 'Sunnah Rawatib · Qabliyah Subuh',
      body: 'Dua rakaat sebelum Subuh lebih baik daripada dunia dan seluruh isinya.',
      dhikrArabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً.',
    },
  },
  'rawatib-dhuhr-pre': {
    ar: {
      title: 'السنن الرواتب · سُنّة الظهر القبلية',
      body: 'أربع ركعات قبل الظهر تُفتح لها أبواب السماء عند الزوال.',
      dhikrArabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    },
    en: {
      title: 'Rawatib Sunnah · Dhuhr (4 Before)',
      body: 'The gates of heaven open at noon — pray 4 rak‘ahs before Dhuhr.',
      dhikrArabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    },
    fr: {
      title: 'Sunna Rawatib · Dhuhr (4 Avant)',
      body: 'Les portes du ciel s’ouvrent au zénith — priez 4 rak‘at avant Dhuhr.',
      dhikrArabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    },
    es: {
      title: 'Sunnah Rawatib · Dhuhr (4 Antes)',
      body: 'Las puertas del cielo se abren al mediodía — reza 4 rakaat antes del Dhuhr.',
      dhikrArabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    },
    tr: {
      title: 'Revâtib Sünnet · Öğle İlk Sünnet (4 Rekât)',
      body: 'Zeval vaktinde gök kapıları açılır — öğleden önce 4 rekât sünneti kılın.',
      dhikrArabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    },
    ur: {
      title: 'سننِ رواتب · ظہر سے پہلے (4 رکعت)',
      body: 'زوال کے وقت آسمان کے دروازے کھلتے ہیں — ظہر سے پہلے 4 رکعت سنت ادا کریں۔',
      dhikrArabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    },
    id: {
      title: 'Sunnah Rawatib · Qabliyah Dzuhur (4 Rakaat)',
      body: 'Pintu langit terbuka saat tergelincir matahari — kerjakan 4 rakaat sebelum Dzuhur.',
      dhikrArabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
    },
  },
  'rawatib-dhuhr-post': {
    ar: {
      title: 'السنن الرواتب · سُنّة الظهر البعدية',
      body: 'حافظ على ركعتي السُنّة بعد الظهر لتكتمل لك سنن الظهر.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
    },
    en: {
      title: 'Rawatib Sunnah · Dhuhr (2 After)',
      body: 'Complete your Dhuhr Rawatib with 2 Sunnah rak‘ahs after the obligatory prayer.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
    },
    fr: {
      title: 'Sunna Rawatib · Dhuhr (2 Après)',
      body: 'Complétez vos Rawatib de Dhuhr avec 2 rak‘at après la prière obligatoire.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
    },
    es: {
      title: 'Sunnah Rawatib · Dhuhr (2 Después)',
      body: 'Completa tus Rawatib del Dhuhr con 2 rakaat después de la oración.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
    },
    tr: {
      title: 'Revâtib Sünnet · Öğle Son Sünnet (2 Rekât)',
      body: 'Farzdan sonra 2 rekât son sünnetle öğle revâtibini tamamlayın.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
    },
    ur: {
      title: 'سننِ رواتب · ظہر کے بعد (2 رکعت)',
      body: 'ظہر کی فرض نماز کے بعد دو رکعت سنت ادا کر کے رواتب مکمل کریں۔',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
    },
    id: {
      title: 'Sunnah Rawatib · Ba’diyah Dzuhur (2 Rakaat)',
      body: 'Sempurnakan rawatib Dzuhur dengan 2 rakaat sunnah setelah shalat fardhu.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
    },
  },
  'rawatib-maghrib': {
    ar: {
      title: 'السنن الرواتب · سُنّة المغرب',
      body: 'لا تنسَ ركعتي سُنّة المغرب البعدية وأذكار المساء.',
      dhikrArabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    },
    en: {
      title: 'Rawatib Sunnah · Maghrib (2 After)',
      body: 'Remember the 2 Sunnah rak‘ahs after Maghrib and your Evening Adhkar.',
      dhikrArabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    },
    fr: {
      title: 'Sunna Rawatib · Maghrib (2 Après)',
      body: 'N’oubliez pas les 2 rak‘at après le Maghrib et vos invocations du soir.',
      dhikrArabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    },
    es: {
      title: 'Sunnah Rawatib · Magrib (2 Después)',
      body: 'Recuerda las 2 rakaat después del Magrib y tus Adhkar de la tarde.',
      dhikrArabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    },
    tr: {
      title: 'Revâtib Sünnet · Akşam (2 Rekât)',
      body: 'Akşam namazının 2 rekât son sünnetini ve akşam zikirlerini unutmayın.',
      dhikrArabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    },
    ur: {
      title: 'سننِ رواتب · سنتِ مغرب (2 رکعت)',
      body: 'مغرب کے بعد دو رکعت سنت اور شام کے اذکار پڑھنا نہ بھولیں۔',
      dhikrArabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    },
    id: {
      title: 'Sunnah Rawatib · Ba’diyah Maghrib (2 Rakaat)',
      body: 'Jangan lewatkan 2 rakaat sunnah setelah Maghrib dan dzikir petang.',
      dhikrArabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.',
    },
  },
  'rawatib-isha': {
    ar: {
      title: 'السنن الرواتب · سُنّة العشاء (12/12)',
      body: 'ركعتان بعد العشاء تكتمل بهما الاثنتا عشرة ركعة — بُني له بيت في الجنة.',
      dhikrArabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
    },
    en: {
      title: 'Rawatib Sunnah · Isha (2 After)',
      body: 'Pray 2 rak‘ahs after Isha to complete the 12 daily Rawatib for a house in Paradise.',
      dhikrArabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
    },
    fr: {
      title: 'Sunna Rawatib · Isha (2 Après)',
      body: 'Priez 2 rak‘at après Isha pour compléter les 12 Rawatib quotidiennes.',
      dhikrArabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
    },
    es: {
      title: 'Sunnah Rawatib · Isha (2 Después)',
      body: 'Reza 2 rakaat después del Isha para completar las 12 Rawatib diarias.',
      dhikrArabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
    },
    tr: {
      title: 'Revâtib Sünnet · Yatsı (2 Rekât)',
      body: 'Yatsıdan sonra 2 rekât sünnet ile günlük 12 rekât revâtib sünnetini tamamlayın.',
      dhikrArabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
    },
    ur: {
      title: 'سننِ رواتب · سنتِ عشاء (2 رکعت)',
      body: 'عشاء کے بعد دو رکعت سنت ادا کر کے جنت میں گھر کی بشارت والی 12 سنتیں مکمل کریں۔',
      dhikrArabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
    },
    id: {
      title: 'Sunnah Rawatib · Ba’diyah Isya (2 Rakaat)',
      body: 'Tunaikan 2 rakaat setelah Isya untuk menggenapkan 12 rakaat rawatib harian.',
      dhikrArabic: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
    },
  },
  duha: {
    ar: {
      title: 'حان وقت صلاة الضحى',
      body: 'صلاة الأوّابين — ركعتان تجزئان صدقةً عن كل مَفصل في جسدك.',
      dhikrArabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.',
    },
    en: {
      title: 'Time for Duha Prayer',
      body: 'Prayer of the penitent — two rak‘ahs serve as charity for every joint in your body.',
      dhikrArabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.',
    },
    fr: {
      title: 'Heure de la prière de Douha',
      body: 'Prière des repentants — deux rak‘at valent aumône pour chaque articulation.',
      dhikrArabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.',
    },
    es: {
      title: 'Hora de la Oración del Duha',
      body: 'Dos rakaat de Duha equivalen a una caridad por cada articulación del cuerpo.',
      dhikrArabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.',
    },
    tr: {
      title: 'Kuşluk (Duha) Namazı Vakti',
      body: 'İki rekât Duha namazı, vücudunuzdaki her eklem için bir sadaka yerine geçer.',
      dhikrArabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.',
    },
    ur: {
      title: 'نمازِ چاشت (ضحیٰ) کا وقت',
      body: 'اوابین کی نماز — دو رکعت چاشت جسم کے تمام جوڑوں کا صدقہ ہے۔',
      dhikrArabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.',
    },
    id: {
      title: 'Waktu Shalat Dhuha Telah Tiba',
      body: 'Shalat Awwabin — dua rakaat Dhuha bernilai sedekah bagi setiap persendian tubuh.',
      dhikrArabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.',
    },
  },
  witr: {
    ar: {
      title: 'تذكير بصلاة الوتر',
      body: 'اجعلوا آخر صلاتكم بالليل وتراً — أوتر ولو بركعة قبل النوم.',
      dhikrArabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    },
    en: {
      title: 'Reminder: Witr Prayer',
      body: 'Make Witr the last of your night prayers — even one rak‘ah before sleeping.',
      dhikrArabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    },
    fr: {
      title: 'Rappel : Prière du Witr',
      body: 'Faites du Witr votre dernière prière nocturne, ne serait-ce qu’une rak‘ah.',
      dhikrArabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    },
    es: {
      title: 'Recordatorio: Oración del Witr',
      body: 'Haz del Witr tu última oración de la noche, aunque sea una sola rakaah.',
      dhikrArabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    },
    tr: {
      title: 'Hatırlatma: Vitir Namazı',
      body: 'Gecenin son namazını vitir kılın — uyumadan önce tek rekât da olsa eda edin.',
      dhikrArabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    },
    ur: {
      title: 'یاددہانی: نمازِ وتر',
      body: 'رات کی آخری نماز وتر کو بنائیں — سونے سے پہلے وتر ضرور ادا کریں۔',
      dhikrArabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    },
    id: {
      title: 'Pengingat: Shalat Witir',
      body: 'Jadikanlah shalat Witir sebagai penutup shalat malam Anda sebelum tidur.',
      dhikrArabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.',
    },
  },
  'friday-hour': {
    ar: {
      title: 'ساعة الاستجابة يوم الجمعة',
      body: 'آخر ساعة قبل غروب شمس الجمعة — أرجى أوقات الإجابة، أكثر من الدعاء والصلاة على النبي ﷺ.',
      dhikrArabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
    },
    en: {
      title: 'Friday Hour of Answered Dua',
      body: 'The final hour before Friday sunset — raise your hands in dua and send blessings upon the Prophet.',
      dhikrArabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
    },
    fr: {
      title: 'Heure d’Exaucement du Vendredi',
      body: 'Dernière heure avant le coucher du soleil le vendredi — multipliez les douas et salawat.',
      dhikrArabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
    },
    es: {
      title: 'Hora de Respuesta del Viernes',
      body: 'Última hora antes del ocaso del viernes — multiplica tus súplicas y bendiciones al Profeta.',
      dhikrArabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
    },
    tr: {
      title: 'Cuma İcabet Saati',
      body: 'Cuma günü güneş batmadan önceki son saat — dualarınızı ve salavatınızı artırın.',
      dhikrArabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
    },
    ur: {
      title: 'جمعہ کی قبولیتِ دعا کی گھڑی',
      body: 'جمعہ کے غروبِ آفتاب سے پہلے کی آخری گھڑی — دعا اور درود کی کثرت کریں۔',
      dhikrArabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
    },
    id: {
      title: 'Waktu Mustajab Hari Jumat',
      body: 'Satu jam terakhir sebelum matahari terbenam di hari Jumat — perbanyak doa dan shalawat.',
      dhikrArabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
    },
  },
  'last-third': {
    ar: {
      title: 'الثلث الأخير من الليل · وقت الأسحار',
      body: 'ينزل ربنا إلى السماء الدنيا: هل من سائل فأعطيه؟ قم لركعتين واستغفر بسيد الاستغفار.',
      dhikrArabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ.',
    },
    en: {
      title: 'Last Third of the Night · Pre-Dawn',
      body: 'A blessed window of answered prayers — stand for two quiet rak‘ahs and seek forgiveness.',
      dhikrArabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ.',
    },
    fr: {
      title: 'Dernier Tiers de la Nuit · Al-As’har',
      body: 'Moment béni d’exaucement — priez deux unités nocturnes et demandez pardon.',
      dhikrArabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ.',
    },
    es: {
      title: 'Último Tercio de la Noche · Madrugada',
      body: 'Momento bendito de respuesta — levántate para dos rakaat tranquilas y pide perdón.',
      dhikrArabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ.',
    },
    tr: {
      title: 'Gecenin Son Üçte Biri · Seher Vakti',
      body: 'Duaların kabul edildiği mübarek seher vakti — iki rekât teheccüd kılıp istiğfar edin.',
      dhikrArabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ.',
    },
    ur: {
      title: 'رات کا آخری تہائی حصہ · وقتِ سحر',
      body: 'قبولیتِ دعا اور نزولِ رحمت کا وقت — دو رکعت تہجد پڑھیں اور استغفار کریں۔',
      dhikrArabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ.',
    },
    id: {
      title: 'Sepertiga Malam Terakhir · Waktu Sahur',
      body: 'Waktu penuh keberkahan dan ijabah — bangunlah untuk shalat tahajud dan beristighfar.',
      dhikrArabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ.',
    },
  },
};

export interface SunnahAlertToggles {
  rawatib12: boolean;
  duhaAndWitr: boolean;
  fridayHour: boolean;
  lastThirdNight: boolean;
}

export function getUpcomingSunnahScheduleEvents(
  now: Date,
  coords: GeoCoords | null | undefined,
  toggles: SunnahAlertToggles,
  language: 'ar' | 'en' | 'fr' | 'es' | 'tr' | 'ur' | 'id',
  daysAhead = 3
): ScheduledSunnahEvent[] {
  const events: ScheduledSunnahEvent[] = [];
  const nowMs = now.getTime();

  const pushIfUpcoming = (category: SunnahAlertCategory, timestampMs: number) => {
    if (timestampMs <= nowMs + 15_000) return;
    const at = new Date(timestampMs);
    const dateKey = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, '0')}-${String(at.getDate()).padStart(2, '0')}`;
    const copy = SUNNAH_ALERT_COPY[category][language] ?? SUNNAH_ALERT_COPY[category].ar;
    events.push({
      idKey: `${category}:${dateKey}`,
      category,
      at,
      title: copy.title,
      body: copy.body,
      dhikrArabic: copy.dhikrArabic,
    });
  };

  for (let offset = 0; offset < daysAhead; offset++) {
    const dayPrayers = computePrayerTimesForDayOffset(now, offset, coords);
    const sunnahDay = new SunnahTimes(dayPrayers);

    const fajrMs = dayPrayers.fajr.getTime();
    const sunriseMs = dayPrayers.sunrise.getTime();
    const dhuhrMs = dayPrayers.dhuhr.getTime();
    const maghribMs = dayPrayers.maghrib.getTime();
    const ishaMs = dayPrayers.isha.getTime();

    if (toggles.rawatib12) {
      pushIfUpcoming('rawatib-fajr', fajrMs + 5 * 60 * 1000);
      pushIfUpcoming('rawatib-dhuhr-pre', dhuhrMs - 10 * 60 * 1000);
      pushIfUpcoming('rawatib-dhuhr-post', dhuhrMs + 22 * 60 * 1000);
      pushIfUpcoming('rawatib-maghrib', maghribMs + 15 * 60 * 1000);
      pushIfUpcoming('rawatib-isha', ishaMs + 15 * 60 * 1000);
    }

    if (toggles.duhaAndWitr) {
      pushIfUpcoming('duha', sunriseMs + 22 * 60 * 1000);
      pushIfUpcoming('witr', ishaMs + 45 * 60 * 1000);
    }

    const dayCheck = new Date(now.getTime() + offset * 86400000);
    if (toggles.fridayHour && getLocalClockInTz(dayCheck, coords?.tz).isFriday) {
      pushIfUpcoming('friday-hour', maghribMs - 60 * 60 * 1000);
    }

    if (toggles.lastThirdNight) {
      pushIfUpcoming('last-third', sunnahDay.lastThirdOfTheNight.getTime());
    }
  }

  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}
