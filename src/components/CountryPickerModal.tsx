import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Compass, Globe, Loader2, MapPin, Search, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type LanguageCode, type LocationSelection } from '../types/hisn';
import type { Translations } from '../data/i18n';
import {
  getLocalizedCountryName,
  WORLD_COUNTRIES,
  type WorldCountry,
} from '../data/worldCountries';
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

  const isRtl = isRtlLanguage(language);
  const now = new Date();

  const sortedAndFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const mapped = WORLD_COUNTRIES.map((c) => ({
      country: c,
      localized: getLocalizedCountryName(c, language),
    }));

    const filtered = q
      ? mapped.filter(
          ({ country, localized }) =>
            localized.toLowerCase().includes(q) ||
            country.ar.toLowerCase().includes(q) ||
            country.en.toLowerCase().includes(q) ||
            country.code.toLowerCase().includes(q)
        )
      : mapped;

    return filtered;
  }, [query, language]);

  const handleChooseCountry = (country: WorldCountry) => {
    onSelectLocation({
      mode: 'country',
      countryCode: country.code,
      nameAr: country.ar,
      nameEn: country.en,
      lat: country.lat,
      lng: country.lng,
      tz: country.tz,
      calculationMethod: country.calculationMethod,
    });
    setErrorMsg(null);
    onClose();
  };

  const handleAutoDetect = async () => {
    setIsDetecting(true);
    setErrorMsg(null);
    try {
      const detected = await detectAutoLocation((instantLoc) => {
        onSelectLocation(instantLoc);
      });
      onSelectLocation(detected);
      onClose();
    } catch {
      onClose();
    } finally {
      setIsDetecting(false);
    }
  };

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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overscroll-contain"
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
            className="w-[92vw] max-w-md max-h-[85dvh] flex flex-col overflow-hidden glass-strong rounded-3xl border shadow-2xl"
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
                      {WORLD_COUNTRIES.length} {t.locationCountriesCountLabel}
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
                  placeholder={t.locationSearchPlaceholder}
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

              {/* Auto-Detect Button (GPS / IP) */}
              <button
                type="button"
                onClick={() => void handleAutoDetect()}
                disabled={isDetecting}
                className="touch-pan-y select-none w-full min-h-[44px] py-2.5 px-3.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98] disabled:opacity-60"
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
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Compass className="w-4 h-4 shrink-0" />
                )}
                <span>{isDetecting ? t.locationAutoDetecting : t.locationAutoDetectBtn}</span>
              </button>

              {errorMsg && (
                <p className="text-[11px] font-medium text-center" style={{ color: 'var(--warning-text)' }}>{errorMsg}</p>
              )}
            </div>

            {/* Scrollable World Countries List */}
            <div className="overflow-y-auto overscroll-contain flex-1 p-3 space-y-1.5">
              {sortedAndFiltered.length === 0 ? (
                <div
                  className="py-10 text-center text-xs sm:text-sm"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {t.locationNoResults}
                </div>
              ) : (
                sortedAndFiltered.map(({ country, localized }) => {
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
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
