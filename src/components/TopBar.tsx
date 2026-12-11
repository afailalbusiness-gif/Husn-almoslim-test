import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  Globe,
  Heart,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { isRtlLanguage, type ActiveScreen, type LanguageCode } from '../types/hisn';
import { SUPPORTED_LANGUAGES, type Translations } from '../data/i18n';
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
  onOpenLocationPicker: () => void;
  isLocationPickerOpen: boolean;
  barsVisible: boolean;
  favoritesCount: number;
  activeRemindersCount: number;
  floatingTasbihEnabled: boolean;
  onToggleFloatingTasbih: () => void;
}

const isAndroidNative =
  typeof window !== 'undefined' && Boolean((window as any).HisnNative);

export const TopBar: React.FC<TopBarProps> = ({
  t,
  language,
  onSelectLanguage,
  activeScreen,
  onSelectScreen,
  onOpenSettings,
  isSettingsOpen,
  onOpenLocationPicker,
  isLocationPickerOpen,
  barsVisible,
  favoritesCount,
  activeRemindersCount,
  floatingTasbihEnabled,
  onToggleFloatingTasbih,
}) => {
  const [isStatsChallengeMenuOpen, setIsStatsChallengeMenuOpen] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const [langMenuCoords, setLangMenuCoords] = useState<{ top: number; left: number }>({
    top: 64,
    left: 16,
  });
  const langBtnRef = useRef<HTMLButtonElement | null>(null);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const isRtl = isRtlLanguage(language);
  useBodyScrollLock(isStatsChallengeMenuOpen);
  useBackCloseHandler(isLangMenuOpen, () => setIsLangMenuOpen(false));
  useBackCloseHandler(isStatsChallengeMenuOpen, () => setIsStatsChallengeMenuOpen(false));

  useEffect(() => {
    if (!isLangMenuOpen) return;

    const updateMenuPosition = () => {
      if (typeof window === 'undefined') return;
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const sideMargin = 16;
      const menuWidth = Math.min(224, Math.max(180, vw - sideMargin * 2));
      const rect = langBtnRef.current?.getBoundingClientRect();

      if (!rect) {
        setLangMenuCoords({
          top: 64,
          left: isRtl ? sideMargin : Math.max(sideMargin, vw - menuWidth - sideMargin),
        });
        return;
      }

      const idealLeft = isRtl ? rect.right - menuWidth : rect.left;
      const maxLeft = Math.max(sideMargin, vw - menuWidth - sideMargin);
      const clampedLeft = Math.max(sideMargin, Math.min(idealLeft, maxLeft));
      const top = Math.max(56, Math.round(rect.bottom + 8));

      setLangMenuCoords({ top, left: Math.round(clampedLeft) });
    };

    updateMenuPosition();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLangMenuOpen(false);
      }
    };

    window.addEventListener('resize', updateMenuPosition, { passive: true });
    window.addEventListener('scroll', updateMenuPosition, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isLangMenuOpen, isRtl]);

  const navItems: {
    id: ActiveScreen;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      id: 'chapters',
      label: t.navChapters,
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'favorites',
      label: t.navFavorites,
      icon: <Heart className="w-4 h-4" />,
      count: favoritesCount > 0 ? favoritesCount : undefined,
    },
    {
      id: 'remind',
      label: t.navRemind,
      icon: <Bell className="w-4 h-4" />,
      count: activeRemindersCount > 0 ? activeRemindersCount : undefined,
    },
  ];

  const effectiveBarsVisible =
    barsVisible || isLangMenuOpen || isStatsChallengeMenuOpen || isSettingsOpen || isLocationPickerOpen;

  return (
    <>
      <header
        className={`sticky top-0 z-40 backdrop-blur-xl border-b transition-all duration-300 ease-out will-change-transform ${
          effectiveBarsVisible
            ? 'translate-y-0 opacity-100'
            : '-translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{
          paddingTop: 'env(safe-area-inset-top, 0px)',
          backgroundColor: 'var(--bg-surface-strong)',
          borderColor: 'var(--border-subtle)',
        }}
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
              className="w-8 h-8 rounded-xl shadow-sm object-cover shrink-0 transition-transform group-hover:scale-105"
            />
            <span className="text-[clamp(0.875rem,3.6vw,1.25rem)] font-bold tracking-tight whitespace-nowrap overflow-visible">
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

          {/* Zone 3: 2-Letter Language Badge + World Country Picker + Floating Tasbih + Statistics & Challenge + Quick Settings */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <div className="relative">
              <button
                ref={langBtnRef}
                type="button"
                onClick={() => setIsLangMenuOpen((v) => !v)}
                aria-expanded={isLangMenuOpen}
                aria-haspopup="listbox"
                className="min-w-[34px] min-h-[44px] sm:min-w-[44px] px-1.5 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none tracking-wider"
                style={{
                  backgroundColor: isLangMenuOpen ? 'rgba(var(--accent-rgb), 0.18)' : 'var(--bg-surface)',
                  borderColor: isLangMenuOpen ? 'var(--accent)' : 'var(--border-subtle)',
                  color: isLangMenuOpen ? 'var(--accent)' : 'var(--text-primary)',
                }}
                aria-label={t.languageLabel}
                title={t.languageLabel}
              >
                {language.toUpperCase()}
              </button>
            </div>

            {isLangMenuOpen &&
              typeof document !== 'undefined' &&
              createPortal(
                <>
                  <div
                    className="fixed inset-0 z-[55]"
                    onClick={() => setIsLangMenuOpen(false)}
                    aria-hidden="true"
                  />
                  <div
                    ref={langMenuRef}
                    role="listbox"
                    dir={isRtl ? 'rtl' : 'ltr'}
                    aria-label={t.languageLabel}
                    className="fixed z-[60] w-56 max-w-[calc(100vw-2rem)] max-h-[70dvh] overflow-y-auto overscroll-contain rounded-2xl border p-1.5 shadow-2xl space-y-1 bg-[#0b0f13]/98 backdrop-blur-2xl border-white/15"
                    style={{
                      top: `${langMenuCoords.top}px`,
                      left: `${langMenuCoords.left}px`,
                      right: 'auto',
                      backgroundColor: 'rgba(11, 15, 19, 0.98)',
                      borderColor: 'rgba(255, 255, 255, 0.16)',
                      boxShadow: '0 25px 60px -12px rgba(0, 0, 0, 0.85), 0 0 24px rgba(var(--accent-rgb), 0.2)',
                    }}
                  >
                    {SUPPORTED_LANGUAGES.map((lang) => {
                      const active = lang.code === language;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            onSelectLanguage(lang.code);
                            setIsLangMenuOpen(false);
                          }}
                          className="touch-pan-y select-none relative w-full min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          style={{
                            backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'transparent',
                            color: active ? 'var(--accent)' : '#f1f5f9',
                          }}
                        >
                          {active && (
                            <motion.span
                              layoutId="topLangGlow"
                              transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                              className="absolute inset-0 rounded-xl pointer-events-none"
                              style={{
                                backgroundColor: 'rgba(var(--accent-rgb), 0.2)',
                                boxShadow: '0 0 16px rgba(var(--accent-rgb), 0.4)',
                              }}
                              aria-hidden="true"
                            />
                          )}
                          <span className="relative z-10 flex-1 text-start truncate font-medium">
                            {lang.nativeName}
                          </span>
                          <span className="relative z-10 flex items-center gap-1.5 shrink-0">
                            <span
                              className="w-8 text-center text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-md"
                              dir="ltr"
                              style={{
                                backgroundColor: active
                                  ? 'rgba(var(--accent-rgb), 0.25)'
                                  : 'rgba(255, 255, 255, 0.1)',
                                color: active ? 'var(--accent)' : '#94a3b8',
                              }}
                            >
                              {lang.code.toUpperCase()}
                            </span>
                            <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
                              {active && <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>,
                document.body
              )}

            {/* World Country / Location Selector Trigger */}
            <button
              type="button"
              onClick={onOpenLocationPicker}
              aria-expanded={isLocationPickerOpen}
              className="min-w-[34px] min-h-[44px] sm:min-w-[44px] xl:w-auto xl:px-3 px-1.5 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none"
              style={{
                backgroundColor: isLocationPickerOpen
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : 'var(--bg-surface)',
                borderColor: isLocationPickerOpen ? 'var(--accent)' : 'var(--border-subtle)',
                color: isLocationPickerOpen ? 'var(--accent)' : 'var(--text-primary)',
              }}
              aria-label={t.locationButtonLabel}
              title={t.locationButtonLabel}
            >
              <Globe className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="hidden xl:inline">{t.locationButtonLabel}</span>
            </button>

            {/* Floating Tasbih Orb Toggle */}
            <button
              type="button"
              onClick={() => {
                if (isAndroidNative) {
                  (window as any).HisnNative?.launchTasbih?.();
                  return;
                }
                onToggleFloatingTasbih();
              }}
              aria-pressed={!isAndroidNative && floatingTasbihEnabled}
              className="min-w-[34px] min-h-[44px] sm:min-w-[44px] xl:w-auto xl:px-3 px-1.5 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none"
              style={{
                backgroundColor:
                  !isAndroidNative && floatingTasbihEnabled
                    ? 'rgba(245, 158, 11, 0.18)'
                    : 'var(--bg-surface)',
                borderColor:
                  !isAndroidNative && floatingTasbihEnabled ? '#F59E0B' : 'var(--border-subtle)',
                color:
                  !isAndroidNative && floatingTasbihEnabled ? '#F59E0B' : 'var(--text-primary)',
                boxShadow:
                  !isAndroidNative && floatingTasbihEnabled
                    ? '0 0 14px rgba(245, 158, 11, 0.35)'
                    : 'none',
              }}
              aria-label={t.floatingTasbihTitle}
              title={t.floatingTasbihTitle}
            >
              <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
                <circle
                  cx="12"
                  cy="12"
                  r="7.5"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeDasharray="2.2 2.4"
                />
                <circle cx="12" cy="12" r="2.6" fill="var(--accent-gold)" />
              </svg>
              <span className="hidden xl:inline">{t.floatingTasbihTitle}</span>
            </button>

            {/* Statistics & Challenge Modal Trigger */}
            <button
              type="button"
              onClick={() => setIsStatsChallengeMenuOpen(true)}
              aria-expanded={isStatsChallengeMenuOpen}
              className="min-w-[34px] min-h-[44px] sm:min-w-[44px] xl:w-auto xl:px-3 px-1.5 py-2 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none"
              style={{
                backgroundColor: isStatsChallengeMenuOpen || activeScreen === 'analytics' || activeScreen === 'challenge'
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : 'var(--bg-surface)',
                borderColor: isStatsChallengeMenuOpen || activeScreen === 'analytics' || activeScreen === 'challenge'
                  ? 'var(--accent)'
                  : 'var(--border-luminous)',
                color: isStatsChallengeMenuOpen || activeScreen === 'analytics' || activeScreen === 'challenge'
                  ? 'var(--accent)'
                  : 'var(--text-primary)',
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
              className="min-w-[34px] min-h-[44px] sm:min-w-[44px] xl:w-auto xl:px-3.5 px-1.5 py-2 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none"
              style={{
                backgroundColor: isSettingsOpen
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : 'var(--bg-surface)',
                borderColor: isSettingsOpen
                  ? 'var(--accent)'
                  : 'var(--border-luminous)',
                color: isSettingsOpen ? 'var(--accent)' : 'var(--text-primary)',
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

      {/* Persistent Fixed Bottom Navigation Bar with smooth auto-hide on downward scroll */}
      <BottomNav
        items={navItems}
        activeScreen={activeScreen}
        onSelectScreen={onSelectScreen}
        visible={effectiveBarsVisible}
      />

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
                className="sticky top-0 z-30 shrink-0 backdrop-blur-xl px-5 py-4 border-b flex items-center justify-between gap-2"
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
                  <h2 className="text-base font-bold leading-relaxed truncate" style={{ color: 'var(--text-primary)' }}>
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
