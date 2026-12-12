import { type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { DailyTasbihLog } from '../types/hisn';
import { getLocalDateKey } from '../utils/sunnahStorage';

export const CHALLENGE_PROFILE_CACHE_KEY = 'hisn_challenge_profile_cache_v1';
export const CHALLENGE_SYNC_BATCH_THRESHOLD = 30;

export interface ChallengeProfileCache {
  uid: string;
  displayName: string;
  avatarColor: string;
  lastSyncedTotal: number;
  lastSyncedDate: string;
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

let backgroundSyncInFlight = false;

/**
 * Keeps the user's shared Firestore Challenge leaderboard record synchronized even when
 * ChallengeView is not currently mounted (e.g. after tapping FloatingTasbihService or
 * FloatingCapsuleService outside/over other apps, or inside Adhkar chapters).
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
        displayName: String(remote.displayName || user.displayName || options.defaultDisplayName || 'مشارك').slice(0, 60),
        avatarColor: String(remote.avatarColor || 'from-emerald-500 to-teal-700'),
        lastSyncedTotal: Number(remote.totalScore) || 0,
        lastSyncedDate: String(remote.lastActiveDate || ''),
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

    const shouldSync = options.force
      ? pendingDelta > 0 || hasPendingNativeFlag
      : pendingDelta >= CHALLENGE_SYNC_BATCH_THRESHOLD || (hasPendingNativeFlag && pendingDelta > 0);

    if (!shouldSync) return;

    const cleanName = (
      cache.displayName.trim() ||
      user.displayName?.trim() ||
      options.defaultDisplayName ||
      'مشارك'
    ).slice(0, 60);
    const nextTotal = Math.max(cache.lastSyncedTotal, stats.totalScore);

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
