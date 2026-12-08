import React from 'react';
import { Check, Globe, Palette, RotateCcw, Type, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppSettings, LanguageCode, ThemeId } from '../types/hisn';
import type { Translations } from '../data/i18n';

interface QuickSettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  t: Translations;
}

const THEME_OPTIONS: {
  id: ThemeId;
  bg: string;
  surface: string;
  accent: string;
  gold: string;
}[] = [
  { id: 'royal-emerald', bg: '#05130F', surface: '#0B221B', accent: '#10B981', gold: '#E5B84B' },
  { id: 'midnight-blue', bg: '#060D1A', surface: '#0C1830', accent: '#38BDF8', gold: '#E8C66D' },
  { id: 'warm-gold', bg: '#120E08', surface: '#1F180F', accent: '#EAB308', gold: '#F59E0B' },
  { id: 'pearl-light', bg: '#F5F4EF', surface: '#FFFFFF', accent: '#059669', gold: '#B45309' },
  { id: 'cosmic-nebula', bg: '#090514', surface: '#140B2A', accent: '#8B5CF6', gold: '#06B6D4' },
  { id: 'frosted-crystal', bg: '#F0F4F8', surface: '#FFFFFF', accent: '#2563EB', gold: '#0284C7' },
  { id: 'digital-aurora', bg: '#09101D', surface: '#0F172A', accent: '#10B981', gold: '#38BDF8' },
  { id: 'obsidian-titanium', bg: '#0A0A0C', surface: '#16161A', accent: '#F59E0B', gold: '#CBD5E1' },
];

const ACCENT_SWATCHES = ['#10B981', '#0EA5E9', '#EAB308', '#D97706', '#14B8A6', '#8B5CF6'];

const LANGUAGES: { code: LanguageCode; label: string }[] = [
  { code: 'ar', label: 'العربية' },
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'Français' },
];

export const QuickSettingsPanel: React.FC<QuickSettingsPanelProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  t,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs"
            aria-hidden="true"
          />

          {/* Glassmorphic Settings Panel */}
          <motion.aside
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-16 sm:top-20 inset-x-4 sm:inset-x-auto sm:end-8 z-50 sm:w-[420px] max-h-[calc(100vh-5.5rem)] overflow-y-auto glass-strong rounded-2xl p-5 sm:p-6"
            role="dialog"
            aria-label={t.settingsTitle}
          >
            <div className="flex items-center justify-between mb-5">
              <h2 className="text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                {t.settingsTitle}
              </h2>
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                }}
                aria-label={t.bannerDismiss}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-6">
              {/* 4 Luxury Digital Themes */}
              <div>
                <div className="flex items-center gap-2 text-xs font-medium mb-3" style={{ color: 'var(--text-secondary)' }}>
                  <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{t.themeLabel}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  {THEME_OPTIONS.map((opt) => {
                    const active = settings.theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ theme: opt.id })}
                        className="relative flex items-center gap-3 p-3 rounded-xl border text-start transition-all duration-200 cursor-pointer"
                        style={{
                          backgroundColor: active ? 'rgba(var(--accent-rgb), 0.14)' : 'var(--bg-surface)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span
                          className="relative w-7 h-7 rounded-lg shrink-0 border flex items-center justify-center"
                          style={{
                            background: `linear-gradient(135deg, ${opt.bg} 55%, ${opt.accent} 100%)`,
                            borderColor: 'rgba(255,255,255,0.2)',
                          }}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                        </span>
                        <span className="text-xs font-medium leading-snug truncate">
                          {t.themeNames[opt.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Accent Color Picker */}
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {t.accentLabel}
                  </span>
                  {settings.customAccent && (
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ customAccent: null })}
                      className="inline-flex items-center gap-1 text-xs cursor-pointer transition-opacity hover:opacity-80"
                      style={{ color: 'var(--accent)' }}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{t.resetAccent}</span>
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {ACCENT_SWATCHES.map((hex) => {
                    const isSelected = settings.customAccent?.toLowerCase() === hex.toLowerCase();
                    return (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => onUpdateSettings({ customAccent: hex })}
                        className={`relative w-8 h-8 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                          isSelected ? 'scale-110 breathing-active' : 'hover:scale-105'
                        }`}
                        style={{
                          backgroundColor: hex,
                          boxShadow: isSelected ? `0 0 0 2px var(--bg-canvas), 0 0 0 4px ${hex}` : 'none',
                        }}
                        aria-label={hex}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 text-white" />}
                      </button>
                    );
                  })}
                  <label
                    className="relative w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer overflow-hidden"
                    style={{
                      borderColor: 'var(--border-luminous)',
                      background:
                        'conic-gradient(from 0deg, #10b981, #38bdf8, #eab308, #f97316, #ec4899, #10b981)',
                    }}
                    title={t.accentLabel}
                  >
                    <input
                      type="color"
                      value={settings.customAccent || '#10b981'}
                      onChange={(e) => onUpdateSettings({ customAccent: e.target.value })}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                      aria-label={t.accentLabel}
                    />
                  </label>
                </div>
              </div>

              {/* Multi-Language Switcher */}
              <div>
                <div className="flex items-center gap-2 text-xs font-medium mb-2.5" style={{ color: 'var(--text-secondary)' }}>
                  <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{t.languageLabel}</span>
                </div>
                <div
                  className="grid grid-cols-3 gap-1.5 p-1 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {LANGUAGES.map((lang) => {
                    const active = settings.language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => onUpdateSettings({ language: lang.code })}
                        className="py-2 px-2.5 rounded-lg text-xs font-medium transition-all cursor-pointer whitespace-nowrap"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'transparent',
                          color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                        }}
                      >
                        {lang.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Dhikr Font Size */}
              <div>
                <div className="flex items-center justify-between text-xs font-medium mb-2.5" style={{ color: 'var(--text-secondary)' }}>
                  <span className="inline-flex items-center gap-2">
                    <Type className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    <span>{t.readingSizeLabel}</span>
                  </span>
                  <span className="tabular-nums" style={{ color: 'var(--accent)' }}>
                    {['S', 'M', 'L', 'XL'][settings.fontSizeStep] ?? 'M'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[0, 1, 2, 3].map((step) => {
                    const active = settings.fontSizeStep === step;
                    const labels = ['صغير', 'متوسط', 'كبير', 'أكبر'];
                    const enLabels = ['Small', 'Medium', 'Large', 'XL'];
                    const label = settings.language === 'ar' ? labels[step] : enLabels[step];
                    return (
                      <button
                        key={step}
                        type="button"
                        onClick={() => onUpdateSettings({ fontSizeStep: step })}
                        className="py-2 rounded-lg text-xs font-medium border transition-all cursor-pointer"
                        style={{
                          backgroundColor: active ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: active ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
