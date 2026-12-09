import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  Copy,
  ListChecks,
  Moon,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Translations } from '../data/i18n';
import { isRtlLanguage, type LanguageCode } from '../types/hisn';
import {
  getGoldenWindowState,
  getSolarCycleState,
  type GoldenWindowType,
} from '../utils/solarTime';
import { getGoldenWindowCopy, getSunnahChecklistMeta } from '../data/goldenWindows';
import {
  getRawatibRakats,
  type DailySunnahRecord,
  type SunnahCheckKey,
} from '../utils/sunnahStorage';
import { ShapeRippleIcon } from './ShapeRippleIcon';
import { useBodyScrollLock } from '../utils/scrollLock';

interface DashboardHeaderProps {
  t: Translations;
  language: LanguageCode;
  morningCompletedCount: number;
  morningTotalCount: number;
  eveningCompletedCount: number;
  eveningTotalCount: number;
  onOpenMorningEvening: (period: 'morning' | 'evening') => void;
  todaySunnah: DailySunnahRecord;
  onToggleSunnah: (key: SunnahCheckKey) => void;
  onSetSunnahBatch: (updates: Partial<DailySunnahRecord>) => void;
  startupReady?: boolean;
  skipStartupSweep?: boolean;
  onStartupSweepComplete?: () => void;
}

const WindowSvgIcon: React.FC<{ type: GoldenWindowType; isFriday: boolean }> = ({
  type,
  isFriday,
}) => {
  if (type === 'fajr') {
    // Dawn horizon + shining morning star
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3 17h18"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M7 17a5 5 0 0 1 10 0"
          stroke="currentColor"
          strokeWidth="1.8"
          fill="currentColor"
          fillOpacity="0.2"
        />
        <path
          d="M12 4.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8.8-2z"
          fill="var(--accent-gold)"
        />
      </svg>
    );
  }

  if (type === 'duha') {
    // Shining Duha sun
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
        <circle
          cx="12"
          cy="12"
          r="4.2"
          fill="currentColor"
          fillOpacity="0.24"
          stroke="currentColor"
          strokeWidth="1.8"
        />
        <path
          d="M12 2.5v2.3M12 19.2v2.3M4.9 4.9l1.7 1.7M17.4 17.4l1.7 1.7M2.5 12h2.3M19.2 12h2.3M4.9 19.1l1.7-1.7M17.4 6.6l1.7-1.7"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (type === 'dhuhr') {
    // High noon geometric sun
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
        <circle cx="12" cy="12" r="4.5" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="8.2" stroke="currentColor" strokeWidth="1.2" strokeDasharray="2 2.4" />
      </svg>
    );
  }

  if (type === 'asr') {
    // Afternoon / Friday glowing star-orb
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3 18.5h18"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          opacity="0.7"
        />
        <circle
          cx="12"
          cy="11.5"
          r="4.5"
          fill="currentColor"
          fillOpacity={isFriday ? '0.35' : '0.2'}
          stroke="currentColor"
          strokeWidth="1.8"
        />
        {isFriday && (
          <path
            d="M12 3l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1L12 3z"
            fill="currentColor"
          />
        )}
      </svg>
    );
  }

  if (type === 'maghrib') {
    // Sunset + thin emerging crescent
    return (
      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
        <path
          d="M3 18h18"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M15.8 14.5a5.6 5.6 0 0 1-7.2-7.2 6.2 6.2 0 1 0 7.2 7.2z"
          fill="currentColor"
          fillOpacity="0.24"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // Isha & Night: Crescent + twinkling stars
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M15.5 16.5A6.5 6.5 0 0 1 9 6a6.5 6.5 0 1 0 6.5 10.5z"
        fill="currentColor"
        fillOpacity="0.22"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="17.5" cy="7.5" r="1.2" fill="var(--accent-gold)" />
      <circle cx="19.5" cy="12" r="0.9" fill="currentColor" />
    </svg>
  );
};

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  t,
  language,
  morningCompletedCount,
  morningTotalCount,
  eveningCompletedCount,
  eveningTotalCount,
  onOpenMorningEvening,
  todaySunnah,
  onToggleSunnah,
  onSetSunnahBatch,
  startupReady = true,
  skipStartupSweep = false,
  onStartupSweepComplete,
}) => {
  const [now, setNow] = useState<Date>(() => new Date());
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [manualPeriod, setManualPeriod] = useState<'morning' | 'evening' | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          // Silently keep regional default if location permission isn't granted
        },
        { timeout: 4000, maximumAge: 3600000 }
      );
    }
  }, []);

  const [sweepPhase, setSweepPhase] = useState<'idle' | 'peak' | 'settling' | 'done'>(() =>
    skipStartupSweep ? 'done' : 'idle'
  );
  const hasTriggeredSweepRef = useRef(skipStartupSweep);
  const onSweepCompleteRef = useRef(onStartupSweepComplete);
  onSweepCompleteRef.current = onStartupSweepComplete;

  useEffect(() => {
    if (skipStartupSweep || hasTriggeredSweepRef.current || !startupReady) return;
    hasTriggeredSweepRef.current = true;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setSweepPhase('done');
      onSweepCompleteRef.current?.();
      return;
    }

    let rafId = 0;
    let settleTimer = 0;
    let doneTimer = 0;

    rafId = window.requestAnimationFrame(() => {
      setSweepPhase('peak');
      settleTimer = window.setTimeout(() => {
        setSweepPhase('settling');
      }, 450);
      doneTimer = window.setTimeout(() => {
        setSweepPhase('done');
        onSweepCompleteRef.current?.();
      }, 940);
    });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (settleTimer) window.clearTimeout(settleTimer);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, [startupReady, skipStartupSweep]);

  const solar = getSolarCycleState(now, coords);
  const golden = getGoldenWindowState(now, solar, coords);
  const goldenCopy = getGoldenWindowCopy(golden.type, golden.isFriday, language);
  const checklistMeta = getSunnahChecklistMeta(language);

  const [isGoldenModalOpen, setIsGoldenModalOpen] = useState(false);
  const [isRawatibModalOpen, setIsRawatibModalOpen] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [checkPulseKey, setCheckPulseKey] = useState(0);

  useBodyScrollLock(isGoldenModalOpen || isRawatibModalOpen);

  const rawatibRakats = getRawatibRakats(todaySunnah);
  const isHouseInJannah = rawatibRakats >= 12;

  const activePeriod: 'morning' | 'evening' =
    manualPeriod ?? (solar.isMorningPeriod ? 'morning' : 'evening');

  const completed = activePeriod === 'morning' ? morningCompletedCount : eveningCompletedCount;
  const total = Math.max(1, activePeriod === 'morning' ? morningTotalCount : eveningTotalCount);
  const percentage = Math.min(100, Math.round((completed / total) * 100));

  const ringRadius = 46;
  const circumference = 2 * Math.PI * ringRadius;
  const displayRingPercentage =
    sweepPhase === 'idle' ? 0 : sweepPhase === 'peak' ? 100 : percentage;
  const strokeDashoffset = circumference - (displayRingPercentage / 100) * circumference;

  const displaySolarPercent =
    sweepPhase === 'idle' ? 0 : sweepPhase === 'peak' ? 100 : solar.progressPercent;

  const isSweepingGauge = sweepPhase === 'peak' || sweepPhase === 'settling';

  const isRtl = isRtlLanguage(language);
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  // Determine whether the active window's Sunnah is completed
  const isCurrentWindowChecked = (() => {
    if (golden.type === 'fajr') return todaySunnah.fajr;
    if (golden.type === 'duha') return todaySunnah.duha;
    if (golden.type === 'dhuhr') return todaySunnah.dhuhrPre && todaySunnah.dhuhrPost;
    if (golden.type === 'asr') return Boolean(todaySunnah.asrWindow);
    if (golden.type === 'maghrib') return todaySunnah.maghrib;
    return todaySunnah.isha && todaySunnah.witr;
  })();

  const handleQuickWindowToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(16);
    }
    setCheckPulseKey((k) => k + 1);

    if (golden.type === 'fajr') {
      onToggleSunnah('fajr');
    } else if (golden.type === 'duha') {
      onToggleSunnah('duha');
    } else if (golden.type === 'dhuhr') {
      const nextDone = !(todaySunnah.dhuhrPre && todaySunnah.dhuhrPost);
      onSetSunnahBatch({ dhuhrPre: nextDone, dhuhrPost: nextDone });
    } else if (golden.type === 'asr') {
      onToggleSunnah('asrWindow');
    } else if (golden.type === 'maghrib') {
      onToggleSunnah('maghrib');
    } else {
      // Isha + Witr sequential or batch completion
      if (!todaySunnah.isha) {
        onToggleSunnah('isha');
      } else if (!todaySunnah.witr) {
        onToggleSunnah('witr');
      } else {
        onSetSunnahBatch({ isha: false, witr: false });
      }
    }
  };

  const handleCopyDua = async (text: string, idx: number) => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx((curr) => (curr === idx ? null : curr)), 1600);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const renderPillContent = () => {
    if (golden.type === 'fajr') {
      return <span>{t.pillFajrSunnah}</span>;
    }

    if (golden.type === 'duha') {
      return (
        <>
          <span>{t.pillDuhaPrefix}</span>
          <bdi dir="ltr" className="font-bold tabular-nums">
            {golden.duhaStartFormatted}–{golden.duhaEndFormatted}
          </bdi>
        </>
      );
    }

    if (golden.type === 'dhuhr') {
      return <span>{t.pillDhuhrRawatib}</span>;
    }

    if (golden.type === 'asr') {
      const label = golden.isFriday ? t.pillFridayHour : t.pillBetweenAdhan;
      return (
        <>
          <span>{label}</span>
          <span aria-hidden="true" className="opacity-50">·</span>
          <bdi dir="ltr" className="font-bold tabular-nums">
            {golden.countdownText}
          </bdi>
        </>
      );
    }

    if (golden.type === 'maghrib') {
      return <span>{t.pillMaghribSunnah}</span>;
    }

    const periodWord =
      golden.lastThirdTimeFormatted12h.period === 'am' ? t.amLabel : t.pmLabel;

    if (golden.isLastThirdActive) {
      return (
        <>
          <span>{t.pillLastThirdNow}</span>
          <span aria-hidden="true" className="opacity-50">·</span>
          <bdi dir="ltr" className="font-bold tabular-nums">
            {golden.countdownText}
          </bdi>
        </>
      );
    }

    const nightLabel = !todaySunnah.isha ? t.pillIshaAndWitr : t.pillLastThirdPrefix;

    return (
      <>
        <span>{nightLabel}</span>
        {todaySunnah.isha && (
          <bdi dir="ltr" className="font-bold tabular-nums">
            {golden.lastThirdTimeFormatted12h.time} {periodWord}
          </bdi>
        )}
      </>
    );
  };

  const isGoldEmphasis =
    (golden.type === 'asr' && golden.isFriday) ||
    (golden.type === 'isha-night' && golden.isLastThirdActive);

  const rawatibLabelPrefix = t.rawatibLabelPrefix;
  const rawatibUnitSuffix = t.rawatibUnitSuffix;
  const rawatibModalTitle = t.rawatibModalTitle;
  const rawatibHadith = t.rawatibHadith;

  return (
    <section
      className="glass-panel rounded-3xl p-3 sm:p-4 mb-4 relative overflow-hidden"
      aria-label={activePeriod === 'morning' ? t.morningAdhkarTitle : t.eveningAdhkarTitle}
    >
      {/* Subtle ambient glow accent */}
      <div
        className="pointer-events-none absolute -top-24 -end-20 w-72 h-72 rounded-full blur-3xl opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(var(--accent-rgb), 0.55) 0%, transparent 70%)',
        }}
        aria-hidden="true"
      />

      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-3 lg:gap-5 items-center">
        {/* Widget 1: Compact Glowing Circular Progress Ring (Morning / Evening Adhkar) */}
        <div className="lg:col-span-5 flex items-center gap-3 sm:gap-4">
          <div className="relative w-20 h-20 sm:w-24 sm:h-24 shrink-0 flex items-center justify-center">
            <svg
              viewBox="0 0 112 112"
              className="w-full h-full -rotate-90"
              role="img"
              aria-label={`${percentage}%`}
            >
              <defs>
                <linearGradient id="adhkarRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="var(--accent)" />
                  <stop offset="100%" stopColor="var(--accent-gold)" />
                </linearGradient>
                <filter id="ringGlow" x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke="var(--border-subtle)"
                strokeWidth="7"
              />
              <circle
                cx="56"
                cy="56"
                r={ringRadius}
                fill="none"
                stroke="url(#adhkarRingGrad)"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                filter="url(#ringGlow)"
                style={{
                  transition:
                    sweepPhase === 'idle'
                      ? 'none'
                      : isSweepingGauge
                        ? 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1), filter 300ms ease'
                        : 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)',
                  filter:
                    sweepPhase === 'peak'
                      ? 'url(#ringGlow) drop-shadow(0 0 10px rgba(var(--accent-rgb), 0.72))'
                      : 'url(#ringGlow)',
                }}
              />
            </svg>

            {/* Central Sun / Moon breathing icon with shape-matched ripple waves */}
            <div
              className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none"
              style={{ color: activePeriod === 'morning' ? 'var(--accent-gold)' : 'var(--accent)' }}
            >
              <ShapeRippleIcon
                kind={activePeriod === 'morning' ? 'sun' : 'moon'}
                active
                className="w-5 h-5 sm:w-6 sm:h-6"
                strokeWidth={1.8}
              />
              <span
                className="text-[11px] font-bold tabular-nums mt-0.5"
                style={{ color: 'var(--text-primary)' }}
              >
                {percentage}%
              </span>
            </div>
          </div>

          {/* Info & Action beside Ring */}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center">
              <div
                className="flex flex-wrap items-center gap-1 rounded-xl p-0.5 border max-w-full text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setManualPeriod('morning')}
                  className="px-2 py-0.5 rounded-lg transition-colors cursor-pointer leading-tight text-center"
                  style={{
                    backgroundColor: activePeriod === 'morning' ? 'var(--accent)' : 'transparent',
                    color: activePeriod === 'morning' ? 'var(--accent-contrast)' : 'var(--text-muted)',
                  }}
                >
                  {t.morningAdhkarTitle}
                </button>
                <button
                  type="button"
                  onClick={() => setManualPeriod('evening')}
                  className="px-2 py-0.5 rounded-lg transition-colors cursor-pointer leading-tight text-center"
                  style={{
                    backgroundColor: activePeriod === 'evening' ? 'var(--accent)' : 'transparent',
                    color: activePeriod === 'evening' ? 'var(--accent-contrast)' : 'var(--text-muted)',
                  }}
                >
                  {t.eveningAdhkarTitle}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <h1
                className="text-sm sm:text-base font-bold leading-snug"
                style={{ color: 'var(--text-primary)' }}
              >
                {activePeriod === 'morning' ? t.morningAdhkarTitle : t.eveningAdhkarTitle}
              </h1>
              <p className="text-[11px] sm:text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {t.completedToday}:{' '}
                <bdi dir="ltr">
                  <strong style={{ color: 'var(--accent)' }}>{completed}</strong> / {total}
                </bdi>
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenMorningEvening(activePeriod)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-semibold transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
                boxShadow: '0 8px 20px -6px rgba(var(--accent-rgb), 0.5)',
              }}
            >
              <span>{completed > 0 ? t.continueReading : t.startReading}</span>
              <ArrowIcon className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Hairline Divider */}
        <div
          className="hidden lg:block lg:col-span-1 h-20 w-px mx-auto"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          aria-hidden="true"
        />
        <div
          className="lg:hidden h-px w-full"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          aria-hidden="true"
        />

        {/* Widget 2: Compact Lower Section (Row 1: Title + Rawatib Chip | Row 2: Full-Width Sunnah + Solar Track) */}
        <div
          className="lg:col-span-6 p-3 rounded-2xl border space-y-2.5"
          style={{
            backgroundColor: 'rgba(var(--accent-rgb), 0.04)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {/* Row 1: Daylight Title (Start) + Rawatib Counter Chip (End) in one horizontal line */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-6 h-6 rounded-lg flex items-center justify-center border shrink-0"
                style={{
                  backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                  borderColor: 'rgba(var(--accent-gold-rgb), 0.28)',
                  color: 'var(--accent-gold)',
                }}
              >
                {solar.isDaylight ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </span>
              <h2
                className="text-xs sm:text-sm font-semibold leading-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {solar.isDaylight ? t.daylightTitle : t.nighttimeTitle}
              </h2>
            </div>

            <button
              type="button"
              onClick={() => setIsRawatibModalOpen(true)}
              className="touch-pan-y select-none px-2.5 py-1 rounded-full border inline-flex items-center gap-1 text-[11px] font-bold cursor-pointer transition-all active:scale-[0.97] shrink-0"
              style={{
                backgroundColor: isHouseInJannah
                  ? 'rgba(var(--accent-gold-rgb), 0.18)'
                  : 'var(--bg-surface)',
                borderColor: isHouseInJannah ? 'var(--accent-gold)' : 'var(--border-subtle)',
                color: isHouseInJannah ? 'var(--accent-gold)' : 'var(--text-secondary)',
              }}
              aria-label={rawatibModalTitle}
            >
              <ListChecks
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: isHouseInJannah ? 'var(--accent-gold)' : 'var(--accent)' }}
              />
              <span>{rawatibLabelPrefix}</span>
              <bdi
                dir="ltr"
                className="tabular-nums"
                style={{ color: isHouseInJannah ? 'var(--accent-gold)' : 'var(--accent)' }}
              >
                {rawatibRakats}/12
              </bdi>
              {rawatibUnitSuffix && <span className="hidden sm:inline">{rawatibUnitSuffix}</span>}
            </button>
          </div>

          {/* Row 2: Full-Width Current Sunnah / Golden Window Capsule + Solar Track Directly Below */}
          <div className="space-y-2.5">
            <div
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl border transition-all"
              style={{
                backgroundColor: isCurrentWindowChecked
                  ? 'rgba(var(--accent-rgb), 0.16)'
                  : isGoldEmphasis
                    ? 'rgba(var(--accent-gold-rgb), 0.16)'
                    : 'var(--bg-surface)',
                borderColor: isCurrentWindowChecked
                  ? 'var(--accent)'
                  : isGoldEmphasis
                    ? 'rgba(var(--accent-gold-rgb), 0.5)'
                    : 'var(--border-luminous)',
                boxShadow: isGoldEmphasis
                  ? '0 0 16px -4px rgba(var(--accent-gold-rgb), 0.42)'
                  : '0 0 14px -4px rgba(var(--accent-rgb), 0.25)',
              }}
            >
              {/* Clickable Info Side -> Opens Golden Window Supplications Modal */}
              <button
                type="button"
                onClick={() => setIsGoldenModalOpen(true)}
                className="touch-pan-y select-none flex items-center gap-2 min-w-0 flex-1 text-start text-xs font-semibold cursor-pointer leading-snug"
                style={{
                  color: isGoldEmphasis
                    ? 'var(--accent-gold)'
                    : isCurrentWindowChecked
                      ? 'var(--accent)'
                      : 'var(--text-primary)',
                }}
              >
                <span
                  className="inline-flex items-center justify-center shrink-0"
                  style={{
                    color: isGoldEmphasis ? 'var(--accent-gold)' : 'var(--accent)',
                  }}
                >
                  <WindowSvgIcon type={golden.type} isFriday={golden.isFriday} />
                </span>
                <span className="inline-flex items-center gap-1.5 flex-wrap">{renderPillContent()}</span>
              </button>

              {/* Quick Sunnah Completion Checkbox on the opposite end */}
              <motion.button
                key={checkPulseKey}
                type="button"
                onClick={handleQuickWindowToggle}
                initial={checkPulseKey > 0 ? { scale: 0.85, rotate: -10 } : false}
                animate={
                  checkPulseKey > 0
                    ? { scale: [1, 1.24, 0.94, 1], rotate: [0, -7, 6, 0] }
                    : { scale: 1, rotate: 0 }
                }
                transition={{ duration: 0.32, ease: 'easeOut' }}
                className="touch-pan-y select-none w-5 h-5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: isCurrentWindowChecked
                    ? isGoldEmphasis
                      ? 'var(--accent-gold)'
                      : 'var(--accent)'
                    : 'var(--bg-canvas)',
                  borderColor: isCurrentWindowChecked
                    ? 'transparent'
                    : 'var(--border-luminous)',
                  color: isCurrentWindowChecked ? 'var(--accent-contrast)' : 'var(--text-muted)',
                }}
                aria-pressed={isCurrentWindowChecked}
                aria-label={goldenCopy.modalTitle}
              >
                {isCurrentWindowChecked && <Check className="w-3 h-3 stroke-[3]" />}
              </motion.button>
            </div>

            {/* Illuminated Horizontal Progress Track + Sunrise / Sunset */}
            <div className="space-y-1.5">
              <div className="relative pt-0.5 pb-0.5">
                <div
                  className="relative h-2 w-full rounded-full overflow-visible border"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {/* Glowing trail */}
                  <div
                    className="absolute inset-y-0 start-0 rounded-full"
                    style={{
                      width: `${displaySolarPercent}%`,
                      transition:
                        sweepPhase === 'idle'
                          ? 'none'
                          : isSweepingGauge
                            ? 'width 450ms cubic-bezier(0.22, 1, 0.36, 1)'
                            : 'width 700ms ease',
                      background: solar.isDaylight
                        ? 'linear-gradient(90deg, rgba(var(--accent-rgb), 0.35), var(--accent-gold))'
                        : 'linear-gradient(90deg, rgba(var(--accent-rgb), 0.3), var(--accent))',
                      boxShadow: solar.isDaylight
                        ? '0 0 16px rgba(var(--accent-gold-rgb), 0.5)'
                        : '0 0 16px rgba(var(--accent-rgb), 0.5)',
                    }}
                  />

                  {/* Moving illuminated orb */}
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2 w-4.5 h-4.5 rounded-full flex items-center justify-center"
                    style={{
                      insetInlineStart: `${displaySolarPercent}%`,
                      transition:
                        sweepPhase === 'idle'
                          ? 'none'
                          : isSweepingGauge
                            ? 'inset-inline-start 450ms cubic-bezier(0.22, 1, 0.36, 1)'
                            : 'inset-inline-start 700ms ease',
                      backgroundColor: solar.isDaylight ? 'var(--accent-gold)' : 'var(--accent)',
                      color: 'var(--accent-contrast)',
                      boxShadow: solar.isDaylight
                        ? '0 0 14px 3px rgba(var(--accent-gold-rgb), 0.6)'
                        : '0 0 14px 3px rgba(var(--accent-rgb), 0.6)',
                    }}
                  >
                    <ShapeRippleIcon
                      kind={solar.isDaylight ? 'sun' : 'moon'}
                      active
                      className="w-2.5 h-2.5"
                      strokeWidth={2.4}
                    />
                  </div>
                </div>
              </div>

              <div
                className="flex items-center justify-between text-[11px] tabular-nums"
                style={{ color: 'var(--text-secondary)' }}
              >
                <span className="inline-flex items-center gap-1">
                  <Sunrise className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
                  <span>{t.sunriseLabel}:</span>
                  <strong style={{ color: 'var(--text-primary)' }} dir="ltr">
                    {solar.sunriseFormatted}
                  </strong>
                </span>
                <span className="font-medium" style={{ color: 'var(--text-muted)' }}>
                  {Math.round(solar.progressPercent)}%
                </span>
                <span className="inline-flex items-center gap-1">
                  <Sunset className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{t.sunsetLabel}:</span>
                  <strong style={{ color: 'var(--text-primary)' }} dir="ltr">
                    {solar.sunsetFormatted}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal 1: Golden Window Authentic Supplications */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isGoldenModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setIsGoldenModalOpen(false)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label={goldenCopy.modalTitle}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[92%] max-w-md max-h-[85vh] flex flex-col overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Sticky Modal Header */}
                  <div
                    className="sticky top-0 z-30 shrink-0 backdrop-blur-xl px-5 py-4 border-b flex items-center justify-between gap-2.5"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                          borderColor: 'rgba(var(--accent-gold-rgb), 0.35)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        <WindowSvgIcon type={golden.type} isFriday={golden.isFriday} />
                      </span>
                      <h3
                        className="text-sm sm:text-base font-bold leading-relaxed truncate"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {goldenCopy.modalTitle}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsGoldenModalOpen(false)}
                      className="touch-pan-y select-none w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label={t.bannerDismiss}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Scrollable Supplications List */}
                  <div className="overflow-y-auto overscroll-contain flex-1 px-5 pt-4 pb-8 space-y-3.5">
                    <p
                      className="text-xs sm:text-sm leading-relaxed"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {goldenCopy.modalSubtitle}
                    </p>

                    <div className="space-y-3">
                      {goldenCopy.duas.map((dua, idx) => {
                        const isCopied = copiedIdx === idx;
                        return (
                          <div
                            key={idx}
                            className="glass-card rounded-2xl p-4 space-y-2.5 border"
                            style={{ borderColor: 'var(--border-subtle)' }}
                          >
                            <p
                              dir="rtl"
                              lang="ar"
                              className="font-amiri dhikr-text-scaled leading-relaxed"
                              style={{ color: 'var(--text-primary)' }}
                            >
                              {dua.arabic}
                            </p>

                            {language !== 'ar' && dua.meaning && (
                              <p
                                dir={isRtl ? 'rtl' : 'ltr'}
                                className="text-xs sm:text-sm leading-relaxed pt-2 border-t"
                                style={{
                                  color: 'var(--text-secondary)',
                                  borderColor: 'var(--border-subtle)',
                                }}
                              >
                                {dua.meaning}
                              </p>
                            )}

                            <div className="flex items-center justify-between gap-2 pt-1">
                              <span
                                className="text-[11px] leading-relaxed"
                                style={{ color: 'var(--accent-gold)' }}
                              >
                                {dua.reference}
                              </span>

                              <button
                                type="button"
                                onClick={() => handleCopyDua(dua.arabic, idx)}
                                className="touch-pan-y select-none px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                                style={{
                                  backgroundColor: isCopied
                                    ? 'rgba(var(--accent-rgb), 0.16)'
                                    : 'var(--bg-surface)',
                                  borderColor: isCopied ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: isCopied ? 'var(--accent)' : 'var(--text-secondary)',
                                }}
                              >
                                {isCopied ? (
                                  <>
                                    <Check className="w-3.5 h-3.5" />
                                    <span>{t.copiedToast}</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3.5 h-3.5" />
                                    <span>{t.copyText}</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}

      {/* Modal 2: Today's Rawatib & Voluntary Sunnah Checklist */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isRawatibModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setIsRawatibModalOpen(false)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label={rawatibModalTitle}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-[92%] max-w-md max-h-[88vh] flex flex-col overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Sticky Header */}
                  <div
                    className="sticky top-0 z-30 shrink-0 backdrop-blur-xl px-5 py-4 border-b flex items-center justify-between gap-2.5"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: isHouseInJannah
                            ? 'rgba(var(--accent-gold-rgb), 0.18)'
                            : 'rgba(var(--accent-rgb), 0.14)',
                          borderColor: isHouseInJannah
                            ? 'var(--accent-gold)'
                            : 'var(--border-luminous)',
                          color: isHouseInJannah ? 'var(--accent-gold)' : 'var(--accent)',
                        }}
                      >
                        <Award className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3
                          className="text-sm sm:text-base font-bold leading-relaxed truncate"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {rawatibModalTitle}
                        </h3>
                        <p
                          className="text-[11px] font-semibold tabular-nums"
                          style={{ color: isHouseInJannah ? 'var(--accent-gold)' : 'var(--accent)' }}
                        >
                          {rawatibLabelPrefix}{' '}
                          <bdi dir="ltr">{rawatibRakats}/12</bdi>
                          {isHouseInJannah ? ` · ${t.rawatibJannahNote} ✨` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsRawatibModalOpen(false)}
                      className="touch-pan-y select-none w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label={t.bannerDismiss}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Scrollable Checklist */}
                  <div className="overflow-y-auto overscroll-contain flex-1 px-5 pt-4 pb-8 space-y-3">
                    {/* 12-Rakat Progress Meter */}
                    <div className="space-y-1.5">
                      <div
                        className="h-2 w-full rounded-full overflow-hidden border"
                        style={{
                          backgroundColor: 'var(--bg-canvas)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.round((rawatibRakats / 12) * 100))}%`,
                            background: isHouseInJannah
                              ? 'linear-gradient(90deg, var(--accent), var(--accent-gold))'
                              : 'var(--accent)',
                          }}
                        />
                      </div>
                      <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                        {rawatibHadith}
                      </p>
                    </div>

                    {/* Interactive Checklist Items */}
                    <div className="space-y-2">
                      {checklistMeta.map((item) => {
                        const checked = Boolean(todaySunnah[item.key]);
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                                navigator.vibrate(14);
                              }
                              onToggleSunnah(item.key);
                            }}
                            className="touch-pan-y select-none w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-start cursor-pointer transition-all active:scale-[0.98]"
                            style={{
                              backgroundColor: checked
                                ? 'rgba(var(--accent-rgb), 0.14)'
                                : 'var(--bg-surface)',
                              borderColor: checked ? 'var(--accent)' : 'var(--border-subtle)',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <span
                                className="w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-colors"
                                style={{
                                  backgroundColor: checked ? 'var(--accent)' : 'var(--bg-canvas)',
                                  borderColor: checked ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: checked ? 'var(--accent-contrast)' : 'transparent',
                                }}
                              >
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              </span>
                              <span
                                className="text-xs sm:text-sm font-bold leading-relaxed truncate"
                                style={{ color: checked ? 'var(--accent)' : 'var(--text-primary)' }}
                              >
                                {item.label}
                              </span>
                            </div>

                            <span
                              className="text-[11px] font-semibold px-2.5 py-1 rounded-full shrink-0 border"
                              style={{
                                backgroundColor: item.isRawatib
                                  ? 'rgba(var(--accent-gold-rgb), 0.12)'
                                  : 'var(--bg-canvas)',
                                borderColor: item.isRawatib
                                  ? 'rgba(var(--accent-gold-rgb), 0.28)'
                                  : 'var(--border-subtle)',
                                color: item.isRawatib ? 'var(--accent-gold)' : 'var(--text-muted)',
                              }}
                            >
                              {item.rakatsLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </section>
  );
};
