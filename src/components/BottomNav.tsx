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
    <nav
      className={`fixed bottom-0 inset-x-0 md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:w-full md:max-w-xl z-40 rounded-t-3xl md:rounded-2xl border-t md:border shadow-2xl backdrop-blur-2xl pb-[calc(env(safe-area-inset-bottom,0px)+10px)] pt-1.5 transition-all duration-300 ease-out will-change-transform ${
        visible
          ? 'translate-y-0 opacity-100'
          : 'translate-y-28 opacity-0 pointer-events-none'
      }`}
      style={{
        backgroundColor: 'var(--bg-surface-strong)',
        borderColor: 'var(--border-luminous)',
        boxShadow: '0 -10px 40px -12px rgba(0, 0, 0, 0.72), 0 0 22px rgba(var(--accent-rgb), 0.16)',
      }}
      aria-label="Bottom navigation"
    >
      <div className="grid grid-cols-3 min-h-[68px] px-3 items-center max-w-xl mx-auto">
        {items.map((item) => {
          const isActive = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectScreen(item.id)}
              className="touch-pan-y select-none relative min-h-[56px] py-1.5 flex flex-col items-center justify-center gap-1 text-[11px] sm:text-xs font-semibold transition-colors duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 rounded-xl"
              style={{
                color: isActive ? 'var(--accent)' : 'var(--text-muted)',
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

              {/* 2. Glowing Sliding Active Line directly under the icon and above the label */}
              <span className="h-1.5 w-7 flex items-center justify-center pointer-events-none" aria-hidden="true">
                {isActive && (
                  <motion.span
                    layoutId="bottomNavActiveLine"
                    transition={{ type: 'spring', stiffness: 450, damping: 34, mass: 0.75 }}
                    className="block h-[2.5px] w-7 rounded-full"
                    style={{
                      backgroundColor: 'var(--accent)',
                      boxShadow: '0 0 10px 1px rgba(var(--accent-rgb), 0.75)',
                    }}
                  />
                )}
              </span>

              {/* 3. Label */}
              <span className="whitespace-nowrap truncate max-w-full px-1 leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>,
    document.body
  );
};
