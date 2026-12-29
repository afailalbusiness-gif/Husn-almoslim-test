import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  ListChecks,
  MapPin,
  Moon,
  Sun,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { Translations } from '../data/i18n';
import { isRtlLanguage, type LanguageCode, type LocationSelection } from '../types/hisn';
import {
  getGoldenWindowState,
  getPrayerCountdownState,
  getSolarCycleState,
  type GoldenWindowType,
} from '../utils/solarTime';
import {
  prefetchPrayerTimesForLocation,
  subscribePrayerTimes,
} from '../services/prayerTimes';
import { getLocationDisplayName } from '../utils/locationStorage';
import { getGoldenWindowCopy, getSunnahChecklistMeta } from '../data/goldenWindows';
import {
  getRawatibRakats,
  type DailySunnahRecord,
  type SunnahCheckKey,
} from '../utils/sunnahStorage';
import { ShapeRippleIcon } from './ShapeRippleIcon';
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';
import { useUiStyle } from '../contexts/UiStyleContext';

const NIGHT_SKY_STARS: ReadonlyArray<{
  x: string;
  y: string;
  size: number;
  delay: string;
  duration: string;
  sparkle?: boolean;
}> = [
  { x: '7%', y: '18%', size: 2.2, delay: '0s', duration: '3.1s' },
  { x: '16%', y: '34%', size: 9, delay: '0.6s', duration: '3.6s', sparkle: true },
  { x: '27%', y: '14%', size: 1.8, delay: '1.1s', duration: '2.8s' },
  { x: '39%', y: '28%', size: 2.4, delay: '0.3s', duration: '3.5s' },
  { x: '52%', y: '16%', size: 8, delay: '1.4s', duration: '3.8s', sparkle: true },
  { x: '64%', y: '32%', size: 2, delay: '0.8s', duration: '2.9s' },
  { x: '74%', y: '15%', size: 2.6, delay: '1.7s', duration: '3.3s' },
  { x: '84%', y: '26%', size: 10, delay: '0.2s', duration: '4.1s', sparkle: true },
  { x: '93%', y: '19%', size: 1.9, delay: '1.2s', duration: '3.0s' },
  { x: '11%', y: '78%', size: 1.7, delay: '0.9s', duration: '3.4s' },
  { x: '31%', y: '82%', size: 2.1, delay: '1.5s', duration: '2.7s' },
  { x: '47%', y: '76%', size: 7.5, delay: '0.4s', duration: '3.7s', sparkle: true },
  { x: '69%', y: '84%', size: 1.8, delay: '1.0s', duration: '3.2s' },
  { x: '89%', y: '74%', size: 2.2, delay: '0.5s', duration: '2.9s' },
];

const NIGHT_TRACK_STARS: ReadonlyArray<{ x: string; y: string; size: number; delay: string }> = [
  { x: '10%', y: '35%', size: 1.8, delay: '0.2s' },
  { x: '23%', y: '62%', size: 2.2, delay: '0.9s' },
  { x: '38%', y: '30%', size: 1.6, delay: '1.4s' },
  { x: '53%', y: '58%', size: 2.1, delay: '0.5s' },
  { x: '68%', y: '34%', size: 1.9, delay: '1.1s' },
  { x: '82%', y: '60%', size: 2.2, delay: '0.7s' },
  { x: '92%', y: '42%', size: 1.6, delay: '1.6s' },
];

const NightStarfieldOverlay: React.FC = () => (
  <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    <div
      className="absolute -top-8 -end-6 w-32 h-32 rounded-full blur-2xl opacity-30"
      style={{ background: 'radial-gradient(circle, rgba(199, 210, 254, 0.75) 0%, transparent 72%)' }}
    />
    {NIGHT_SKY_STARS.map((star, idx) =>
      star.sparkle ? (
        <svg
          key={idx}
          viewBox="0 0 24 24"
          className="absolute night-star-twinkle"
          style={{
            left: star.x,
            top: star.y,
            width: `${star.size}px`,
            height: `${star.size}px`,
            color: '#E0E7FF',
            animationDelay: star.delay,
            animationDuration: star.duration,
            filter: 'drop-shadow(0 0 4px rgba(199, 210, 254, 0.85))',
          }}
        >
          <path
            d="M12 2l2.4 6.8h7.2l-5.8 4.2 2.2 6.8-5.8-4.2-5.8 4.2 2.2-6.8-5.8-4.2h7.2z"
            fill="currentColor"
          />
        </svg>
      ) : (
        <span
          key={idx}
          className="absolute rounded-full night-star-twinkle"
          style={{
            left: star.x,
            top: star.y,
            width: `${star.size}px`,
            height: `${star.size}px`,
            backgroundColor: '#F8FAFC',
            boxShadow: '0 0 5px rgba(199, 210, 254, 0.9)',
            animationDelay: star.delay,
            animationDuration: star.duration,
          }}
        />
      )
    )}
  </div>
);

interface DashboardHeaderProps {
  t: Translations;
  language: LanguageCode;
  location: LocationSelection;
  onOpenLocationPicker?: () => void;
  morningCompletedCount: number;
  morningTotalCount: number;
  eveningCompletedCount: number;
  eveningTotalCount: number;
  onOpenMorningEvening: (period: 'morning' | 'evening') => void;
  todaySunnah: DailySunnahRecord;
  onToggleSunnah: (key: SunnahCheckKey) => void;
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
  location,
  onOpenLocationPicker,
  morningCompletedCount,
  morningTotalCount,
  eveningCompletedCount,
  eveningTotalCount,
  onOpenMorningEvening,
  todaySunnah,
  onToggleSunnah,
  startupReady = true,
  skipStartupSweep = false,
  onStartupSweepComplete,
}) => {
  const uiStyle = useUiStyle();
  const isIosGlass = uiStyle === 'ios-glass';
  const isHeritage = uiStyle === 'islamic-heritage';
  const [now, setNow] = useState<Date>(() => new Date());
  const [prayerSyncTick, setPrayerSyncTick] = useState(0);
  const [manualPeriod, setManualPeriod] = useState<'morning' | 'evening' | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const unsub = subscribePrayerTimes(() => {
      setPrayerSyncTick((v) => v + 1);
    });
    void prefetchPrayerTimesForLocation({
      lat: location.lat,
      lng: location.lng,
      tz: location.tz,
      countryCode: location.countryCode,
      calculationMethod: location.calculationMethod,
      adjustments: location.adjustments,
    });
    return unsub;
  }, [
    location.lat,
    location.lng,
    location.tz,
    location.countryCode,
    location.calculationMethod,
    location.adjustments,
  ]);

  const [sweepPhase, setSweepPhase] = useState<'idle' | 'sweeping' | 'done'>(() =>
    skipStartupSweep ? 'done' : 'idle'
  );
  const [sweepProgress, setSweepProgress] = useState<{
    ring: number;
    solar: number;
    ringGlow: number;
    solarGlow: number;
  } | null>(null);
  const hasTriggeredSweepRef = useRef(skipStartupSweep);
  const onSweepCompleteRef = useRef(onStartupSweepComplete);
  onSweepCompleteRef.current = onStartupSweepComplete;

  const evalEaseInOutCubic = (t: number): number => {
    const x = Math.min(1, Math.max(0, t));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };

  const evalEaseOutQuart = (t: number): number => {
    const x = Math.min(1, Math.max(0, t));
    return 1 - Math.pow(1 - x, 4);
  };

  const nowMs = now.getTime();
  const solarCoords = useMemo(
    () => ({
      lat: location.lat,
      lng: location.lng,
      tz: location.tz,
      countryCode: location.countryCode,
      calculationMethod: location.calculationMethod,
      adjustments: location.adjustments,
    }),
    [
      location.lat,
      location.lng,
      location.tz,
      location.countryCode,
      location.calculationMethod,
      location.adjustments,
    ]
  );
  const solar = useMemo(
    () => getSolarCycleState(new Date(nowMs), solarCoords),
    [nowMs, solarCoords, prayerSyncTick]
  );
  const prayerState = useMemo(
    () => getPrayerCountdownState(new Date(nowMs), solarCoords),
    [nowMs, solarCoords, prayerSyncTick]
  );
  const golden = useMemo(
    () => getGoldenWindowState(new Date(nowMs), solar, solarCoords),
    [nowMs, solar, solarCoords, prayerSyncTick]
  );
  const goldenCopy = useMemo(
    () => getGoldenWindowCopy(golden.type, golden.isFriday, language),
    [golden.type, golden.isFriday, language]
  );
  const checklistMeta = useMemo(() => getSunnahChecklistMeta(language), [language]);
  const locationLabel = useMemo(
    () => getLocationDisplayName(location, language, t.locationAutoDetectedLabel),
    [location, language, t.locationAutoDetectedLabel]
  );

  const [isGoldenModalOpen, setIsGoldenModalOpen] = useState(false);
  const [isRawatibModalOpen, setIsRawatibModalOpen] = useState(false);
  const [isPrayerTimesModalOpen, setIsPrayerTimesModalOpen] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [checkPulseKey, setCheckPulseKey] = useState(0);

  useBodyScrollLock(isGoldenModalOpen || isRawatibModalOpen || isPrayerTimesModalOpen);
  useBackCloseHandler(isGoldenModalOpen, () => setIsGoldenModalOpen(false));
  useBackCloseHandler(isRawatibModalOpen, () => setIsRawatibModalOpen(false));
  useBackCloseHandler(isPrayerTimesModalOpen, () => setIsPrayerTimesModalOpen(false));

  const rawatibRakats = getRawatibRakats(todaySunnah);
  const isHouseInJannah = rawatibRakats >= 12;

  const activePeriod: 'morning' | 'evening' =
    manualPeriod ?? (solar.isMorningPeriod ? 'morning' : 'evening');

  const completed = activePeriod === 'morning' ? morningCompletedCount : eveningCompletedCount;
  const total = Math.max(1, activePeriod === 'morning' ? morningTotalCount : eveningTotalCount);
  const percentage = Math.min(100, Math.round((completed / total) * 100));

  const ringRadius = 46;
  const circumference = 2 * Math.PI * ringRadius;
  const liveSweepTargetsRef = useRef({ percentage, solarPercent: solar.progressPercent });
  liveSweepTargetsRef.current = { percentage, solarPercent: solar.progressPercent };

  useEffect(() => {
    if (skipStartupSweep || hasTriggeredSweepRef.current || !startupReady) return;
    hasTriggeredSweepRef.current = true;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setSweepPhase('done');
      setSweepProgress(null);
      onSweepCompleteRef.current?.();
      return;
    }

    const LEAD_DELAY_MS = 100;
    const STAGGER_MS = 90;
    const CHARGE_MS = 520;
    const HOLD_MS = 95;
    const SETTLE_MS = 680;
    const BAR_TOTAL_MS = CHARGE_MS + HOLD_MS + SETTLE_MS;
    const TOTAL_MS = STAGGER_MS + BAR_TOTAL_MS;

    const sampleGauge = (localElapsed: number, target: number): { value: number; glow: number } => {
      if (localElapsed <= 0) return { value: 0, glow: 0 };
      if (localElapsed < CHARGE_MS) {
        const p = evalEaseInOutCubic(localElapsed / CHARGE_MS);
        return { value: p * 100, glow: 0.15 + 0.85 * p };
      }
      if (localElapsed < CHARGE_MS + HOLD_MS) {
        return { value: 100, glow: 1 };
      }
      const settleT = Math.min(1, (localElapsed - CHARGE_MS - HOLD_MS) / SETTLE_MS);
      const p = evalEaseInOutCubic(settleT);
      const glow = Math.max(0, 1 - evalEaseOutQuart(settleT));
      return {
        value: 100 + (target - 100) * p,
        glow,
      };
    };

    let rafId = 0;
    let startDelayTimer = 0;
    let startTime = 0;

    const tick = (nowTs: number) => {
      if (!startTime) startTime = nowTs;
      const elapsed = nowTs - startTime;

      if (elapsed >= TOTAL_MS) {
        setSweepPhase('done');
        setSweepProgress(null);
        onSweepCompleteRef.current?.();
        return;
      }

      const targets = liveSweepTargetsRef.current;
      const ringSample = sampleGauge(elapsed, targets.percentage);
      const solarSample = sampleGauge(elapsed - STAGGER_MS, targets.solarPercent);

      setSweepProgress({
        ring: ringSample.value,
        solar: solarSample.value,
        ringGlow: ringSample.glow,
        solarGlow: solarSample.glow,
      });

      rafId = window.requestAnimationFrame(tick);
    };

    startDelayTimer = window.setTimeout(() => {
      setSweepPhase('sweeping');
      setSweepProgress({ ring: 0, solar: 0, ringGlow: 0, solarGlow: 0 });
      rafId = window.requestAnimationFrame(tick);
    }, LEAD_DELAY_MS);

    return () => {
      if (startDelayTimer) window.clearTimeout(startDelayTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [startupReady, skipStartupSweep]);

  const isSweepingGauge = sweepPhase === 'sweeping' && sweepProgress !== null;
  const ringSweepGlow = isSweepingGauge ? sweepProgress.ringGlow : 0;
  const solarSweepGlow = isSweepingGauge ? sweepProgress.solarGlow : 0;

  const displayRingPercentage =
    sweepPhase === 'idle'
      ? 0
      : isSweepingGauge
        ? sweepProgress.ring
        : percentage;
  const strokeDashoffset = circumference - (displayRingPercentage / 100) * circumference;

  const displaySolarPercent =
    sweepPhase === 'idle'
      ? 0
      : isSweepingGauge
        ? sweepProgress.solar
        : solar.progressPercent;

  const isRtl = isRtlLanguage(language);
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;
  const ChevronIcon = isRtl ? ChevronLeft : ChevronRight;

  // Determine whether the active window's Sunnah is completed using isolated per-prayer keys
  const isCurrentWindowChecked = (() => {
    if (golden.type === 'fajr') return Boolean(todaySunnah.fajr);
    if (golden.type === 'duha') return Boolean(todaySunnah.duha);
    if (golden.type === 'dhuhr') {
      return golden.dhuhrStage === 'pre'
        ? Boolean(todaySunnah.dhuhrPre)
        : Boolean(todaySunnah.dhuhrPost);
    }
    if (golden.type === 'asr') return Boolean(todaySunnah.asrWindow);
    if (golden.type === 'maghrib') return Boolean(todaySunnah.maghrib);
    return golden.isLastThirdActive
      ? Boolean(todaySunnah.witr)
      : Boolean(todaySunnah.isha);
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
      onToggleSunnah(golden.dhuhrStage === 'pre' ? 'dhuhrPre' : 'dhuhrPost');
    } else if (golden.type === 'asr') {
      onToggleSunnah('asrWindow');
    } else if (golden.type === 'maghrib') {
      onToggleSunnah('maghrib');
    } else if (golden.isLastThirdActive) {
      onToggleSunnah('witr');
    } else {
      onToggleSunnah('isha');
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
      return (
        <span>
          {golden.dhuhrStage === 'pre' ? t.pillDhuhrPre : t.pillDhuhrPost}
        </span>
      );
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

    return (
      <>
        <span>{t.pillIshaSunnah}</span>
        <span aria-hidden="true" className="opacity-50">·</span>
        <span className="opacity-85">
          {t.pillLastThirdPrefix}{' '}
          <bdi dir="ltr" className="font-bold tabular-nums">
            {golden.lastThirdTimeFormatted12h.time} {periodWord}
          </bdi>
        </span>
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

  const openLocationPicker = () => {
    if (onOpenLocationPicker) {
      onOpenLocationPicker();
    } else if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('hisn-open-country-picker'));
    }
  };

  const iosRingR = 30;
  const iosRingC = 2 * Math.PI * iosRingR;
  const iosRingOff = iosRingC - (displayRingPercentage / 100) * iosRingC;

  return (
    <>
      {isIosGlass ? (
      <section className="mb-4 space-y-2.5" aria-label={activePeriod === 'morning' ? t.morningAdhkarTitle : t.eveningAdhkarTitle}>
        {/* Row 1: 2-Column Apple Bento Control Center Tiles */}
        <div className="grid grid-cols-2 gap-2.5 items-stretch">
          {/* Bento Tile 1: Adhkar Completion Ring */}
          <div
            className="rounded-[26px] p-3 flex flex-col items-center justify-between text-center gap-2 border relative overflow-hidden"
            style={{
              background:
                'linear-gradient(180deg, color-mix(in srgb, var(--bg-surface-strong) 94%, rgba(255,255,255,0.08)) 0%, var(--bg-surface-strong) 100%)',
              borderColor: 'rgba(255, 255, 255, 0.22)',
              boxShadow:
                '0 14px 32px -12px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.26)',
            }}
          >
            {/* Compact segmented Morning/Evening toggle */}
            <div
              className="grid grid-cols-2 gap-0.5 p-0.5 rounded-full w-full text-[10px] font-bold"
              style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
            >
              {(['morning', 'evening'] as const).map((periodId) => {
                const active = activePeriod === periodId;
                return (
                  <button
                    key={periodId}
                    type="button"
                    onClick={() => setManualPeriod(periodId)}
                    className="py-1 px-1.5 rounded-full transition-all cursor-pointer whitespace-normal leading-tight"
                    style={{
                      backgroundColor: active ? 'var(--accent)' : 'transparent',
                      color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                      boxShadow: active ? 'inset 0 1px 0.5px rgba(255,255,255,0.45)' : undefined,
                    }}
                  >
                    {periodId === 'morning' ? (language === 'ar' ? 'الصباح' : 'AM') : (language === 'ar' ? 'المساء' : 'PM')}
                  </button>
                );
              })}
            </div>

            {/* Glossy Ring */}
            <div className="relative w-[72px] h-[72px] flex items-center justify-center">
              <svg viewBox="0 0 72 72" className="w-full h-full -rotate-90">
                <circle cx="36" cy="36" r={iosRingR} fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="6" />
                <circle
                  cx="36"
                  cy="36"
                  r={iosRingR}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={iosRingC}
                  strokeDashoffset={iosRingOff}
                  style={{ transition: sweepPhase !== 'done' ? 'none' : 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-sm font-bold tabular-nums leading-none" style={{ color: 'var(--text-primary)' }}>
                  {Math.round(displayRingPercentage)}%
                </span>
                <span className="text-[9px] tabular-nums opacity-70 mt-0.5" dir="ltr" style={{ color: 'var(--text-secondary)' }}>
                  {completed}/{total}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenMorningEvening(activePeriod)}
              className="w-full py-1.5 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-transform active:scale-95"
              style={{
                background:
                  'linear-gradient(180deg, color-mix(in srgb, var(--accent) 92%, #fff 26%) 0%, var(--accent) 60%, color-mix(in srgb, var(--accent) 78%, #000 24%) 100%)',
                color: '#FFFFFF',
                boxShadow: 'inset 0 1px 0.5px rgba(255,255,255,0.5)',
              }}
            >
              <span className="whitespace-normal text-center leading-tight">{completed > 0 ? t.continueReading : t.startReading}</span>
              <ArrowIcon className="w-3 h-3 shrink-0" />
            </button>
          </div>

          {/* Bento Tile 2: Live Next-Prayer Countdown */}
          <div
            className="rounded-[26px] p-3 flex flex-col items-center justify-between text-center gap-1.5 border relative overflow-hidden"
            style={{
              background:
                'linear-gradient(180deg, color-mix(in srgb, var(--bg-surface-strong) 94%, rgba(255,255,255,0.08)) 0%, var(--bg-surface-strong) 100%)',
              borderColor: 'rgba(255, 255, 255, 0.22)',
              boxShadow:
                '0 14px 32px -12px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.26)',
            }}
          >
            <button
              type="button"
              onClick={openLocationPicker}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer max-w-full"
              style={{
                backgroundColor: 'rgba(255,255,255,0.09)',
                color: 'var(--text-secondary)',
              }}
            >
              <MapPin className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-gold)' }} />
              <span className="whitespace-normal break-words leading-tight text-center">{locationLabel}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsPrayerTimesModalOpen(true)}
              aria-label={t.prayerScheduleModalTitle}
              className="w-full min-h-[44px] py-1 px-1.5 rounded-2xl space-y-0.5 my-auto flex flex-col items-center justify-center cursor-pointer transition-all hover:bg-white/5 active:scale-95"
            >
              <div className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                <span>{t.prayerNames[prayerState.nextPrayerKey]}</span>
                <ChevronIcon className="w-3 h-3 opacity-80" />
              </div>
              <div
                dir="ltr"
                className="text-xl sm:text-2xl font-bold tabular-nums tracking-tight leading-none"
                style={{ color: 'var(--text-primary)' }}
              >
                {prayerState.countdownText}
              </div>
              <div className="text-[10px] tabular-nums opacity-75 inline-flex items-center gap-1" style={{ color: 'var(--text-secondary)' }}>
                <bdi dir="ltr">{prayerState.nextAdhan12h.time}</bdi>
                <span>{prayerState.nextAdhan12h.period === 'am' ? t.amLabel : t.pmLabel}</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setIsRawatibModalOpen(true)}
              className="w-full py-1.5 px-2.5 rounded-full text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer transition-transform active:scale-95"
              style={{
                backgroundColor: isHouseInJannah
                  ? 'rgba(var(--accent-gold-rgb), 0.22)'
                  : 'rgba(255,255,255,0.1)',
                color: isHouseInJannah ? 'var(--accent-gold)' : 'var(--text-primary)',
                boxShadow: 'inset 0 1px 0.5px rgba(255,255,255,0.28)',
              }}
            >
              <ListChecks className="w-3 h-3 shrink-0" style={{ color: isHouseInJannah ? 'var(--accent-gold)' : 'var(--accent)' }} />
              <span>{rawatibLabelPrefix}</span>
              <bdi dir="ltr" className="tabular-nums">{rawatibRakats}/12</bdi>
            </button>
          </div>
        </div>

        {/* Row 2: Sleek Translucent Solar Progress Bar (Starry Midnight Sky at Night) */}
        <div
          className="relative overflow-hidden rounded-[22px] px-3.5 py-2.5 border space-y-2 transition-colors duration-500"
          style={
            solar.isDaylight
              ? {
                  background:
                    'linear-gradient(180deg, color-mix(in srgb, var(--bg-surface-strong) 94%, rgba(255,255,255,0.08)) 0%, var(--bg-surface-strong) 100%)',
                  borderColor: 'rgba(255, 255, 255, 0.2)',
                  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.24)',
                }
              : {
                  background:
                    'linear-gradient(135deg, rgba(9, 17, 36, 0.95) 0%, rgba(19, 32, 61, 0.92) 55%, rgba(29, 45, 82, 0.9) 100%)',
                  borderColor: 'rgba(165, 180, 252, 0.34)',
                  boxShadow:
                    'inset 0 1px 0 rgba(224, 231, 255, 0.16), 0 8px 24px -10px rgba(30, 41, 82, 0.7)',
                }
          }
        >
          {!solar.isDaylight && <NightStarfieldOverlay />}
          <div className="relative z-10 flex items-center justify-between gap-2 text-[11px]">
            <button
              type="button"
              onClick={() => setIsGoldenModalOpen(true)}
              className="inline-flex items-center gap-1.5 font-semibold cursor-pointer min-w-0 flex-1 text-start"
              style={{
                color: !solar.isDaylight
                  ? isGoldEmphasis
                    ? '#FDE68A'
                    : '#F1F5F9'
                  : isGoldEmphasis
                    ? 'var(--accent-gold)'
                    : 'var(--text-primary)',
              }}
            >
              <span
                className="shrink-0"
                style={{
                  color: !solar.isDaylight
                    ? isGoldEmphasis
                      ? '#FDE68A'
                      : '#C7D2FE'
                    : isGoldEmphasis
                      ? 'var(--accent-gold)'
                      : 'var(--accent)',
                }}
              >
                <WindowSvgIcon type={golden.type} isFriday={golden.isFriday} />
              </span>
              <span className="whitespace-normal break-words leading-snug">{renderPillContent()}</span>
            </button>
            <span
              className="font-bold tabular-nums shrink-0"
              style={{ color: solar.isDaylight ? 'var(--accent)' : '#C7D2FE' }}
            >
              {Math.round(displaySolarPercent)}%
            </span>
          </div>
          <div
            className="relative z-10 h-2.5 w-full rounded-full overflow-hidden border"
            style={
              solar.isDaylight
                ? { backgroundColor: 'rgba(255,255,255,0.12)', borderColor: 'transparent' }
                : {
                    backgroundColor: '#060b19',
                    borderColor: 'rgba(165, 180, 252, 0.22)',
                    boxShadow: 'inset 0 1px 3px rgba(0, 0, 0, 0.65)',
                  }
            }
          >
            {!solar.isDaylight &&
              NIGHT_TRACK_STARS.map((s, i) => (
                <span
                  key={i}
                  aria-hidden="true"
                  className="absolute rounded-full night-star-twinkle pointer-events-none"
                  style={{
                    left: s.x,
                    top: s.y,
                    width: `${s.size}px`,
                    height: `${s.size}px`,
                    backgroundColor: '#F8FAFC',
                    transform: 'translate(-50%, -50%)',
                    animationDelay: s.delay,
                  }}
                />
              ))}
            <div
              className="relative h-full rounded-full transition-[width] duration-500"
              style={{
                width: `${displaySolarPercent}%`,
                background: solar.isDaylight
                  ? 'linear-gradient(90deg, var(--accent), var(--accent-gold))'
                  : 'linear-gradient(90deg, #312e81 0%, #6366f1 58%, #dbeafe 100%)',
                boxShadow: solar.isDaylight
                  ? 'none'
                  : '0 0 12px rgba(165, 180, 252, 0.72)',
              }}
            />
          </div>
          <div
            className="relative z-10 flex items-center justify-between text-[10px] tabular-nums opacity-85"
            style={{ color: solar.isDaylight ? 'var(--text-secondary)' : '#CBD5E1' }}
          >
            <span className="inline-flex items-center gap-1">
              <Sunrise className="w-3 h-3" style={{ color: solar.isDaylight ? 'var(--accent-gold)' : '#FCD34D' }} />
              <bdi dir="ltr">{solar.sunriseFormatted}</bdi>
            </span>
            <span className="inline-flex items-center gap-1">
              <Sunset className="w-3 h-3" style={{ color: solar.isDaylight ? 'var(--accent)' : '#A5B4FC' }} />
              <bdi dir="ltr">{solar.sunsetFormatted}</bdi>
            </span>
          </div>
        </div>
      </section>
      ) : (
    <section
      className={`glass-panel p-3 sm:p-4 mb-4 relative overflow-hidden ${
        isHeritage ? 'rounded-md' : 'rounded-3xl'
      }`}
      aria-label={activePeriod === 'morning' ? t.morningAdhkarTitle : t.eveningAdhkarTitle}
    >
      {/* Subtle ornamental Mihrab crest for Islamic Heritage mode */}
      {isHeritage ? (
        <div
          aria-hidden="true"
          className="flex items-center justify-center gap-2 pb-2.5 mb-2.5 border-b"
          style={{ borderColor: 'rgba(var(--accent-gold-rgb), 0.25)' }}
        >
          <span className="h-px flex-1" style={{ background: 'linear-gradient(to left, rgba(var(--accent-gold-rgb), 0.5), transparent)' }} />
          <span className="text-[11px] font-amiri font-bold tracking-wide" style={{ color: 'var(--accent-gold)' }}>
            ◆ {solar.isDaylight ? t.daylightTitle : t.nighttimeTitle} ◆
          </span>
          <span className="h-px flex-1" style={{ background: 'linear-gradient(to right, rgba(var(--accent-gold-rgb), 0.5), transparent)' }} />
        </div>
      ) : (
        /* Subtle ambient glow accent (Classic) */
        <div
          className="pointer-events-none absolute -top-24 -end-20 w-72 h-72 rounded-full blur-3xl opacity-25"
          style={{
            background:
              'radial-gradient(circle, rgba(var(--accent-rgb), 0.55) 0%, transparent 70%)',
          }}
          aria-hidden="true"
        />
      )}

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
                    sweepPhase !== 'done'
                      ? 'none'
                      : 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)',
                  filter: 'url(#ringGlow)',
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
                style={{
                  color: ringSweepGlow > 0.32 ? 'var(--accent-gold)' : 'var(--text-primary)',
                  textShadow:
                    ringSweepGlow > 0.32
                      ? `0 0 10px rgba(var(--accent-gold-rgb), ${(ringSweepGlow * 0.55).toFixed(2)})`
                      : 'none',
                }}
              >
                {Math.round(displayRingPercentage)}%
              </span>
            </div>
          </div>

          {/* Info & Action beside Ring */}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center">
              <div
                className="relative flex flex-wrap items-center gap-1 rounded-xl p-0.5 border max-w-full text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {(
                  [
                    { id: 'morning', label: t.morningAdhkarTitle },
                    { id: 'evening', label: t.eveningAdhkarTitle },
                  ] as const
                ).map((periodItem) => {
                  const isActive = activePeriod === periodItem.id;
                  return (
                    <button
                      key={periodItem.id}
                      type="button"
                      onClick={() => setManualPeriod(periodItem.id)}
                      className="relative px-2.5 py-0.5 rounded-lg transition-colors cursor-pointer leading-tight text-center"
                      style={{
                        color: isActive ? 'var(--accent-contrast)' : 'var(--text-muted)',
                      }}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="dashboardPeriodGlow"
                          transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                          className="absolute inset-0 rounded-lg pointer-events-none"
                          style={{
                            backgroundColor: 'var(--accent)',
                            boxShadow:
                              '0 0 16px 1px rgba(var(--accent-rgb), 0.45), 0 0 6px rgba(var(--accent-gold-rgb), 0.35)',
                          }}
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">{periodItem.label}</span>
                    </button>
                  );
                })}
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
                <span
                  dir="ltr"
                  className="inline-flex flex-row items-center gap-0.5 tabular-nums"
                  style={{ direction: 'ltr', unicodeBidi: 'isolate' }}
                >
                  <strong style={{ color: 'var(--accent)' }}>{completed}</strong>
                  <span>/</span>
                  <span>{total}</span>
                </span>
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
          className="relative overflow-hidden lg:col-span-6 p-3 rounded-2xl border space-y-2.5 transition-colors duration-500"
          style={
            solar.isDaylight
              ? {
                  backgroundColor: 'rgba(var(--accent-rgb), 0.04)',
                  borderColor: 'var(--border-subtle)',
                }
              : {
                  background:
                    'linear-gradient(135deg, #091124 0%, #13203d 55%, #1c2d52 100%)',
                  borderColor: 'rgba(165, 180, 252, 0.34)',
                  boxShadow:
                    'inset 0 1px 0 rgba(224, 231, 255, 0.14), 0 12px 28px -12px rgba(9, 17, 36, 0.65)',
                }
          }
        >
          {!solar.isDaylight && <NightStarfieldOverlay />}
          {/* Row 1: Daylight Title + Active Country Sub-line (Start) | Rawatib Counter Chip (End) */}
          <div className="relative z-10 flex items-start justify-between gap-2 flex-wrap sm:flex-nowrap">
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <span
                className="w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 mt-0.5"
                style={
                  solar.isDaylight
                    ? {
                        backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                        borderColor: 'rgba(var(--accent-gold-rgb), 0.28)',
                        color: 'var(--accent-gold)',
                      }
                    : {
                        backgroundColor: 'rgba(165, 180, 252, 0.16)',
                        borderColor: 'rgba(199, 210, 254, 0.42)',
                        color: '#E0E7FF',
                        boxShadow: '0 0 12px rgba(165, 180, 252, 0.32)',
                      }
                }
              >
                {solar.isDaylight ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" fill="currentColor" fillOpacity={0.28} />
                )}
              </span>
              <div className="min-w-0 flex-1 space-y-0.5">
                <h2
                  className="text-xs sm:text-sm font-semibold whitespace-normal break-words leading-snug"
                  style={{ color: solar.isDaylight ? 'var(--text-primary)' : '#F1F5F9' }}
                >
                  {solar.isDaylight ? t.daylightTitle : t.nighttimeTitle}
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenLocationPicker) {
                      onOpenLocationPicker();
                    } else if (typeof window !== 'undefined') {
                      window.dispatchEvent(new CustomEvent('hisn-open-country-picker'));
                    }
                  }}
                  className="touch-pan-y select-none inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer text-start transition-opacity hover:opacity-100 opacity-90"
                  style={{ color: solar.isDaylight ? 'var(--accent)' : '#A5B4FC' }}
                >
                  <MapPin
                    className="w-3 h-3 shrink-0"
                    style={{ color: solar.isDaylight ? 'var(--accent-gold)' : '#C7D2FE' }}
                  />
                  <span className="whitespace-normal break-words leading-snug">
                    {locationLabel}
                  </span>
                </button>
              </div>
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

          {/* Clear Next-Prayer Adhan Entry Countdown Strip (Tap to view full schedule) */}
          <button
            type="button"
            onClick={() => setIsPrayerTimesModalOpen(true)}
            aria-label={t.prayerScheduleModalTitle}
            className="touch-pan-y select-none w-full min-h-[44px] flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 px-3 py-1.5 rounded-xl border text-xs sm:text-sm text-start cursor-pointer transition-all hover:border-[var(--border-luminous)] active:scale-[0.99]"
            style={{
              backgroundColor: 'var(--bg-canvas)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              <Clock
                className="w-3.5 h-3.5 shrink-0"
                style={{ color: 'var(--accent)' }}
              />
              <span
                className="font-semibold text-xs sm:text-sm leading-snug break-words min-w-0"
                style={{ color: 'var(--text-primary)' }}
              >
                {t.iqamahCountdownPrefix}{' '}
                <span style={{ color: 'var(--accent)' }}>
                  {t.prayerNames[prayerState.nextPrayerKey]}
                </span>
              </span>
            </div>
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <span
                dir="ltr"
                className="font-bold tabular-nums text-xs sm:text-sm tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {prayerState.countdownText}
              </span>
              <span
                className="text-[10px] font-medium tabular-nums px-1.5 py-0.5 rounded-md border opacity-90 inline-flex items-center gap-1"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <bdi dir="ltr">{prayerState.nextAdhan12h.time}</bdi>
                <span>{prayerState.nextAdhan12h.period === 'am' ? t.amLabel : t.pmLabel}</span>
              </span>
              <ChevronIcon
                className="w-3.5 h-3.5 opacity-60 shrink-0"
                style={{ color: 'var(--text-muted)' }}
              />
            </div>
          </button>

          {/* Row 2: Full-Width Current Sunnah / Golden Window Capsule (hides smoothly on check) + Solar Track Directly Below */}
          <div className="space-y-2.5">
            <AnimatePresence initial={false}>
              {!isCurrentWindowChecked && (
                <motion.div
                  key={`sunnah-capsule-${golden.type}-${golden.dhuhrStage || 'main'}`}
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{
                    opacity: 0,
                    height: 0,
                    paddingTop: 0,
                    paddingBottom: 0,
                    marginTop: 0,
                    marginBottom: 0,
                    borderWidth: 0,
                    overflow: 'hidden',
                    scale: 0.95,
                  }}
                  transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2 rounded-2xl border transition-colors"
                  style={{
                    backgroundColor: isGoldEmphasis
                      ? 'rgba(var(--accent-gold-rgb), 0.16)'
                      : 'var(--bg-surface)',
                    borderColor: isGoldEmphasis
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
                      color: isGoldEmphasis ? 'var(--accent-gold)' : 'var(--text-primary)',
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
                    <span className="inline-flex items-center gap-1.5 flex-wrap whitespace-normal break-words leading-snug">
                      {renderPillContent()}
                    </span>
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
                    transition={{ duration: 0.28, ease: 'easeOut' }}
                    className="touch-pan-y select-none w-5 h-5 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-colors hover:border-[var(--accent)]"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-luminous)',
                      color: 'var(--text-muted)',
                    }}
                    aria-pressed={false}
                    aria-label={goldenCopy.modalTitle}
                  >
                    <Check className="w-3 h-3 opacity-35" />
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Illuminated Horizontal Progress Track: Day originates at Sunrise -> Sunset; Night originates at Sunset -> Sunrise with starry sky */}
            <div className="relative z-10 space-y-2" dir={isRtl ? 'rtl' : 'ltr'}>
              <div className="relative py-2">
                {(() => {
                  const startsFromRight = isRtl ? solar.isDaylight : !solar.isDaylight;
                  return (
                    <div
                      className="relative h-3 w-full rounded-full overflow-visible border"
                      style={
                        solar.isDaylight
                          ? {
                              backgroundColor: 'var(--track-bg)',
                              borderColor: 'var(--border-subtle)',
                              boxShadow: 'inset 0 1px 2px rgba(0, 0, 0, 0.14)',
                            }
                          : {
                              background:
                                'linear-gradient(90deg, #050a16 0%, #0d1730 50%, #050a16 100%)',
                              borderColor: 'rgba(165, 180, 252, 0.28)',
                              boxShadow:
                                'inset 0 1px 3px rgba(0, 0, 0, 0.72), 0 0 10px -4px rgba(129, 140, 248, 0.45)',
                            }
                      }
                    >
                      {/* Twinkling stars inside the night track */}
                      {!solar.isDaylight && (
                        <div className="absolute inset-0 rounded-full overflow-hidden pointer-events-none" aria-hidden="true">
                          {NIGHT_TRACK_STARS.map((s, i) => (
                            <span
                              key={i}
                              className="absolute rounded-full night-star-twinkle"
                              style={{
                                left: s.x,
                                top: s.y,
                                width: `${s.size}px`,
                                height: `${s.size}px`,
                                backgroundColor: '#F8FAFC',
                                transform: 'translate(-50%, -50%)',
                                boxShadow: '0 0 4px rgba(224, 231, 255, 0.9)',
                                animationDelay: s.delay,
                              }}
                            />
                          ))}
                        </div>
                      )}

                      {/* Glowing lit portion originating at Sunrise (day) or Sunset (night) */}
                      <div
                        className="absolute inset-y-0 rounded-full"
                        style={{
                          ...(startsFromRight ? { right: 0, left: 'auto' } : { left: 0, right: 'auto' }),
                          width: `${displaySolarPercent}%`,
                          transition: sweepPhase !== 'done' ? 'none' : 'width 700ms ease',
                          background: solar.isDaylight
                            ? `linear-gradient(${startsFromRight ? '270deg' : '90deg'}, var(--accent), var(--accent-gold))`
                            : `linear-gradient(${startsFromRight ? '270deg' : '90deg'}, #312e81 0%, #6366f1 55%, #dbeafe 100%)`,
                          boxShadow: solar.isDaylight
                            ? `0 0 ${Math.round(14 + solarSweepGlow * 10)}px rgba(var(--accent-gold-rgb), ${(0.52 + solarSweepGlow * 0.32).toFixed(2)})`
                            : `0 0 ${Math.round(12 + solarSweepGlow * 10)}px rgba(165, 180, 252, ${(0.52 + solarSweepGlow * 0.3).toFixed(2)})`,
                        }}
                      />

                      {/* Moving glowing Sun (daylight) / Crescent Moon with star glint (night) indicator orb */}
                      <div
                        className="absolute top-1/2 w-7 h-7 rounded-full flex items-center justify-center border-[1.5px] z-10"
                        style={{
                          ...(startsFromRight
                            ? {
                                right: `${displaySolarPercent}%`,
                                left: 'auto',
                                transform: `translate(50%, -50%) scale(${(1 + solarSweepGlow * 0.1).toFixed(3)})`,
                              }
                            : {
                                left: `${displaySolarPercent}%`,
                                right: 'auto',
                                transform: `translate(-50%, -50%) scale(${(1 + solarSweepGlow * 0.1).toFixed(3)})`,
                              }),
                          transition:
                            sweepPhase !== 'done'
                              ? 'none'
                              : `${startsFromRight ? 'right' : 'left'} 700ms ease, transform 300ms ease`,
                          backgroundColor: solar.isDaylight ? 'var(--bg-surface-strong)' : '#0f172a',
                          borderColor: solar.isDaylight ? 'var(--accent-gold)' : '#C7D2FE',
                          color: solar.isDaylight ? 'var(--accent-gold)' : '#E0E7FF',
                          boxShadow: solar.isDaylight
                            ? `0 0 ${Math.round(14 + solarSweepGlow * 10)}px ${Math.round(2 + solarSweepGlow * 2)}px rgba(var(--accent-gold-rgb), ${(0.56 + solarSweepGlow * 0.28).toFixed(2)})`
                            : `0 0 ${Math.round(14 + solarSweepGlow * 10)}px ${Math.round(2 + solarSweepGlow * 2)}px rgba(165, 180, 252, ${(0.58 + solarSweepGlow * 0.26).toFixed(2)})`,
                        }}
                        aria-label={solar.isDaylight ? t.daylightTitle : t.nighttimeTitle}
                      >
                        {solar.isDaylight ? (
                          <Sun
                            className="w-4 h-4"
                            fill="currentColor"
                            fillOpacity={0.28}
                            strokeWidth={2.2}
                          />
                        ) : (
                          <>
                            <Moon
                              className="w-4 h-4"
                              fill="currentColor"
                              fillOpacity={0.38}
                              strokeWidth={2.1}
                            />
                            <svg
                              viewBox="0 0 24 24"
                              aria-hidden="true"
                              className="absolute -top-1 -end-1 w-2.5 h-2.5 night-star-twinkle"
                              style={{ color: '#FEF08A', animationDuration: '2.4s' }}
                            >
                              <path
                                d="M12 2l2.4 6.8h7.2l-5.8 4.2 2.2 6.8-5.8-4.2-5.8 4.2 2.2-6.8-5.8-4.2h7.2z"
                                fill="currentColor"
                              />
                            </svg>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div
                className="flex items-center justify-between text-[11px] tabular-nums"
                style={{ color: solar.isDaylight ? 'var(--text-secondary)' : '#CBD5E1' }}
              >
                <span className="inline-flex items-center gap-1">
                  <Sunrise
                    className="w-3.5 h-3.5"
                    style={{ color: solar.isDaylight ? 'var(--accent-gold)' : '#FCD34D' }}
                  />
                  <span>{t.sunriseLabel}:</span>
                  <strong style={{ color: solar.isDaylight ? 'var(--text-primary)' : '#F8FAFC' }} dir="ltr">
                    {solar.sunriseFormatted}
                  </strong>
                </span>
                <span
                  className="font-semibold"
                  style={{
                    color: !solar.isDaylight
                      ? '#C7D2FE'
                      : solarSweepGlow > 0.32
                        ? 'var(--accent-gold)'
                        : 'var(--text-muted)',
                    textShadow: !solar.isDaylight
                      ? '0 0 8px rgba(165, 180, 252, 0.55)'
                      : solarSweepGlow > 0.32
                        ? `0 0 8px rgba(var(--accent-gold-rgb), ${(solarSweepGlow * 0.5).toFixed(2)})`
                        : 'none',
                  }}
                >
                  {Math.round(displaySolarPercent)}%
                </span>
                <span className="inline-flex items-center gap-1">
                  <Sunset
                    className="w-3.5 h-3.5"
                    style={{ color: solar.isDaylight ? 'var(--accent)' : '#A5B4FC' }}
                  />
                  <span>{t.sunsetLabel}:</span>
                  <strong style={{ color: solar.isDaylight ? 'var(--text-primary)' : '#F8FAFC' }} dir="ltr">
                    {solar.sunsetFormatted}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
      )}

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
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 overscroll-contain"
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
                  className="w-[92vw] max-w-md max-h-[85dvh] flex flex-col overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Sticky Modal Header */}
                  <div
                    className="sticky top-0 z-30 shrink-0 px-5 py-4 border-b flex items-center justify-between gap-2.5"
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
                        className="text-sm sm:text-base font-bold whitespace-normal break-words leading-snug"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {goldenCopy.modalTitle}
                      </h3>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsGoldenModalOpen(false)}
                      className="touch-pan-y select-none min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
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
                  <div className="overflow-y-auto overscroll-contain flex-1 px-5 pt-4 pb-10 space-y-3.5 scroll-bottom-mist">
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
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 overscroll-contain"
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
                  className="w-[92vw] max-w-md max-h-[85dvh] flex flex-col overflow-hidden glass-strong rounded-3xl border shadow-2xl"
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Sticky Header */}
                  <div
                    className="sticky top-0 z-30 shrink-0 px-5 py-4 border-b flex items-center justify-between gap-2.5"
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
                          className="text-sm sm:text-base font-bold whitespace-normal break-words leading-snug"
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
                      className="touch-pan-y select-none min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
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
                  <div className="overflow-y-auto overscroll-contain flex-1 px-5 pt-4 pb-10 space-y-3 scroll-bottom-mist">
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
                                className="text-xs sm:text-sm font-bold whitespace-normal break-words leading-snug"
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
      {/* Modal 3: Today's 5 Prayers + Sunrise Schedule (12-hour format) */}
      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isPrayerTimesModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setIsPrayerTimesModalOpen(false)}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 p-4 overscroll-contain"
                role="dialog"
                aria-modal="true"
                aria-label={t.prayerScheduleModalTitle}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  onClick={(e) => e.stopPropagation()}
                  className={`w-[92vw] max-w-md max-h-[85dvh] flex flex-col overflow-hidden glass-strong border shadow-2xl ${
                    isHeritage ? 'rounded-md' : 'rounded-3xl'
                  }`}
                  style={{
                    backgroundColor: 'var(--bg-surface-strong)',
                    borderColor: 'var(--border-luminous)',
                  }}
                >
                  {/* Sticky Modal Header */}
                  <div
                    className="sticky top-0 z-30 shrink-0 px-5 py-4 border-b flex items-center justify-between gap-2.5"
                    style={{
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                        style={{
                          backgroundColor: 'rgba(var(--accent-rgb), 0.15)',
                          borderColor: 'var(--border-luminous)',
                          color: 'var(--accent)',
                        }}
                      >
                        <Clock className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3
                          className="text-sm sm:text-base font-bold whitespace-normal break-words leading-snug"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {t.prayerScheduleModalTitle}
                        </h3>
                        <button
                          type="button"
                          onClick={() => {
                            setIsPrayerTimesModalOpen(false);
                            openLocationPicker();
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer opacity-85 hover:opacity-100 transition-opacity"
                          style={{ color: 'var(--accent)' }}
                        >
                          <MapPin className="w-3 h-3 shrink-0" style={{ color: 'var(--accent-gold)' }} />
                          <span className="whitespace-normal break-words text-start leading-snug">{locationLabel}</span>
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsPrayerTimesModalOpen(false)}
                      className="touch-pan-y select-none min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-secondary)',
                      }}
                      aria-label={t.bannerDismiss}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Scrollable Prayer Schedule Body */}
                  <div className="overflow-y-auto overscroll-contain flex-1 px-5 pt-4 pb-10 space-y-3 scroll-bottom-mist">
                    {/* Next Prayer Highlight Card */}
                    <div
                      className="rounded-2xl p-3.5 border flex items-center justify-between gap-3"
                      style={{
                        backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
                        borderColor: 'var(--accent)',
                      }}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                          {t.nextPrayerBadge}
                        </div>
                        <div className="text-xs sm:text-sm font-bold inline-flex flex-wrap items-center gap-1.5" style={{ color: 'var(--text-primary)' }}>
                          <span>{t.prayerNames[prayerState.nextPrayerKey]}</span>
                          <span aria-hidden="true" className="opacity-45">·</span>
                          <bdi dir="ltr" className="tabular-nums">
                            {prayerState.nextAdhan12h.time}
                          </bdi>
                          <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                            {prayerState.nextAdhan12h.period === 'am' ? t.amLabel : t.pmLabel}
                          </span>
                        </div>
                      </div>
                      <div
                        dir="ltr"
                        className="text-lg sm:text-xl font-extrabold tabular-nums shrink-0"
                        style={{ color: 'var(--accent)' }}
                      >
                        {prayerState.countdownText}
                      </div>
                    </div>

                    {/* Five Prayers + Sunrise Chronological Rows */}
                    <div className="space-y-2">
                      {(
                        [
                          { key: 'fajr', icon: Sunrise },
                          { key: 'sunrise', icon: Sun },
                          { key: 'dhuhr', icon: Sun },
                          { key: 'asr', icon: Sun },
                          { key: 'maghrib', icon: Sunset },
                          { key: 'isha', icon: Moon },
                        ] as const
                      ).map(({ key, icon: PrayerIcon }) => {
                        const isNext = key === prayerState.nextPrayerKey;
                        const isPassed = !isNext && Boolean(prayerState.passedFlags[key]);
                        const parts =
                          key === 'fajr' && isNext && prayerState.passedFlags.isha
                            ? prayerState.nextAdhan12h
                            : prayerState.times12h[key];
                        const periodLabel = parts.period === 'am' ? t.amLabel : t.pmLabel;

                        return (
                          <div
                            key={key}
                            className={`flex items-center justify-between gap-3 px-4 py-3 rounded-2xl border transition-colors ${
                              isPassed ? 'opacity-60' : ''
                            }`}
                            style={{
                              backgroundColor: isNext
                                ? 'rgba(var(--accent-rgb), 0.14)'
                                : 'var(--bg-surface)',
                              borderColor: isNext ? 'var(--accent)' : 'var(--border-subtle)',
                              boxShadow: isNext
                                ? '0 0 18px -6px rgba(var(--accent-rgb), 0.35)'
                                : undefined,
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center border shrink-0"
                                style={{
                                  backgroundColor: isNext
                                    ? 'var(--accent)'
                                    : key === 'sunrise'
                                    ? 'rgba(var(--accent-gold-rgb), 0.14)'
                                    : 'var(--bg-canvas)',
                                  borderColor: isNext
                                    ? 'var(--accent)'
                                    : key === 'sunrise'
                                    ? 'rgba(var(--accent-gold-rgb), 0.3)'
                                    : 'var(--border-subtle)',
                                  color: isNext
                                    ? 'var(--accent-contrast)'
                                    : key === 'sunrise'
                                    ? 'var(--accent-gold)'
                                    : 'var(--accent)',
                                }}
                              >
                                <PrayerIcon className="w-4 h-4" />
                              </span>

                              <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                <span
                                  className="text-sm font-bold leading-snug"
                                  style={{
                                    color: isNext ? 'var(--accent)' : 'var(--text-primary)',
                                  }}
                                >
                                  {t.prayerNames[key]}
                                </span>
                                {isNext && (
                                  <span
                                    className="text-[11px] font-semibold"
                                    style={{ color: 'var(--accent-gold)' }}
                                  >
                                    · {t.nextPrayerBadge}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-baseline gap-1.5 shrink-0">
                              <span
                                dir="ltr"
                                className="text-sm sm:text-base font-bold tabular-nums"
                                style={{
                                  color: isNext ? 'var(--accent)' : 'var(--text-primary)',
                                }}
                              >
                                {parts.time}
                              </span>
                              <span
                                className="text-[11px] font-semibold"
                                style={{
                                  color: isNext ? 'var(--accent)' : 'var(--text-secondary)',
                                }}
                              >
                                {periodLabel}
                              </span>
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
    </>
  );
};
