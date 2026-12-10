import React, { useMemo } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Crown,
  Flame,
  Sparkles,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { DailyTasbihLog, LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';
import {
  getLocalDateKey,
  getRawatibRakats,
  type SunnahHistoryMap,
} from '../utils/sunnahStorage';

interface AnalyticsViewProps {
  t: Translations;
  language: LanguageCode;
  allLogs: Record<string, number>; // dateKey (YYYY-MM-DD) -> total count
  todayLog: DailyTasbihLog;
  sunnahHistory: SunnahHistoryMap;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  t,
  allLogs,
  todayLog,
  sunnahHistory,
}) => {
  const [viewMode, setViewMode] = React.useState<'weekly' | 'monthly'>('weekly');

  const stats = useMemo(() => {
    let totalAllTime = 0;
    let maxDayCount = 0;
    let bestDate = '';
    let currentStreak = 0;

    const entries = Object.entries(allLogs).sort(([a], [b]) => a.localeCompare(b));
    let todayIncluded = false;
    for (const [date, count] of entries) {
      const effectiveCount =
        date === todayLog.dateKey ? Math.max(count, todayLog.totalCount) : count;
      if (date === todayLog.dateKey) todayIncluded = true;
      totalAllTime += effectiveCount;
      if (effectiveCount > maxDayCount) {
        maxDayCount = effectiveCount;
        bestDate = date;
      }
    }
    if (!todayIncluded) {
      totalAllTime += todayLog.totalCount;
      if (todayLog.totalCount > maxDayCount) {
        maxDayCount = todayLog.totalCount;
        bestDate = todayLog.dateKey;
      }
    }

    // Calculate streak from today backwards
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const cnt = i === 0 ? Math.max(allLogs[key] || 0, todayLog.totalCount) : allLogs[key] || 0;
      if (cnt > 0) {
        currentStreak++;
      } else if (i > 0) {
        break;
      }
      d.setDate(d.getDate() - 1);
    }

    return {
      totalAllTime,
      maxDayCount: Math.max(maxDayCount, todayLog.totalCount),
      bestDate: bestDate || t.dailyTasbihCountLabel,
      currentStreak: Math.max(1, currentStreak),
    };
  }, [allLogs, todayLog, t]);

  // Build chart bars for weekly (last 7 days) or monthly (last 30 days)
  const chartBars = useMemo(() => {
    const bars: { label: string; count: number; dateKey: string; isToday: boolean }[] = [];
    const count = viewMode === 'weekly' ? 7 : 30;
    const now = new Date();

    for (let i = count - 1; i >= 0; i--) {
      const target = new Date(now);
      target.setDate(target.getDate() - i);
      const key = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}-${String(target.getDate()).padStart(2, '0')}`;
      const isToday = i === 0;
      const cnt = isToday ? Math.max(allLogs[key] || 0, todayLog.totalCount) : allLogs[key] || 0;

      const label = viewMode === 'weekly' ? t.dayNamesShort[target.getDay()] : `${target.getDate()}/${target.getMonth() + 1}`;

      bars.push({ label, count: cnt, dateKey: key, isToday });
    }

    const maxVal = Math.max(1, ...bars.map((b) => b.count));
    return { bars, maxVal };
  }, [allLogs, todayLog, viewMode, t.dayNamesShort]);

  // Compute Sunnah Rawatib & Qiyam weekly/monthly analytics
  const sunnahAnalytics = useMemo(() => {
    const now = new Date();

    let weekRakats = 0;
    let monthRakats = 0;
    let fullDaysWeek = 0;
    let fullDaysMonth = 0;
    let duhaCountPeriod = 0;
    let witrCountPeriod = 0;

    const periodDays = viewMode === 'weekly' ? 7 : 30;
    const stripBars: {
      label: string;
      rakats: number;
      isFull12: boolean;
      hasDuha: boolean;
      hasWitr: boolean;
      isToday: boolean;
    }[] = [];

    for (let i = 29; i >= 0; i--) {
      const target = new Date(now);
      target.setDate(target.getDate() - i);
      const key = getLocalDateKey(target);
      const rec = sunnahHistory[key];
      const rakats = getRawatibRakats(rec);

      monthRakats += rakats;
      if (rakats >= 12) fullDaysMonth++;

      if (i < 7) {
        weekRakats += rakats;
        if (rakats >= 12) fullDaysWeek++;
      }

      if (i < periodDays) {
        if (rec?.duha) duhaCountPeriod++;
        if (rec?.witr) witrCountPeriod++;

        stripBars.push({
          label:
            viewMode === 'weekly'
              ? t.dayNamesShort[target.getDay()]
              : `${target.getDate()}/${target.getMonth() + 1}`,
          rakats,
          isFull12: rakats >= 12,
          hasDuha: Boolean(rec?.duha),
          hasWitr: Boolean(rec?.witr),
          isToday: i === 0,
        });
      }
    }

    const todayKey = getLocalDateKey(now);
    const todayRakats = getRawatibRakats(sunnahHistory[todayKey]);

    return {
      todayRakats,
      weekRakats,
      monthRakats,
      fullDaysWeek,
      fullDaysMonth,
      duhaCountPeriod,
      witrCountPeriod,
      stripBars,
    };
  }, [sunnahHistory, viewMode, t.dayNamesShort]);

  const rawatibTitle = t.analyticsRawatibLogTitle;
  const jannahBadgeLabel = t.analyticsJannahBadge;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header Card */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center border shrink-0 breathing-active"
            style={{
              backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
              borderColor: 'var(--border-luminous)',
              color: 'var(--accent)',
            }}
          >
            <BarChart3 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h1 className="heading-fluid font-bold leading-relaxed" style={{ color: 'var(--text-primary)' }}>
              {t.dailyTasbihTitle}
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.popupStudioSubtitle}
            </p>
          </div>
        </div>

        {/* Weekly / Monthly Toggle with Sliding Glow */}
        <div
          className="relative inline-flex rounded-xl p-1 border text-xs font-medium shrink-0 self-start sm:self-center"
          style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
        >
          {(['weekly', 'monthly'] as const).map((mode) => {
            const active = viewMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className="relative min-h-[44px] px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
                style={{
                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                {active && (
                  <motion.span
                    layoutId="analyticsModeGlow"
                    transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.8 }}
                    className="absolute inset-0 rounded-lg pointer-events-none"
                    style={{
                      backgroundColor: 'var(--accent)',
                      boxShadow:
                        '0 0 18px 1px rgba(var(--accent-rgb), 0.45), 0 0 8px rgba(var(--accent-gold-rgb), 0.35)',
                    }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">
                  {mode === 'weekly' ? t.analyticsWeekly : t.analyticsMonthly}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 gap-4">
        {/* Card 1: Today / Total All Time */}
        <div className="glass-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              {t.analyticsTodayTasbih}
            </span>
            <Sparkles className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          </div>
          <div className="text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: 'var(--text-primary)' }} dir="ltr">
            {todayLog.totalCount}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            {t.analyticsAllTime}{' '}
            <bdi dir="ltr">{stats.totalAllTime}</bdi>
          </div>
        </div>

        {/* Card 2: Current Streak */}
        <div className="glass-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              {t.analyticsStreak}
            </span>
            <Flame className="w-4 h-4 text-orange-500 shrink-0" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold tabular-nums text-orange-500" dir="ltr">
            {stats.currentStreak} {t.analyticsDaysUnit}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            {t.analyticsConsistentNote}
          </div>
        </div>

        {/* Card 3: Best Day Record */}
        <div className="glass-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              {t.analyticsBestDay}
            </span>
            <Trophy className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div className="text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: 'var(--accent-gold)' }} dir="ltr">
            {stats.maxDayCount}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            {t.analyticsPersonalBest}
          </div>
        </div>
      </div>

      {/* Interactive Dhikr Bar Chart */}
      <section className="glass-panel rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold leading-relaxed" style={{ color: 'var(--text-primary)' }}>
            {viewMode === 'weekly' ? t.analyticsChartLast7 : t.analyticsChartLast30}
          </h2>
          <TrendingUp className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
        </div>

        <div className="h-56 flex items-end gap-2 sm:gap-4 pt-6 pb-2 px-2 overflow-x-auto no-scrollbar">
          {chartBars.bars.map((bar, idx) => {
            const heightPct = Math.max(8, Math.round((bar.count / chartBars.maxVal) * 100));
            return (
              <div key={idx} className="flex-1 min-w-[1.6rem] flex flex-col items-center gap-2 min-h-full justify-end group">
                <span
                  className="text-[10px] tabular-nums opacity-0 group-hover:opacity-100 transition-opacity"
                  style={{ color: 'var(--accent)' }}
                  dir="ltr"
                >
                  {bar.count}
                </span>

                <div
                  className="w-full rounded-t-xl transition-all duration-500 group-hover:brightness-125"
                  style={{
                    height: `${heightPct}%`,
                    background: bar.isToday
                      ? 'linear-gradient(180deg, var(--accent-gold), var(--accent))'
                      : 'linear-gradient(180deg, var(--accent), rgba(var(--accent-rgb), 0.35))',
                    boxShadow: bar.isToday ? '0 0 16px rgba(var(--accent-gold-rgb), 0.4)' : 'none',
                  }}
                />

                <span
                  className="text-[10px] sm:text-xs font-medium whitespace-nowrap"
                  style={{ color: bar.isToday ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  {bar.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sunnah Rawatib & Qiyam Section */}
      <section className="glass-panel rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl flex items-center justify-center border shrink-0"
              style={{
                backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                borderColor: 'rgba(var(--accent-gold-rgb), 0.32)',
                color: 'var(--accent-gold)',
              }}
            >
              <Crown className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                {rawatibTitle}
              </h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {jannahBadgeLabel}
              </p>
            </div>
          </div>

          <span
            className="px-3 py-1.5 rounded-full border text-xs font-bold tabular-nums shrink-0"
            style={{
              backgroundColor:
                sunnahAnalytics.todayRakats >= 12
                  ? 'rgba(var(--accent-gold-rgb), 0.2)'
                  : 'var(--bg-surface)',
              borderColor:
                sunnahAnalytics.todayRakats >= 12 ? 'var(--accent-gold)' : 'var(--border-subtle)',
              color:
                sunnahAnalytics.todayRakats >= 12 ? 'var(--accent-gold)' : 'var(--accent)',
            }}
          >
            {t.analyticsTodayLabel}{' '}
            <bdi dir="ltr">{sunnahAnalytics.todayRakats}/12</bdi>
          </span>
        </div>

        {/* Rawatib Weekly & Monthly Totals */}
        <div className="grid grid-cols-1 min-[340px]:grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="glass-card rounded-2xl p-4 space-y-1">
            <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {t.analyticsWeekRakats}
            </div>
            <div className="text-xl font-bold tabular-nums" style={{ color: 'var(--accent)' }} dir="ltr">
              {sunnahAnalytics.weekRakats}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {t.analyticsFullDaysLabel} <bdi dir="ltr">{sunnahAnalytics.fullDaysWeek}</bdi>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-4 space-y-1">
            <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {t.analyticsMonthRakats}
            </div>
            <div className="text-xl font-bold tabular-nums" style={{ color: 'var(--accent-gold)' }} dir="ltr">
              {sunnahAnalytics.monthRakats}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {t.analyticsFullDaysLabel} <bdi dir="ltr">{sunnahAnalytics.fullDaysMonth}</bdi>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-4 space-y-1">
            <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {t.analyticsDuhaDays}
            </div>
            <div className="text-xl font-bold tabular-nums" style={{ color: 'var(--text-primary)' }} dir="ltr">
              {sunnahAnalytics.duhaCountPeriod}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {viewMode === 'weekly' ? t.analyticsLast7Days : t.analyticsLast30Days}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-4 space-y-1">
            <div className="text-[11px] font-medium" style={{ color: 'var(--text-muted)' }}>
              {t.analyticsWitrNights}
            </div>
            <div className="text-xl font-bold tabular-nums" style={{ color: 'var(--text-primary)' }} dir="ltr">
              {sunnahAnalytics.witrCountPeriod}
            </div>
            <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              {viewMode === 'weekly' ? t.analyticsLast7Days : t.analyticsLast30Days}
            </div>
          </div>
        </div>

        {/* Commitment Strip / Mini Chart highlighting 12/12 "House in Paradise" Days */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <span>
              {t.analyticsCommitmentDesc}
            </span>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: 'var(--accent-gold)' }}>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t.analyticsCrownLegend}</span>
            </span>
          </div>

          <div className="h-44 flex items-end gap-2 sm:gap-3 pt-6 pb-2 px-2 overflow-x-auto no-scrollbar">
            {sunnahAnalytics.stripBars.map((bar, idx) => {
              const pct = Math.max(8, Math.round((bar.rakats / 12) * 100));
              return (
                <div
                  key={idx}
                  className="flex-1 min-w-[1.8rem] flex flex-col items-center gap-1.5 min-h-full justify-end group"
                >
                  <div className="h-5 flex items-center justify-center">
                    {bar.isFull12 ? (
                      <Crown className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                    ) : (
                      <span
                        className="text-[10px] tabular-nums"
                        style={{ color: bar.rakats > 0 ? 'var(--accent)' : 'var(--text-muted)' }}
                        dir="ltr"
                      >
                        {bar.rakats}
                      </span>
                    )}
                  </div>

                  <div
                    className="w-full rounded-t-xl transition-all duration-500 border"
                    style={{
                      height: `${pct}%`,
                      borderColor: bar.isFull12 ? 'var(--accent-gold)' : 'transparent',
                      background: bar.isFull12
                        ? 'linear-gradient(180deg, var(--accent-gold), rgba(var(--accent-gold-rgb), 0.45))'
                        : bar.rakats > 0
                          ? 'linear-gradient(180deg, var(--accent), rgba(var(--accent-rgb), 0.3))'
                          : 'var(--bg-surface)',
                      boxShadow: bar.isFull12 ? '0 0 14px rgba(var(--accent-gold-rgb), 0.45)' : 'none',
                    }}
                  />

                  <span
                    className="text-[10px] font-medium whitespace-nowrap"
                    style={{
                      color: bar.isFull12
                        ? 'var(--accent-gold)'
                        : bar.isToday
                          ? 'var(--accent)'
                          : 'var(--text-muted)',
                    }}
                  >
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
};

