import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Globe,
  Loader2,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import {
  isRtlLanguage,
  type LanguageCode,
  type LocationSelection,
  type PrayerTimeAdjustments,
} from '../types/hisn';
import type { Translations } from '../data/i18n';
import {
  findCountryByCode,
  getLocalizedCountryName,
  WORLD_COUNTRIES,
  type WorldCountry,
} from '../data/worldCountries';
import {
  findCitiesByCountry,
  findNearestCity,
  MAJOR_CITIES,
  type MajorCity,
} from '../data/majorCities';
import { detectAutoLocation } from '../utils/locationStorage';
import { formatHmInTz } from '../utils/solarTime';
import { useBodyScrollLock } from '../utils/scrollLock';

interface CountryPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  t: Translations;
  language: LanguageCode;
  currentLocation: LocationSelection;
  onSelectLocation: (loc: LocationSelection) => void;
}

const ADJUSTMENT_KEYS: {
  key: keyof PrayerTimeAdjustments;
  ar: string;
  en: string;
}[] = [
  { key: 'sunrise', ar: 'الشروق', en: 'Sunrise' },
  { key: 'sunset', ar: 'الغروب', en: 'Sunset' },
  { key: 'fajr', ar: 'الفجر', en: 'Fajr' },
  { key: 'dhuhr', ar: 'الظهر', en: 'Dhuhr' },
  { key: 'asr', ar: 'العصر', en: 'Asr' },
  { key: 'maghrib', ar: 'المغرب', en: 'Maghrib' },
  { key: 'isha', ar: 'العشاء', en: 'Isha' },
];

export const CountryPickerModal: React.FC<CountryPickerModalProps> = ({
  isOpen,
  onClose,
  t,
  language,
  currentLocation,
  onSelectLocation,
}) => {
  useBodyScrollLock(isOpen);
  const [query, setQuery] = useState('');
  const [isDetecting, setIsDetecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showAdjustments, setShowAdjustments] = useState(false);

  const isRtl = isRtlLanguage(language);
  const now = new Date();

  // Active country resolution
  const activeCountry: WorldCountry = useMemo(() => {
    return (
      (currentLocation.countryCode ? findCountryByCode(currentLocation.countryCode) : undefined) ??
      WORLD_COUNTRIES[0]
    );
  }, [currentLocation.countryCode]);

  // Cities for currently active country
  const countryCities = useMemo(() => {
    return findCitiesByCountry(activeCountry.code);
  }, [activeCountry.code]);

  // Countries and cities filtered by search query
  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        matchedCities: [] as MajorCity[],
        matchedCountries: WORLD_COUNTRIES.map((c) => ({
          country: c,
          localized: getLocalizedCountryName(c, language),
        })),
      };
    }

    const matchedCities = MAJOR_CITIES.filter(
      (c) =>
        c.ar.toLowerCase().includes(q) ||
        c.en.toLowerCase().includes(q) ||
        c.countryCode.toLowerCase().includes(q)
    );

    const matchedCountries = WORLD_COUNTRIES.map((c) => ({
      country: c,
      localized: getLocalizedCountryName(c, language),
    })).filter(
      ({ country, localized }) =>
        localized.toLowerCase().includes(q) ||
        country.ar.toLowerCase().includes(q) ||
        country.en.toLowerCase().includes(q) ||
        country.code.toLowerCase().includes(q)
    );

    return { matchedCities, matchedCountries };
  }, [query, language]);

  const handleChooseCountry = (country: WorldCountry) => {
    const nearestCity = findNearestCity(country.lat, country.lng, country.code);
    onSelectLocation({
      ...currentLocation,
      mode: 'country',
      countryCode: country.code,
      nameAr: country.ar,
      nameEn: country.en,
      cityId: nearestCity?.id,
      cityNameAr: nearestCity?.ar,
      cityNameEn: nearestCity?.en,
      lat: nearestCity?.lat ?? country.lat,
      lng: nearestCity?.lng ?? country.lng,
      tz: nearestCity?.tz ?? country.tz,
      calculationMethod: country.calculationMethod,
    });
    setErrorMsg(null);
  };

  const handleChooseCity = (city: MajorCity) => {
    const parentCountry = findCountryByCode(city.countryCode) ?? activeCountry;
    onSelectLocation({
      ...currentLocation,
      mode: 'country',
      countryCode: parentCountry.code,
      nameAr: parentCountry.ar,
      nameEn: parentCountry.en,
      cityId: city.id,
      cityNameAr: city.ar,
      cityNameEn: city.en,
      lat: city.lat,
      lng: city.lng,
      tz: city.tz || parentCountry.tz,
      calculationMethod: parentCountry.calculationMethod,
    });
    setErrorMsg(null);
  };

  const handleAutoDetect = async () => {
    setIsDetecting(true);
    setErrorMsg(null);
    try {
      const detected = await detectAutoLocation((instantLoc) => {
        onSelectLocation(instantLoc);
      });
      onSelectLocation(detected);
    } catch {
      setErrorMsg(
        language === 'ar'
          ? 'تعذر تحديد الموقع الجغرافي، يرجى تفعيل إذن الموقع أو اختيار مدينتك يدوياً.'
          : 'Could not access GPS. Please check location permissions or choose your city below.'
      );
    } finally {
      setIsDetecting(false);
    }
  };

  const handleAdjustmentChange = (key: keyof PrayerTimeAdjustments, delta: number) => {
    const currentVal = currentLocation.adjustments?.[key] ?? 0;
    const newVal = Math.max(-60, Math.min(60, currentVal + delta));
    const newAdjustments: PrayerTimeAdjustments = {
      ...currentLocation.adjustments,
      [key]: newVal,
    };
    onSelectLocation({
      ...currentLocation,
      adjustments: newAdjustments,
    });
  };

  const handleResetAdjustments = () => {
    onSelectLocation({
      ...currentLocation,
      adjustments: undefined,
    });
  };

  const hasActiveAdjustments = useMemo(() => {
    if (!currentLocation.adjustments) return false;
    return Object.values(currentLocation.adjustments).some((v) => typeof v === 'number' && v !== 0);
  }, [currentLocation.adjustments]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overscroll-contain"
          role="dialog"
          aria-modal="true"
          aria-label={t.locationModalTitle}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            dir={isRtl ? 'rtl' : 'ltr'}
            className="w-[94vw] max-w-lg max-h-[88dvh] flex flex-col overflow-hidden glass-strong rounded-3xl border shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-surface-strong)',
              borderColor: 'var(--border-luminous)',
            }}
          >
            {/* Sticky Modal Header */}
            <div
              className="sticky top-0 z-30 shrink-0 px-5 py-4 border-b space-y-3"
              style={{
                backgroundColor: 'var(--bg-surface-strong)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                      borderColor: 'var(--border-luminous)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Globe className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2
                      className="text-sm sm:text-base font-bold whitespace-normal break-words leading-snug"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {t.locationModalTitle}
                    </h2>
                    <p className="text-[11px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {language === 'ar'
                        ? `${currentLocation.cityNameAr ? `${currentLocation.cityNameAr}، ` : ''}${currentLocation.nameAr || activeCountry.ar}`
                        : `${currentLocation.cityNameEn ? `${currentLocation.cityNameEn}, ` : ''}${currentLocation.nameEn || getLocalizedCountryName(activeCountry, language)}`}{' '}
                      ({formatHmInTz(now, currentLocation.tz)})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="touch-pan-y select-none min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                  style={{ color: 'var(--text-muted)' }}
                />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    language === 'ar'
                      ? 'ابحث باسم المدينة أو الدولة (تطوان، الرباط، مكة، القاهرة...)'
                      : 'Search city or country (e.g. Tetouan, Rabat, Makkah, Cairo)...'
                  }
                  className="w-full h-10 ps-10 pe-9 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute top-1/2 -translate-y-1/2 end-2 w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={t.clearSearch}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Action Buttons: GPS Auto-Detect & Adjustments Stepper Toggle */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => void handleAutoDetect()}
                  disabled={isDetecting}
                  className="touch-pan-y select-none min-h-[42px] py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98] disabled:opacity-60"
                  style={{
                    backgroundColor:
                      currentLocation.mode === 'auto'
                        ? 'rgba(var(--accent-rgb), 0.16)'
                        : 'rgba(var(--accent-gold-rgb), 0.1)',
                    borderColor:
                      currentLocation.mode === 'auto'
                        ? 'var(--accent)'
                        : 'rgba(var(--accent-gold-rgb), 0.35)',
                    color: currentLocation.mode === 'auto' ? 'var(--accent)' : 'var(--accent-gold)',
                  }}
                >
                  {isDetecting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="whitespace-normal break-words leading-snug text-center">
                    {isDetecting ? t.locationAutoDetecting : t.locationAutoDetectBtn}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowAdjustments((prev) => !prev)}
                  className="touch-pan-y select-none min-h-[42px] py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all active:scale-[0.98]"
                  style={{
                    backgroundColor: showAdjustments
                      ? 'rgba(var(--accent-rgb), 0.18)'
                      : 'var(--bg-surface)',
                    borderColor: showAdjustments ? 'var(--accent)' : 'var(--border-subtle)',
                    color: showAdjustments ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <Sliders className="w-3.5 h-3.5 shrink-0" />
                  <span className="whitespace-normal break-words leading-snug text-center">
                    {language === 'ar' ? 'تعديل بالدقائق' : 'Minute Adjust'}
                  </span>
                  {hasActiveAdjustments && (
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: 'var(--accent-gold)' }}
                    />
                  )}
                  {showAdjustments ? (
                    <ChevronUp className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  )}
                </button>
              </div>

              {/* Expandable Minute Adjustments Stepper Panel */}
              <AnimatePresence>
                {showAdjustments && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden rounded-2xl border p-3 space-y-2.5"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                        {language === 'ar'
                          ? 'ضبط دقيق لمواقيت الشروق والغروب والصلوات (+/- دقيقة):'
                          : 'Fine-tune Sunrise, Sunset & Prayer times (+/- min):'}
                      </span>
                      {hasActiveAdjustments && (
                        <button
                          type="button"
                          onClick={handleResetAdjustments}
                          className="flex items-center gap-1 text-[11px] font-semibold cursor-pointer underline hover:opacity-80"
                          style={{ color: 'var(--accent-gold)' }}
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{language === 'ar' ? 'إعادة الضبط' : 'Reset'}</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {ADJUSTMENT_KEYS.map(({ key, ar, en }) => {
                        const val = currentLocation.adjustments?.[key] ?? 0;
                        const label = language === 'ar' ? ar : en;
                        return (
                          <div
                            key={key}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-xs"
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              borderColor:
                                val !== 0 ? 'var(--accent-gold)' : 'var(--border-subtle)',
                            }}
                          >
                            <span className="font-medium" style={{ color: 'var(--text-primary)' }}>
                              {label}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleAdjustmentChange(key, -1)}
                                className="w-6 h-6 rounded-lg border flex items-center justify-center cursor-pointer active:scale-95"
                                style={{
                                  backgroundColor: 'var(--bg-canvas)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-secondary)',
                                }}
                                aria-label={`Decrease ${label}`}
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span
                                className="min-w-[42px] text-center font-bold tabular-nums text-[11px]"
                                style={{
                                  color:
                                    val > 0
                                      ? 'var(--accent-gold)'
                                      : val < 0
                                        ? 'var(--accent)'
                                        : 'var(--text-secondary)',
                                }}
                                dir="ltr"
                              >
                                {val > 0 ? `+${val}` : val} {language === 'ar' ? 'د' : 'm'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleAdjustmentChange(key, 1)}
                                className="w-6 h-6 rounded-lg border flex items-center justify-center cursor-pointer active:scale-95"
                                style={{
                                  backgroundColor: 'var(--bg-canvas)',
                                  borderColor: 'var(--border-subtle)',
                                  color: 'var(--text-secondary)',
                                }}
                                aria-label={`Increase ${label}`}
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {errorMsg && (
                <p
                  className="text-[11px] font-medium text-center"
                  style={{ color: 'var(--warning-text)' }}
                >
                  {errorMsg}
                </p>
              )}

              {/* Major Cities Quick Chips for Selected Country */}
              {countryCities.length > 0 && !query && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                      <Building2 className="w-3 h-3" />
                      <span>
                        {language === 'ar' ? 'المدن الرئيسية في' : 'Major cities in'}{' '}
                        {getLocalizedCountryName(activeCountry, language)}:
                      </span>
                    </span>
                    <span className="text-[10px] opacity-75" style={{ color: 'var(--text-muted)' }}>
                      {countryCities.length} {language === 'ar' ? 'مدينة' : 'cities'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar text-xs">
                    {countryCities.map((city) => {
                      const isCityActive =
                        currentLocation.cityId === city.id ||
                        (Math.abs(currentLocation.lat - city.lat) < 0.05 &&
                          Math.abs(currentLocation.lng - city.lng) < 0.05);

                      return (
                        <button
                          key={city.id}
                          type="button"
                          onClick={() => handleChooseCity(city)}
                          className="shrink-0 px-3 py-1.5 rounded-xl border font-medium cursor-pointer transition-all active:scale-95 flex items-center gap-1.5"
                          style={{
                            backgroundColor: isCityActive
                              ? 'var(--accent)'
                              : 'var(--bg-surface)',
                            borderColor: isCityActive ? 'var(--accent)' : 'var(--border-subtle)',
                            color: isCityActive
                              ? 'var(--accent-contrast)'
                              : 'var(--text-primary)',
                          }}
                        >
                          <span>{language === 'ar' ? city.ar : city.en}</span>
                          {isCityActive && <Check className="w-3 h-3 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Scrollable Results List (Matched Cities + Countries) */}
            <div className="overflow-y-auto overscroll-contain flex-1 px-3 pt-3 pb-10 space-y-2 scroll-bottom-mist">
              {/* If search query matched any cities directly */}
              {searchResults.matchedCities.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold px-1" style={{ color: 'var(--accent-gold)' }}>
                    {language === 'ar' ? 'المدن المطابقة للبحث:' : 'Matching Cities:'}
                  </div>
                  {searchResults.matchedCities.map((city) => {
                    const parentCountry = findCountryByCode(city.countryCode);
                    const isSelected =
                      currentLocation.cityId === city.id ||
                      (Math.abs(currentLocation.lat - city.lat) < 0.03 &&
                        Math.abs(currentLocation.lng - city.lng) < 0.03);

                    return (
                      <button
                        key={city.id}
                        type="button"
                        onClick={() => handleChooseCity(city)}
                        className="touch-pan-y select-none w-full min-h-[44px] px-3.5 py-2 rounded-2xl border flex items-center justify-between gap-3 text-start transition-colors cursor-pointer"
                        style={{
                          backgroundColor: isSelected
                            ? 'rgba(var(--accent-rgb), 0.16)'
                            : 'var(--bg-surface)',
                          borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            className="w-8 h-8 rounded-xl border flex items-center justify-center text-[10px] font-bold shrink-0"
                            style={{
                              backgroundColor: isSelected ? 'var(--accent)' : 'var(--bg-canvas)',
                              borderColor: 'var(--border-subtle)',
                              color: isSelected
                                ? 'var(--accent-contrast)'
                                : 'var(--text-secondary)',
                            }}
                          >
                            <Building2 className="w-4 h-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs sm:text-sm font-semibold whitespace-normal break-words leading-snug">
                              {language === 'ar' ? city.ar : city.en}
                              {parentCountry && (
                                <span className="opacity-70 text-[11px] font-normal mx-1.5">
                                  ({language === 'ar' ? parentCountry.ar : parentCountry.en})
                                </span>
                              )}
                            </div>
                            <div
                              className="text-[10px] tabular-nums opacity-65"
                              style={{ color: 'var(--text-muted)' }}
                              dir="ltr"
                            >
                              {city.lat.toFixed(2)}°N, {city.lng.toFixed(2)}°E
                            </div>
                          </div>
                        </div>

                        {isSelected && (
                          <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Countries List */}
              <div className="space-y-1.5">
                {searchResults.matchedCities.length > 0 && searchResults.matchedCountries.length > 0 && (
                  <div className="text-[11px] font-bold px-1 pt-2" style={{ color: 'var(--text-muted)' }}>
                    {language === 'ar' ? 'الدول المتاحة:' : 'Countries:'}
                  </div>
                )}

                {searchResults.matchedCountries.length === 0 && searchResults.matchedCities.length === 0 ? (
                  <div
                    className="py-10 text-center text-xs sm:text-sm"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {t.locationNoResults}
                  </div>
                ) : (
                  searchResults.matchedCountries.map(({ country, localized }) => {
                    const isSelected =
                      currentLocation.countryCode?.toUpperCase() === country.code.toUpperCase() &&
                      currentLocation.mode === 'country';
                    const localTime = formatHmInTz(now, country.tz);

                    return (
                      <button
                        key={country.code}
                        type="button"
                        onClick={() => handleChooseCountry(country)}
                        className="touch-pan-y select-none w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-start transition-colors cursor-pointer"
                        style={{
                          backgroundColor: isSelected
                            ? 'rgba(var(--accent-rgb), 0.16)'
                            : 'var(--bg-surface)',
                          borderColor: isSelected ? 'var(--accent)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            className="w-8 h-8 rounded-xl border flex items-center justify-center text-[10px] font-bold shrink-0 tracking-wider"
                            style={{
                              backgroundColor: isSelected
                                ? 'var(--accent)'
                                : 'var(--bg-canvas)',
                              borderColor: 'var(--border-subtle)',
                              color: isSelected
                                ? 'var(--accent-contrast)'
                                : 'var(--text-secondary)',
                            }}
                            dir="ltr"
                          >
                            {country.code}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs sm:text-sm font-semibold whitespace-normal break-words leading-snug">
                              {localized}
                            </div>
                            {language !== 'en' && (
                              <div
                                className="text-[10px] whitespace-normal break-words leading-snug opacity-70"
                                style={{ color: 'var(--text-muted)' }}
                                dir="ltr"
                              >
                                {country.en}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums opacity-85"
                            style={{ color: 'var(--text-secondary)' }}
                            dir="ltr"
                          >
                            <MapPin className="w-3 h-3 opacity-65" />
                            {localTime}
                          </span>
                          {isSelected && (
                            <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Footer with confirmation button */}
            <div
              className="sticky bottom-0 z-30 shrink-0 px-5 py-3 border-t flex items-center justify-between gap-3"
              style={{
                backgroundColor: 'var(--bg-surface-strong)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="min-w-0 text-xs leading-snug whitespace-normal break-words">
                <span className="opacity-75" style={{ color: 'var(--text-muted)' }}>
                  {language === 'ar' ? 'الموقع النشط: ' : 'Active: '}
                </span>
                <strong className="font-bold whitespace-normal break-words" style={{ color: 'var(--accent-gold)' }}>
                  {language === 'ar'
                    ? `${currentLocation.cityNameAr ? `${currentLocation.cityNameAr}، ` : ''}${currentLocation.nameAr || activeCountry.ar}`
                    : `${currentLocation.cityNameEn ? `${currentLocation.cityNameEn}, ` : ''}${currentLocation.nameEn || getLocalizedCountryName(activeCountry, language)}`}
                </strong>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-xl font-bold text-xs cursor-pointer shadow-md active:scale-95"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {language === 'ar' ? 'تم واعتماد' : 'Confirm'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
