import React from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import type { ActiveScreen } from '../types/hisn';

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
}

export const BottomNav: React.FC<BottomNavProps> = ({
  items,
  activeScreen,
  onSelectScreen,
  visible,
}) => {
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none">
      <nav
        className={`pointer-events-auto w-full max-w-md rounded-full mx-4 mb-[calc(env(safe-area-inset-bottom,0px)+14px)] shadow-2xl border backdrop-blur-2xl px-2.5 py-1 transition-all duration-300 ease-out will-change-transform ${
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
        <div className="grid grid-cols-3 min-h-[60px] px-1.5 items-center">
          {items.map((item) => {
            const isActive = activeScreen === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectScreen(item.id)}
                className="touch-pan-y select-none relative min-h-[52px] py-1 flex flex-col items-center justify-center gap-1 text-[11px] sm:text-xs font-semibold transition-colors duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 rounded-full"
                style={{
                  color: isActive ? 'var(--accent-gold)' : 'var(--text-muted)',
                }}
                aria-current={isActive ? 'page' : undefined}
              >
                {/* 1. Icon */}
                <span
                  className={`relative inline-flex items-center justify-center transition-transform duration-200 group-hover:scale-110 ${
                    isActive ? 'breathing-active scale-105' : ''
                  }`}
                >
                  {isActive && <span className="ripple-ring" aria-hidden="true" />}
                  {item.icon}
                </span>

                {/* 2. Glowing Golden Sliding Line directly under the icon and above the label */}
                <span className="h-1.5 w-7 flex items-center justify-center pointer-events-none" aria-hidden="true">
                  {isActive && (
                    <motion.span
                      layoutId="bottomNavActiveLine"
                      transition={{ type: 'spring', stiffness: 450, damping: 34, mass: 0.75 }}
                      className="block h-[2.5px] w-7 rounded-full"
                      style={{
                        background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                        boxShadow:
                          '0 0 10px 1.5px rgba(var(--accent-gold-rgb), 0.75), 0 0 6px rgba(var(--accent-rgb), 0.45)',
                      }}
                    />
                  )}
                </span>

                {/* 3. Label */}
                <span className="whitespace-normal break-words leading-snug text-center max-w-full px-1 text-[10px] sm:text-xs">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>,
    document.body
  );
};
