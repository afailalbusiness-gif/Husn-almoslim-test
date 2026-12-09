import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  Globe,
  Heart,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';
import type { ActiveScreen, LanguageCode } from '../types/hisn';
import { SUPPORTED_LANGUAGES, type Translations } from '../data/i18n';
import { useBodyScrollLock } from '../utils/scrollLock';

interface TopBarProps {
  t: Translations;
  language: LanguageCode;
  onSelectLanguage: (lang: LanguageCode) => void;
  activeScreen: ActiveScreen;
  onSelectScreen: (screen: ActiveScreen) => void;
  onOpenSettings: () => void;
  isSettingsOpen: boolean;
  favoritesCount: number;
  activeRemindersCount: number;
  floatingTasbihEnabled: boolean;
  onToggleFloatingTasbih: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  t,
  language,
  onSelectLanguage,
  activeScreen,
  onSelectScreen,
  onOpenSettings,
  isSettingsOpen,
  favoritesCount,
  activeRemindersCount,
  floatingTasbihEnabled,
  onToggleFloatingTasbih,
}) => {
  const [isStatsChallengeMenuOpen, setIsStatsChallengeMenuOpen] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  useBodyScrollLock(isStatsChallengeMenuOpen);

  useEffect(() => {
    if (!isLangMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setIsLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isLangMenuOpen]);

  const currentLangMeta =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) ?? SUPPORTED_LANGUAGES[0];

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

  return (
    <>
      <header
        className="sticky top-0 z-40 backdrop-blur-xl border-b transition-colors duration-200"
        style={{
          backgroundColor: 'var(--bg-surface-strong)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 overflow-hidden">
          {/* Zone 1: Single-line brand wordmark + official icon */}
          <button
            type="button"
            onClick={() => onSelectScreen('chapters')}
            className="flex items-center gap-2 sm:gap-2.5 shrink-0 focus-visible:outline-none focus-visible:ring-2 rounded-xl px-1 py-1 cursor-pointer select-none group min-w-0"
            style={{ color: 'var(--text-primary)' }}
          >
            <img
              src="/pwa-192x192.png"
              alt=""
              className="w-8 h-8 rounded-xl shadow-sm object-cover border shrink-0 transition-transform group-hover:scale-105"
              style={{ borderColor: 'var(--border-luminous)' }}
            />
            <span className="text-base sm:text-xl font-bold tracking-tight whitespace-nowrap overflow-visible">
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
                  <span
                    className="absolute inset-x-0 -bottom-[1px] h-0.5 rounded-full transition-opacity duration-200"
                    style={{
                      backgroundColor: 'var(--accent)',
                      opacity: isActive ? 1 : 0,
                    }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 2-Letter Language Badge + Floating Tasbih + Statistics & Challenge + Quick Settings */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="relative" ref={langMenuRef}>
              <button
                type="button"
                onClick={() => setIsLangMenuOpen((v) => !v)}
                aria-expanded={isLangMenuOpen}
                aria-haspopup="listbox"
                className="w-9 h-9 min-w-[36px] min-h-[36px] rounded-xl text-xs font-bold flex items-center justify-center shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none tracking-wider"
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

              {isLangMenuOpen && (
                <div
                  role="listbox"
                  aria-label={t.languageLabel}
                  className="absolute top-12 end-0 w-52 glass-strong rounded-2xl border p-1.5 shadow-2xl z-50 space-y-1"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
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
                        className="touch-pan-y select-none w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        style={{
                          backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'transparent',
                          color: active ? 'var(--accent)' : 'var(--text-primary)',
                        }}
                        dir={lang.dir}
                      >
                        <span className="truncate">{lang.nativeName}</span>
                        <span className="flex items-center gap-1.5 shrink-0">
                          <span
                            className="text-[10px] opacity-65 font-medium"
                            dir="ltr"
                          >
                            {lang.code.toUpperCase()}
                          </span>
                          {active && <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Floating Tasbih Orb Toggle */}
            <button
              type="button"
              onClick={onToggleFloatingTasbih}
              aria-pressed={floatingTasbihEnabled}
              className="w-9 h-9 xl:w-auto min-w-[36px] min-h-[36px] xl:px-3 py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none"
              style={{
                backgroundColor: floatingTasbihEnabled
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : 'var(--bg-surface)',
                borderColor: floatingTasbihEnabled ? 'var(--accent)' : 'var(--border-subtle)',
                color: floatingTasbihEnabled ? 'var(--accent)' : 'var(--text-primary)',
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
              className="w-9 h-9 xl:w-auto min-w-[36px] min-h-[36px] xl:px-3 py-2 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none"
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
              className="w-9 h-9 xl:w-auto min-w-[36px] min-h-[36px] xl:px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2 touch-pan-y select-none"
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

      {/* Persistent Fixed Bottom Navigation Bar across ALL pages and screen sizes */}
      {typeof document !== 'undefined' &&
        createPortal(
          <nav
            className="fixed bottom-0 inset-x-0 z-40 backdrop-blur-xl border-t"
            style={{
              backgroundColor: 'var(--bg-surface-strong)',
              borderColor: 'var(--border-subtle)',
            }}
            aria-label="Bottom navigation"
          >
            <div className="max-w-2xl mx-auto grid grid-cols-3 h-16 px-2">
              {navItems.map((item) => {
                const isActive = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectScreen(item.id)}
                    className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] sm:text-xs font-medium transition-colors duration-200 cursor-pointer"
                    style={{
                      color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                    }}
                  >
                    <span className={`relative inline-flex items-center justify-center ${isActive ? 'breathing-active' : ''}`}>
                      {isActive && <span className="ripple-ring" aria-hidden="true" />}
                      {item.icon}
                    </span>
                    <span className="whitespace-nowrap">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>,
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
              className="w-[90%] max-w-sm max-h-[90vh] flex flex-col overflow-hidden glass-strong rounded-3xl shadow-2xl border"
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
                  className="touch-pan-y select-none w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0"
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
