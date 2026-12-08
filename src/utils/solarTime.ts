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
