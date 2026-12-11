import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Columns2,
  Compass,
  Download,
  Globe,
  LayoutGrid,
  List,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppSettings, ChapterLayoutMode, ThemeId } from '../types/hisn';
import { SUPPORTED_LANGUAGES, type Translations } from '../data/i18n';
import { useBodyScrollLock } from '../utils/scrollLock';
import { usePWAInstall } from '../utils/pwaInstall';

interface QuickSettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onReplayOnboarding?: () => void;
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
  { id: 'obsidian-titanium', bg: '#0B0F13', surface: '#121821', accent: '#F59E0B', gold: '#FBBF24' },
];

const ACCENT_SWATCHES: { hex: string; gradient: string; darkCheck?: boolean }[] = [
  { hex: '#10B981', gradient: 'linear-gradient(135deg, #34D399, #059669)' }, // الزمردي
  { hex: '#EAB308', gradient: 'linear-gradient(135deg, #FDE047, #CA8A04)', darkCheck: true }, // الذهبي
  { hex: '#E11D48', gradient: 'linear-gradient(135deg, #FB7185, #BE123C)' }, // الياقوتي
  { hex: '#14B8A6', gradient: 'linear-gradient(135deg, #2DD4BF, #0F766E)' }, // الفيروزي
  { hex: '#8B5CF6', gradient: 'linear-gradient(135deg, #A78BFA, #6D28D9)' }, // البنفسجي
  { hex: '#F97316', gradient: 'linear-gradient(135deg, #FDBA74, #C2410C)' }, // العقيقي
  { hex: '#0EA5E9', gradient: 'linear-gradient(135deg, #38BDF8, #0369A1)' }, // السماوي
  { hex: '#D97706', gradient: 'linear-gradient(135deg, #F59E0B, #92400E)' }, // النحاسي
  { hex: '#CBD5E1', gradient: 'linear-gradient(135deg, #F8FAFC, #94A3B8)', darkCheck: true }, // اللؤلؤي
  { hex: '#EC4899', gradient: 'linear-gradient(135deg, #F472B6, #BE185D)' }, // الوردي
];

function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return {
    h: Math.round(h),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

function hslToHex(h: number, s: number, l: number): string {
  const sNorm = Math.max(0, Math.min(100, s)) / 100;
  const lNorm = Math.max(0, Math.min(100, l)) / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n: number) => {
    const color = lNorm - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`.toUpperCase();
}

export const QuickSettingsPanel: React.FC<QuickSettingsPanelProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onReplayOnboarding,
  t,
}) => {
  useBodyScrollLock(isOpen);
  const { canInstall, isIOS, promptInstall } = usePWAInstall();

  const themeFallbackHex =
    THEME_OPTIONS.find((opt) => opt.id === settings.theme)?.accent || '#10B981';
  const activeAccentHex = settings.customAccent || themeFallbackHex;
  const [hslState, setHslState] = useState<{ h: number; s: number }>(() => {
    const parsed = hexToHsl(activeAccentHex);
    return { h: parsed.h, s: Math.max(18, parsed.s) };
  });
  const isDraggingSliderRef = useRef(false);
  const hueTrackRef = useRef<HTMLDivElement | null>(null);
  const satTrackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isDraggingSliderRef.current) return;
    const parsed = hexToHsl(activeAccentHex);
    setHslState({ h: parsed.h, s: Math.max(15, parsed.s) });
  }, [activeAccentHex]);

  const applyHslAccent = (nextHue: number, nextSat: number) => {
    const clampedH = Math.max(0, Math.min(360, Math.round(nextHue)));
    const clampedS = Math.max(15, Math.min(100, Math.round(nextSat)));
    // Balanced lightness curve so low saturation stays luminous & high saturation stays rich
    const lightness = Math.round(62 - (clampedS / 100) * 12);
    setHslState({ h: clampedH, s: clampedS });
    onUpdateSettings({ customAccent: hslToHex(clampedH, clampedS, lightness) });
  };

  const handleTrackPointer = (
    e: React.PointerEvent<HTMLDivElement>,
    trackEl: HTMLDivElement | null,
    mode: 'hue' | 'sat'
  ) => {
    if (!trackEl) return;
    const rect = trackEl.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    if (mode === 'hue') {
      applyHslAccent(ratio * 360, hslState.s);
    } else {
      applyHslAccent(hslState.h, 15 + ratio * 85);
    }
  };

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
            className="fixed inset-0 z-40 bg-black/45 backdrop-blur-xs overscroll-contain"
            aria-hidden="true"
          />

          {/* Glassmorphic Settings Panel */}
          <motion.aside
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-[calc(4rem+env(safe-area-inset-top,0px))] sm:top-[calc(4.5rem+env(safe-area-inset-top,0px))] inset-x-0 mx-auto sm:mx-0 sm:inset-x-auto sm:end-8 z-50 w-[92vw] max-w-md sm:w-[420px] max-h-[85dvh] flex flex-col overflow-hidden glass-strong rounded-2xl"
            role="dialog"
            aria-modal="true"
            aria-label={t.settingsTitle}
          >
            {/* Sticky Modal Header */}
            <div
              className="sticky top-0 z-30 shrink-0 backdrop-blur-xl px-5 sm:px-6 py-3.5 border-b flex items-center justify-between gap-2"
              style={{
                backgroundColor: 'var(--bg-surface-strong)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <h2 className="text-base font-semibold leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {t.settingsTitle}
              </h2>
              <button
                type="button"
                onClick={onClose}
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
            <div className="overflow-y-auto overscroll-contain flex-1 px-4 sm:px-6 pt-4 pb-8 space-y-6">
              {/* 8 Luxury Digital Themes */}
              <div>
                <div className="flex items-center gap-2 text-xs font-medium mb-3" style={{ color: 'var(--text-secondary)' }}>
                  <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{t.themeLabel}</span>
                </div>
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                  {THEME_OPTIONS.map((opt) => {
                    const active = settings.theme === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ theme: opt.id })}
                        className="touch-pan-y select-none relative min-h-[44px] flex items-center gap-2 p-2.5 rounded-xl border text-start transition-colors duration-200 cursor-pointer"
                        style={{
                          backgroundColor: active ? 'transparent' : 'var(--bg-surface)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="settingsThemeGlow"
                            transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                            className="absolute inset-0 rounded-xl pointer-events-none"
                            style={{
                              backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                              boxShadow: '0 0 16px rgba(var(--accent-rgb), 0.32)',
                            }}
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className="relative z-10 w-6 h-6 sm:w-7 sm:h-7 rounded-lg shrink-0 border flex items-center justify-center"
                          style={{
                            background: `linear-gradient(135deg, ${opt.bg} 55%, ${opt.accent} 100%)`,
                            borderColor: 'rgba(255,255,255,0.2)',
                          }}
                        >
                          {active && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                        </span>
                        <span className="relative z-10 text-xs font-medium leading-relaxed whitespace-normal break-words flex-1 min-w-0">
                          {t.themeNames[opt.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Custom Glassmorphic Accent Color Studio (No native OS <input type="color">) */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                    {t.accentLabel}
                  </span>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md border tabular-nums"
                      dir="ltr"
                      style={{
                        backgroundColor: 'var(--bg-canvas)',
                        borderColor: 'var(--border-subtle)',
                        color: activeAccentHex,
                      }}
                    >
                      {activeAccentHex.toUpperCase()}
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
                </div>

                <div
                  className="glass-card rounded-2xl p-3.5 border space-y-4"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  {/* 10 Luxury Gradient Color Circles */}
                  <div className="grid grid-cols-5 gap-2 place-items-center">
                    {ACCENT_SWATCHES.map((swatch) => {
                      const isSelected =
                        settings.customAccent?.toLowerCase() === swatch.hex.toLowerCase();
                      return (
                        <button
                          key={swatch.hex}
                          type="button"
                          onClick={() => onUpdateSettings({ customAccent: swatch.hex })}
                          className={`touch-pan-y select-none relative w-10 h-10 rounded-full transition-transform cursor-pointer flex items-center justify-center ${
                            isSelected ? 'scale-110' : 'hover:scale-105'
                          }`}
                          style={{
                            background: swatch.gradient,
                            boxShadow: isSelected
                              ? `0 0 0 2px var(--bg-canvas), 0 0 0 4px ${swatch.hex}, 0 0 18px ${swatch.hex}`
                              : 'inset 0 1px 1px rgba(255,255,255,0.32), 0 4px 10px -2px rgba(0,0,0,0.35)',
                          }}
                          aria-label={swatch.hex}
                          aria-pressed={isSelected}
                        >
                          {isSelected && (
                            <Check
                              className={`w-4 h-4 stroke-[2.8] ${
                                swatch.darkCheck ? 'text-slate-950' : 'text-white drop-shadow'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Smooth Hue & Saturation Gradient Sliders */}
                  <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    {/* Hue Gradient Track */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span style={{ color: 'var(--text-secondary)' }}>{t.accentHueLabel}</span>
                        <span className="tabular-nums font-mono" style={{ color: 'var(--text-muted)' }} dir="ltr">
                          {hslState.h}°
                        </span>
                      </div>
                      <div
                        ref={hueTrackRef}
                        dir="ltr"
                        role="slider"
                        tabIndex={0}
                        aria-label={t.accentHueLabel}
                        aria-valuemin={0}
                        aria-valuemax={360}
                        aria-valuenow={hslState.h}
                        onPointerDown={(e) => {
                          isDraggingSliderRef.current = true;
                          e.currentTarget.setPointerCapture(e.pointerId);
                          handleTrackPointer(e, hueTrackRef.current, 'hue');
                        }}
                        onPointerMove={(e) => {
                          if (!isDraggingSliderRef.current) return;
                          handleTrackPointer(e, hueTrackRef.current, 'hue');
                        }}
                        onPointerUp={() => {
                          isDraggingSliderRef.current = false;
                        }}
                        onPointerCancel={() => {
                          isDraggingSliderRef.current = false;
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                            e.preventDefault();
                            applyHslAccent(hslState.h + 8, hslState.s);
                          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                            e.preventDefault();
                            applyHslAccent(hslState.h - 8, hslState.s);
                          }
                        }}
                        className="relative h-4 rounded-full cursor-pointer touch-none select-none border"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          background:
                            'linear-gradient(90deg, #ef4444 0%, #eab308 17%, #10b981 33%, #06b6d4 50%, #3b82f6 67%, #8b5cf6 83%, #ef4444 100%)',
                        }}
                      >
                        <span
                          className="absolute top-1/2 w-5 h-5 rounded-full border-2 border-white shadow-lg pointer-events-none"
                          style={{
                            left: `${(hslState.h / 360) * 100}%`,
                            transform: 'translate(-50%, -50%)',
                            backgroundColor: hslToHex(hslState.h, 90, 52),
                            boxShadow: `0 0 12px ${hslToHex(hslState.h, 90, 52)}`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Saturation Gradient Track */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px]">
                        <span style={{ color: 'var(--text-secondary)' }}>{t.accentSaturationLabel}</span>
                        <span className="tabular-nums font-mono" style={{ color: 'var(--text-muted)' }} dir="ltr">
                          {hslState.s}%
                        </span>
                      </div>
                      <div
                        ref={satTrackRef}
                        dir="ltr"
                        role="slider"
                        tabIndex={0}
                        aria-label={t.accentSaturationLabel}
                        aria-valuemin={15}
                        aria-valuemax={100}
                        aria-valuenow={hslState.s}
                        onPointerDown={(e) => {
                          isDraggingSliderRef.current = true;
                          e.currentTarget.setPointerCapture(e.pointerId);
                          handleTrackPointer(e, satTrackRef.current, 'sat');
                        }}
                        onPointerMove={(e) => {
                          if (!isDraggingSliderRef.current) return;
                          handleTrackPointer(e, satTrackRef.current, 'sat');
                        }}
                        onPointerUp={() => {
                          isDraggingSliderRef.current = false;
                        }}
                        onPointerCancel={() => {
                          isDraggingSliderRef.current = false;
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                            e.preventDefault();
                            applyHslAccent(hslState.h, hslState.s + 5);
                          } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                            e.preventDefault();
                            applyHslAccent(hslState.h, hslState.s - 5);
                          }
                        }}
                        className="relative h-4 rounded-full cursor-pointer touch-none select-none border"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          background: `linear-gradient(90deg, ${hslToHex(hslState.h, 15, 62)} 0%, ${hslToHex(hslState.h, 100, 50)} 100%)`,
                        }}
                      >
                        <span
                          className="absolute top-1/2 w-5 h-5 rounded-full border-2 border-white shadow-lg pointer-events-none"
                          style={{
                            left: `${((hslState.s - 15) / 85) * 100}%`,
                            transform: 'translate(-50%, -50%)',
                            backgroundColor: activeAccentHex,
                            boxShadow: `0 0 12px ${activeAccentHex}`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 7 Global Languages Switcher */}
              <div>
                <div className="flex items-center gap-2 text-xs font-medium mb-2.5" style={{ color: 'var(--text-secondary)' }}>
                  <Globe className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{t.languageLabel}</span>
                </div>
                <div
                  className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-1.5 p-1.5 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {SUPPORTED_LANGUAGES.map((lang) => {
                    const active = settings.language === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => onUpdateSettings({ language: lang.code })}
                        className="touch-pan-y select-none relative min-h-[44px] py-2 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center justify-between gap-1.5"
                        style={{
                          backgroundColor: 'transparent',
                          color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="settingsLangGlow"
                            transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                            className="absolute inset-0 rounded-xl pointer-events-none"
                            style={{
                              backgroundColor: 'var(--accent)',
                              boxShadow:
                                '0 0 18px 1px rgba(var(--accent-rgb), 0.45), 0 0 8px rgba(var(--accent-gold-rgb), 0.35)',
                            }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10 flex-1 text-start truncate">{lang.nativeName}</span>
                        <span className="relative z-10 w-6 text-center text-[10px] font-mono opacity-75 shrink-0" dir="ltr">
                          {lang.code.toUpperCase()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Chapter Display Mode Selector (4-Grid / 2-Grid / Vertical List) */}
              <div>
                <div className="flex items-center gap-2 text-xs font-medium mb-2.5" style={{ color: 'var(--text-secondary)' }}>
                  <LayoutGrid className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{t.chapterLayoutLabel}</span>
                </div>
                <div
                  className="relative grid grid-cols-1 min-[340px]:grid-cols-3 gap-1.5 p-1.5 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {(
                    [
                      { id: 'grid-4', label: t.chapterLayoutGrid4, icon: <LayoutGrid className="w-4 h-4" /> },
                      { id: 'grid-2', label: t.chapterLayoutGrid2, icon: <Columns2 className="w-4 h-4" /> },
                      { id: 'list', label: t.chapterLayoutList, icon: <List className="w-4 h-4" /> },
                    ] as { id: ChapterLayoutMode; label: string; icon: React.ReactNode }[]
                  ).map((opt) => {
                    const active = (settings.chapterLayout || 'grid-4') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ chapterLayout: opt.id })}
                        aria-pressed={active}
                        className="touch-pan-y select-none relative min-h-[44px] py-2.5 px-2 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer flex flex-col items-center justify-center gap-1.5 text-center"
                        style={{
                          backgroundColor: 'transparent',
                          color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                        }}
                      >
                        {active && (
                          <motion.span
                            layoutId="settingsLayoutGlow"
                            transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                            className="absolute inset-0 rounded-xl pointer-events-none"
                            style={{
                              backgroundColor: 'var(--accent)',
                              boxShadow:
                                '0 0 18px 1px rgba(var(--accent-rgb), 0.45), 0 0 8px rgba(var(--accent-gold-rgb), 0.35)',
                            }}
                            aria-hidden="true"
                          />
                        )}
                        <span className="relative z-10">{opt.icon}</span>
                        <span className="relative z-10 leading-tight">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Subtle Offline PWA Install Card (only shown in supported web browsers when installable) */}
              {(canInstall || isIOS) && (
                <div
                  className="rounded-2xl p-4 border space-y-2.5"
                  style={{
                    backgroundColor: 'rgba(var(--accent-rgb), 0.08)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                      style={{
                        backgroundColor: 'rgba(var(--accent-rgb), 0.16)',
                        borderColor: 'var(--border-luminous)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Smartphone className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                        {t.installAppLabel}
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                        {canInstall ? t.installAppDesc : t.installIOSHint}
                      </p>
                    </div>
                  </div>
                  {canInstall && (
                    <button
                      type="button"
                      onClick={promptInstall}
                      className="touch-pan-y select-none w-full py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
                      style={{
                        backgroundColor: 'var(--accent)',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t.installAppButton}</span>
                    </button>
                  )}
                </div>
              )}

              {/* Replay Interactive Onboarding Showcase */}
              {onReplayOnboarding && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onReplayOnboarding();
                  }}
                  className="touch-pan-y select-none w-full min-h-[48px] rounded-2xl p-3.5 border flex items-center gap-3 text-start cursor-pointer transition-colors hover:opacity-95 active:scale-[0.99]"
                  style={{
                    backgroundColor: 'rgba(var(--accent-gold-rgb), 0.1)',
                    borderColor: 'rgba(var(--accent-gold-rgb), 0.32)',
                  }}
                >
                  <span
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                    style={{
                      backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    <Compass className="w-4 h-4" />
                  </span>
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      {t.onboarding.replayBtnTitle}
                    </span>
                    <span className="block text-[11px] leading-snug" style={{ color: 'var(--text-secondary)' }}>
                      {t.onboarding.replayBtnDesc}
                    </span>
                  </span>
                </button>
              )}

              {/* Privacy Policy & About App (Google Play Compliance & Zero-Telemetry Guarantee) */}
              <div
                className="rounded-2xl p-4 border space-y-3"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center gap-3">
                  <img
                    src="/icon.png"
                    alt={t.appName}
                    className="w-10 h-10 rounded-xl shadow-sm object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      {t.privacyAndAboutTitle}
                    </div>
                    <p className="text-[11px] font-mono opacity-85" style={{ color: 'var(--accent-gold)' }}>
                      {t.appVersionLabel}
                    </p>
                  </div>
                </div>

                <div
                  className="rounded-xl p-3 border space-y-1.5"
                  style={{
                    backgroundColor: 'rgba(var(--accent-rgb), 0.08)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--accent)' }}>
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{t.privacyBadgeOffline}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-start" style={{ color: 'var(--text-secondary)' }}>
                    {t.privacyDescription}
                  </p>
                </div>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
