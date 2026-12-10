import type { LanguageCode, LocationSelection } from '../types/hisn';
import { findCountryByCode, getLocalizedCountryName, WORLD_COUNTRIES } from '../data/worldCountries';

const LOCATION_STORAGE_KEY = 'hisn_location_selection_v1';
const COORDS_STORAGE_KEY = 'hisn_user_coords_v1';

export const DEFAULT_LOCATION: LocationSelection = {
  mode: 'country',
  countryCode: 'SA',
  nameAr: 'المملكة العربية السعودية',
  nameEn: 'Saudi Arabia',
  lat: 24.7136,
  lng: 46.6753,
  tz: 'Asia/Riyadh',
};

export function loadSavedLocation(): LocationSelection | null {
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocationSelection;
      if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        return parsed;
      }
    }
    const legacyRaw = localStorage.getItem(COORDS_STORAGE_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as { lat: number; lng: number };
      if (typeof legacy.lat === 'number' && typeof legacy.lng === 'number') {
        return {
          mode: 'auto',
          lat: legacy.lat,
          lng: legacy.lng,
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        };
      }
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

export function saveLocationSelection(loc: LocationSelection): void {
  try {
    localStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(loc));
    localStorage.setItem(
      COORDS_STORAGE_KEY,
      JSON.stringify({ lat: loc.lat, lng: loc.lng, tz: loc.tz, countryCode: loc.countryCode })
    );
  } catch {
    // Ignore storage error
  }
}

export function getLocationDisplayName(
  loc: LocationSelection | null | undefined,
  lang: LanguageCode,
  autoLabel: string
): string {
  if (!loc) {
    const fallback = WORLD_COUNTRIES[0];
    return getLocalizedCountryName(fallback, lang);
  }
  if (loc.countryCode) {
    const country = findCountryByCode(loc.countryCode);
    if (country) return getLocalizedCountryName(country, lang);
  }
  if (lang === 'ar' && loc.nameAr) return loc.nameAr;
  if (loc.nameEn) return loc.nameEn;
  return autoLabel;
}

/**
 * Resolves nearest world country roughly by timezone string if GPS provides coordinates without country code
 */
function matchCountryByTimezone(tz?: string): (typeof WORLD_COUNTRIES)[number] | undefined {
  if (!tz) return undefined;
  return WORLD_COUNTRIES.find((c) => c.tz === tz);
}

/**
 * Attempts browser GPS first, then safely falls back to GeoJS IP geolocation.
 */
export async function detectAutoLocation(): Promise<LocationSelection | null> {
  const browserTz =
    typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;

  // 1. Try Browser GPS Geolocation
  if (typeof navigator !== 'undefined' && 'geolocation' in navigator) {
    const gpsResult = await new Promise<LocationSelection | null>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const matched = matchCountryByTimezone(browserTz);
          resolve({
            mode: 'auto',
            countryCode: matched?.code,
            nameAr: matched?.ar,
            nameEn: matched?.en,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            tz: browserTz || matched?.tz,
          });
        },
        () => resolve(null),
        { timeout: 4500, maximumAge: 600000 }
      );
    });
    if (gpsResult) return gpsResult;
  }

  // 2. Fallback to lightweight IP geolocation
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
        latitude?: string;
        longitude?: string;
        timezone?: string;
      };
      const lat = Number(data.latitude);
      const lng = Number(data.longitude);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
        const matched = findCountryByCode(data.country_code);
        return {
          mode: 'auto',
          countryCode: matched?.code ?? data.country_code,
          nameAr: matched?.ar,
          nameEn: matched?.en ?? data.country,
          lat,
          lng,
          tz: data.timezone || matched?.tz || browserTz,
        };
      }
    }
  } catch {
    // Offline or blocked — silent fallback
  }

  // 3. Fallback by browser IANA timezone if matching a known country
  const tzMatch = matchCountryByTimezone(browserTz);
  if (tzMatch) {
    return {
      mode: 'auto',
      countryCode: tzMatch.code,
      nameAr: tzMatch.ar,
      nameEn: tzMatch.en,
      lat: tzMatch.lat,
      lng: tzMatch.lng,
      tz: tzMatch.tz,
    };
  }

  return null;
}
