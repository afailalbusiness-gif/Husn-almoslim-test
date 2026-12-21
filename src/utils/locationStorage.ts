import type { LanguageCode, LocationSelection } from '../types/hisn';
import { findCountryByCode, getLocalizedCountryName, WORLD_COUNTRIES } from '../data/worldCountries';
import {
  detectLocationByTimezoneSync,
  detectLocationOfflineFirst,
} from '../services/prayerTimes';

const LOCATION_STORAGE_KEY = 'hisn_location_selection_v1';
const COORDS_STORAGE_KEY = 'hisn_user_coords_v1';

export const DEFAULT_LOCATION: LocationSelection = {
  mode: 'country',
  countryCode: 'SA',
  nameAr: 'المملكة العربية السعودية',
  nameEn: 'Saudi Arabia',
  cityId: 'sa-riyadh',
  cityNameAr: 'الرياض',
  cityNameEn: 'Riyadh',
  lat: 24.7136,
  lng: 46.6753,
  tz: 'Asia/Riyadh',
  calculationMethod: 'umm_al_qura',
};

export function loadSavedLocation(): LocationSelection | null {
  try {
    const raw = localStorage.getItem(LOCATION_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocationSelection;
      if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
        const matched = parsed.countryCode ? findCountryByCode(parsed.countryCode) : undefined;
        return {
          ...parsed,
          tz: parsed.tz || matched?.tz,
          calculationMethod: parsed.calculationMethod || matched?.calculationMethod,
        };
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
      JSON.stringify({
        lat: loc.lat,
        lng: loc.lng,
        tz: loc.tz,
        countryCode: loc.countryCode,
        calculationMethod: loc.calculationMethod,
        cityId: loc.cityId,
        cityNameAr: loc.cityNameAr,
        cityNameEn: loc.cityNameEn,
        adjustments: loc.adjustments,
      })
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
  const cityName =
    lang === 'ar'
      ? (loc.cityNameAr || loc.cityNameEn)
      : (loc.cityNameEn || loc.cityNameAr);

  let countryName = '';
  if (loc.countryCode) {
    const country = findCountryByCode(loc.countryCode);
    if (country) countryName = getLocalizedCountryName(country, lang);
  }
  if (!countryName) {
    countryName = lang === 'ar' ? (loc.nameAr || '') : (loc.nameEn || '');
  }

  if (cityName && countryName) {
    return `${cityName}، ${countryName}`;
  }
  if (cityName) return cityName;
  if (countryName) return countryName;
  return autoLabel;
}

export { detectLocationByTimezoneSync };

export async function detectAutoLocation(
  onInstantMatch?: (loc: LocationSelection) => void
): Promise<LocationSelection> {
  return detectLocationOfflineFirst(onInstantMatch);
}
