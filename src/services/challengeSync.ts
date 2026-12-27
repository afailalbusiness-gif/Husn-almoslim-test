import { type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { DailyTasbihLog } from '../types/hisn';
import { getLocalDateKey } from '../utils/sunnahStorage';

export const CHALLENGE_PROFILE_CACHE_KEY = 'hisn_challenge_profile_cache_v1';
export const CHALLENGE_LEADERBOARD_CACHE_PREFIX = 'hisn_challenge_lb_cache_v1_';

/** Batch automatic background writes every 100 tasbihat to maximize free-tier user capacity */
export const CHALLENGE_SYNC_BATCH_THRESHOLD = 100;
/** Minimum pending delta required to trigger a hide/unmount flush */
export const CHALLENGE_MIN_FLUSH_DELTA = 15;
/** Minimum gap between automatic background writes (ms) */
export const CHALLENGE_SYNC_COOLDOWN_MS = 60_000;
/** Reuse cached leaderboard results for 3 minutes before re-reading Firestore */
export const LEADERBOARD_CACHE_TTL_MS = 180_000;
/** Reuse cached own-profile metadata for 12 hours to avoid redundant getDoc reads on every visit */
export const PROFILE_CACHE_TTL_MS = 12 * 60 * 60 * 1000;
/** Cooldown between manual leaderboard refresh taps */
export const LEADERBOARD_REFRESH_COOLDOWN_MS = 20_000;

export type LeaderboardTimeFilter = 'daily' | 'weekly' | 'monthly';

export interface ChallengeProfileCache {
  uid: string;
  displayName: string;
  avatarColor: string;
  lastSyncedTotal: number;
  lastSyncedDate: string;
  lastSyncedAt?: number;
  loadedAt?: number;
}

export interface CachedLeaderboardEntry {
  uid: string;
  displayName: string;
  avatarColor: string;
  dailyScore: number;
  weeklyScore: number;
  monthlyScore: number;
  totalScore: number;
  streak: number;
  lastActiveDate: string;
}

interface LeaderboardCachePayload {
  fetchedAt: number;
  rows: CachedLeaderboardEntry[];
}

export interface ChallengeUserStats {
  dailyScore: number;
  weeklyScore: number;
  monthlyScore: number;
  totalScore: number;
  streak: number;
  lastActiveDate: string;
}

export function computeChallengeStats(
  allLogs: Record<string, number>,
  todayLog: DailyTasbihLog
): ChallengeUserStats {
  const now = new Date();
  const todayKey = todayLog.dateKey || getLocalDateKey(now);

  const getDayCount = (offsetDays: number) => {
    const target = new Date(now);
    target.setDate(target.getDate() - offsetDays);
    const key = getLocalDateKey(target);
    if (key === todayKey) {
      return Math.max(Number(allLogs[key]) || 0, Number(todayLog.totalCount) || 0);
    }
    return Number(allLogs[key]) || 0;
  };

  const dailyScore = getDayCount(0);

  let weeklyScore = 0;
  for (let i = 0; i < 7; i++) {
    weeklyScore += getDayCount(i);
  }

  let monthlyScore = 0;
  for (let i = 0; i < 30; i++) {
    monthlyScore += getDayCount(i);
  }

  let totalScore = 0;
  let todayCounted = false;
  for (const [dateKey, count] of Object.entries(allLogs)) {
    const numCount = Number(count) || 0;
    if (dateKey === todayKey) {
      totalScore += Math.max(numCount, Number(todayLog.totalCount) || 0);
      todayCounted = true;
    } else {
      totalScore += numCount;
    }
  }
  if (!todayCounted) {
    totalScore += Number(todayLog.totalCount) || 0;
  }

  let streak = 0;
  for (let i = 0; i < 365; i++) {
    const cnt = getDayCount(i);
    if (cnt > 0) {
      streak++;
    } else if (i > 0) {
      break;
    }
  }

  return {
    dailyScore,
    weeklyScore,
    monthlyScore,
    totalScore,
    streak,
    lastActiveDate: todayKey,
  };
}

export function loadChallengeProfileCache(expectedUid?: string): ChallengeProfileCache | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CHALLENGE_PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ChallengeProfileCache>;
    if (!parsed?.uid || (expectedUid && parsed.uid !== expectedUid)) {
      return null;
    }
    return {
      uid: parsed.uid,
      displayName: String(parsed.displayName || ''),
      avatarColor: String(parsed.avatarColor || 'from-emerald-500 to-teal-700'),
      lastSyncedTotal: Number(parsed.lastSyncedTotal) || 0,
      lastSyncedDate: String(parsed.lastSyncedDate || ''),
      lastSyncedAt: typeof parsed.lastSyncedAt === 'number' ? parsed.lastSyncedAt : undefined,
      loadedAt: typeof parsed.loadedAt === 'number' ? parsed.loadedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function saveChallengeProfileCache(cache: ChallengeProfileCache): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CHALLENGE_PROFILE_CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearChallengeProfileCache(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CHALLENGE_PROFILE_CACHE_KEY);
  } catch {
    // Ignore
  }
}

export function loadLeaderboardCache(
  filter: LeaderboardTimeFilter,
  allowStale = false
): { rows: CachedLeaderboardEntry[]; fetchedAt: number; isFresh: boolean } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${CHALLENGE_LEADERBOARD_CACHE_PREFIX}${filter}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LeaderboardCachePayload>;
    if (!parsed || typeof parsed.fetchedAt !== 'number' || !Array.isArray(parsed.rows)) {
      return null;
    }
    const isFresh = Date.now() - parsed.fetchedAt < LEADERBOARD_CACHE_TTL_MS;
    if (!isFresh && !allowStale) {
      return null;
    }
    return {
      rows: parsed.rows as CachedLeaderboardEntry[],
      fetchedAt: parsed.fetchedAt,
      isFresh,
    };
  } catch {
    return null;
  }
}

export function saveLeaderboardCache(
  filter: LeaderboardTimeFilter,
  rows: CachedLeaderboardEntry[]
): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: LeaderboardCachePayload = {
      fetchedAt: Date.now(),
      rows: rows.slice(0, 25),
    };
    localStorage.setItem(`${CHALLENGE_LEADERBOARD_CACHE_PREFIX}${filter}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function patchLeaderboardCacheUser(entry: CachedLeaderboardEntry): void {
  if (typeof window === 'undefined') return;
  const filters: LeaderboardTimeFilter[] = ['daily', 'weekly', 'monthly'];
  for (const filter of filters) {
    const cached = loadLeaderboardCache(filter, true);
    if (!cached) continue;
    const scoreField =
      filter === 'daily'
        ? 'dailyScore'
        : filter === 'weekly'
          ? 'weeklyScore'
          : 'monthlyScore';
    const nextRows = [...cached.rows];
    const idx = nextRows.findIndex((r) => r.uid === entry.uid);
    if (idx >= 0) {
      nextRows[idx] = { ...nextRows[idx], ...entry };
    } else if (nextRows.length < 25 || entry[scoreField] >= (nextRows[nextRows.length - 1]?.[scoreField] ?? 0)) {
      nextRows.push(entry);
    }
    nextRows.sort((a, b) => (b[scoreField] || 0) - (a[scoreField] || 0));
    try {
      const payload: LeaderboardCachePayload = {
        fetchedAt: cached.fetchedAt,
        rows: nextRows.slice(0, 25),
      };
      localStorage.setItem(`${CHALLENGE_LEADERBOARD_CACHE_PREFIX}${filter}`, JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }
}

let backgroundSyncInFlight = false;

/**
 * Keeps the user's shared Firestore Challenge leaderboard record synchronized with strict
 * batching (100 tasbihat) and cooldown (60s) to stretch the free-tier quota across maximum users.
 */
export async function syncChallengeScoresInBackground(
  user: User | null,
  allLogs: Record<string, number>,
  todayLog: DailyTasbihLog,
  options: { force?: boolean; defaultDisplayName?: string } = {}
): Promise<void> {
  if (!user || !user.emailVerified) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  if (backgroundSyncInFlight) return;

  const uid = user.uid;
  const docPath = `challengeParticipants/${uid}`;
  backgroundSyncInFlight = true;

  try {
    let cache = loadChallengeProfileCache(uid);

    if (!cache) {
      let snap;
      try {
        snap = await getDoc(doc(db, 'challengeParticipants', uid));
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, docPath);
      }
      if (!snap || !snap.exists()) {
        return;
      }
      const remote = snap.data();
      cache = {
        uid,
        displayName: String(
          remote.displayName || user.displayName || options.defaultDisplayName || 'مشارك'
        ).slice(0, 60),
        avatarColor: String(remote.avatarColor || 'from-emerald-500 to-teal-700'),
        lastSyncedTotal: Number(remote.totalScore) || 0,
        lastSyncedDate: String(remote.lastActiveDate || ''),
        loadedAt: Date.now(),
      };
      saveChallengeProfileCache(cache);
    }

    const stats = computeChallengeStats(allLogs, todayLog);
    const pendingDelta = Math.max(0, stats.totalScore - cache.lastSyncedTotal);
    const hasPendingNativeFlag = (() => {
      try {
        return localStorage.getItem('hisn_pending_challenge_sync_v1') === '1';
      } catch {
        return false;
      }
    })();

    const msSinceLastSync = cache.lastSyncedAt ? Date.now() - cache.lastSyncedAt : Infinity;
    const isCooldownOver = msSinceLastSync >= CHALLENGE_SYNC_COOLDOWN_MS;

    const shouldSync = options.force
      ? pendingDelta >= CHALLENGE_MIN_FLUSH_DELTA || (hasPendingNativeFlag && pendingDelta > 0)
      : (pendingDelta >= CHALLENGE_SYNC_BATCH_THRESHOLD && isCooldownOver) ||
        (hasPendingNativeFlag && pendingDelta >= CHALLENGE_MIN_FLUSH_DELTA && isCooldownOver);

    if (!shouldSync) return;

    const cleanName = (
      cache.displayName.trim() ||
      user.displayName?.trim() ||
      options.defaultDisplayName ||
      'مشارك'
    ).slice(0, 60);
    const nextTotal = Math.max(cache.lastSyncedTotal, stats.totalScore);
    const now = Date.now();

    try {
      await updateDoc(doc(db, 'challengeParticipants', uid), {
        displayName: cleanName,
        avatarColor: cache.avatarColor,
        dailyScore: stats.dailyScore,
        weeklyScore: stats.weeklyScore,
        monthlyScore: stats.monthlyScore,
        totalScore: nextTotal,
        streak: stats.streak,
        lastActiveDate: stats.lastActiveDate,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    }

    saveChallengeProfileCache({
      ...cache,
      displayName: cleanName,
      lastSyncedTotal: nextTotal,
      lastSyncedDate: stats.lastActiveDate,
      lastSyncedAt: now,
      loadedAt: cache.loadedAt ?? now,
    });

    patchLeaderboardCacheUser({
      uid,
      displayName: cleanName,
      avatarColor: cache.avatarColor,
      dailyScore: stats.dailyScore,
      weeklyScore: stats.weeklyScore,
      monthlyScore: stats.monthlyScore,
      totalScore: nextTotal,
      streak: stats.streak,
      lastActiveDate: stats.lastActiveDate,
    });

    try {
      localStorage.removeItem('hisn_pending_challenge_sync_v1');
    } catch {
      // Ignore
    }
  } finally {
    backgroundSyncInFlight = false;
  }
}
