import React from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import type { ActiveScreen, UiStyleMode } from '../types/hisn';

export interface BottomNavItem {
  id: ActiveScreen;
  label: string;
  icon: React.ReactNode;
  count?: number;
}

interface BottomNavProps {
  items: BottomNavItem[];
  activeScreen: ActiveScreen;
  onSelectScreen: (screen: ActiveScreen) => void;
  visible: boolean;
  uiStyle?: UiStyleMode;
}

const BottomMistBackdrop: React.FC<{ compact?: boolean; visible?: boolean }> = ({
  compact = false,
  visible = true,
}) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none fixed bottom-0 inset-x-0 z-[38] transition-[transform,opacity] duration-150 ease-out will-change-transform ${
      visible ? 'translate-y-0 opacity-100' : 'translate-y-[42%] opacity-90'
    }`}
    style={{
      height: compact
        ? 'calc(6.75rem + env(safe-area-inset-bottom, 0px))'
        : 'calc(8.25rem + env(safe-area-inset-bottom, 0px))',
      background:
        'linear-gradient(to top, var(--bg-canvas) 0%, color-mix(in srgb, var(--bg-canvas) 96%, transparent) 18%, color-mix(in srgb, var(--bg-canvas) 82%, transparent) 40%, color-mix(in srgb, var(--bg-canvas) 54%, transparent) 62%, color-mix(in srgb, var(--bg-canvas) 22%, transparent) 82%, color-mix(in srgb, var(--bg-canvas) 0%, transparent) 100%)',
    }}
  />
);

export const BottomNav: React.FC<BottomNavProps> = ({
  items,
  activeScreen,
  onSelectScreen,
  visible,
  uiStyle = 'classic',
}) => {
  if (typeof document === 'undefined') return null;

  /* --------------------------------------------------------------------------
     2. APPLE LIQUID GLASS 3D — Floating pill with sliding bubble droplet lens
     -------------------------------------------------------------------------- */
  if (uiStyle === 'ios-glass') {
    return createPortal(
      <>
        <BottomMistBackdrop visible={visible} />
        <div className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none px-4">
          <nav
            className={`pointer-events-auto w-full max-w-[360px] rounded-full mb-[calc(env(safe-area-inset-bottom,0px)+10px)] p-1 transition-all duration-150 ease-out will-change-transform relative overflow-hidden ${
              visible
                ? 'translate-y-0 opacity-100'
                : 'translate-y-28 opacity-0 pointer-events-none'
            }`}
            style={{
              background:
                'linear-gradient(180deg, color-mix(in srgb, var(--bg-surface-strong) 94%, rgba(255,255,255,0.08)) 0%, var(--bg-surface-strong) 100%)',
              border: '1px solid rgba(255, 255, 255, 0.22)',
              boxShadow:
                '0 14px 34px -10px rgba(0, 0, 0, 0.46), inset 0 1px 0 rgba(255, 255, 255, 0.26), inset 0 -1px 0 rgba(0, 0, 0, 0.18)',
            }}
            aria-label="Bottom navigation"
          >
            <div className="grid grid-cols-3 min-h-[46px] items-center relative">
              {items.map((item) => {
                const isActive = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectScreen(item.id)}
                    className="touch-pan-y select-none relative min-h-[44px] pt-1 pb-1.5 flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer transition-all rounded-full z-10"
                    style={{
                      color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="bottomNavIosBubble"
                        transition={{ type: 'spring', stiffness: 460, damping: 32, mass: 0.72 }}
                        className="absolute inset-0 rounded-full pointer-events-none"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(255,255,255,0.22) 0%, rgba(var(--accent-rgb), 0.16) 100%)',
                          border: '1px solid rgba(255, 255, 255, 0.34)',
                          boxShadow:
                            '0 4px 12px -4px rgba(var(--accent-rgb), 0.52), inset 0 1px 0.5px rgba(255, 255, 255, 0.5)',
                        }}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className={`relative z-10 inline-flex items-center justify-center transition-transform duration-200 ${
                        isActive ? 'scale-[0.88]' : 'scale-[0.8] opacity-80'
                      }`}
                    >
                      {item.icon}
                    </span>
                    <span className="relative z-10 whitespace-nowrap leading-[1.35] px-1">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      </>,
      document.body
    );
  }

  /* --------------------------------------------------------------------------
     3. ISLAMIC HERITAGE — Full-width docked bar with double gold top rule
        and raised golden diamond crown indicator
     -------------------------------------------------------------------------- */
  if (uiStyle === 'islamic-heritage') {
    return createPortal(
      <>
        <BottomMistBackdrop compact visible={visible} />
        <nav
          className={`fixed bottom-0 inset-x-0 z-40 transition-transform duration-150 ease-out will-change-transform ${
            visible ? 'translate-y-0 opacity-100' : 'translate-y-full opacity-0 pointer-events-none'
          }`}
          style={{
            paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            backgroundColor: 'var(--bg-canvas-2)',
            borderTop: '2px solid rgba(var(--accent-gold-rgb), 0.58)',
            boxShadow:
              'inset 0 3px 0 -2px rgba(var(--accent-gold-rgb), 0.25), 0 -6px 24px -10px rgba(0, 0, 0, 0.38)',
          }}
          aria-label="Bottom navigation"
        >
          <div className="max-w-xl mx-auto grid grid-cols-3 min-h-[50px] items-stretch relative">
            {items.map((item, idx) => {
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectScreen(item.id)}
                  className="relative flex flex-col items-center justify-center pt-1.5 pb-1.5 gap-0.5 cursor-pointer transition-colors"
                  style={{
                    color: isActive ? 'var(--accent-gold)' : 'var(--text-muted)',
                    fontFamily: '"Amiri", "Traditional Arabic", serif',
                    borderInlineStart:
                      idx > 0 ? '1px solid rgba(var(--accent-gold-rgb), 0.16)' : undefined,
                  }}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {isActive && (
                    <motion.div
                      layoutId="bottomNavHeritageCrown"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute -top-[5.5px] flex items-center justify-center pointer-events-none"
                      aria-hidden="true"
                    >
                      <span
                        className="block w-2.5 h-2.5 rotate-45 border"
                        style={{
                          backgroundColor: 'var(--accent-gold)',
                          borderColor: 'var(--bg-canvas-2)',
                        }}
                      />
                    </motion.div>
                  )}
                  <span className={`inline-flex items-center justify-center transition-transform ${isActive ? 'scale-[0.86]' : 'scale-[0.78] opacity-75'}`}>
                    {item.icon}
                  </span>
                  <span className="whitespace-nowrap leading-[1.4] text-[11px] font-bold tracking-wide">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </>,
      document.body
    );
  }

  /* --------------------------------------------------------------------------
     1. CLASSIC — Original floating luminous capsule with golden sliding line
     -------------------------------------------------------------------------- */
  return createPortal(
    <>
      <BottomMistBackdrop visible={visible} />
      <div className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none">
        <nav
          className={`pointer-events-auto w-full max-w-md rounded-full mx-4 mb-[calc(env(safe-area-inset-bottom,0px)+10px)] shadow-2xl border px-2 py-0.5 transition-all duration-150 ease-out will-change-transform ${
            visible
              ? 'translate-y-0 opacity-100'
              : 'translate-y-28 opacity-0 pointer-events-none'
          }`}
          style={{
            backgroundColor: 'var(--bg-surface-strong)',
            borderColor: 'var(--border-luminous)',
            boxShadow:
              'var(--shadow-deep), 0 0 24px -4px rgba(var(--accent-gold-rgb), 0.16)',
          }}
          aria-label="Bottom navigation"
        >
          <div className="grid grid-cols-3 min-h-[48px] px-1 items-center">
            {items.map((item) => {
              const isActive = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectScreen(item.id)}
                  className="touch-pan-y select-none relative min-h-[44px] pt-1 pb-1.5 flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-[10.5px] font-semibold transition-colors duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 rounded-full"
                  style={{
                    color: isActive ? 'var(--accent-gold)' : 'var(--text-muted)',
                  }}
                  aria-current={isActive ? 'page' : undefined}
                >
                  <span
                    className={`relative inline-flex items-center justify-center transition-transform duration-200 group-hover:scale-105 ${
                      isActive ? 'breathing-active scale-[0.88]' : 'scale-[0.8]'
                    }`}
                  >
                    {isActive && <span className="ripple-ring" aria-hidden="true" />}
                    {item.icon}
                  </span>

                  <span className="h-[2.5px] w-6 flex items-center justify-center pointer-events-none" aria-hidden="true">
                    {isActive && (
                      <motion.span
                        layoutId="bottomNavActiveLine"
                        transition={{ type: 'spring', stiffness: 450, damping: 34, mass: 0.75 }}
                        className="block h-[2px] w-6 rounded-full"
                        style={{
                          background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                          boxShadow:
                            '0 0 8px 1px rgba(var(--accent-gold-rgb), 0.75), 0 0 5px rgba(var(--accent-rgb), 0.45)',
                        }}
                      />
                    )}
                  </span>

                  <span className="whitespace-nowrap leading-[1.35] text-center px-1 text-[10px] sm:text-[10.5px]">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </>,
    document.body
  );
};
