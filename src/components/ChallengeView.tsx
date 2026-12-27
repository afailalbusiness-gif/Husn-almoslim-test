import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  Globe,
  Link2,
  LogIn,
  LogOut,
  RefreshCw,
  RotateCcw,
  Save,
  Trophy,
  Users,
  WifiOff,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  GoogleAuthProvider,
  getRedirectResult,
  onAuthStateChanged,
  signInWithCredential,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import type { DailyTasbihLog } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { LetterAvatar, getAvatarBgColor } from './LetterAvatar';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  CHALLENGE_MIN_FLUSH_DELTA,
  CHALLENGE_SYNC_BATCH_THRESHOLD,
  CHALLENGE_SYNC_COOLDOWN_MS,
  LEADERBOARD_REFRESH_COOLDOWN_MS,
  PROFILE_CACHE_TTL_MS,
  clearChallengeProfileCache,
  computeChallengeStats,
  loadChallengeProfileCache,
  loadLeaderboardCache,
  patchLeaderboardCacheUser,
  saveChallengeProfileCache,
  saveLeaderboardCache,
} from '../services/challengeSync';
import {
  hasHisnNativeBridge,
  isAndroidNative,
  openExternalBrowser,
} from '../services/nativeNotifications';
import { useBackCloseHandler } from '../utils/backNavigation';

interface ChallengeProfileDoc {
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

interface LeaderboardParticipant {
  uid: string;
  displayName: string;
  avatarColor: string;
  score: number;
  streak: number;
  isCurrentUser: boolean;
}

interface ChallengeViewProps {
  t: Translations;
  todayLog: DailyTasbihLog;
  allLogs: Record<string, number>;
}

const SHARED_APP_URL =
  'https://ais-pre-bedizslxfc2r3yq22gfwjq-364012425194.europe-west1.run.app';
const DEFAULT_FALLBACK_URL = SHARED_APP_URL;

const ENV_PUBLIC_APP_URL = (import.meta.env?.VITE_PUBLIC_APP_URL as string | undefined)?.trim() || '';
const INVITE_URL_STORAGE_KEY = 'hisn_challenge_invite_base_url_v1';

const SYNC_BATCH_THRESHOLD = CHALLENGE_SYNC_BATCH_THRESHOLD;
const LEADERBOARD_LIMIT = 25;

const AVATAR_GRADIENTS = [
  'from-emerald-500 to-teal-700',
  'from-blue-600 to-indigo-800',
  'from-amber-500 to-orange-700',
  'from-violet-600 to-purple-800',
  'from-rose-500 to-pink-700',
  'from-cyan-600 to-blue-700',
];

function isPublicProductionOrigin(origin: string, hostname: string): boolean {
  const lowerHost = hostname.toLowerCase();
  return (
    (origin.startsWith('https://') || origin.startsWith('http://')) &&
    lowerHost !== 'localhost' &&
    lowerHost !== '127.0.0.1' &&
    lowerHost !== '0.0.0.0' &&
    !lowerHost.endsWith('.local') &&
    !lowerHost.startsWith('capacitor')
  );
}

function getDefaultPublicBaseUrl(): string {
  if (ENV_PUBLIC_APP_URL) {
    try {
      const normalizedEnv = ENV_PUBLIC_APP_URL.includes('://')
        ? ENV_PUBLIC_APP_URL
        : `https://${ENV_PUBLIC_APP_URL}`;
      const parsed = new URL(normalizedEnv);
      if (isPublicProductionOrigin(parsed.origin, parsed.hostname)) {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid env URL
    }
  }

  if (typeof window !== 'undefined') {
    const { origin, hostname } = window.location;
    if (isPublicProductionOrigin(origin, hostname)) {
      return origin;
    }
  }

  return DEFAULT_FALLBACK_URL;
}

function formatAuthErrorMessage(err: unknown): string {
  if (!err) return '';
  const errorObj = err as { code?: string; message?: string };
  const code = errorObj?.code || '';
  const message = errorObj?.message || String(err);

  if (code === 'auth/popup-blocked') {
    return 'حظر المتصفح نافذة تسجيل الدخول المنبثقة (بسبب مانع النوافذ أو دروع Brave). يرجى الضغط على زر "التحويل المباشر" أدناه للمتابعة، أو السماح بالنوافذ المنبثقة.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية. يمكنك المحاولة مرة أخرى.';
  }
  if (code === 'auth/web-storage-unsupported') {
    return 'المتصفح يمنع التخزين أو ملفات تعريف الارتباط للطرف الثالث. اضغط على زر "التحويل المباشر" لإتمام التسجيل.';
  }
  if (code === 'auth/network-request-failed') {
    return 'تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'هذا النطاق يحتاج إلى إذن الدخول في إعدادات التطبيق.';
  }
  return `تعذر إكمال تسجيل الدخول (${code || message})`;
}

function buildSafeChallengeUrl(rawBase: string): string {
  const trimmed = rawBase.trim();
  if (!trimmed) {
    return `${getDefaultPublicBaseUrl()}/?screen=challenge`;
  }
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    parsed.pathname = '/';
    parsed.search = '';
    parsed.searchParams.set('screen', 'challenge');
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return `${getDefaultPublicBaseUrl()}/?screen=challenge`;
  }
}

function loadCustomInviteBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const val = window.localStorage.getItem(INVITE_URL_STORAGE_KEY) || '';
    if (val.includes('ais-dev-')) {
      window.localStorage.removeItem(INVITE_URL_STORAGE_KEY);
      return '';
    }
    return val;
  } catch {
    return '';
  }
}

function resolveChallengeInviteUrl(customBaseUrl?: string): string {
  const stored = customBaseUrl !== undefined ? customBaseUrl : loadCustomInviteBaseUrl();
  if (stored.trim()) {
    return buildSafeChallengeUrl(stored);
  }
  return buildSafeChallengeUrl(getDefaultPublicBaseUrl());
}

export const ChallengeView: React.FC<ChallengeViewProps> = ({ t, todayLog, allLogs }) => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [profileDocExists, setProfileDocExists] = useState<boolean | null>(null);
  const [inputName, setInputName] = useState('');
  const [selectedGradient, setSelectedGradient] = useState(AVATAR_GRADIENTS[0]);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedToast, setProfileSavedToast] = useState(false);

  const [timeFilter, setTimeFilter] = useState<'daily' | 'weekly' | 'monthly'>('weekly');
  const [participants, setParticipants] = useState<ChallengeProfileDoc[]>(() => {
    const cached = loadLeaderboardCache('weekly', true);
    return cached ? cached.rows : [];
  });
  const [loadingLeaderboard, setLoadingLeaderboard] = useState(false);
  const [refreshCooldownUntil, setRefreshCooldownUntil] = useState(0);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const [copiedNotice, setCopiedNotice] = useState(false);

  const [customInviteUrl, setCustomInviteUrl] = useState<string>(loadCustomInviteBaseUrl);
  const [inviteUrlDraft, setInviteUrlDraft] = useState<string>(
    () => loadCustomInviteBaseUrl() || getDefaultPublicBaseUrl()
  );
  const [isEditingInviteUrl, setIsEditingInviteUrl] = useState(false);
  const [inviteUrlSavedNotice, setInviteUrlSavedNotice] = useState(false);
  const [relayDiag, setRelayDiag] = useState<{
    reason?: string;
    httpStatus?: number;
    testedUrl?: string;
    sha1?: string;
  } | null>(null);
  const [inlineUrlDraft, setInlineUrlDraft] = useState<string>(
    () => loadCustomInviteBaseUrl() || getDefaultPublicBaseUrl()
  );
  const [sha1Copied, setSha1Copied] = useState(false);
  const nativeUnavailableRef = useRef(false);

  useBackCloseHandler(isEditingInviteUrl, () => setIsEditingInviteUrl(false));

  // Local batching buffer refs: batch automatic writes every 100 tasbihat with cooldown to maximize free-tier users
  const lastSyncedTotalRef = useRef<number | null>(null);
  const lastSyncedDateRef = useRef<string>('');
  const lastSyncedAtRef = useRef<number>(0);
  const savedNameRef = useRef<string>('');
  const savedColorRef = useRef<string>(AVATAR_GRADIENTS[0]);
  const syncInFlightRef = useRef<boolean>(false);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Compute authentic scores and streak from real local tasbih logs
  const userStats = useMemo(
    () => computeChallengeStats(allLogs, todayLog),
    [allLogs, todayLog]
  );

  // Keep latest state in a ref so unmount / pagehide flush always uses fresh data without extra effects
  const latestSyncContextRef = useRef({
    firebaseUser,
    profileDocExists,
    inputName,
    selectedGradient,
    userStats,
    defaultName: t.challengeYouDefaultName,
  });
  latestSyncContextRef.current = {
    firebaseUser,
    profileDocExists,
    inputName,
    selectedGradient,
    userStats,
    defaultName: t.challengeYouDefaultName,
  };

  const flushBufferedSync = async (force: boolean, bypassMinDelta = false) => {
    const ctx = latestSyncContextRef.current;
    if (!ctx.firebaseUser || ctx.profileDocExists !== true || syncInFlightRef.current) return;
    if (lastSyncedTotalRef.current === null) return;

    const pendingDelta = Math.max(0, ctx.userStats.totalScore - lastSyncedTotalRef.current);
    const msSinceLastSync = lastSyncedAtRef.current ? Date.now() - lastSyncedAtRef.current : Infinity;
    const isCooldownOver = msSinceLastSync >= CHALLENGE_SYNC_COOLDOWN_MS;

    const hasPendingBatch = bypassMinDelta
      ? pendingDelta > 0
      : force
        ? pendingDelta >= CHALLENGE_MIN_FLUSH_DELTA && isCooldownOver
        : pendingDelta >= SYNC_BATCH_THRESHOLD && isCooldownOver;
    if (!hasPendingBatch) return;

    syncInFlightRef.current = true;
    const uid = ctx.firebaseUser.uid;
    const docPath = `challengeParticipants/${uid}`;
    const cleanName = (
      ctx.inputName.trim() ||
      ctx.firebaseUser.displayName ||
      ctx.defaultName
    ).slice(0, 60);
    const now = Date.now();

    try {
      await updateDoc(doc(db, 'challengeParticipants', uid), {
        displayName: cleanName,
        avatarColor: ctx.selectedGradient,
        dailyScore: ctx.userStats.dailyScore,
        weeklyScore: ctx.userStats.weeklyScore,
        monthlyScore: ctx.userStats.monthlyScore,
        totalScore: ctx.userStats.totalScore,
        streak: ctx.userStats.streak,
        lastActiveDate: ctx.userStats.lastActiveDate,
        updatedAt: serverTimestamp(),
      });
      lastSyncedTotalRef.current = ctx.userStats.totalScore;
      lastSyncedDateRef.current = ctx.userStats.lastActiveDate;
      lastSyncedAtRef.current = now;
      savedNameRef.current = cleanName;
      savedColorRef.current = ctx.selectedGradient;
      saveChallengeProfileCache({
        uid,
        displayName: cleanName,
        avatarColor: ctx.selectedGradient,
        lastSyncedTotal: ctx.userStats.totalScore,
        lastSyncedDate: ctx.userStats.lastActiveDate,
        lastSyncedAt: now,
        loadedAt: now,
      });
      patchLeaderboardCacheUser({
        uid,
        displayName: cleanName,
        avatarColor: ctx.selectedGradient,
        dailyScore: ctx.userStats.dailyScore,
        weeklyScore: ctx.userStats.weeklyScore,
        monthlyScore: ctx.userStats.monthlyScore,
        totalScore: ctx.userStats.totalScore,
        streak: ctx.userStats.streak,
        lastActiveDate: ctx.userStats.lastActiveDate,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    } finally {
      syncInFlightRef.current = false;
    }
  };

  // Listen to redirect auth result if user was redirected back
  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then((result) => {
        if (!active) return;
        if (result?.user) {
          setFirebaseUser(result.user);
        }
      })
      .catch((err) => {
        if (!active) return;
        setAuthError(formatAuthErrorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  // Listen for native Android external-browser auth callback (hisnmuslim://auth#idToken=...&accessToken=...)
  useEffect(() => {
    if (!isAndroidNative && !hasHisnNativeBridge()) return;
    let active = true;

    const processCallbackUri = async (rawUri: string) => {
      if (!active || !rawUri || !rawUri.startsWith('hisnmuslim://auth')) return;
      try {
        const hashIdx = rawUri.indexOf('#');
        const queryIdx = rawUri.indexOf('?');
        const rawParams =
          hashIdx >= 0
            ? rawUri.slice(hashIdx + 1)
            : queryIdx >= 0
              ? rawUri.slice(queryIdx + 1)
              : '';
        const params = new URLSearchParams(rawParams);
        const relayErr = params.get('error');
        if (relayErr) {
          const errDomain = params.get('domain');
          setAuthBusy(false);
          if (relayErr === 'unauthorized_domain' && errDomain) {
            setAuthError(
              `تم فتح رابط النشر بنجاح، لكن نطاق (${errDomain}) غير مضاف بعد في قائمة النطاقات المصرح بها (Authorized domains) داخل إعدادات Firebase Authentication.`
            );
          } else {
            setAuthError('تعذر إتمام تسجيل الدخول من المتصفح الخارجي. يرجى المحاولة مرة أخرى.');
          }
          return;
        }
        const idToken = params.get('idToken') || null;
        const accessToken = params.get('accessToken') || null;
        if (!idToken && !accessToken) return;
        setAuthBusy(true);
        setAuthError(null);
        setRelayDiag(null);
        const credential = GoogleAuthProvider.credential(idToken, accessToken);
        await signInWithCredential(auth, credential);
      } catch (err) {
        if (active) {
          setAuthError(formatAuthErrorMessage(err));
        }
      } finally {
        if (active) setAuthBusy(false);
      }
    };

    const bridge = (window as any).HisnNative;
    if (typeof bridge?.consumePendingNativeAuth === 'function') {
      try {
        const pending = String(bridge.consumePendingNativeAuth() || '');
        if (pending) {
          void processCallbackUri(pending);
        }
      } catch {
        // Ignore bridge read failure
      }
    }

    const onCallback = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (typeof detail === 'string' && detail) {
        void processCallbackUri(detail);
      }
    };

    const onStatus = (e: Event) => {
      if (!active) return;
      const detail = (e as CustomEvent<{
        ok?: boolean;
        reason?: string;
        httpStatus?: number;
        testedUrl?: string;
        sha1?: string;
        statusCode?: number;
      }>).detail;
      if (!detail) return;

      if (detail.ok === true) {
        setAuthBusy(false);
        setRelayDiag(null);
        return;
      }

      if (detail.reason === 'cancelled') {
        setAuthBusy(false);
        setAuthError('تم إلغاء تسجيل الدخول بحساب Google.');
        return;
      }

      if (detail.reason === 'native_not_configured') {
        nativeUnavailableRef.current = true;
        const fallbackBase = resolvePublicAuthBaseUrl();
        if (typeof bridge?.launchNativeGoogleAuth === 'function') {
          bridge.launchNativeGoogleAuth(fallbackBase);
          return;
        }
      }

      setAuthBusy(false);
      const resolvedSha1 =
        detail.sha1 ||
        (typeof bridge?.getAppSha1 === 'function' ? String(bridge.getAppSha1() || '') : '');
      const testedUrl = detail.testedUrl || resolvePublicAuthBaseUrl();
      setRelayDiag({
        reason: detail.reason,
        httpStatus: detail.httpStatus,
        testedUrl,
        sha1: resolvedSha1 || undefined,
      });
      setInlineUrlDraft(testedUrl);

      if (detail.reason === 'not_published') {
        const codeLabel = detail.httpStatus ? `HTTP ${detail.httpStatus}` : '404';
        setAuthError(
          `الرابط المختبر (${testedUrl}) أرجع ${codeLabel}. إذا كان لديك رابط نشر فعلي (مثل رابط Cloud Run)، ألصقه أدناه واضغط فحص وحفظ للمتابعة فوراً.`
        );
      } else if (detail.reason === 'cookie_gate') {
        setAuthError(
          `الرابط (${testedUrl}) محمي ببوابة تحقق من حساب Google. يمكنك فتحه مباشرة في المتصفح أو لصق رابط النشر العام أدناه.`
        );
      } else if (detail.reason === 'network') {
        setAuthError('تعذر الاتصال بالخادم. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.');
      } else {
        setAuthError('تعذر فتح المتصفح الخارجي لإتمام تسجيل الدخول بحساب Google.');
      }
    };

    window.addEventListener('hisn-native-auth-callback', onCallback);
    window.addEventListener('hisn-native-auth-status', onStatus);
    return () => {
      active = false;
      window.removeEventListener('hisn-native-auth-callback', onCallback);
      window.removeEventListener('hisn-native-auth-status', onStatus);
    };
  }, []);

  // Listen to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfileDocExists(null);
        lastSyncedTotalRef.current = null;
        lastSyncedDateRef.current = '';
        clearChallengeProfileCache();
      }
    });
    return unsubscribe;
  }, []);

  // Load participant profile using 12h localStorage cache first to avoid redundant getDoc reads
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let cancelled = false;
    const uid = firebaseUser.uid;
    const docPath = `challengeParticipants/${uid}`;

    const applyProfileState = (
      displayName: string,
      avatarColor: string,
      totalScore: number,
      lastActiveDate: string,
      lastSyncedAt?: number
    ) => {
      setInputName(displayName);
      setSelectedGradient(avatarColor);
      savedNameRef.current = displayName;
      savedColorRef.current = avatarColor;
      setProfileDocExists(true);
      lastSyncedTotalRef.current = totalScore;
      lastSyncedDateRef.current = lastActiveDate;
      lastSyncedAtRef.current = lastSyncedAt ?? 0;
    };

    const loadInitialProfile = async () => {
      const cached = loadChallengeProfileCache(uid);
      if (cached && cached.loadedAt && Date.now() - cached.loadedAt < PROFILE_CACHE_TTL_MS) {
        applyProfileState(
          cached.displayName || firebaseUser.displayName || latestSyncContextRef.current.defaultName,
          cached.avatarColor || getAvatarBgColor(cached.displayName),
          cached.lastSyncedTotal,
          cached.lastSyncedDate,
          cached.lastSyncedAt
        );
        const currentStats = latestSyncContextRef.current.userStats;
        if (currentStats.totalScore - cached.lastSyncedTotal >= SYNC_BATCH_THRESHOLD) {
          await flushBufferedSync(false);
        }
        return;
      }

      try {
        const ref = doc(db, 'challengeParticipants', uid);
        const snap = await getDoc(ref);
        if (cancelled) return;
        const now = Date.now();

        if (snap.exists()) {
          const data = snap.data() as ChallengeProfileDoc;
          const resolvedName = (
            data.displayName ||
            firebaseUser.displayName ||
            latestSyncContextRef.current.defaultName
          ).slice(0, 60);
          const resolvedColor = data.avatarColor || getAvatarBgColor(resolvedName);
          applyProfileState(
            resolvedName,
            resolvedColor,
            data.totalScore ?? 0,
            data.lastActiveDate ?? '',
            cached?.lastSyncedAt
          );
          saveChallengeProfileCache({
            uid,
            displayName: resolvedName,
            avatarColor: resolvedColor,
            lastSyncedTotal: data.totalScore ?? 0,
            lastSyncedDate: data.lastActiveDate ?? '',
            lastSyncedAt: cached?.lastSyncedAt,
            loadedAt: now,
          });

          let hasNativePendingSync = false;
          try {
            hasNativePendingSync = localStorage.getItem('hisn_pending_challenge_sync_v1') === '1';
          } catch {
            // Ignore storage access failure
          }
          const currentStats = latestSyncContextRef.current.userStats;
          if (
            (hasNativePendingSync && currentStats.totalScore - (data.totalScore ?? 0) >= CHALLENGE_MIN_FLUSH_DELTA) ||
            currentStats.totalScore - (data.totalScore ?? 0) >= SYNC_BATCH_THRESHOLD
          ) {
            try {
              localStorage.removeItem('hisn_pending_challenge_sync_v1');
            } catch {
              // Ignore
            }
            await flushBufferedSync(hasNativePendingSync);
          }
        } else {
          const currentStats = latestSyncContextRef.current.userStats;
          const defaultName = (
            firebaseUser.displayName?.trim() || latestSyncContextRef.current.defaultName
          ).slice(0, 60);
          const defaultColor = getAvatarBgColor(defaultName);

          await setDoc(ref, {
            uid,
            displayName: defaultName,
            avatarColor: defaultColor,
            dailyScore: currentStats.dailyScore,
            weeklyScore: currentStats.weeklyScore,
            monthlyScore: currentStats.monthlyScore,
            totalScore: currentStats.totalScore,
            streak: currentStats.streak,
            lastActiveDate: currentStats.lastActiveDate,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          if (cancelled) return;
          applyProfileState(
            defaultName,
            defaultColor,
            currentStats.totalScore,
            currentStats.lastActiveDate,
            now
          );
          saveChallengeProfileCache({
            uid,
            displayName: defaultName,
            avatarColor: defaultColor,
            lastSyncedTotal: currentStats.totalScore,
            lastSyncedDate: currentStats.lastActiveDate,
            lastSyncedAt: now,
            loadedAt: now,
          });
          patchLeaderboardCacheUser({
            uid,
            displayName: defaultName,
            avatarColor: defaultColor,
            dailyScore: currentStats.dailyScore,
            weeklyScore: currentStats.weeklyScore,
            monthlyScore: currentStats.monthlyScore,
            totalScore: currentStats.totalScore,
            streak: currentStats.streak,
            lastActiveDate: currentStats.lastActiveDate,
          });
        }
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.WRITE, docPath);
        }
      }
    };

    void loadInitialProfile();
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser]);

  // Batch trigger: send update to Firestore every 100 tasbihat (with 60s cooldown)
  useEffect(() => {
    if (!authReady || !firebaseUser || profileDocExists !== true) return;
    if (lastSyncedTotalRef.current === null) return;
    let hasNativePendingSync = false;
    try {
      hasNativePendingSync = localStorage.getItem('hisn_pending_challenge_sync_v1') === '1';
    } catch {
      // Ignore
    }
    const pendingDelta = userStats.totalScore - lastSyncedTotalRef.current;
    if (hasNativePendingSync && pendingDelta >= CHALLENGE_MIN_FLUSH_DELTA) {
      try {
        localStorage.removeItem('hisn_pending_challenge_sync_v1');
      } catch {
        // Ignore
      }
      void flushBufferedSync(true);
    } else if (pendingDelta >= SYNC_BATCH_THRESHOLD) {
      void flushBufferedSync(false);
    }
  }, [authReady, firebaseUser, profileDocExists, userStats.totalScore]);

  // Flush remaining buffered tasbihat only when >= 15 taps accumulated and cooldown elapsed
  useEffect(() => {
    const handlePageHide = () => {
      void flushBufferedSync(true);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushBufferedSync(true);
      }
    };

    const handleNativeTasbihSynced = () => {
      try {
        localStorage.removeItem('hisn_pending_challenge_sync_v1');
      } catch {
        // Ignore
      }
      window.setTimeout(() => {
        void flushBufferedSync(true);
      }, 250);
    };

    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('beforeunload', handlePageHide);
    window.addEventListener('hisn-tasbih-synced', handleNativeTasbihSynced);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('beforeunload', handlePageHide);
      window.removeEventListener('hisn-tasbih-synced', handleNativeTasbihSynced);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void flushBufferedSync(true);
    };
  }, []);

  // Quota-efficient one-time getDocs leaderboard fetch with 3-minute localStorage cache (Top 25)
  useEffect(() => {
    if (!authReady) return;
    let cancelled = false;

    const cached = loadLeaderboardCache(timeFilter, true);
    if (cached) {
      setParticipants(cached.rows);
      if (cached.isFresh && refreshNonce === 0) {
        setLoadingLeaderboard(false);
        return;
      }
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setLoadingLeaderboard(false);
      return;
    }

    const fetchLeaderboard = async () => {
      setLoadingLeaderboard(true);
      const scoreField =
        timeFilter === 'daily'
          ? 'dailyScore'
          : timeFilter === 'weekly'
            ? 'weeklyScore'
            : 'monthlyScore';

      const collectionPath = 'challengeParticipants';
      try {
        const q = query(
          collection(db, collectionPath),
          orderBy(scoreField, 'desc'),
          limit(LEADERBOARD_LIMIT)
        );
        const snapshot = await getDocs(q);
        if (cancelled) return;
        const rows: ChallengeProfileDoc[] = snapshot.docs.map(
          (docSnap) => docSnap.data() as ChallengeProfileDoc
        );
        setParticipants(rows);
        saveLeaderboardCache(timeFilter, rows);
      } catch (err) {
        if (!cancelled) {
          handleFirestoreError(err, OperationType.LIST, collectionPath);
        }
      } finally {
        if (!cancelled) {
          setLoadingLeaderboard(false);
        }
      }
    };

    void fetchLeaderboard();
    return () => {
      cancelled = true;
    };
  }, [authReady, timeFilter, refreshNonce]);

  useEffect(() => {
    if (!refreshCooldownUntil) return;
    const remaining = refreshCooldownUntil - Date.now();
    if (remaining <= 0) {
      setRefreshCooldownUntil(0);
      return;
    }
    const timer = window.setTimeout(() => setRefreshCooldownUntil(0), remaining + 20);
    return () => window.clearTimeout(timer);
  }, [refreshCooldownUntil]);

  const handleManualRefresh = () => {
    const now = Date.now();
    if (loadingLeaderboard || now < refreshCooldownUntil) return;
    setRefreshCooldownUntil(now + LEADERBOARD_REFRESH_COOLDOWN_MS);
    setRefreshNonce((n) => n + 1);
  };

  const resolvePublicAuthBaseUrl = (): string => {
    const raw = (customInviteUrl || getDefaultPublicBaseUrl()).trim();
    try {
      const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
      if (!parsed.hostname.includes('ais-dev-')) {
        return parsed.origin;
      }
    } catch {
      // Fallback below
    }
    return SHARED_APP_URL;
  };

  const handleGoogleLogin = async (useRedirect = false) => {
    setAuthError(null);
    setRelayDiag(null);
    if (isAndroidNative || hasHisnNativeBridge()) {
      const bridge = (window as any).HisnNative;
      const webClientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId || '';
      if (
        !nativeUnavailableRef.current &&
        typeof bridge?.signInWithNativeGoogle === 'function' &&
        webClientId
      ) {
        setAuthBusy(true);
        bridge.signInWithNativeGoogle(webClientId);
        return;
      }
      const authBase = resolvePublicAuthBaseUrl();
      if (typeof bridge?.launchNativeGoogleAuth === 'function') {
        setAuthBusy(true);
        bridge.launchNativeGoogleAuth(authBase);
        return;
      }
      setAuthError(
        'هذا الإصدار من التطبيق يستخدم النطاق المحلي غير المصرح به في إعدادات Firebase. يرجى نشر التطبيق وإعادة بناء نسخة الـ APK المحدثة.'
      );
      return;
    }

    setAuthBusy(true);
    try {
      if (useRedirect) {
        await signInWithRedirect(auth, googleProvider);
        return;
      }
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code;
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/web-storage-unsupported' ||
        code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(formatAuthErrorMessage(redirectErr));
        }
      } else {
        setAuthError(formatAuthErrorMessage(err));
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await flushBufferedSync(true, true);
    try {
      await signOut(auth);
    } catch {
      // Ignore sign-out errors
    }
  };

  const handleSaveProfileChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const trimmed = inputName.trim().slice(0, 60);
    if (!trimmed) return;

    // Skip no-op writes if nothing changed to preserve free-tier write quota
    const nothingChanged =
      trimmed === savedNameRef.current &&
      selectedGradient === savedColorRef.current &&
      lastSyncedTotalRef.current === userStats.totalScore;
    if (nothingChanged) {
      setProfileSavedToast(true);
      window.setTimeout(() => setProfileSavedToast(false), 1800);
      return;
    }

    setSavingProfile(true);
    const uid = firebaseUser.uid;
    const docPath = `challengeParticipants/${uid}`;
    const now = Date.now();
    try {
      await updateDoc(doc(db, 'challengeParticipants', uid), {
        displayName: trimmed,
        avatarColor: selectedGradient,
        dailyScore: userStats.dailyScore,
        weeklyScore: userStats.weeklyScore,
        monthlyScore: userStats.monthlyScore,
        totalScore: userStats.totalScore,
        streak: userStats.streak,
        lastActiveDate: userStats.lastActiveDate,
        updatedAt: serverTimestamp(),
      });
      lastSyncedTotalRef.current = userStats.totalScore;
      lastSyncedDateRef.current = userStats.lastActiveDate;
      lastSyncedAtRef.current = now;
      savedNameRef.current = trimmed;
      savedColorRef.current = selectedGradient;
      saveChallengeProfileCache({
        uid,
        displayName: trimmed,
        avatarColor: selectedGradient,
        lastSyncedTotal: userStats.totalScore,
        lastSyncedDate: userStats.lastActiveDate,
        lastSyncedAt: now,
        loadedAt: now,
      });
      patchLeaderboardCacheUser({
        uid,
        displayName: trimmed,
        avatarColor: selectedGradient,
        dailyScore: userStats.dailyScore,
        weeklyScore: userStats.weeklyScore,
        monthlyScore: userStats.monthlyScore,
        totalScore: userStats.totalScore,
        streak: userStats.streak,
        lastActiveDate: userStats.lastActiveDate,
      });
      setProfileSavedToast(true);
      window.setTimeout(() => setProfileSavedToast(false), 1800);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, docPath);
    } finally {
      setSavingProfile(false);
    }
  };

  const copyTextWithFallback = async (text: string): Promise<boolean> => {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to legacy copy fallback
      }
    }
    if (typeof document !== 'undefined') {
      try {
        const el = document.createElement('textarea');
        el.value = text;
        el.setAttribute('readonly', '');
        el.style.position = 'fixed';
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        document.body.appendChild(el);
        el.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(el);
        return ok;
      } catch {
        return false;
      }
    }
    return false;
  };

  const handleSaveCustomInviteUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = inviteUrlDraft.trim();
    try {
      if (typeof window !== 'undefined') {
        if (cleaned) {
          window.localStorage.setItem(INVITE_URL_STORAGE_KEY, cleaned);
        } else {
          window.localStorage.removeItem(INVITE_URL_STORAGE_KEY);
        }
      }
    } catch {
      // Ignore storage errors
    }
    setCustomInviteUrl(cleaned);
    setInviteUrlSavedNotice(true);
    window.setTimeout(() => {
      setInviteUrlSavedNotice(false);
      setIsEditingInviteUrl(false);
    }, 900);
  };

  const handleResetCustomInviteUrl = () => {
    const def = getDefaultPublicBaseUrl();
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(INVITE_URL_STORAGE_KEY);
      }
    } catch {
      // Ignore storage errors
    }
    setCustomInviteUrl('');
    setInviteUrlDraft(def);
    setInviteUrlSavedNotice(true);
    window.setTimeout(() => setInviteUrlSavedNotice(false), 1200);
  };

  const handleInviteFriends = async () => {
    const inviteUrl = resolveChallengeInviteUrl(customInviteUrl);
    const shareText = `${t.challengeInviteMessage}\n${inviteUrl}`;

    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `${t.challengeTitle} - ${t.appName}`,
          text: `${t.challengeInviteMessage}\n${inviteUrl}`,
          url: inviteUrl,
        });
        return;
      } catch {
        // User dismissed native share or unsupported; fall back to clipboard copy
      }
    }

    const copied = await copyTextWithFallback(shareText);
    if (copied) {
      setCopiedNotice(true);
      window.setTimeout(() => setCopiedNotice(false), 2200);
    }
  };

  const activeUserScore =
    timeFilter === 'daily'
      ? userStats.dailyScore
      : timeFilter === 'weekly'
        ? userStats.weeklyScore
        : userStats.monthlyScore;

  // Merge locally buffered tasbihat (+1..29) optimistically onto the current user's leaderboard row until batch flush
  const leaderboard: LeaderboardParticipant[] = useMemo(() => {
    const mapped = participants.map((p) => {
      const remoteScore =
        timeFilter === 'daily'
          ? p.dailyScore
          : timeFilter === 'weekly'
            ? p.weeklyScore
            : p.monthlyScore;
      const isCurrentUser = firebaseUser?.uid === p.uid;
      return {
        uid: p.uid,
        displayName: isCurrentUser ? inputName.trim() || p.displayName : p.displayName,
        avatarColor: isCurrentUser ? selectedGradient || p.avatarColor : p.avatarColor || getAvatarBgColor(p.displayName),
        score: isCurrentUser ? Math.max(remoteScore, activeUserScore) : remoteScore,
        streak: isCurrentUser ? Math.max(p.streak || 0, userStats.streak) : p.streak || 0,
        isCurrentUser,
      };
    });

    mapped.sort((a, b) => b.score - a.score);
    return mapped;
  }, [participants, timeFilter, firebaseUser?.uid, inputName, selectedGradient, activeUserScore, userStats.streak]);

  const currentUserRank = useMemo(() => {
    if (!firebaseUser) return null;
    const idx = leaderboard.findIndex((p) => p.uid === firebaseUser.uid);
    return idx >= 0 ? idx + 1 : null;
  }, [leaderboard, firebaseUser]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Offline Status Banner */}
      {!isOnline && (
        <div
          className="glass-panel rounded-2xl p-4 flex items-center gap-3 border"
          style={{
            backgroundColor: 'var(--warning-bg)',
            borderColor: 'var(--warning-border)',
            color: 'var(--warning-text)',
          }}
        >
          <WifiOff className="w-5 h-5 shrink-0" />
          <div className="text-xs sm:text-sm leading-relaxed">
            <strong>{t.challengeOfflineTitle}</strong> {t.challengeOfflineDesc}
          </div>
        </div>
      )}

      {/* Header Banner */}
      <section className="glass-panel rounded-3xl p-5 sm:p-8 space-y-4 overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-3.5 sm:gap-4 min-w-0 flex-1">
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
            <div className="space-y-1 min-w-0 flex-1">
              <h1 className="heading-fluid font-bold break-words" style={{ color: 'var(--text-primary)' }}>
                {t.challengeTitle}
              </h1>
              <p className="text-sm leading-relaxed max-w-xl break-words" style={{ color: 'var(--text-secondary)' }}>
                {t.challengeSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 w-full md:w-auto min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={handleInviteFriends}
                className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer border transition-transform active:scale-[0.98] min-w-0"
                style={{
                  backgroundColor: copiedNotice ? 'var(--accent)' : 'rgba(var(--accent-gold-rgb), 0.14)',
                  borderColor: copiedNotice ? 'var(--accent)' : 'rgba(var(--accent-gold-rgb), 0.42)',
                  color: copiedNotice ? 'var(--accent-contrast)' : 'var(--accent-gold)',
                  boxShadow: copiedNotice
                    ? '0 0 18px rgba(var(--accent-rgb), 0.45)'
                    : '0 0 14px -4px rgba(var(--accent-gold-rgb), 0.3)',
                }}
              >
                {copiedNotice ? <Check className="w-4 h-4 shrink-0" /> : <Users className="w-4 h-4 shrink-0" />}
                <span className="whitespace-normal break-words leading-snug">{copiedNotice ? t.challengeInviteCopied : t.challengeInviteBtn}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setInviteUrlDraft(customInviteUrl || getDefaultPublicBaseUrl());
                  setIsEditingInviteUrl((prev) => !prev);
                }}
                className="min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                style={{
                  backgroundColor: isEditingInviteUrl ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                  borderColor: isEditingInviteUrl ? 'var(--accent)' : 'var(--border-subtle)',
                  color: isEditingInviteUrl ? 'var(--accent)' : 'var(--text-secondary)',
                }}
                title={t.challengeInviteEditUrlLabel}
                aria-label={t.challengeInviteEditUrlLabel}
              >
                <Link2 className="w-4 h-4" />
              </button>
            </div>

            {firebaseUser && (
              <div className="glass-card rounded-2xl p-3 w-full sm:w-auto max-w-full min-w-0 flex flex-wrap items-center justify-between gap-2.5 overflow-hidden">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <LetterAvatar
                    name={inputName || firebaseUser.displayName || t.challengeYouDefaultName}
                    bgColor={selectedGradient}
                    size="w-11 h-11 text-lg"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div
                      className="text-sm font-bold flex flex-wrap items-center gap-1.5 min-w-0"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <span className="break-words [overflow-wrap:anywhere] min-w-0 max-w-full">
                        {inputName || firebaseUser.displayName || t.challengeYouDefaultName}
                      </span>
                      <span
                        className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 whitespace-nowrap"
                        style={{
                          backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                          color: 'var(--accent)',
                        }}
                      >
                        <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
                        <span>{t.challengeSyncingBadge}</span>
                      </span>
                    </div>
                    <div
                      className="text-[11px] tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5 break-words min-w-0"
                      style={{ color: 'var(--accent)' }}
                    >
                      <span className="break-words">
                        {t.challengeYourScoreLabel} {activeUserScore} {t.challengeTasbihUnit}
                      </span>
                      {currentUserRank && (
                        <span className="shrink-0" style={{ color: 'var(--accent-gold)' }}>
                          · {t.challengeYourRankLabel} #{currentUserRank}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 self-start sm:self-center"
                  style={{ color: 'var(--text-muted)' }}
                  title={t.challengeLogoutTitle}
                  aria-label={t.challengeLogoutTitle}
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {isEditingInviteUrl && (
          <form
            onSubmit={handleSaveCustomInviteUrl}
            className="glass-card rounded-2xl p-3.5 sm:p-4 border space-y-2.5"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                {t.challengeInviteEditUrlLabel}
              </label>
              <button
                type="button"
                onClick={handleResetCustomInviteUrl}
                className="inline-flex items-center gap-1 text-[11px] font-medium cursor-pointer"
                style={{ color: 'var(--accent-gold)' }}
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.challengeInviteResetBtn}</span>
              </button>
            </div>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="url"
                dir="ltr"
                value={inviteUrlDraft}
                onChange={(e) => setInviteUrlDraft(e.target.value)}
                placeholder={t.challengeInviteUrlPlaceholder}
                className="flex-1 h-10 px-3 rounded-xl border text-xs sm:text-sm min-w-0"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
              <button
                type="submit"
                className="h-10 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                style={{
                  backgroundColor: inviteUrlSavedNotice ? 'var(--accent-gold)' : 'var(--accent)',
                  color: 'var(--accent-contrast)',
                }}
              >
                {inviteUrlSavedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                <span>{inviteUrlSavedNotice ? t.challengeInviteUrlSaved : t.challengeInviteSaveBtn}</span>
              </button>
            </div>
            <div className="text-[11px] break-all leading-snug opacity-80" dir="ltr" style={{ color: 'var(--text-secondary)' }}>
              {buildSafeChallengeUrl(inviteUrlDraft)}
            </div>
          </form>
        )}
      </section>

      {/* Sign-in / Profile Customization Card */}
      {!firebaseUser ? (
        <section className="glass-strong rounded-3xl p-6 sm:p-8 max-w-xl mx-auto space-y-5 text-center">
          <div className="space-y-2">
            <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              {t.challengeJoinTitle}
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t.challengeJoinPrivacy}
            </p>
          </div>

          {authError && (
            <div
              className="text-xs px-3.5 py-2.5 rounded-xl border text-right leading-relaxed flex items-start gap-2"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger-border)',
                color: 'var(--danger-text)',
              }}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="flex-1 break-words">{authError}</div>
            </div>
          )}

          {(isAndroidNative || hasHisnNativeBridge()) && relayDiag && (
            <div
              className="glass-card rounded-2xl p-3.5 border text-right space-y-3"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  رابط النشر الفعلي على الويب (Cloud Run / Share URL)
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="url"
                    dir="ltr"
                    value={inlineUrlDraft}
                    onChange={(e) => setInlineUrlDraft(e.target.value)}
                    placeholder="https://your-app.run.app"
                    className="flex-1 h-10 px-3 rounded-xl border text-xs min-w-0"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      const raw = inlineUrlDraft.trim();
                      if (!raw) return;
                      let normalized = raw;
                      try {
                        const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
                        normalized = new URL(withProto).origin;
                      } catch {
                        setAuthError('يرجى إدخال رابط صحيح يبدأ بـ https://');
                        return;
                      }
                      try {
                        window.localStorage.setItem(INVITE_URL_STORAGE_KEY, normalized);
                      } catch {
                        // Ignore storage errors
                      }
                      setCustomInviteUrl(normalized);
                      setInviteUrlDraft(normalized);
                      setInlineUrlDraft(normalized);
                      setAuthError(null);
                      const bridge = (window as any).HisnNative;
                      if (typeof bridge?.launchNativeGoogleAuth === 'function') {
                        setAuthBusy(true);
                        bridge.launchNativeGoogleAuth(normalized);
                      }
                    }}
                    className="h-10 px-3.5 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>فحص وحفظ الرابط</span>
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={authBusy}
                onClick={() => {
                  const target = (inlineUrlDraft || resolvePublicAuthBaseUrl()).trim();
                  let normalized = target;
                  try {
                    const withProto = /^https?:\/\//i.test(target) ? target : `https://${target}`;
                    normalized = new URL(withProto).origin;
                  } catch {
                    normalized = resolvePublicAuthBaseUrl();
                  }
                  const bridge = (window as any).HisnNative;
                  if (typeof bridge?.launchNativeGoogleAuthDirect === 'function') {
                    setAuthBusy(true);
                    bridge.launchNativeGoogleAuthDirect(normalized);
                  } else {
                    openExternalBrowser(`${normalized}/?native_auth=1`);
                  }
                }}
                className="w-full min-h-[38px] px-3 py-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>فتح الرابط مباشرة في المتصفح (تجاوز فحص 404/البوابة)</span>
              </button>

              {relayDiag.sha1 && (
                <div
                  className="rounded-xl p-2.5 border space-y-1.5"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    لتفعيل الدخول الأصلي مباشرة دون روابط ويب: أضف بصمة التطبيق <span dir="ltr" className="font-mono">SHA-1</span> في إعدادات تطبيق أندرويد داخل Firebase:
                  </div>
                  <div className="flex items-center gap-2">
                    <code
                      dir="ltr"
                      className="flex-1 text-[10px] px-2 py-1.5 rounded-lg border truncate select-all"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)',
                      }}
                    >
                      {relayDiag.sha1}
                    </code>
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await copyTextWithFallback(relayDiag.sha1 || '');
                        if (ok) {
                          setSha1Copied(true);
                          window.setTimeout(() => setSha1Copied(false), 1800);
                        }
                      }}
                      className="h-8 px-2.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 shrink-0 cursor-pointer"
                      style={{
                        backgroundColor: sha1Copied ? 'rgba(var(--accent-rgb), 0.16)' : 'var(--bg-surface)',
                        borderColor: sha1Copied ? 'var(--accent)' : 'var(--border-subtle)',
                        color: sha1Copied ? 'var(--accent)' : 'var(--text-primary)',
                      }}
                    >
                      {sha1Copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{sha1Copied ? 'تم النسخ' : 'نسخ'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={authBusy || !authReady}
              onClick={() => handleGoogleLogin(false)}
              className="w-full min-h-[48px] px-4 py-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2.5 cursor-pointer transition-transform active:scale-[0.98] disabled:opacity-60"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
                boxShadow: '0 8px 24px -6px rgba(var(--accent-rgb), 0.5)',
              }}
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span>{t.challengeGoogleLoginBtn}</span>
            </button>

            {!(isAndroidNative || hasHisnNativeBridge()) && (
              <button
                type="button"
                disabled={authBusy || !authReady}
                onClick={() => handleGoogleLogin(true)}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer border transition-colors opacity-90 hover:opacity-100"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>المتابعة عبر التحويل المباشر (Direct Redirect)</span>
              </button>
            )}

            {(isAndroidNative || hasHisnNativeBridge()) && (
              <button
                type="button"
                onClick={() => {
                  const targetUrl = buildSafeChallengeUrl(resolvePublicAuthBaseUrl());
                  openExternalBrowser(targetUrl);
                }}
                className="w-full min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer border transition-colors"
                style={{
                  backgroundColor: 'rgba(var(--accent-gold-rgb), 0.08)',
                  borderColor: 'rgba(var(--accent-gold-rgb), 0.3)',
                  color: 'var(--accent-gold)',
                }}
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>فتح صفحة التحدي في متصفح خارجي (Chrome / Brave)</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="glass-card rounded-3xl p-5 sm:p-6">
          <form onSubmit={handleSaveProfileChanges} className="flex flex-col md:flex-row md:items-end gap-4">
            <div className="flex-1 space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                {t.challengeNameLabel}
              </label>
              <input
                type="text"
                maxLength={60}
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                placeholder={t.challengeNamePlaceholder}
                className="w-full h-11 px-3.5 rounded-xl border text-sm"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                {t.challengeAvatarColorLabel}
              </label>
              <div className="flex flex-wrap items-center gap-2 min-h-11">
                {AVATAR_GRADIENTS.map((grad) => (
                  <button
                    key={grad}
                    type="button"
                    onClick={() => setSelectedGradient(grad)}
                    className={`w-8 h-8 rounded-full bg-gradient-to-br ${grad} transition-transform cursor-pointer shrink-0 ${
                      selectedGradient === grad
                        ? 'ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg-canvas)] scale-110'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="h-11 px-4 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-transform active:scale-[0.98]"
              style={{
                backgroundColor: profileSavedToast ? 'var(--accent-gold)' : 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              {profileSavedToast ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              <span>{profileSavedToast ? t.challengeSavedToast : t.challengeSaveProfileBtn}</span>
            </button>
          </form>
        </section>
      )}

      {/* Real Firestore Leaderboard Section */}
      <section className="glass-panel rounded-3xl p-6 sm:p-7 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
              {t.challengeLeaderboardTitle}
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              {t.challengeLeaderboardSub}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Sliding Glow Timeframe Tabs */}
            <div
              className="relative inline-flex rounded-xl p-1 border text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}
            >
              {(['daily', 'weekly', 'monthly'] as const).map((mode) => {
                const active = timeFilter === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      setRefreshNonce(0);
                      setTimeFilter(mode);
                    }}
                    className="relative min-h-[44px] px-3.5 py-1.5 rounded-lg transition-colors cursor-pointer"
                    style={{
                      color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="challengeTimeFilterGlow"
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
                      {mode === 'daily'
                        ? t.challengeFilterDaily
                        : mode === 'weekly'
                          ? t.challengeFilterWeekly
                          : t.challengeFilterMonthly}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={loadingLeaderboard || Date.now() < refreshCooldownUntil}
              className="min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-all disabled:opacity-45"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
              aria-label="تحديث الترتيب"
              title="تحديث الترتيب"
            >
              <RefreshCw className={`w-4 h-4 ${loadingLeaderboard ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {!firebaseUser && (
          <div
            className="glass-card rounded-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-3 border"
            style={{
              borderColor: 'rgba(var(--accent-gold-rgb), 0.3)',
              backgroundColor: 'rgba(var(--accent-gold-rgb), 0.06)',
            }}
          >
            <div className="flex items-center gap-3 text-center sm:text-right">
              <Users className="w-5 h-5 shrink-0" style={{ color: 'var(--accent-gold)' }} />
              <div className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t.challengeSignInToViewNote}
              </div>
            </div>
            <button
              type="button"
              disabled={authBusy || !authReady}
              onClick={() => handleGoogleLogin(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer flex items-center gap-2 transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
              }}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t.challengeGoogleLoginBtn}</span>
            </button>
          </div>
        )}

        {loadingLeaderboard ? (
          <div className="space-y-2.5 py-2">
            {[0, 1, 2].map((skeletonIdx) => (
              <div
                key={skeletonIdx}
                className="h-16 rounded-2xl animate-pulse border"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
            ))}
          </div>
        ) : leaderboard.length === 0 ? (
          <div className="glass-card rounded-2xl p-8 text-center space-y-4">
            <Users className="w-8 h-8 mx-auto opacity-75" style={{ color: 'var(--accent-gold)' }} />
            <p className="text-xs sm:text-sm leading-relaxed max-w-md mx-auto" style={{ color: 'var(--text-secondary)' }}>
              {t.challengeEmptyLeaderboard}
            </p>
          </div>
        ) : (
          <>
            {/* Top 3 Podium Cards (rendered only for real registered participants) */}
            <div className="grid grid-cols-1 min-[350px]:grid-cols-3 gap-3 pt-4">
              {/* 2nd Place */}
              {leaderboard[1] ? (
                <div className="glass-card rounded-2xl p-3 sm:p-4 flex flex-col items-center text-center gap-2 relative mt-4">
                  <span className="absolute -top-3 w-7 h-7 rounded-full bg-slate-300 text-slate-900 font-bold text-xs flex items-center justify-center shadow">
                    2
                  </span>
                  <LetterAvatar
                    name={leaderboard[1].displayName}
                    bgColor={leaderboard[1].avatarColor}
                    size="w-11 h-11 sm:w-12 sm:h-12 text-base sm:text-lg"
                  />
                  <div className="min-w-0 w-full space-y-0.5">
                    <div className="text-xs font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {leaderboard[1].displayName}
                    </div>
                    <div className="text-[11px] tabular-nums font-semibold" style={{ color: 'var(--accent)' }} dir="ltr">
                      {leaderboard[1].score} ⟡
                    </div>
                  </div>
                </div>
              ) : (
                <div />
              )}

              {/* 1st Place */}
              {leaderboard[0] && (
                <div className="glass-strong rounded-2xl p-3 sm:p-4 flex flex-col items-center text-center gap-2 relative border-2 border-[var(--accent-gold)]">
                  <span
                    className="absolute -top-3.5 w-8 h-8 rounded-full font-bold text-sm flex items-center justify-center shadow-lg"
                    style={{
                      backgroundColor: 'var(--accent-gold)',
                      color: 'var(--gold-contrast)',
                    }}
                  >
                    <Crown className="w-4 h-4" />
                  </span>
                  <LetterAvatar
                    name={leaderboard[0].displayName}
                    bgColor={leaderboard[0].avatarColor}
                    size="w-12 h-12 sm:w-14 sm:h-14 text-lg sm:text-xl"
                  />
                  <div className="min-w-0 w-full space-y-0.5">
                    <div className="text-xs sm:text-sm font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {leaderboard[0].displayName}
                    </div>
                    <div className="text-xs tabular-nums font-bold" style={{ color: 'var(--accent-gold)' }} dir="ltr">
                      {leaderboard[0].score} ⟡
                    </div>
                  </div>
                </div>
              )}

              {/* 3rd Place */}
              {leaderboard[2] ? (
                <div className="glass-card rounded-2xl p-3 sm:p-4 flex flex-col items-center text-center gap-2 relative mt-6">
                  <span className="absolute -top-3 w-7 h-7 rounded-full bg-amber-700 text-white font-bold text-xs flex items-center justify-center shadow">
                    3
                  </span>
                  <LetterAvatar
                    name={leaderboard[2].displayName}
                    bgColor={leaderboard[2].avatarColor}
                    size="w-11 h-11 sm:w-12 sm:h-12 text-base sm:text-lg"
                  />
                  <div className="min-w-0 w-full space-y-0.5">
                    <div className="text-xs font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {leaderboard[2].displayName}
                    </div>
                    <div className="text-[11px] tabular-nums font-semibold" style={{ color: 'var(--accent)' }} dir="ltr">
                      {leaderboard[2].score} ⟡
                    </div>
                  </div>
                </div>
              ) : (
                <div />
              )}
            </div>

            {/* Full Authentic Ranking List */}
            <div className="space-y-2 pt-2">
              {leaderboard.map((item, idx) => {
                const rank = idx + 1;
                return (
                  <div
                    key={item.uid}
                    className={`glass-card rounded-2xl p-3.5 flex items-center justify-between gap-3 sm:gap-4 transition-all ${
                      item.isCurrentUser ? 'border-2 border-[var(--accent)] bg-[rgba(var(--accent-rgb),0.12)]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className="w-7 text-center font-bold text-xs sm:text-sm tabular-nums shrink-0"
                        style={{ color: rank <= 3 ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                      >
                        #{rank}
                      </span>
                      <LetterAvatar name={item.displayName} bgColor={item.avatarColor} size="w-10 h-10 text-base" />
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="text-xs sm:text-sm font-semibold leading-relaxed flex flex-wrap items-center gap-2 min-w-0" style={{ color: 'var(--text-primary)' }}>
                          <span className="break-words [overflow-wrap:anywhere] min-w-0 max-w-full">{item.displayName}</span>
                          {item.isCurrentUser && (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent)] text-[var(--accent-contrast)] font-bold shrink-0">
                              {t.challengeYouBadge}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] tabular-nums leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                          {t.challengeStreakPrefix} {item.streak} {t.challengeStreakDaysSuffix}
                        </div>
                      </div>
                    </div>

                    <div className="text-end shrink-0">
                      <div className="text-sm sm:text-base font-bold tabular-nums" style={{ color: 'var(--accent)' }} dir="ltr">
                        {item.score} <span className="text-xs font-normal opacity-75">{t.challengeTasbihUnit}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
};
