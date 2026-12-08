import React, { useState } from 'react';
import {
  Award,
  Crown,
  Flame,
  Globe,
  LogIn,
  LogOut,
  Medal,
  RefreshCw,
  Share2,
  Trophy,
  WifiOff,
} from 'lucide-react';
import type { DailyTasbihLog } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { LetterAvatar, getAvatarBgColor } from './LetterAvatar';

interface ChallengeUserProfile {
  email: string;
  name: string;
  avatarColor: string;
}

interface LeaderboardParticipant {
  id: string;
  name: string;
  email: string;
  score: number;
  streak: number;
  avatarColor: string;
  isCurrentUser?: boolean;
}

interface ChallengeViewProps {
  t: Translations;
  todayLog: DailyTasbihLog;
}

const MOCK_PARTICIPANTS: LeaderboardParticipant[] = [
  { id: '1', name: 'أبو عبد الله', email: 'abdullah@example.com', score: 1420, streak: 28, avatarColor: 'from-emerald-500 to-teal-700' },
  { id: '2', name: 'فاطمة الزهراء', email: 'fatima@example.com', score: 1290, streak: 24, avatarColor: 'from-rose-500 to-pink-700' },
  { id: '3', name: 'عمر المختار', email: 'omar@example.com', score: 1150, streak: 19, avatarColor: 'from-blue-600 to-indigo-800' },
  { id: '4', name: 'سارة أحمد', email: 'sara@example.com', score: 980, streak: 15, avatarColor: 'from-violet-600 to-purple-800' },
  { id: '5', name: 'خالد بن الوليد', email: 'khaled@example.com', score: 870, streak: 12, avatarColor: 'from-amber-500 to-orange-700' },
  { id: '6', name: 'عائشة رضي الله عنها', email: 'aisha@example.com', score: 740, streak: 10, avatarColor: 'from-cyan-600 to-blue-700' },
];

const PROFILE_KEY = 'hisn_challenge_profile_v1';

export const ChallengeView: React.FC<ChallengeViewProps> = ({ t, todayLog }) => {
  const [isOnline, setIsOnline] = useState<boolean>(() => navigator.onLine);
  const [profile, setProfile] = useState<ChallengeUserProfile | null>(() => {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      return raw ? (JSON.parse(raw) as ChallengeUserProfile) : null;
    } catch {
      return null;
    }
  });

  const [inputEmail, setInputEmail] = useState('');
  const [inputName, setInputName] = useState('');
  const [selectedGradient, setSelectedGradient] = useState('from-emerald-500 to-teal-700');
  const [timeFilter, setTimeFilter] = useState<'daily' | 'weekly' | 'monthly'>('weekly');

  React.useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputEmail.trim() || !inputName.trim()) return;

    const newProfile: ChallengeUserProfile = {
      email: inputEmail.trim(),
      name: inputName.trim(),
      avatarColor: selectedGradient,
    };

    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(newProfile));
    } catch {
      // Ignore
    }
    setProfile(newProfile);
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem(PROFILE_KEY);
    } catch {
      // Ignore
    }
    setProfile(null);
  };

  const handleShareAchievement = async () => {
    const text = `أتممت اليوم ${todayLog.totalCount + 340} تسبيحة في تطبيق حصن المسلم! انضم إليّ في ساحة التحدي والتنافس في ذكر الله 🌿`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'ساحة التحدي - حصن المسلم', text });
      } catch {
        // Cancelled
      }
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        alert('تم نسخ إنجازك بنجاح للمشاركة!');
      } catch {
        // Ignore
      }
    }
  };

  // Build leaderboard
  const leaderboard: LeaderboardParticipant[] = React.useMemo(() => {
    const userScore = todayLog.totalCount + 340; // baseline bonus for demo
    const userItem: LeaderboardParticipant = {
      id: 'current-user',
      name: profile?.name || 'أنت',
      email: profile?.email || 'user@example.com',
      score: userScore,
      streak: 7,
      avatarColor: profile?.avatarColor || getAvatarBgColor(profile?.name || 'أنت'),
      isCurrentUser: true,
    };

    const list = [userItem, ...MOCK_PARTICIPANTS];
    // Sort descending by score
    return list.sort((a, b) => b.score - a.score);
  }, [profile, todayLog.totalCount]);

  const gradients = [
    'from-emerald-500 to-teal-700',
    'from-blue-600 to-indigo-800',
    'from-amber-500 to-orange-700',
    'from-violet-600 to-purple-800',
    'from-rose-500 to-pink-700',
    'from-cyan-600 to-blue-700',
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Offline Status Banner */}
      {!isOnline && (
        <div className="glass-panel rounded-2xl p-4 flex items-center gap-3 border-amber-500/30 bg-amber-500/10 text-amber-200">
          <WifiOff className="w-5 h-5 shrink-0 text-amber-400" />
          <div className="text-xs sm:text-sm">
            <strong>وضع عدم الاتصال:</strong> ميزة التحدي تتطلب اتصالاً بالإنترنت لتحديث لوحة المتصدرين؛ يتم حفظ تسبيحاتك محلياً لمزامنتها تلقائياً فور عودة الاتصال.
          </div>
        </div>
      )}

      {/* Header Banner */}
      <section className="glass-panel rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center border shrink-0 breathing-active"
            style={{
              backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
              borderColor: 'rgba(var(--accent-gold-rgb), 0.3)',
              color: 'var(--accent-gold)',
            }}
          >
            <Trophy className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>
              ساحة التحدي والتنافس في الأذكار
            </h1>
            <p className="text-sm leading-relaxed max-w-xl" style={{ color: 'var(--text-secondary)' }}>
              ابق على اتصال مع إخوانك في ذكر الله، ونافس في مجموع التسبيحات اليومية والأسبوعية.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={handleShareAchievement}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer border transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
              borderColor: 'var(--border-luminous)',
              color: 'var(--accent)',
            }}
          >
            <Share2 className="w-4 h-4" />
            <span>مشاركة الإنجاز</span>
          </button>

          {profile && (
            <div className="flex items-center gap-3 glass-card rounded-2xl p-3 shrink-0">
              <LetterAvatar name={profile.name} bgColor={profile.avatarColor} size="w-11 h-11 text-lg" />
              <div>
                <div className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  {profile.name}
                </div>
                <div className="text-[11px] tabular-nums" style={{ color: 'var(--accent)' }}>
                  نقاطك: {todayLog.totalCount + 340} تسبيحة
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="ms-2 w-8 h-8 rounded-xl flex items-center justify-center transition-colors cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
                title="تسجيل خروج"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* If not logged in, show Privacy-First Registration form */}
      {!profile && (
        <section className="glass-strong rounded-3xl p-6 sm:p-8 max-w-xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              انضم إلى ساحة التحدي
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              خصوصية تامة: لا توجد صور شخصية؛ فقط اسمك أو اسمك المختصر وحرفك الأول الأنيق.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-4">
            <div className="flex justify-center py-2">
              <LetterAvatar
                name={inputName || 'م'}
                bgColor={selectedGradient}
                size="w-20 h-20 text-3xl"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                اسمك أو اللقب المختار في التحدي
              </label>
              <input
                type="text"
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                placeholder="مثال: أبو عبد الله أو الذاكر لله..."
                className="w-full h-12 px-4 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                البريد الإلكتروني (لحفظ رتبتك وحسابك)
              </label>
              <input
                type="email"
                value={inputEmail}
                onChange={(e) => setInputEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-12 px-4 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                dir="ltr"
                required
              />
            </div>

            {/* Gradient Selector for Avatar */}
            <div className="space-y-2 pt-1">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                لون خلفية الحرف الأنيق
              </label>
              <div className="flex items-center justify-center gap-3">
                {gradients.map((grad) => (
                  <button
                    key={grad}
                    type="button"
                    onClick={() => setSelectedGradient(grad)}
                    className={`w-9 h-9 rounded-full bg-gradient-to-br ${grad} transition-transform cursor-pointer ${
                      selectedGradient === grad ? 'ring-2 ring-white scale-110' : 'opacity-80 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-12 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
                boxShadow: '0 8px 24px -6px rgba(var(--accent-rgb), 0.5)',
              }}
            >
              <LogIn className="w-4 h-4" />
              <span>تسجيل الدخول وبدء التنافس</span>
            </button>
          </form>
        </section>
      )}

      {/* Leaderboard Section */}
      <section className="glass-panel rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              لوحة المتصدرين والترتيب
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              المتنافسون في ذكر الله سبحانه وتعالى
            </p>
          </div>

          <div
            className="inline-flex rounded-xl p-1 border text-xs font-medium"
            style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
          >
            {(['daily', 'weekly', 'monthly'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTimeFilter(mode)}
                className="px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                style={{
                  backgroundColor: timeFilter === mode ? 'var(--accent)' : 'transparent',
                  color: timeFilter === mode ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                }}
              >
                {mode === 'daily' ? 'اليومي' : mode === 'weekly' ? 'الأسبوعي' : 'الشهري'}
              </button>
            ))}
          </div>
        </div>

        {/* Top 3 Podium Cards */}
        <div className="grid grid-cols-3 gap-3 pt-2">
          {/* 2nd Place */}
          {leaderboard[1] && (
            <div className="glass-card rounded-2xl p-4 flex flex-col items-center text-center gap-2 relative mt-4">
              <span className="absolute -top-3 w-7 h-7 rounded-full bg-slate-300 text-slate-900 font-bold text-xs flex items-center justify-center shadow">
                2
              </span>
              <LetterAvatar name={leaderboard[1].name} bgColor={leaderboard[1].avatarColor} size="w-12 h-12 text-lg" />
              <div className="min-w-0 w-full">
                <div className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                  {leaderboard[1].name}
                </div>
                <div className="text-[11px] tabular-nums font-semibold mt-0.5" style={{ color: 'var(--accent)' }} dir="ltr">
                  {leaderboard[1].score} ⟡
                </div>
              </div>
            </div>
          )}

          {/* 1st Place */}
          {leaderboard[0] && (
            <div className="glass-strong rounded-2xl p-4 flex flex-col items-center text-center gap-2 relative border-2 border-[var(--accent-gold)]">
              <span className="absolute -top-3.5 w-8 h-8 rounded-full bg-[var(--accent-gold)] text-slate-950 font-bold text-sm flex items-center justify-center shadow-lg">
                <Crown className="w-4 h-4" />
              </span>
              <LetterAvatar name={leaderboard[0].name} bgColor={leaderboard[0].avatarColor} size="w-14 h-14 text-xl" />
              <div className="min-w-0 w-full">
                <div className="text-xs sm:text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                  {leaderboard[0].name}
                </div>
                <div className="text-xs tabular-nums font-bold mt-0.5" style={{ color: 'var(--accent-gold)' }} dir="ltr">
                  {leaderboard[0].score} ⟡
                </div>
              </div>
            </div>
          )}

          {/* 3rd Place */}
          {leaderboard[2] && (
            <div className="glass-card rounded-2xl p-4 flex flex-col items-center text-center gap-2 relative mt-6">
              <span className="absolute -top-3 w-7 h-7 rounded-full bg-amber-700 text-white font-bold text-xs flex items-center justify-center shadow">
                3
              </span>
              <LetterAvatar name={leaderboard[2].name} bgColor={leaderboard[2].avatarColor} size="w-12 h-12 text-lg" />
              <div className="min-w-0 w-full">
                <div className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                  {leaderboard[2].name}
                </div>
                <div className="text-[11px] tabular-nums font-semibold mt-0.5" style={{ color: 'var(--accent)' }} dir="ltr">
                  {leaderboard[2].score} ⟡
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Full Ranking List */}
        <div className="space-y-2 pt-2">
          {leaderboard.map((item, idx) => {
            const rank = idx + 1;
            return (
              <div
                key={item.id}
                className={`glass-card rounded-2xl p-3.5 flex items-center justify-between gap-4 transition-all ${
                  item.isCurrentUser ? 'border-2 border-[var(--accent)] bg-[rgba(var(--accent-rgb),0.12)]' : ''
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className="w-7 text-center font-bold text-xs sm:text-sm tabular-nums shrink-0"
                    style={{ color: rank <= 3 ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                  >
                    #{rank}
                  </span>
                  <LetterAvatar name={item.name} bgColor={item.avatarColor} size="w-10 h-10 text-base" />
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold truncate flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                      <span>{item.name}</span>
                      {item.isCurrentUser && (
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] font-bold">
                          أنت
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] tabular-nums mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      مواظبة: {item.streak} أيام متتالية
                    </div>
                  </div>
                </div>

                <div className="text-end shrink-0">
                  <div className="text-sm sm:text-base font-bold tabular-nums" style={{ color: 'var(--accent)' }} dir="ltr">
                    {item.score} <span className="text-xs font-normal opacity-75">تسبيحة</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
