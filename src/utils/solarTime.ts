export interface SolarCycleState {
  isDaylight: boolean;
  isMorningPeriod: boolean; // Auto-switch Morning (04:00 - 15:00) vs Evening (15:00 - 04:00)
  progressPercent: number; // 0 to 100
  sunriseTime: Date;
  sunsetTime: Date;
  remainingHours: number;
  remainingMinutes: number;
  remainingSeconds: number;
  sunriseFormatted: string;
  sunsetFormatted: string;
}

/**
 * Computes approximate sunrise and sunset times for a given date and latitude
 * using standard solar declination & hour angle equations.
 * Falls back cleanly to Mecca/Riyadh/equatorial seasonal defaults when geolocation isn't provided.
 */
function calculateSunTimes(date: Date, latitude = 24.7136, longitude = 46.6753) {
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / 86400000);

  const zenith = 90.833;
  const rad = Math.PI / 180;
  const deg = 180 / Math.PI;

  const lngHour = longitude / 15;
  const calc = (isSunrise: boolean) => {
    const t = dayOfYear + ((isSunrise ? 6 : 18) - lngHour) / 24;
    const M = 0.9856 * t - 3.289;
    let L = M + 1.916 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 282.634;
    L = ((L % 360) + 360) % 360;

    let RA = deg * Math.atan(0.91764 * Math.tan(L * rad));
    RA = ((RA % 360) + 360) % 360;
    const Lquadrant = Math.floor(L / 90) * 90;
    const RAquadrant = Math.floor(RA / 90) * 90;
    RA = (RA + (Lquadrant - RAquadrant)) / 15;

    const sinDec = 0.39782 * Math.sin(L * rad);
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH =
      (Math.cos(zenith * rad) - sinDec * Math.sin(latitude * rad)) /
      (cosDec * Math.cos(latitude * rad));

    if (cosH > 1 || cosH < -1) {
      return isSunrise ? 6 : 18;
    }

    let H = isSunrise ? 360 - deg * Math.acos(cosH) : deg * Math.acos(cosH);
    H = H / 15;
    const T = H + RA - 0.06571 * t - 6.622;
    let UT = ((T - lngHour) % 24 + 24) % 24;
    const tzOffsetHours = -date.getTimezoneOffset() / 60;
    let localT = ((UT + tzOffsetHours) % 24 + 24) % 24;
    return localT;
  };

  // If user didn't supply location, approximate local solar noon around 12:15 in user's local timezone
  const isDefaultCoords = latitude === 24.7136 && longitude === 46.6753;
  let sunriseDecimal = calc(true);
  let sunsetDecimal = calc(false);

  if (isDefaultCoords) {
    // Use seasonal day-length curve anchored to user's local timezone noon (~12:10)
    const seasonalShift = Math.sin(((dayOfYear - 80) / 365) * 2 * Math.PI) * 1.15;
    sunriseDecimal = 6.15 - seasonalShift;
    sunsetDecimal = 18.15 + seasonalShift;
  }

  const toDate = (decimalHours: number) => {
    const d = new Date(date);
    const hours = Math.floor(decimalHours);
    const mins = Math.floor((decimalHours - hours) * 60);
    const secs = Math.floor(((decimalHours - hours) * 60 - mins) * 60);
    d.setHours(hours, mins, secs, 0);
    return d;
  };

  return {
    sunrise: toDate(sunriseDecimal),
    sunset: toDate(sunsetDecimal),
  };
}

export function getSolarCycleState(
  now: Date,
  coords?: { lat: number; lng: number } | null
): SolarCycleState {
  const { sunrise, sunset } = calculateSunTimes(
    now,
    coords?.lat ?? 24.7136,
    coords?.lng ?? 46.6753
  );

  const nowMs = now.getTime();
  const sunriseMs = sunrise.getTime();
  const sunsetMs = sunset.getTime();

  const isDaylight = nowMs >= sunriseMs && nowMs < sunsetMs;
  const hour = now.getHours();
  // Morning Adhkar period: Fajr (~03:30) until mid-afternoon (~15:00); Evening Adhkar after 15:00
  const isMorningPeriod = hour >= 3 && hour < 15;

  let progressPercent = 0;
  let remainingMs = 0;

  if (isDaylight) {
    const totalDayMs = sunsetMs - sunriseMs;
    const elapsedMs = nowMs - sunriseMs;
    progressPercent = Math.min(100, Math.max(0, (elapsedMs / totalDayMs) * 100));
    remainingMs = Math.max(0, sunsetMs - nowMs);
  } else {
    // Nighttime: either after today's sunset or before today's sunrise
    let nightStartMs: number;
    let nightEndMs: number;
    if (nowMs >= sunsetMs) {
      nightStartMs = sunsetMs;
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      nightEndMs = calculateSunTimes(
        tomorrow,
        coords?.lat ?? 24.7136,
        coords?.lng ?? 46.6753
      ).sunrise.getTime();
    } else {
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      nightStartMs = calculateSunTimes(
        yesterday,
        coords?.lat ?? 24.7136,
        coords?.lng ?? 46.6753
      ).sunset.getTime();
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

  const formatHm = (d: Date) =>
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  return {
    isDaylight,
    isMorningPeriod,
    progressPercent,
    sunriseTime: sunrise,
    sunsetTime: sunset,
    remainingHours,
    remainingMinutes,
    remainingSeconds,
    sunriseFormatted: formatHm(sunrise),
    sunsetFormatted: formatHm(sunset),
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
  isFriday: boolean;
  isLastThirdActive: boolean;
  duhaStartFormatted: string;
  duhaEndFormatted: string;
  lastThirdTimeFormatted12h: { time: string; period: 'am' | 'pm' };
  countdownText: string; // HH:MM:SS for dir="ltr"
}

function format12hParts(d: Date): { time: string; period: 'am' | 'pm' } {
  const h24 = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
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

export function getGoldenWindowState(
  now: Date,
  solar: SolarCycleState,
  coords?: { lat: number; lng: number } | null
): GoldenWindowState {
  const lat = coords?.lat ?? 24.7136;
  const lng = coords?.lng ?? 46.6753;

  const nowMs = now.getTime();
  const sunriseMs = solar.sunriseTime.getTime();
  const sunsetMs = solar.sunsetTime.getTime();
  const fajrOffsetMs = 75 * 60 * 1000; // ~1h15m before sunrise
  const ishaOffsetMs = 75 * 60 * 1000; // ~1h15m after sunset

  const todayFajrMs = sunriseMs - fajrOffsetMs;
  const duhaStartMs = sunriseMs + 15 * 60 * 1000;
  const dhuhrMs = (sunriseMs + sunsetMs) / 2;
  const duhaEndMs = dhuhrMs - 10 * 60 * 1000;
  const asrMs = dhuhrMs + (sunsetMs - dhuhrMs) * 0.56;
  const maghribMs = sunsetMs;
  const ishaMs = sunsetMs + ishaOffsetMs;

  const formatHm = (d: Date) =>
    `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  // Calculate current night's start (Maghrib) and end (Fajr) to divide by 3
  let nightStartMs: number;
  let nightEndMs: number;
  if (nowMs >= sunsetMs) {
    nightStartMs = sunsetMs;
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowSun = calculateSunTimes(tomorrow, lat, lng);
    nightEndMs = tomorrowSun.sunrise.getTime() - fajrOffsetMs;
  } else {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdaySun = calculateSunTimes(yesterday, lat, lng);
    nightStartMs = yesterdaySun.sunset.getTime();
    nightEndMs = todayFajrMs;
  }

  const lastThirdStartMs = nightStartMs + ((nightEndMs - nightStartMs) * 2) / 3;
  const isFriday = now.getDay() === 5;
  const isLastThirdActive = nowMs >= lastThirdStartMs && nowMs < nightEndMs;

  let type: GoldenWindowType;
  let countdownMs = 0;

  if (nowMs >= todayFajrMs && nowMs < duhaStartMs) {
    type = 'fajr';
    countdownMs = Math.max(0, sunriseMs - nowMs);
  } else if (nowMs >= duhaStartMs && nowMs < dhuhrMs) {
    type = 'duha';
    countdownMs = Math.max(0, duhaEndMs - nowMs);
  } else if (nowMs >= dhuhrMs && nowMs < asrMs) {
    type = 'dhuhr';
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
    isFriday,
    isLastThirdActive,
    duhaStartFormatted: formatHm(new Date(duhaStartMs)),
    duhaEndFormatted: formatHm(new Date(duhaEndMs)),
    lastThirdTimeFormatted12h: format12hParts(new Date(lastThirdStartMs)),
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
  coords: { lat: number; lng: number } | null | undefined,
  toggles: SunnahAlertToggles,
  language: 'ar' | 'en' | 'fr' | 'es' | 'tr' | 'ur' | 'id',
  daysAhead = 3
): ScheduledSunnahEvent[] {
  const lat = coords?.lat ?? 24.7136;
  const lng = coords?.lng ?? 46.6753;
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
    const dayDate = new Date(now);
    dayDate.setDate(now.getDate() + offset);
    const { sunrise, sunset } = calculateSunTimes(dayDate, lat, lng);
    const sunriseMs = sunrise.getTime();
    const sunsetMs = sunset.getTime();
    const dhuhrMs = (sunriseMs + sunsetMs) / 2;

    const nextDay = new Date(dayDate);
    nextDay.setDate(dayDate.getDate() + 1);
    const nextSun = calculateSunTimes(nextDay, lat, lng);
    const nextFajrMs = nextSun.sunrise.getTime() - 75 * 60 * 1000;

    if (toggles.rawatib12) {
      pushIfUpcoming('rawatib-fajr', sunriseMs - 65 * 60 * 1000);
      pushIfUpcoming('rawatib-dhuhr-pre', dhuhrMs - 10 * 60 * 1000);
      pushIfUpcoming('rawatib-dhuhr-post', dhuhrMs + 25 * 60 * 1000);
      pushIfUpcoming('rawatib-maghrib', sunsetMs + 18 * 60 * 1000);
      pushIfUpcoming('rawatib-isha', sunsetMs + 88 * 60 * 1000);
    }

    if (toggles.duhaAndWitr) {
      pushIfUpcoming('duha', sunriseMs + 25 * 60 * 1000);
      pushIfUpcoming('witr', sunsetMs + 125 * 60 * 1000);
    }

    if (toggles.fridayHour && dayDate.getDay() === 5) {
      pushIfUpcoming('friday-hour', sunsetMs - 60 * 60 * 1000);
    }

    if (toggles.lastThirdNight) {
      const lastThirdMs = sunsetMs + ((nextFajrMs - sunsetMs) * 2) / 3;
      pushIfUpcoming('last-third', lastThirdMs);
    }
  }

  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}


