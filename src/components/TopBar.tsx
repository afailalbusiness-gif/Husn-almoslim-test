import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  Compass,
  Globe,
  Heart,
  MapPin,
  Search,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { isRtlLanguage, type ActiveScreen, type LanguageCode, type LocationSelection, type UiStyleMode } from '../types/hisn';
import { SUPPORTED_LANGUAGES, type Translations } from '../data/i18n';
import { WORLD_COUNTRIES, getLocalizedCountryName, type WorldCountry } from '../data/worldCountries';
import { detectAutoLocation, getLocationDisplayName } from '../utils/locationStorage';
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';
import { BottomNav } from './BottomNav';

interface TopBarProps {
  t: Translations;
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  activeScreen: ActiveScreen;
  onSelectScreen: (screen: ActiveScreen) => void;
  onOpenSettings: () => void;
  isSettingsOpen: boolean;
  barsVisible: boolean;
  favoritesCount: number;
  activeRemindersCount: number;
  floatingTasbihEnabled: boolean;
  onToggleFloatingTasbih: () => void;
  location?: LocationSelection;
  onSelectLocation?: (loc: LocationSelection) => void;
  introReady?: boolean;
  uiStyle?: UiStyleMode;
}

const isAndroidNative =
  typeof window !== 'undefined' && Boolean((window as any).HisnNative);

const TASBIH_LABELS: Record<LanguageCode, string> = {
  ar: 'مِسْبَحَة',
  en: 'Tasbih',
  fr: 'Tasbih',
  es: 'Tasbih',
  tr: 'Zikir',
  ur: 'تسبیح',
  id: 'Tasbih',
};

export const TopBar: React.FC<TopBarProps> = ({
  t,
  language,
  onSelectLanguage,
  activeScreen,
  onSelectScreen,
  onOpenSettings,
  isSettingsOpen,
  barsVisible,
  favoritesCount,
  activeRemindersCount,
  floatingTasbihEnabled,
  onToggleFloatingTasbih,
  location,
  onSelectLocation,
  introReady = true,
  uiStyle = 'classic',
}) => {
  const [isStatsChallengeMenuOpen, setIsStatsChallengeMenuOpen] = useState(false);
  const [isLangCountryModalOpen, setIsLangCountryModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'language' | 'country'>('language');
  const [countryQuery, setCountryQuery] = useState('');
  const [isDetecting, setIsDetecting] = useState(false);
  const [countryError, setCountryError] = useState<string | null>(null);
  const [showTasbihIntroRipple, setShowTasbihIntroRipple] = useState(false);
  const hasStartedTasbihIntroRef = useRef(false);

  useEffect(() => {
    if (!introReady) return;
    if (floatingTasbihEnabled) {
      hasStartedTasbihIntroRef.current = true;
      setShowTasbihIntroRipple(false);
      return;
    }
    if (hasStartedTasbihIntroRef.current) return;
    hasStartedTasbihIntroRef.current = true;
    setShowTasbihIntroRipple(true);
    const timer = window.setTimeout(() => {
      setShowTasbihIntroRipple(false);
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [introReady, floatingTasbihEnabled]);

  const tasbihRippleActive = showTasbihIntroRipple && !floatingTasbihEnabled;

  const isRtl = isRtlLanguage(language);
  const currentLocationLabel = getLocationDisplayName(
    location,
    language,
    t.locationAutoDetectedLabel
  );

  useEffect(() => {
    const openCountryTab = () => {
      setModalTab('country');
      setIsLangCountryModalOpen(true);
    };
    window.addEventListener('hisn-open-country-picker', openCountryTab);
    return () => window.removeEventListener('hisn-open-country-picker', openCountryTab);
  }, []);

  useBodyScrollLock(isStatsChallengeMenuOpen || isLangCountryModalOpen);
  useBackCloseHandler(isLangCountryModalOpen, () => setIsLangCountryModalOpen(false));
  useBackCloseHandler(isStatsChallengeMenuOpen, () => setIsStatsChallengeMenuOpen(false));

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    const mapped = WORLD_COUNTRIES.map((c) => ({
      country: c,
      localized: getLocalizedCountryName(c, language),
    }));
    if (!q) return mapped;
    return mapped.filter(
      ({ country, localized }) =>
        localized.toLowerCase().includes(q) ||
        country.ar.toLowerCase().includes(q) ||
        country.en.toLowerCase().includes(q) ||
        country.code.toLowerCase().includes(q)
    );
  }, [countryQuery, language]);

  const handleChooseCountry = (country: WorldCountry) => {
    onSelectLocation?.({
      mode: 'country',
      countryCode: country.code,
      nameAr: country.ar,
      nameEn: country.en,
      lat: country.lat,
      lng: country.lng,
      tz: country.tz,
      calculationMethod: country.calculationMethod,
    });
    setCountryError(null);
    setIsLangCountryModalOpen(false);
  };

  const handleAutoDetect = async () => {
    setIsDetecting(true);
    setCountryError(null);
    try {
      const detected = await detectAutoLocation((instantLoc) => {
        onSelectLocation?.(instantLoc);
      });
      onSelectLocation?.(detected);
      setIsLangCountryModalOpen(false);
    } catch {
      setIsLangCountryModalOpen(false);
    } finally {
      setIsDetecting(false);
    }
  };

  const isIosGlass = uiStyle === 'ios-glass';
  const isHeritage = uiStyle === 'islamic-heritage';

  const navItems: {
    id: ActiveScreen;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      id: 'chapters',
      label: t.navChapters,
      icon: isIosGlass ? (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor" aria-hidden="true">
          <path d="M11.2 6.2C9.3 4.9 6.3 4.5 3.4 5.1A1.2 1.2 0 0 0 2.5 6.3V17.9a1.2 1.2 0 0 0 1.4 1.2c2.6-.5 5.4-.1 7.3 1.2V6.2Z" />
          <path d="M12.8 6.2c1.9-1.3 4.9-1.7 7.8-1.1a1.2 1.2 0 0 1 .9 1.2v11.6a1.2 1.2 0 0 1-1.4 1.2c-2.6-.5-5.4-.1-7.3 1.2V6.2Z" opacity="0.72" />
        </svg>
      ) : isHeritage ? (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" aria-hidden="true">
          <path d="M12 2.5l9.5 9.5L12 21.5 2.5 12 12 2.5z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M11.4 8.5C10.2 7.8 8.7 7.6 7.4 7.9v7.7c1.3-.3 2.8-.1 4 .6V8.5zm1.2 0c1.2-.7 2.7-.9 4-.6v7.7c-1.3-.3-2.8-.1-4 .6V8.5z" fill="currentColor" />
        </svg>
      ) : (
        <BookOpen className="w-4 h-4" />
      ),
    },
    {
      id: 'favorites',
      label: t.navFavorites,
      icon: isIosGlass ? (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor" aria-hidden="true">
          <path d="M12 21.2s-8.2-4.8-8.2-11.2C3.8 6.8 6.3 4.5 9.2 4.5c1.6 0 2.8.8 2.8 1.9 0-1.1 1.2-1.9 2.8-1.9 2.9 0 5.4 2.3 5.4 5.5 0 6.4-8.2 11.2-8.2 11.2z" />
        </svg>
      ) : isHeritage ? (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" aria-hidden="true">
          <path d="M12 2.5l9.5 9.5L12 21.5 2.5 12 12 2.5z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 16.8s-4.5-2.7-4.5-6c0-1.7 1.3-3 2.8-3 .8 0 1.4.4 1.7 1 .3-.6.9-1 1.7-1 1.5 0 2.8 1.3 2.8 3 0 3.3-4.5 6-4.5 6z" fill="currentColor" />
        </svg>
      ) : (
        <Heart className="w-4 h-4" />
      ),
      count: favoritesCount > 0 ? favoritesCount : undefined,
    },
    {
      id: 'remind',
      label: t.navRemind,
      icon: isIosGlass ? (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="currentColor" aria-hidden="true">
          <path d="M12 3a6.5 6.5 0 0 0-6.5 6.5v3.8L3.7 15.8A1 1 0 0 0 4.5 17.5h15a1 1 0 0 0 .8-1.7l-1.8-2.5V9.5A6.5 6.5 0 0 0 12 3zm0 18.2a2.8 2.8 0 0 0 2.6-1.8H9.4a2.8 2.8 0 0 0 2.6 1.8z" />
        </svg>
      ) : isHeritage ? (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" aria-hidden="true">
          <path d="M12 2.5l9.5 9.5L12 21.5 2.5 12 12 2.5z" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="1.5" />
          <path d="M12 6.8a3.6 3.6 0 0 0-3.6 3.6v2.1L7 14.3h10l-1.4-1.8v-2.1A3.6 3.6 0 0 0 12 6.8zm0 10.4a1.6 1.6 0 0 0 1.5-1h-3a1.6 1.6 0 0 0 1.5 1z" fill="currentColor" />
        </svg>
      ) : (
        <Bell className="w-4 h-4" />
      ),
      count: activeRemindersCount > 0 ? activeRemindersCount : undefined,
    },
  ];

  const effectiveBarsVisible =
    barsVisible || isLangCountryModalOpen || isStatsChallengeMenuOpen || isSettingsOpen;

  return (
    <>
      <header
        className={`sticky z-40 transition-all duration-300 ease-out will-change-transform ${
          isIosGlass
            ? 'top-2 mx-2.5 sm:mx-6 rounded-[24px] backdrop-blur-3xl border'
            : isHeritage
            ? 'top-0 border-b-2'
            : 'top-0 backdrop-blur-xl border-b'
        } ${
          effectiveBarsVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
        style={
          isIosGlass
            ? {
                paddingTop: 'env(safe-area-inset-top, 0px)',
                background:
                  'linear-gradient(180deg, color-mix(in srgb, var(--bg-surface-strong) 84%, rgba(255,255,255,0.16)) 0%, color-mix(in srgb, var(--bg-surface-strong) 72%, transparent) 100%)',
                borderColor: 'rgba(255, 255, 255, 0.28)',
                boxShadow:
                  '0 12px 30px -12px rgba(0, 0, 0, 0.45), inset 0 1.5px 0.5px rgba(255, 255, 255, 0.42)',
              }
            : isHeritage
            ? {
                paddingTop: 'env(safe-area-inset-top, 0px)',
                backgroundColor: 'var(--bg-canvas-2)',
                borderColor: 'rgba(var(--accent-gold-rgb), 0.55)',
                boxShadow: 'inset 0 -3px 0 -2px rgba(var(--accent-gold-rgb), 0.26)',
              }
            : {
                paddingTop: 'env(safe-area-inset-top, 0px)',
                backgroundColor: 'var(--bg-surface-strong)',
                borderColor: 'var(--border-subtle)',
              }
        }
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8 min-h-[3.5rem] sm:min-h-[4rem] py-1 flex items-center justify-between gap-1 sm:gap-4">
          {/* Zone 1: Single-line brand wordmark + official icon */}
          <button
            type="button"
            onClick={() => onSelectScreen('chapters')}
            className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 rounded-xl px-0.5 sm:px-1 min-h-[44px] cursor-pointer select-none group min-w-0"
            style={{ color: 'var(--text-primary)' }}
          >
            <img
              src="/icon.png"
              alt={t.appName}
              className={`w-8 h-8 shadow-sm object-cover shrink-0 transition-transform group-hover:scale-105 ${
                isIosGlass
                  ? 'rounded-[28%] ring-1 ring-white/40'
                  : isHeritage
                  ? 'rounded-sm ring-1 ring-[rgba(var(--accent-gold-rgb),0.55)]'
                  : 'rounded-xl'
              }`}
            />
            <span
              className={`text-[clamp(0.875rem,3.6vw,1.25rem)] font-bold tracking-tight whitespace-nowrap overflow-visible ${
                isHeritage ? 'font-amiri tracking-normal text-[clamp(1.05rem,4vw,1.45rem)]' : ''
              }`}
              style={isHeritage ? { color: 'var(--accent-gold)' } : undefined}
            >
              {t.appName}
            </span>
          </button>

          {/* Zone 2: Clean single-line navigation links (3 primary tabs) */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Main navigation">
            {navItems.map((item) => {
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectScreen(item.id)}
                  className="relative flex items-center gap-2 py-2 px-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-md"
                  style={{
                    color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                  }}
                >
                  <span className={`relative inline-flex items-center justify-center ${isActive ? 'breathing-active' : ''}`}>
                    {isActive && <span className="ripple-ring" aria-hidden="true" />}
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                  {item.count !== undefined && (
                    <span
                      className="text-xs tabular-nums opacity-75"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      · {item.count}
                    </span>
                  )}
                  {isActive && (
                    <motion.span
                      layoutId="topNavUnderline"
                      transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                      className="absolute inset-x-0 -bottom-[1px] h-0.5 rounded-full pointer-events-none"
                      style={{
                        backgroundColor: 'var(--accent)',
                        boxShadow: '0 0 12px 1px rgba(var(--accent-rgb), 0.65)',
                      }}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Unified Language & Location Button + Upgraded Live Tasbih Toggle + Statistics & Challenge + Quick Settings */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            {/* Unified Language & Country Selector Button (Circular Globe Icon Only) */}
            <button
              type="button"
              onClick={() => {
                setModalTab('language');
                setIsLangCountryModalOpen(true);
              }}
              aria-expanded={isLangCountryModalOpen}
              className={`w-10 h-10 sm:w-11 sm:h-11 min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 ${
                isIosGlass
                  ? 'rounded-full'
                  : isHeritage
                  ? 'rounded-sm'
                  : 'rounded-full'
              }`}
              style={{
                backgroundColor: isLangCountryModalOpen
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : isIosGlass
                  ? 'rgba(255,255,255,0.12)'
                  : isHeritage
                  ? 'rgba(var(--accent-gold-rgb), 0.08)'
                  : 'var(--bg-surface)',
                borderColor: isLangCountryModalOpen
                  ? 'var(--accent)'
                  : isIosGlass
                  ? 'rgba(255,255,255,0.28)'
                  : isHeritage
                  ? 'rgba(var(--accent-gold-rgb), 0.48)'
                  : 'var(--border-luminous)',
                color: isLangCountryModalOpen ? 'var(--accent)' : 'var(--text-primary)',
                boxShadow: isIosGlass ? 'inset 0 1px 0.5px rgba(255,255,255,0.4)' : undefined,
              }}
              aria-label={t.langCountryModalTitle}
              title={t.langCountryModalTitle}
            >
              <Globe className="w-[18px] h-[18px] shrink-0" style={{ color: isHeritage ? 'var(--accent-gold)' : 'var(--accent)' }} />
            </button>

            {/* Upgraded Live Interactive Tasbih Toggle Button (Ripples for 10s on entry, stops immediately on tap or after 10s) */}
            <button
              type="button"
              onClick={() => {
                setShowTasbihIntroRipple(false);
                onToggleFloatingTasbih();
              }}
              aria-pressed={floatingTasbihEnabled}
              className="group relative min-w-[50px] min-h-[44px] px-2 py-1 rounded-xl text-xs font-semibold flex flex-col items-center justify-center gap-0.5 shrink-0 transition-all duration-200 cursor-pointer border overflow-visible"
              style={{
                backgroundColor: floatingTasbihEnabled
                  ? 'rgba(var(--accent-gold-rgb), 0.16)'
                  : tasbihRippleActive
                    ? 'rgba(var(--accent-rgb), 0.10)'
                    : 'var(--bg-surface)',
                borderColor: floatingTasbihEnabled
                  ? 'var(--accent-gold)'
                  : tasbihRippleActive
                    ? 'rgba(var(--accent-rgb), 0.45)'
                    : 'var(--border-luminous)',
                color: floatingTasbihEnabled ? 'var(--accent-gold)' : 'var(--text-primary)',
                boxShadow: floatingTasbihEnabled
                  ? '0 0 14px rgba(var(--accent-gold-rgb), 0.28), inset 0 0 8px rgba(var(--accent-rgb), 0.10)'
                  : tasbihRippleActive
                    ? '0 0 14px rgba(var(--accent-rgb), 0.24)'
                    : 'none',
              }}
              aria-label={floatingTasbihEnabled ? t.floatingTasbihHideBtn : t.floatingTasbihShowBtn}
              title={floatingTasbihEnabled ? t.floatingTasbihHideBtn : t.floatingTasbihShowBtn}
            >
              {tasbihRippleActive && (
                <>
                  <span
                    className="shape-ripple rounded-xl"
                    style={{
                      border: '1.5px solid rgba(var(--accent-rgb), 0.72)',
                      boxShadow: '0 0 10px rgba(var(--accent-rgb), 0.45)',
                    }}
                    aria-hidden="true"
                  />
                  <span
                    className="shape-ripple-delayed rounded-xl"
                    style={{
                      border: '1.5px solid rgba(var(--accent-gold-rgb), 0.55)',
                      boxShadow: '0 0 8px rgba(var(--accent-gold-rgb), 0.35)',
                    }}
                    aria-hidden="true"
                  />
                </>
              )}
              <div className={`relative flex items-center justify-center ${tasbihRippleActive ? 'breathing-active' : ''}`}>
                {tasbihRippleActive && (
                  <>
                    <span className="ripple-ring" aria-hidden="true" />
                    <span className="ripple-ring-delayed" aria-hidden="true" />
                  </>
                )}
                <svg viewBox="0 0 32 32" className="w-5 h-5 shrink-0" fill="none" aria-hidden="true">
                  <circle cx="16" cy="14" r="8.5" stroke="currentColor" strokeWidth="1.8" strokeDasharray="2.3 2.3" />
                  <circle cx="16" cy="22.5" r="2.8" fill="var(--accent-gold)" />
                  <path d="M16 25.3v3.7m-1.5-1h3" stroke="var(--accent-gold)" strokeWidth="1.4" strokeLinecap="round" />
                  <circle cx="16" cy="14" r="2.2" fill="var(--accent)" />
                </svg>
              </div>
              <span className="text-[10px] font-bold tracking-tight leading-none" style={{ fontFamily: 'inherit' }}>
                {TASBIH_LABELS[language] || 'Tasbih'}
              </span>
            </button>

            {/* Statistics & Challenge Modal Trigger */}
            <button
              type="button"
              onClick={() => setIsStatsChallengeMenuOpen(true)}
              aria-expanded={isStatsChallengeMenuOpen}
              className={`min-w-[36px] min-h-[40px] sm:min-w-[44px] xl:w-auto xl:px-3 px-1.5 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none ${
                isIosGlass
                  ? 'rounded-full'
                  : isHeritage
                  ? 'rounded-sm'
                  : 'rounded-xl'
              }`}
              style={{
                backgroundColor: isStatsChallengeMenuOpen || activeScreen === 'analytics' || activeScreen === 'challenge'
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : isIosGlass
                  ? 'rgba(255,255,255,0.12)'
                  : isHeritage
                  ? 'rgba(var(--accent-gold-rgb), 0.08)'
                  : 'var(--bg-surface)',
                borderColor: isStatsChallengeMenuOpen || activeScreen === 'analytics' || activeScreen === 'challenge'
                  ? 'var(--accent)'
                  : isIosGlass
                  ? 'rgba(255,255,255,0.28)'
                  : isHeritage
                  ? 'rgba(var(--accent-gold-rgb), 0.48)'
                  : 'var(--border-luminous)',
                color: isStatsChallengeMenuOpen || activeScreen === 'analytics' || activeScreen === 'challenge'
                  ? 'var(--accent)'
                  : 'var(--text-primary)',
                boxShadow: isIosGlass ? 'inset 0 1px 0.5px rgba(255,255,255,0.4)' : undefined,
              }}
              aria-label={t.statsAndChallengeBtn}
              title={t.statsAndChallengeBtn}
            >
              <Trophy className="w-4 h-4 text-[var(--accent-gold,#d4af37)] shrink-0" />
              <span className="hidden xl:inline">{t.statsAndChallengeBtn}</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-expanded={isSettingsOpen}
              className={`min-w-[36px] min-h-[40px] sm:min-w-[44px] xl:w-auto xl:px-3.5 px-1.5 py-2 text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none ${
                isIosGlass
                  ? 'rounded-full'
                  : isHeritage
                  ? 'rounded-sm'
                  : 'rounded-xl'
              }`}
              style={{
                backgroundColor: isSettingsOpen
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : isIosGlass
                  ? 'rgba(255,255,255,0.12)'
                  : isHeritage
                  ? 'rgba(var(--accent-gold-rgb), 0.08)'
                  : 'var(--bg-surface)',
                borderColor: isSettingsOpen
                  ? 'var(--accent)'
                  : isIosGlass
                  ? 'rgba(255,255,255,0.28)'
                  : isHeritage
                  ? 'rgba(var(--accent-gold-rgb), 0.48)'
                  : 'var(--border-luminous)',
                color: isSettingsOpen ? 'var(--accent)' : 'var(--text-primary)',
                boxShadow: isIosGlass ? 'inset 0 1px 0.5px rgba(255,255,255,0.4)' : undefined,
              }}
              aria-label={t.quickSettings}
              title={t.quickSettings}
            >
              <span className={`relative inline-flex items-center justify-center ${isSettingsOpen ? 'breathing-active' : ''}`}>
                {isSettingsOpen && <span className="ripple-ring" aria-hidden="true" />}
                <SlidersHorizontal className="w-4 h-4 shrink-0" />
              </span>
              <span className="hidden xl:inline">{t.quickSettings}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Persistent Fixed Bottom Navigation Bar */}
      <BottomNav
        items={navItems}
        activeScreen={activeScreen}
        onSelectScreen={onSelectScreen}
        visible={effectiveBarsVisible}
        uiStyle={uiStyle}
      />

      {/* Unified Language & Country Modal */}
      {isLangCountryModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-50 p-4 overscroll-contain"
            onClick={() => setIsLangCountryModalOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={t.languageLabel}
          >
            <div
              dir={isRtl ? 'rtl' : 'ltr'}
              className="w-[92vw] max-w-md max-h-[85dvh] flex flex-col overflow-hidden glass-strong rounded-3xl shadow-2xl border"
              style={{
                backgroundColor: 'var(--bg-surface-strong)',
                borderColor: 'var(--border-luminous)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Sticky Modal Header + Tabs */}
              <div
                className="sticky top-0 z-30 shrink-0 px-5 py-4 border-b space-y-3.5"
                style={{
                  backgroundColor: 'var(--bg-surface-strong)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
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
                    <h2
                      className="text-sm sm:text-base font-bold whitespace-normal break-words leading-snug"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {t.langCountryModalTitle}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsLangCountryModalOpen(false)}
                    className="touch-pan-y select-none min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      color: 'var(--text-secondary)',
                    }}
                    aria-label={t.bannerDismiss}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Current Selected Country Pill */}
                <button
                  type="button"
                  onClick={() => setModalTab('country')}
                  className="touch-pan-y select-none w-full px-3.5 py-2 rounded-2xl border flex flex-wrap items-center justify-between gap-2 text-start cursor-pointer transition-colors"
                  style={{
                    backgroundColor: 'rgba(var(--accent-rgb), 0.08)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  <span
                    className="text-[11px] font-medium whitespace-normal break-words leading-snug"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {t.currentCountryForTimesLabel}
                  </span>
                  <span
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-bold whitespace-normal break-words leading-snug"
                    style={{
                      backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.36)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{currentLocationLabel}</span>
                  </span>
                </button>

                {/* 2 Interactive Tabs */}
                <div
                  className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl border"
                  style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
                >
                  {(
                    [
                      { id: 'language', label: t.languageLabel },
                      { id: 'country', label: t.locationModalTitle },
                    ] as const
                  ).map((tab) => {
                    const active = modalTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setModalTab(tab.id)}
                        className="touch-pan-y select-none relative py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer text-center whitespace-normal break-words leading-snug"
                        style={{
                          color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="langCountryTabGlow"
                            transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                            className="absolute inset-0 rounded-xl pointer-events-none"
                            style={{
                              backgroundColor: 'var(--accent)',
                              boxShadow: '0 0 16px rgba(var(--accent-rgb), 0.45)',
                            }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Tab Content */}
              <div className="overflow-y-auto overscroll-contain flex-1 px-5 pt-4 pb-8 space-y-3">
                {modalTab === 'language' ? (
                  <div className="space-y-2">
                    {SUPPORTED_LANGUAGES.map((lang) => {
                      const active = lang.code === language;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => {
                            onSelectLanguage(lang.code);
                            setIsLangCountryModalOpen(false);
                          }}
                          className="touch-pan-y select-none relative w-full min-h-[44px] px-4 py-3 rounded-2xl border text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 transition-all cursor-pointer"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                            borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                            color: active ? 'var(--accent)' : 'var(--text-primary)',
                          }}
                        >
                          <span className="font-bold">{lang.nativeName}</span>
                          <span className="flex items-center gap-2">
                            <span
                              className="text-xs font-mono font-bold uppercase px-2 py-0.5 rounded-lg"
                              dir="ltr"
                              style={{
                                backgroundColor: active ? 'rgba(var(--accent-rgb), 0.25)' : 'var(--bg-canvas)',
                                color: active ? 'var(--accent)' : 'var(--text-secondary)',
                              }}
                            >
                              {lang.code.toUpperCase()}
                            </span>
                            {active && <Check className="w-4 h-4" style={{ color: 'var(--accent)' }} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Search Bar */}
                    <div className="relative">
                      <Search
                        className="w-4 h-4 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
                        style={{ color: 'var(--text-muted)' }}
                      />
                      <input
                        type="search"
                        value={countryQuery}
                        onChange={(e) => setCountryQuery(e.target.value)}
                        placeholder={t.locationSearchPlaceholder}
                        className="w-full h-11 ps-10 pe-9 rounded-xl border text-xs sm:text-sm focus:outline-none focus:ring-2"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      {countryQuery && (
                        <button
                          type="button"
                          onClick={() => setCountryQuery('')}
                          className="absolute top-1/2 -translate-y-1/2 end-2 w-6 h-6 rounded-lg flex items-center justify-center cursor-pointer"
                          style={{ color: 'var(--text-muted)' }}
                          aria-label={t.clearSearch}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* GPS Auto-Detect Button */}
                    <button
                      type="button"
                      disabled={isDetecting}
                      onClick={handleAutoDetect}
                      className="touch-pan-y select-none w-full min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-all active:scale-[0.98]"
                      style={{
                        backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                        borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                        color: 'var(--accent-gold)',
                      }}
                    >
                      <Compass className={`w-4 h-4 ${isDetecting ? 'animate-spin' : ''}`} />
                      <span>{isDetecting ? t.locationAutoDetecting : t.locationAutoDetectBtn}</span>
                    </button>

                    {countryError && (
                      <div
                        className="px-3.5 py-2.5 rounded-xl border text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--danger-bg)',
                          borderColor: 'var(--danger-border)',
                          color: 'var(--danger-text)',
                        }}
                      >
                        {countryError}
                      </div>
                    )}

                    {/* Countries List */}
                    <div className="space-y-1.5 pt-1">
                      {filteredCountries.map(({ country, localized }) => {
                        const active =
                          location?.mode === 'country' && location.countryCode === country.code;
                        return (
                          <button
                            key={country.code}
                            type="button"
                            onClick={() => handleChooseCountry(country)}
                            className="touch-pan-y select-none w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors"
                            style={{
                              backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                              color: active ? 'var(--accent)' : 'var(--text-primary)',
                            }}
                          >
                            <span className="flex items-center gap-2.5 text-start min-w-0">
                              <MapPin className="w-3.5 h-3.5 shrink-0 opacity-75" />
                              <span className="whitespace-normal break-words leading-snug font-semibold">{localized}</span>
                            </span>
                            <span className="flex items-center gap-2 shrink-0">
                              <span
                                className="font-mono text-[10px] px-1.5 py-0.5 rounded-md border"
                                style={{
                                  backgroundColor: active ? 'rgba(var(--accent-rgb), 0.25)' : 'var(--bg-canvas)',
                                  borderColor: 'var(--border-subtle)',
                                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                                }}
                                dir="ltr"
                              >
                                {country.code}
                              </span>
                              {active && <Check className="w-4 h-4" style={{ color: 'var(--accent)' }} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Centered Modal for Statistics & Challenge */}
      {isStatsChallengeMenuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 flex items-center justify-center bg-black/60 backdrop-blur-sm z-50 p-4 overscroll-contain"
            onClick={() => setIsStatsChallengeMenuOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label={t.statsAndChallengeBtn}
          >
            <div
              className="w-[92vw] max-w-md max-h-[85dvh] flex flex-col overflow-hidden glass-strong rounded-3xl shadow-2xl border"
              style={{
                backgroundColor: 'var(--bg-surface-strong)',
                borderColor: 'var(--border-luminous)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Sticky Modal Header */}
              <div
                className="sticky top-0 z-30 shrink-0 px-5 py-4 border-b flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--bg-surface-strong)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                    style={{
                      backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.3)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    <Trophy className="w-4 h-4" />
                  </span>
                  <h2 className="text-sm sm:text-base font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {t.statsAndChallengeBtn}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsStatsChallengeMenuOpen(false)}
                  className="touch-pan-y select-none min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label={t.bannerDismiss}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Scrollable Body */}
              <div className="overflow-y-auto overscroll-contain flex-1 px-5 pt-4 pb-8 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onSelectScreen('analytics');
                    setIsStatsChallengeMenuOpen(false);
                  }}
                  className="touch-pan-y select-none w-full flex items-center gap-3 p-4 rounded-2xl border transition-all cursor-pointer text-start active:scale-[0.98]"
                  style={{
                    backgroundColor: activeScreen === 'analytics' ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                    borderColor: activeScreen === 'analytics' ? 'var(--accent)' : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                      borderColor: 'var(--border-luminous)',
                      color: 'var(--accent)',
                    }}
                  >
                    <BarChart3 className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm font-bold leading-relaxed">{t.statsAnalyticsTitle}</div>
                    <div className="text-xs opacity-75 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {t.statsAnalyticsSub}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onSelectScreen('challenge');
                    setIsStatsChallengeMenuOpen(false);
                  }}
                  className="touch-pan-y select-none w-full flex items-center gap-3 p-4 rounded-2xl border transition-all cursor-pointer text-start active:scale-[0.98]"
                  style={{
                    backgroundColor: activeScreen === 'challenge' ? 'rgba(var(--accent-gold-rgb), 0.16)' : 'var(--bg-surface)',
                    borderColor: activeScreen === 'challenge' ? 'var(--accent-gold)' : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <span
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.3)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    <Award className="w-5 h-5" />
                  </span>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm font-bold leading-relaxed">{t.challengeHubTitle}</div>
                    <div className="text-xs opacity-75 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {t.challengeHubSub}
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
