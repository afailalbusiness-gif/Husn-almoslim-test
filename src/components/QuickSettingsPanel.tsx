import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Columns2,
  Download,
  Globe,
  Headphones,
  LayoutGrid,
  LayoutTemplate,
  List,
  Loader2,
  Palette,
  RotateCcw,
  ShieldCheck,
  Smartphone,
  Moon,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppSettings, Chapter, ChapterLayoutMode, ThemeId, UiStyleMode } from '../types/hisn';
import { SUPPORTED_LANGUAGES, type Translations } from '../data/i18n';
import {
  getAudioUiLabels,
  getReciterDisplayName,
  getReciterOfflineHint,
} from '../data/audioLabels';
import { dhikrAudioPlayer, useDhikrAudio } from '../services/dhikrAudioPlayer';
import type { DhikrVoiceProfile } from '../utils/arabicTtsFormatter';
import { ReciterSelector } from './ReciterSelector';
import { useBodyScrollLock } from '../utils/scrollLock';
import { usePWAInstall } from '../utils/pwaInstall';

interface QuickSettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  chapters: Chapter[];
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  t: Translations;
}

const THEME_OPTIONS: {
  id: ThemeId;
  bg: string;
  surface: string;
  accent: string;
  gold: string;
  isLight?: boolean;
}[] = [
  { id: 'royal-emerald', bg: '#05130F', surface: '#0B221B', accent: '#10B981', gold: '#E5B84B' },
  { id: 'midnight-blue', bg: '#060D1A', surface: '#0C1830', accent: '#38BDF8', gold: '#E8C66D' },
  { id: 'warm-gold', bg: '#120E08', surface: '#1F180F', accent: '#EAB308', gold: '#F59E0B' },
  { id: 'pearl-light', bg: '#F5F4EF', surface: '#FFFFFF', accent: '#059669', gold: '#B45309', isLight: true },
  { id: 'cosmic-nebula', bg: '#090514', surface: '#140B2A', accent: '#8B5CF6', gold: '#06B6D4' },
  { id: 'frosted-crystal', bg: '#F0F4F8', surface: '#FFFFFF', accent: '#2563EB', gold: '#0284C7', isLight: true },
  { id: 'digital-aurora', bg: '#09101D', surface: '#0F172A', accent: '#10B981', gold: '#38BDF8' },
  { id: 'obsidian-titanium', bg: '#0B0F13', surface: '#121821', accent: '#F59E0B', gold: '#FBBF24' },
  { id: 'desert-sand', bg: '#F7F1E6', surface: '#FFFDF8', accent: '#B45309', gold: '#92400E', isLight: true },
  { id: 'lavender-mist', bg: '#F5F2FB', surface: '#FFFFFF', accent: '#7C3AED', gold: '#A21CAF', isLight: true },
  { id: 'andalus-teal', bg: '#06161B', surface: '#0D2932', accent: '#2DD4BF', gold: '#E8A85A' },
  { id: 'forest-moss', bg: '#0A140E', surface: '#13261A', accent: '#4ADE80', gold: '#D9B45B' },
  { id: 'rose-dusk', bg: '#160C14', surface: '#241422', accent: '#F472B6', gold: '#F3C88B' },
  { id: 'night-charcoal', bg: '#050507', surface: '#111117', accent: '#E2E8F0', gold: '#E5C77A' },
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
  { hex: '#4ADE80', gradient: 'linear-gradient(135deg, #86EFAC, #15803D)', darkCheck: true }, // المريمية
  { hex: '#F472B6', gradient: 'linear-gradient(135deg, #FBCFE8, #DB2777)' }, // الشفقي
  { hex: '#6366F1', gradient: 'linear-gradient(135deg, #A5B4FC, #4338CA)' }, // النيلي
  { hex: '#B45309', gradient: 'linear-gradient(135deg, #F59E0B, #78350F)' }, // البرونزي
  { hex: '#22D3EE', gradient: 'linear-gradient(135deg, #A5F3FC, #0891B2)', darkCheck: true }, // الثلجي
];

type SettingsSectionKey =
  | 'uiStyle'
  | 'themes'
  | 'accent'
  | 'language'
  | 'layout'
  | 'audio'
  | 'about';

interface SettingsPocketProps {
  id: SettingsSectionKey;
  icon: React.ReactNode;
  title: string;
  summary?: React.ReactNode;
  isOpen: boolean;
  onToggle: (id: SettingsSectionKey) => void;
  children: React.ReactNode;
}

const SettingsPocket: React.FC<SettingsPocketProps> = ({
  id,
  icon,
  title,
  summary,
  isOpen,
  onToggle,
  children,
}) => (
  <div
    className="rounded-2xl border overflow-hidden transition-colors"
    style={{
      backgroundColor: isOpen ? 'rgba(var(--accent-rgb), 0.05)' : 'var(--bg-surface)',
      borderColor: isOpen ? 'var(--border-luminous)' : 'var(--border-subtle)',
    }}
  >
    <button
      type="button"
      onClick={() => onToggle(id)}
      aria-expanded={isOpen}
      aria-controls={`settings-pocket-${id}`}
      className="touch-pan-y select-none w-full min-h-[52px] px-3 py-2.5 flex items-center gap-2.5 text-start cursor-pointer transition-colors hover-surface"
    >
      <span
        className="w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 transition-colors"
        style={{
          backgroundColor: isOpen ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-canvas)',
          borderColor: isOpen ? 'rgba(var(--accent-rgb), 0.42)' : 'var(--border-subtle)',
          color: 'var(--accent)',
        }}
      >
        {icon}
      </span>
      <span
        className="text-xs font-bold leading-snug shrink-0"
        style={{ color: 'var(--text-primary)' }}
      >
        {title}
      </span>
      {summary && (
        <span
          className="ms-auto min-w-0 max-w-[48%] flex items-center justify-end gap-1.5 text-[11px] font-medium text-end whitespace-normal break-words leading-snug"
          style={{ color: 'var(--text-muted)' }}
        >
          {summary}
        </span>
      )}
      <ChevronDown
        className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
          summary ? '' : 'ms-auto'
        } ${isOpen ? 'rotate-180' : ''}`}
        style={{ color: isOpen ? 'var(--accent)' : 'var(--text-muted)' }}
      />
    </button>

    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          id={`settings-pocket-${id}`}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="overflow-hidden"
        >
          <div
            className="px-3 pb-3.5 pt-2.5 border-t"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  </div>
);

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
  chapters,
  onUpdateSettings,
  t,
}) => {
  useBodyScrollLock(isOpen);
  const { canInstall, isIOS, promptInstall } = usePWAInstall();
  const audio = useDhikrAudio();
  const audioLabels = useMemo(() => getAudioUiLabels(settings.language), [settings.language]);
  const [cachedSummary, setCachedSummary] = useState<{ cached: number; total: number }>({
    cached: 0,
    total: 0,
  });
  const [confirmClear, setConfirmClear] = useState(false);
  const [openSection, setOpenSection] = useState<SettingsSectionKey | null>(null);

  const toggleSection = (key: SettingsSectionKey) => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  const prefsSignature = `${audio.preferences.reciterId}-${audio.preferences.includeCount}-${audio.preferences.includeSource}-${audio.preferences.includeMeaning}-${audio.preferences.voiceProfile}`;

  useEffect(() => {
    if (!isOpen) {
      setConfirmClear(false);
      setOpenSection(null);
      return;
    }
    let cancelled = false;
    void dhikrAudioPlayer.refreshCacheStats();
    void dhikrAudioPlayer
      .countCachedForChapters(chapters, settings.language, audio.preferences.reciterId)
      .then((res) => {
        if (!cancelled) setCachedSummary(res);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, chapters, settings.language, prefsSignature, audio.cacheStats.count, audio.preferences.reciterId]);

  const fallbackClipsTotal = audio.preferences.reciterId === 'abbad' ? 100 : 267;
  const totalClips = cachedSummary.total > 0 ? cachedSummary.total : fallbackClipsTotal;
  const isDownloadingAll =
    audio.downloadState?.active === true && audio.downloadState.scope === 'all';
  const isDownloadingAny = audio.downloadState?.active === true;
  const allAudioSaved = totalClips > 0 && cachedSummary.cached >= totalClips;
  const formattedCacheMb = (audio.cacheStats.totalBytes / (1024 * 1024)).toFixed(1);
  const speedOptions = [0.85, 1, 1.15];
  const voiceProfileOptions: DhikrVoiceProfile[] = ['warm-calm', 'hushed-reverent', 'clear-measured'];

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
            className="fixed inset-0 z-40 bg-black/60 overscroll-contain"
            aria-hidden="true"
          />

          {/* Glassmorphic Settings Panel */}
          <motion.aside
            initial={{ opacity: 0, y: -14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="fixed top-[calc(4rem+env(safe-area-inset-top,0px))] sm:top-[calc(4.5rem+env(safe-area-inset-top,0px))] inset-x-0 mx-auto sm:mx-0 sm:inset-x-auto sm:end-8 z-50 w-[94vw] max-w-lg sm:w-[464px] max-h-[85dvh] flex flex-col overflow-hidden glass-strong rounded-2xl"
            role="dialog"
            aria-modal="true"
            aria-label={t.settingsTitle}
          >
            {/* Sticky Modal Header */}
            <div
              className="sticky top-0 z-30 shrink-0 px-5 sm:px-6 py-3.5 border-b flex items-center justify-between gap-2"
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

            {/* Scrollable Body — Collapsible Hidden Pockets */}
            <div className="overflow-y-auto overscroll-contain flex-1 px-3.5 sm:px-5 pt-3.5 pb-10 space-y-2.5 scroll-bottom-mist">
              {/* 1. Interface Style Pocket */}
              <SettingsPocket
                id="uiStyle"
                icon={<LayoutTemplate className="w-4 h-4" />}
                title={t.uiStyleLabel}
                summary={
                  <span className="whitespace-normal break-words">
                    {(settings.uiStyle || 'classic') === 'ios-glass'
                      ? t.uiStyleIosGlass
                      : (settings.uiStyle || 'classic') === 'islamic-heritage'
                      ? t.uiStyleHeritage
                      : t.uiStyleClassic}
                  </span>
                }
                isOpen={openSection === 'uiStyle'}
                onToggle={toggleSection}
              >
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'classic', label: t.uiStyleClassic, desc: t.uiStyleClassicDesc },
                      { id: 'ios-glass', label: t.uiStyleIosGlass, desc: t.uiStyleIosGlassDesc },
                      { id: 'islamic-heritage', label: t.uiStyleHeritage, desc: t.uiStyleHeritageDesc },
                    ] as { id: UiStyleMode; label: string; desc: string }[]
                  ).map((opt) => {
                    const active = (settings.uiStyle || 'classic') === opt.id;
                    const isIos = opt.id === 'ios-glass';
                    const isHeritage = opt.id === 'islamic-heritage';
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onUpdateSettings({ uiStyle: opt.id })}
                        aria-pressed={active}
                        className="touch-pan-y select-none relative flex flex-col items-stretch gap-2 p-2 rounded-xl border text-center transition-all cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? 'rgba(var(--accent-rgb), 0.14)'
                            : 'var(--bg-surface)',
                          borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                          boxShadow: active
                            ? '0 0 14px -4px rgba(var(--accent-rgb), 0.4)'
                            : undefined,
                        }}
                      >
                        {/* Live Miniature Wireframe Preview showing real icon & nav silhouettes */}
                        <div
                          className="h-[68px] w-full relative overflow-hidden flex flex-col justify-between p-1.5"
                          style={{
                            borderRadius: isHeritage
                              ? '0.25rem'
                              : isIos
                              ? '0.85rem'
                              : '0.625rem',
                            backgroundColor: 'var(--bg-canvas)',
                            border: isHeritage
                              ? '1px solid rgba(var(--accent-gold-rgb), 0.58)'
                              : isIos
                              ? '1px solid rgba(255,255,255,0.28)'
                              : '1px solid var(--border-luminous)',
                            boxShadow: isHeritage
                              ? 'inset 0 0 0 2px var(--bg-canvas), inset 0 0 0 3px rgba(var(--accent-gold-rgb), 0.24)'
                              : isIos
                              ? 'inset 0 1px 0.5px rgba(255,255,255,0.4)'
                              : undefined,
                          }}
                          aria-hidden="true"
                        >
                          {/* Mini Header */}
                          <div
                            className={`flex items-center justify-between gap-1 ${
                              isIos ? 'px-1 py-0.5 rounded-full border border-white/25 bg-white/10' : ''
                            }`}
                          >
                            <span
                              className="h-1.5 w-6 rounded-full opacity-90"
                              style={{ backgroundColor: isHeritage ? 'var(--accent-gold)' : 'var(--accent)' }}
                            />
                            <span
                              className={`h-1.5 w-1.5 opacity-60 ${isHeritage ? 'rotate-45 rounded-[1px]' : 'rounded-full'}`}
                              style={{ backgroundColor: isHeritage ? 'var(--accent-gold)' : 'var(--text-secondary)' }}
                            />
                          </div>

                          {/* Mini Body Cards + Actual Icon Style Silhouette */}
                          <div className="grid grid-cols-2 gap-1 my-auto">
                            {[0, 1].map((idx) => (
                              <div
                                key={idx}
                                className="h-6 flex items-center justify-center"
                                style={{
                                  borderRadius: isHeritage ? '2px' : isIos ? '8px' : '5px',
                                  backgroundColor: 'var(--bg-surface-strong)',
                                  border: isHeritage
                                    ? '1px solid rgba(var(--accent-gold-rgb), 0.34)'
                                    : isIos
                                    ? '1px solid rgba(255,255,255,0.24)'
                                    : '1px solid var(--border-subtle)',
                                }}
                              >
                                {isIos ? (
                                  /* 3D Glossy Squircle Mini Icon */
                                  <span
                                    className="w-3.5 h-3.5 block"
                                    style={{
                                      borderRadius: '28%',
                                      background:
                                        'linear-gradient(180deg, color-mix(in srgb, var(--accent) 95%, #fff 30%), var(--accent))',
                                      boxShadow:
                                        '0 2px 5px rgba(var(--accent-rgb), 0.55), inset 0 1px 0.5px rgba(255,255,255,0.65)',
                                    }}
                                  />
                                ) : isHeritage ? (
                                  /* Gold 8-point Star Medallion Mini Icon */
                                  <span className="relative w-3.5 h-3.5 flex items-center justify-center">
                                    <span
                                      className="absolute inset-0.5 border"
                                      style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'rgba(var(--accent-gold-rgb), 0.25)' }}
                                    />
                                    <span
                                      className="absolute inset-0.5 rotate-45 border"
                                      style={{ borderColor: 'var(--accent-gold)', backgroundColor: 'rgba(var(--accent-gold-rgb), 0.25)' }}
                                    />
                                  </span>
                                ) : (
                                  /* Classic Outlined Square Mini Icon */
                                  <span
                                    className="w-3 h-3 rounded-[4px] border"
                                    style={{
                                      borderColor: 'var(--accent)',
                                      backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                                    }}
                                  />
                                )}
                              </div>
                            ))}
                          </div>

                          {/* Mini Bottom Navigation Silhouette */}
                          {isHeritage ? (
                            <div
                              className="-mx-1.5 -mb-1.5 h-3 flex items-center justify-center border-t-2 relative"
                              style={{
                                backgroundColor: 'var(--bg-canvas-2)',
                                borderColor: 'rgba(var(--accent-gold-rgb), 0.6)',
                              }}
                            >
                              <span
                                className="w-1.5 h-1.5 rotate-45 absolute -top-1"
                                style={{ backgroundColor: 'var(--accent-gold)' }}
                              />
                            </div>
                          ) : isIos ? (
                            <div
                              className="mx-0.5 h-3 rounded-full border flex items-center justify-center gap-1"
                              style={{
                                backgroundColor: 'rgba(255,255,255,0.12)',
                                borderColor: 'rgba(255,255,255,0.34)',
                              }}
                            >
                              <span className="w-3.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--accent)' }} />
                              <span className="w-1.5 h-1.5 rounded-full opacity-35" style={{ backgroundColor: 'var(--text-secondary)' }} />
                              <span className="w-1.5 h-1.5 rounded-full opacity-35" style={{ backgroundColor: 'var(--text-secondary)' }} />
                            </div>
                          ) : (
                            <div
                              className="mx-0.5 h-3 rounded-full border flex items-center justify-center gap-1.5"
                              style={{
                                backgroundColor: 'var(--bg-surface-strong)',
                                borderColor: 'var(--border-luminous)',
                              }}
                            >
                              <span className="w-3 h-[2px] rounded-full" style={{ backgroundColor: 'var(--accent-gold)' }} />
                            </div>
                          )}
                        </div>

                        <div className="space-y-0.5">
                          <div
                            className="text-xs font-bold leading-tight"
                            style={{ color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                          >
                            {opt.label}
                          </div>
                          <div
                            className="text-[10px] leading-snug whitespace-normal break-words"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            {opt.desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </SettingsPocket>

              {/* 2. Luxury Color Themes & Backgrounds Pocket (14 Light & Dark Themes) */}
              <SettingsPocket
                id="themes"
                icon={<Palette className="w-4 h-4" />}
                title={t.themeLabel}
                summary={
                  <>
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border"
                      style={{
                        background: `linear-gradient(135deg, ${
                          THEME_OPTIONS.find((o) => o.id === settings.theme)?.bg || '#0B0F13'
                        } 45%, ${
                          THEME_OPTIONS.find((o) => o.id === settings.theme)?.accent || '#10B981'
                        } 100%)`,
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                    <span className="whitespace-normal break-words">{t.themeNames[settings.theme]}</span>
                  </>
                }
                isOpen={openSection === 'themes'}
                onToggle={toggleSection}
              >
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2">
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
                            background: `linear-gradient(135deg, ${opt.bg} 42%, ${opt.accent} 78%, ${opt.gold} 100%)`,
                            borderColor: opt.isLight ? 'rgba(15,23,42,0.18)' : 'rgba(255,255,255,0.2)',
                          }}
                        >
                          {active && (
                            <Check
                              className={`w-3.5 h-3.5 ${
                                opt.isLight ? 'text-slate-900' : 'text-white drop-shadow'
                              }`}
                            />
                          )}
                        </span>
                        <span className="relative z-10 text-xs font-medium leading-snug whitespace-normal break-words flex-1 min-w-0">
                          {t.themeNames[opt.id]}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </SettingsPocket>

              {/* 3. Custom Glassmorphic Accent Color Studio Pocket */}
              <SettingsPocket
                id="accent"
                icon={<Moon className="w-4 h-4" />}
                title={t.accentLabel}
                summary={
                  <>
                    <span
                      className="w-3 h-3 rounded-full shrink-0 border"
                      style={{
                        backgroundColor: activeAccentHex,
                        borderColor: 'var(--border-subtle)',
                      }}
                    />
                    <span className="font-mono text-[10px] tabular-nums" dir="ltr">
                      {activeAccentHex.toUpperCase()}
                    </span>
                  </>
                }
                isOpen={openSection === 'accent'}
                onToggle={toggleSection}
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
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

                  {/* 15 Luxury Gradient Color Circles */}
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
              </SettingsPocket>

              {/* 4. Languages Pocket (7 Global Languages) */}
              <SettingsPocket
                id="language"
                icon={<Globe className="w-4 h-4" />}
                title={t.languageLabel}
                summary={
                  <span className="whitespace-normal break-words">
                    {SUPPORTED_LANGUAGES.find((l) => l.code === settings.language)?.nativeName}
                  </span>
                }
                isOpen={openSection === 'language'}
                onToggle={toggleSection}
              >
                <div
                  className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-1.5 p-1.5 rounded-xl border"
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
                        <span className="relative z-10 flex-1 text-start whitespace-normal break-words leading-snug">{lang.nativeName}</span>
                        <span className="relative z-10 w-6 text-center text-[10px] font-mono opacity-75 shrink-0" dir="ltr">
                          {lang.code.toUpperCase()}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </SettingsPocket>

              {/* 5. Chapter Display Mode Pocket */}
              <SettingsPocket
                id="layout"
                icon={<LayoutGrid className="w-4 h-4" />}
                title={t.chapterLayoutLabel}
                summary={
                  <span className="whitespace-normal break-words">
                    {(settings.chapterLayout || 'grid-4') === 'grid-2'
                      ? t.chapterLayoutGrid2
                      : (settings.chapterLayout || 'grid-4') === 'list'
                      ? t.chapterLayoutList
                      : t.chapterLayoutGrid4}
                  </span>
                }
                isOpen={openSection === 'layout'}
                onToggle={toggleSection}
              >
                <div
                  className="relative grid grid-cols-1 min-[340px]:grid-cols-3 gap-1.5 p-1.5 rounded-xl border"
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
              </SettingsPocket>

              {/* 6. Offline Audio Library & Bulk Download Pocket */}
              <SettingsPocket
                id="audio"
                icon={<Headphones className="w-4 h-4" />}
                title={audioLabels.audioLibraryTitle}
                summary={
                  <span className="whitespace-normal break-words">
                    {getReciterDisplayName(audioLabels, audio.preferences.reciterId)}
                  </span>
                }
                isOpen={openSection === 'audio'}
                onToggle={toggleSection}
              >
                <div
                  className="rounded-xl p-3 border space-y-3"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <ReciterSelector
                    language={settings.language}
                    selectedReciter={audio.preferences.reciterId}
                    onSelect={(reciterId) => dhikrAudioPlayer.setReciter(reciterId)}
                  />

                  {/* Reciter credit + Speed selector */}
                  <div
                    className="pt-2.5 border-t flex items-center justify-between gap-2 flex-wrap"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span className="text-xs font-bold whitespace-normal break-words" style={{ color: 'var(--accent-gold)' }}>
                      {getReciterDisplayName(audioLabels, audio.preferences.reciterId)}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {speedOptions.map((spd) => {
                        const active = Math.abs(audio.preferences.playbackRate - spd) < 0.02;
                        return (
                          <button
                            key={spd}
                            type="button"
                            onClick={() =>
                              dhikrAudioPlayer.updatePreferences({ playbackRate: spd })
                            }
                            className="touch-pan-y select-none min-h-[38px] min-w-[48px] px-2 rounded-xl border text-[11px] font-semibold tabular-nums cursor-pointer transition-colors"
                            dir="ltr"
                            style={{
                              backgroundColor: active
                                ? 'rgba(var(--accent-rgb), 0.16)'
                                : 'var(--bg-surface)',
                              borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                              color: active ? 'var(--accent)' : 'var(--text-secondary)',
                            }}
                          >
                            {spd}x
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <p className="text-[11px] leading-relaxed whitespace-normal break-words" style={{ color: 'var(--text-muted)' }}>
                    {getReciterOfflineHint(audioLabels, audio.preferences.reciterId)}
                  </p>

                  {audio.preferences.reciterId === 'ai' && (
                    <div
                      className="pt-2.5 border-t space-y-2.5"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                          {audioLabels.readContentTitle}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {(
                            [
                              { key: 'includeCount', label: audioLabels.includeCount, val: audio.preferences.includeCount },
                              { key: 'includeSource', label: audioLabels.includeSource, val: audio.preferences.includeSource },
                              { key: 'includeMeaning', label: audioLabels.includeMeaning, val: audio.preferences.includeMeaning },
                            ] as const
                          ).map((toggle) => (
                            <button
                              key={toggle.key}
                              type="button"
                              onClick={() =>
                                dhikrAudioPlayer.updatePreferences({
                                  [toggle.key]: !toggle.val,
                                })
                              }
                              aria-pressed={toggle.val}
                              className="touch-pan-y select-none min-h-[38px] px-3 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                              style={{
                                backgroundColor: toggle.val
                                  ? 'rgba(var(--accent-rgb), 0.16)'
                                  : 'var(--bg-surface)',
                                borderColor: toggle.val ? 'var(--accent)' : 'var(--border-subtle)',
                                color: toggle.val ? 'var(--accent)' : 'var(--text-secondary)',
                              }}
                            >
                              {toggle.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                          {audioLabels.voiceToneTitle}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {voiceProfileOptions.map((vp) => {
                            const active = audio.preferences.voiceProfile === vp;
                            return (
                              <button
                                key={vp}
                                type="button"
                                onClick={() =>
                                  dhikrAudioPlayer.updatePreferences({ voiceProfile: vp })
                                }
                                aria-pressed={active}
                                className="touch-pan-y select-none min-h-[38px] px-3 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                                style={{
                                  backgroundColor: active
                                    ? 'rgba(var(--accent-gold-rgb), 0.16)'
                                    : 'var(--bg-surface)',
                                  borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                  color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                                }}
                              >
                                {audioLabels.voiceProfiles[vp]}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Progress bar or Download All button */}
                  {isDownloadingAll && audio.downloadState ? (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className="inline-flex items-center gap-1.5 font-semibold min-w-0 flex-1"
                          style={{ color: 'var(--accent)' }}
                        >
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                          <span className="whitespace-normal break-words leading-snug">
                            {audioLabels.downloadingAllAudio}{' '}
                            <bdi dir="ltr">
                              ({audio.downloadState.done} / {audio.downloadState.total})
                            </bdi>
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => dhikrAudioPlayer.cancelChapterDownload()}
                          className="min-h-[36px] px-2.5 rounded-lg border text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)',
                          }}
                        >
                          <X className="w-3 h-3" />
                          <span>{audioLabels.cancelDownload}</span>
                        </button>
                      </div>

                      <div
                        className="h-2 w-full rounded-full overflow-hidden"
                        style={{ backgroundColor: 'rgba(var(--accent-rgb), 0.16)' }}
                      >
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${Math.round(
                              (audio.downloadState.done / Math.max(1, audio.downloadState.total)) *
                                100
                            )}%`,
                            background: 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                          }}
                        />
                      </div>

                      <div
                        className="flex items-center justify-between gap-2 text-[10px]"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <span className="whitespace-normal break-words leading-snug flex-1 min-w-0">
                          {audio.downloadState.waitingRateLimit
                            ? audioLabels.rateLimitWaiting
                            : audio.downloadState.currentLabel || ''}
                        </span>
                        <span className="tabular-nums shrink-0" dir="ltr">
                          {Math.round(
                            (audio.downloadState.done / Math.max(1, audio.downloadState.total)) *
                              100
                          )}
                          %
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {audio.errorMessage && (
                        <div
                          className="rounded-xl px-3 py-2 border text-[11px] flex items-start justify-between gap-2"
                          style={{
                            backgroundColor: 'rgba(239, 68, 68, 0.08)',
                            borderColor: 'var(--danger-border)',
                            color: 'var(--danger-text)',
                          }}
                        >
                          <div className="flex items-start gap-2 min-w-0 flex-1">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span className="leading-relaxed whitespace-normal break-words">
                              {audio.errorMessage}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => dhikrAudioPlayer.clearError()}
                            className="p-0.5 rounded-md opacity-75 hover:opacity-100 cursor-pointer shrink-0"
                            aria-label={audioLabels.closePlayer}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      {audio.downloadSummary?.scope === 'all' &&
                        audio.downloadSummary.failed > 0 &&
                        !audio.errorMessage && (
                          <div
                            className="rounded-xl px-3 py-2 border text-[11px] flex items-center gap-2"
                            style={{
                              backgroundColor: 'rgba(239, 68, 68, 0.08)',
                              borderColor: 'var(--danger-border)',
                              color: 'var(--danger-text)',
                            }}
                          >
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>
                              {audioLabels.downloadPartialFailed} ({audio.downloadSummary.failed})
                            </span>
                          </div>
                        )}

                      <button
                        type="button"
                        disabled={allAudioSaved || isDownloadingAny || totalClips === 0}
                        onClick={() =>
                          void dhikrAudioPlayer.downloadAllAudioOffline(chapters, settings.language)
                        }
                        className="touch-pan-y select-none w-full min-h-[44px] py-2.5 px-4 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-default transition-colors"
                        style={{
                          backgroundColor: allAudioSaved
                            ? 'rgba(var(--accent-rgb), 0.14)'
                            : 'var(--accent)',
                          borderColor: allAudioSaved
                            ? 'rgba(var(--accent-rgb), 0.4)'
                            : 'transparent',
                          color: allAudioSaved ? 'var(--accent)' : 'var(--accent-contrast)',
                        }}
                      >
                        {allAudioSaved ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 shrink-0" />
                            <span>{audioLabels.allAudioReady}</span>
                          </>
                        ) : (
                          <>
                            <Download className="w-4 h-4 shrink-0" />
                            <span>
                              {audio.downloadSummary?.scope === 'all' &&
                              audio.downloadSummary.failed > 0
                                ? audioLabels.retryRemaining
                                : audioLabels.downloadAllAudio}{' '}
                              <bdi dir="ltr">
                                ({cachedSummary.cached}/{totalClips})
                              </bdi>
                            </span>
                          </>
                        )}
                      </button>
                      {audio.preferences.reciterId === 'ai' && !allAudioSaved && (
                        <p
                          className="text-[11px] leading-relaxed whitespace-normal break-words text-center px-1"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {audioLabels.autoPrefetchNote}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Storage stats & safe two-tap clear */}
                  {audio.cacheStats.count > 0 && (
                    <div
                      className="pt-2 border-t flex items-center justify-between gap-2 text-[11px] flex-wrap"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                        {audioLabels.savedCount}:{' '}
                        <bdi dir="ltr">
                          {audio.cacheStats.count} ({formattedCacheMb} MB)
                        </bdi>
                      </span>
                      <button
                        type="button"
                        disabled={isDownloadingAny}
                        onClick={() => {
                          if (!confirmClear) {
                            setConfirmClear(true);
                            return;
                          }
                          setConfirmClear(false);
                          void dhikrAudioPlayer.clearAllCachedAudio().then(() => {
                            setCachedSummary({ cached: 0, total: totalClips });
                          });
                        }}
                        className="min-h-[38px] px-2.5 rounded-xl border inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 transition-colors"
                        style={{
                          backgroundColor: confirmClear
                            ? 'rgba(239, 68, 68, 0.14)'
                            : 'var(--bg-surface)',
                          borderColor: confirmClear
                            ? 'var(--danger-border)'
                            : 'var(--border-subtle)',
                          color: confirmClear ? 'var(--danger-text)' : 'var(--text-secondary)',
                        }}
                      >
                        <Trash2 className="w-3 h-3 shrink-0" />
                        <span>
                          {confirmClear ? audioLabels.confirmClearCache : audioLabels.clearCache}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </SettingsPocket>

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

              {/* 7. Privacy Policy & About App Pocket */}
              <SettingsPocket
                id="about"
                icon={<ShieldCheck className="w-4 h-4" />}
                title={t.privacyAndAboutTitle}
                summary={
                  <span className="font-mono text-[10px] whitespace-normal break-words" dir="ltr">
                    {t.appVersionLabel}
                  </span>
                }
                isOpen={openSection === 'about'}
                onToggle={toggleSection}
              >
                <div className="space-y-3">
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
              </SettingsPocket>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
