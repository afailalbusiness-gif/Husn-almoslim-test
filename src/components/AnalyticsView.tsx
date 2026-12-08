import React, { useMemo } from 'react';
import {
  Award,
  BarChart3,
  Flame,
  Sparkles,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { DailyTasbihLog } from '../types/hisn';
import type { Translations } from '../data/i18n';

interface AnalyticsViewProps {
  t: Translations;
  allLogs: Record<string, number>; // dateKey (YYYY-MM-DD) -> total count
  todayLog: DailyTasbihLog;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  t,
  allLogs,
  todayLog,
}) => {
  const [viewMode, setViewMode] = React.useState<'weekly' | 'monthly'>('weekly');

  const stats = useMemo(() => {
    let totalAllTime = 0;
    let maxDayCount = 0;
    let bestDate = '';
    let currentStreak = 0;

    const entries = Object.entries(allLogs).sort(([a], [b]) => a.localeCompare(b));
    for (const [date, count] of entries) {
      totalAllTime += count;
      if (count > maxDayCount) {
        maxDayCount = count;
        bestDate = date;
      }
    }

    // Calculate streak from today backwards
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const cnt = allLogs[key] || (i === 0 ? todayLog.totalCount : 0);
      if (cnt > 0) {
        currentStreak++;
      } else if (i > 0) {
        break;
      }
      d.setDate(d.getDate() - 1);
    }

    return {
      totalAllTime: totalAllTime + todayLog.totalCount,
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

      const dayNames = ['أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
      const label = viewMode === 'weekly' ? dayNames[target.getDay()] : `${target.getDate()}/${target.getMonth() + 1}`;

      bars.push({ label, count: cnt, dateKey: key, isToday });
    }

    const maxVal = Math.max(1, ...bars.map((b) => b.count));
    return { bars, maxVal };
  }, [allLogs, todayLog, viewMode]);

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
            <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
              {t.dailyTasbihTitle}
            </h1>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.popupStudioSubtitle}
            </p>
          </div>
        </div>

        {/* Weekly / Monthly Toggle */}
        <div
          className="inline-flex rounded-xl p-1 border text-xs font-medium shrink-0"
          style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => setViewMode('weekly')}
            className="px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
            style={{
              backgroundColor: viewMode === 'weekly' ? 'var(--accent)' : 'transparent',
              color: viewMode === 'weekly' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
            }}
          >
            أسبوعي
          </button>
          <button
            type="button"
            onClick={() => setViewMode('monthly')}
            className="px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
            style={{
              backgroundColor: viewMode === 'monthly' ? 'var(--accent)' : 'transparent',
              color: viewMode === 'monthly' ? 'var(--accent-contrast)' : 'var(--text-secondary)',
            }}
          >
            شهري
          </button>
        </div>
      </section>

      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Card 1: Today / Total All Time */}
        <div className="glass-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              تسبيحات اليوم
            </span>
            <Sparkles className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          </div>
          <div className="text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: 'var(--text-primary)' }} dir="ltr">
            {todayLog.totalCount}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            الإجمالي التراكمي: <bdi dir="ltr">{stats.totalAllTime}</bdi>
          </div>
        </div>

        {/* Card 2: Current Streak */}
        <div className="glass-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              سلسلة الأيام (Streak)
            </span>
            <Flame className="w-4 h-4 text-orange-500" />
          </div>
          <div className="text-2xl sm:text-3xl font-bold tabular-nums text-orange-500" dir="ltr">
            {stats.currentStreak} أيام
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            مواظبة يومية ممتازة
          </div>
        </div>

        {/* Card 3: Best Day Record */}
        <div className="glass-card rounded-2xl p-5 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
              أفضل يوم إنجازاً
            </span>
            <Trophy className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
          </div>
          <div className="text-2xl sm:text-3xl font-bold tabular-nums" style={{ color: 'var(--accent-gold)' }} dir="ltr">
            {stats.maxDayCount}
          </div>
          <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            سجل قياسي شخصي
          </div>
        </div>
      </div>

      {/* Interactive Bar Chart */}
      <section className="glass-panel rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
            رسم بياني للإنجاز ({viewMode === 'weekly' ? 'آخر 7 أيام' : 'آخر 30 يوماً'})
          </h2>
          <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent)' }} />
        </div>

        {/* Bars Container */}
        <div className="h-64 flex items-end gap-2 sm:gap-4 pt-6 pb-2 px-2 overflow-x-auto no-scrollbar">
          {chartBars.bars.map((bar, idx) => {
            const heightPct = Math.max(8, Math.round((bar.count / chartBars.maxVal) * 100));
            return (
              <div key={idx} className="flex-1 flex flex-col items-center gap-2 min-h-full justify-end group">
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
                  className="text-[10px] sm:text-xs font-medium truncate max-w-full"
                  style={{ color: bar.isToday ? 'var(--accent)' : 'var(--text-muted)' }}
                >
                  {bar.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
