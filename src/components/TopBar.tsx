import React from 'react';
import { Award, BarChart3, Bell, BookOpen, Globe, Heart, SlidersHorizontal, Trophy } from 'lucide-react';
import type { ActiveScreen, LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';

interface TopBarProps {
  t: Translations;
  language: LanguageCode;
  onCycleLanguage: () => void;
  activeScreen: ActiveScreen;
  onSelectScreen: (screen: ActiveScreen) => void;
  onOpenSettings: () => void;
  isSettingsOpen: boolean;
  favoritesCount: number;
  activeRemindersCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  t,
  language,
  onCycleLanguage,
  activeScreen,
  onSelectScreen,
  onOpenSettings,
  isSettingsOpen,
  favoritesCount,
  activeRemindersCount,
}) => {
  const [isStatsChallengeMenuOpen, setIsStatsChallengeMenuOpen] = React.useState(false);

  const languageShortLabel = language === 'ar' ? 'عربي' : language === 'en' ? 'EN' : 'FR';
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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => onSelectScreen('chapters')}
            className="text-lg sm:text-xl font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 rounded-lg px-1 py-1 cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            {t.appName}
          </button>

          {/* Zone 2: Clean single-line navigation links (3 primary tabs) */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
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

          {/* Zone 3: Language Switcher + Statistics & Challenge Dropdown + Quick Settings */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onCycleLanguage}
              className="min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
              aria-label={t.languageLabel}
              title={t.languageLabel}
            >
              <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>{languageShortLabel}</span>
            </button>

            {/* Statistics & Challenge Dropdown Button */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsStatsChallengeMenuOpen((v) => !v)}
                aria-expanded={isStatsChallengeMenuOpen}
                className="relative min-h-[40px] px-3 py-2 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2"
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
                title="الإحصائيات والتحدي"
              >
                <Trophy className="w-4 h-4 text-[var(--accent-gold, #d4af37)]" />
                <span className="hidden sm:inline">الإحصائيات والتحدي</span>
              </button>

              {isStatsChallengeMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setIsStatsChallengeMenuOpen(false)}
                  />
                  <div
                    className="absolute start-0 sm:start-auto sm:end-0 w-64 max-w-[calc(100vw-24px)] mt-2 rounded-2xl p-2 shadow-2xl z-40 backdrop-blur-2xl border"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectScreen('analytics');
                          setIsStatsChallengeMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer text-start"
                        style={{
                          backgroundColor: activeScreen === 'analytics' ? 'rgba(var(--accent-rgb), 0.15)' : 'transparent',
                          color: activeScreen === 'analytics' ? 'var(--accent)' : 'var(--text-primary)',
                        }}
                      >
                        <BarChart3 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                        <div>
                          <div className="font-bold">{t.statsAnalyticsTitle}</div>
                          <div className="text-[10px] opacity-75">{t.statsAnalyticsSub}</div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectScreen('challenge');
                          setIsStatsChallengeMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-colors cursor-pointer text-start"
                        style={{
                          backgroundColor: activeScreen === 'challenge' ? 'rgba(var(--accent-rgb), 0.15)' : 'transparent',
                          color: activeScreen === 'challenge' ? 'var(--accent)' : 'var(--text-primary)',
                        }}
                      >
                        <Award className="w-4 h-4 text-[var(--accent-gold, #d4af37)] shrink-0" />
                        <div>
                          <div className="font-bold">{t.challengeHubTitle}</div>
                          <div className="text-[10px] opacity-75">{t.challengeHubSub}</div>
                        </div>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={onOpenSettings}
              aria-expanded={isSettingsOpen}
              className="relative min-h-[40px] px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-2 whitespace-nowrap shrink-0 transition-all duration-200 cursor-pointer border focus-visible:outline-none focus-visible:ring-2"
              style={{
                backgroundColor: isSettingsOpen
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : 'var(--bg-surface)',
                borderColor: isSettingsOpen
                  ? 'var(--accent)'
                  : 'var(--border-luminous)',
                color: isSettingsOpen ? 'var(--accent)' : 'var(--text-primary)',
              }}
            >
              <span className={`relative inline-flex items-center justify-center ${isSettingsOpen ? 'breathing-active' : ''}`}>
                {isSettingsOpen && <span className="ripple-ring" aria-hidden="true" />}
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <span className="hidden sm:inline">{t.quickSettings}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (< 768px) — 3 primary tabs only */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 backdrop-blur-xl border-t"
        style={{
          backgroundColor: 'var(--bg-surface-strong)',
          borderColor: 'var(--border-subtle)',
        }}
        aria-label="Mobile navigation"
      >
        <div className="grid grid-cols-3 h-14">
          {navItems.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectScreen(item.id)}
                className="relative flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors duration-200 cursor-pointer"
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
      </nav>
    </>
  );
};
