import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Moon, Sun, Sunrise, Sunset } from 'lucide-react';
import type { Translations } from '../data/i18n';
import type { LanguageCode } from '../types/hisn';
import { getSolarCycleState } from '../utils/solarTime';
import { ShapeRippleIcon } from './ShapeRippleIcon';

interface DashboardHeaderProps {
  t: Translations;
  language: LanguageCode;
  morningCompletedCount: number;
  morningTotalCount: number;
  eveningCompletedCount: number;
  eveningTotalCount: number;
  onOpenMorningEvening: (period: 'morning' | 'evening') => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  t,
  language,
  morningCompletedCount,
  morningTotalCount,
  eveningCompletedCount,
  eveningTotalCount,
  onOpenMorningEvening,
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

  const solar = getSolarCycleState(now, coords);
  const activePeriod: 'morning' | 'evening' =
    manualPeriod ?? (solar.isMorningPeriod ? 'morning' : 'evening');

  const completed = activePeriod === 'morning' ? morningCompletedCount : eveningCompletedCount;
  const total = Math.max(1, activePeriod === 'morning' ? morningTotalCount : eveningTotalCount);
  const percentage = Math.min(100, Math.round((completed / total) * 100));

  const ringRadius = 46;
  const circumference = 2 * Math.PI * ringRadius;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;

  const isRtl = language === 'ar';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const hStr = String(solar.remainingHours).padStart(2, '0');
  const mStr = String(solar.remainingMinutes).padStart(2, '0');
  const sStr = String(solar.remainingSeconds).padStart(2, '0');

  return (
    <section
      className="glass-panel rounded-3xl p-5 sm:p-7 mb-7 relative overflow-hidden"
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

      <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Widget 1: Glowing Circular Progress Ring (Morning / Evening Adhkar) */}
        <div className="lg:col-span-5 flex items-center gap-4 sm:gap-6">
          <div className="relative w-28 h-28 sm:w-32 sm:h-32 shrink-0 flex items-center justify-center">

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
                style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(0.16, 1, 0.3, 1)' }}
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
                className="w-7 h-7 sm:w-8 sm:h-8"
                strokeWidth={1.8}
              />
              <span
                className="text-xs font-bold tabular-nums mt-0.5"
                style={{ color: 'var(--text-primary)' }}
              >
                {percentage}%
              </span>
            </div>
          </div>

          {/* Info & Action beside Ring */}
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center">
              <div
                className="flex flex-wrap items-center gap-1 rounded-xl p-1 border max-w-full text-[11px] font-medium"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setManualPeriod('morning')}
                  className="px-2.5 py-1 rounded-lg transition-colors cursor-pointer leading-tight text-center"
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
                  className="px-2.5 py-1 rounded-lg transition-colors cursor-pointer leading-tight text-center"
                  style={{
                    backgroundColor: activePeriod === 'evening' ? 'var(--accent)' : 'transparent',
                    color: activePeriod === 'evening' ? 'var(--accent-contrast)' : 'var(--text-muted)',
                  }}
                >
                  {t.eveningAdhkarTitle}
                </button>
              </div>
            </div>

            <div>
              <h1
                className="text-lg sm:text-xl font-bold leading-tight truncate"
                style={{ color: 'var(--text-primary)' }}
              >
                {activePeriod === 'morning' ? t.morningAdhkarTitle : t.eveningAdhkarTitle}
              </h1>
              <p className="text-xs sm:text-sm tabular-nums mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {t.completedToday}:{' '}
                <bdi dir="ltr">
                  <strong style={{ color: 'var(--accent)' }}>{completed}</strong> / {total}
                </bdi>
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenMorningEvening(activePeriod)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-transform active:scale-[0.98] cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
                boxShadow: '0 8px 22px -6px rgba(var(--accent-rgb), 0.5)',
              }}
            >
              <span>{completed > 0 ? t.continueReading : t.startReading}</span>
              <ArrowIcon className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Hairline Divider */}
        <div
          className="hidden lg:block lg:col-span-1 h-24 w-px mx-auto"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          aria-hidden="true"
        />
        <div
          className="lg:hidden h-px w-full"
          style={{ backgroundColor: 'var(--border-subtle)' }}
          aria-hidden="true"
        />

        {/* Widget 2: Real-time Sunrise-to-Sunset Horizontal Progress Bar */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span
                className="w-8 h-8 rounded-xl flex items-center justify-center border"
                style={{
                  backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                  borderColor: 'rgba(var(--accent-gold-rgb), 0.28)',
                  color: 'var(--accent-gold)',
                }}
              >
                {solar.isDaylight ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </span>
              <div>
                <h2 className="text-sm sm:text-base font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {solar.isDaylight ? t.daylightTitle : t.nighttimeTitle}
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {solar.isDaylight ? t.remainingUntilSunset : t.remainingUntilSunrise}
                </p>
              </div>
            </div>

            <div className="text-end">
              <div
                className="inline-flex items-center gap-2 text-base sm:text-lg font-bold tabular-nums tracking-tight"
                dir="ltr"
                style={{ color: 'var(--accent-gold)' }}
              >
                <span>
                  <bdi dir="ltr">{hStr}</bdi>
                  {t.hoursShort}
                </span>
                <span>
                  <bdi dir="ltr">{mStr}</bdi>
                  {t.minutesShort}
                </span>
                <span>
                  <bdi dir="ltr">{sStr}</bdi>
                  {t.secondsShort}
                </span>
              </div>
            </div>
          </div>

          {/* Illuminated Horizontal Progress Track */}
          <div className="relative pt-2 pb-1">
            <div
              className="relative h-3 w-full rounded-full overflow-visible border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {/* Glowing trail */}
              <div
                className="absolute inset-y-0 start-0 rounded-full transition-all duration-700"
                style={{
                  width: `${solar.progressPercent}%`,
                  background: solar.isDaylight
                    ? 'linear-gradient(90deg, rgba(var(--accent-rgb), 0.35), var(--accent-gold))'
                    : 'linear-gradient(90deg, rgba(var(--accent-rgb), 0.3), var(--accent))',
                  boxShadow: solar.isDaylight
                    ? '0 0 18px rgba(var(--accent-gold-rgb), 0.55)'
                    : '0 0 18px rgba(var(--accent-rgb), 0.55)',
                }}
              />

              {/* Moving illuminated orb with shape-matched Sun/Moon ripple */}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 rtl:translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center transition-all duration-700"
                style={{
                  insetInlineStart: `${solar.progressPercent}%`,
                  backgroundColor: solar.isDaylight ? 'var(--accent-gold)' : 'var(--accent)',
                  color: 'var(--accent-contrast)',
                  boxShadow: solar.isDaylight
                    ? '0 0 18px 4px rgba(var(--accent-gold-rgb), 0.65)'
                    : '0 0 18px 4px rgba(var(--accent-rgb), 0.65)',
                }}
              >
                <ShapeRippleIcon
                  kind={solar.isDaylight ? 'sun' : 'moon'}
                  active
                  className="w-3.5 h-3.5"
                  strokeWidth={2.4}
                />
              </div>
            </div>
          </div>

          {/* Sunrise / Sunset timestamps */}
          <div
            className="flex items-center justify-between text-xs tabular-nums"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span className="inline-flex items-center gap-1.5">
              <Sunrise className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
              <span>{t.sunriseLabel}:</span>
              <strong style={{ color: 'var(--text-primary)' }} dir="ltr">
                {solar.sunriseFormatted}
              </strong>
            </span>
            <span className="font-medium" style={{ color: 'var(--text-muted)' }}>
              {Math.round(solar.progressPercent)}%
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sunset className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              <span>{t.sunsetLabel}:</span>
              <strong style={{ color: 'var(--text-primary)' }} dir="ltr">
                {solar.sunsetFormatted}
              </strong>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
