import type { DhikrItem, LanguageCode } from '../types/hisn';
import { convertArabicSpeechNumbers, formatRepeatCountPhrase } from './arabicNumbers.ts';

export type DhikrVoiceProfile = 'warm-calm' | 'hushed-reverent' | 'clear-measured';
export type DhikrReciterId = 'duraihem' | 'hulaiba' | 'shuwaihi' | 'abbad' | 'ai';

export const MIN_DURAIHEM_BOOK_NUMBER = 1;
export const MAX_DURAIHEM_BOOK_NUMBER = 267;
export const DURAIHEM_RECITER_NAME = 'أ. حمد الدريهم';

export const RECITER_APPROX_MB: Record<DhikrReciterId, number> = {
  duraihem: 116,
  hulaiba: 83,
  shuwaihi: 119,
  abbad: 22,
  ai: 0,
};

export function isAiReciter(reciterId: DhikrReciterId | undefined | null): boolean {
  return reciterId === 'ai';
}

export function isValidDuraihemBookNumber(bookNumber: number | undefined | null): bookNumber is number {
  return (
    typeof bookNumber === 'number' &&
    Number.isInteger(bookNumber) &&
    bookNumber >= MIN_DURAIHEM_BOOK_NUMBER &&
    bookNumber <= MAX_DURAIHEM_BOOK_NUMBER
  );
}

const DEFAULT_SHARED_BACKEND_URL =
  'https://ais-pre-bedizslxfc2r3yq22gfwjq-364012425194.europe-west1.run.app';
const INVITE_URL_STORAGE_KEY = 'hisn_challenge_invite_base_url_v1';

export function resolveApiUrl(apiPath: string): string {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  if (typeof window === 'undefined') return normalizedPath;

  const win = window as unknown as {
    HisnNative?: unknown;
    Capacitor?: { isNativePlatform?: () => boolean };
  };
  const proto = window.location.protocol;
  const host = window.location.hostname;
  const isCapacitorNative = Boolean(
    proto === 'capacitor:' ||
      proto === 'file:' ||
      win.Capacitor?.isNativePlatform?.() ||
      (win.HisnNative && (host === 'localhost' || host === '127.0.0.1'))
  );

  if (!isCapacitorNative) {
    return normalizedPath;
  }

  // Prefer explicit env override, then user-configured public server URL (skip temporary ais-dev URLs), then shared production URL
  const envBase = (
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_PUBLIC_APP_URL || ''
  ).trim();
  if (envBase && !envBase.includes('ais-dev-')) {
    const clean = (envBase.includes('://') ? envBase : `https://${envBase}`).replace(/\/+$/, '');
    return `${clean}${normalizedPath}`;
  }

  try {
    const stored = (window.localStorage.getItem(INVITE_URL_STORAGE_KEY) || '').trim();
    if (stored && !stored.includes('ais-dev-')) {
      const clean = (stored.includes('://') ? stored : `https://${stored}`).replace(/\/+$/, '');
      return `${clean}${normalizedPath}`;
    }
  } catch {
    // Ignore storage access failures
  }

  return `${DEFAULT_SHARED_BACKEND_URL}${normalizedPath}`;
}

export function getDuraihemAudioUrl(bookNumber: number): string {
  return `https://www.hisnmuslim.com/audio/ar/${bookNumber}.mp3`;
}

export function getDuraihemProxyUrl(bookNumber: number): string {
  return resolveApiUrl(`/api/audio/${bookNumber}`);
}

export function getDuraihemCacheKey(bookNumber: number): string {
  return `duraihem:${bookNumber}`;
}

export function getReciterCacheKey(reciterId: DhikrReciterId, bookNumber: number): string {
  return `${reciterId}:${bookNumber}`;
}

export function getReciterProxyUrl(reciterId: DhikrReciterId, bookNumber: number): string {
  if (reciterId === 'duraihem') {
    return getDuraihemProxyUrl(bookNumber);
  }
  return resolveApiUrl(`/api/audio/reciter/${reciterId}/${bookNumber}`);
}

export function getReciterAudioUrl(reciterId: DhikrReciterId, bookNumber: number): string {
  if (reciterId === 'duraihem') {
    return getDuraihemAudioUrl(bookNumber);
  }
  return getReciterProxyUrl(reciterId, bookNumber);
}

export interface DhikrAudioPreferences {
  includeCount: boolean;
  includeSource: boolean;
  includeMeaning: boolean;
  voiceProfile: DhikrVoiceProfile;
  playbackRate: number;
  reciterId: DhikrReciterId;
}

export const DEFAULT_AUDIO_PREFERENCES: DhikrAudioPreferences = {
  includeCount: true,
  includeSource: true,
  includeMeaning: false,
  voiceProfile: 'warm-calm',
  playbackRate: 1.0,
  reciterId: 'duraihem',
};

function formatRepeatPhrase(count: number): string {
  return formatRepeatCountPhrase(count);
}

/**
 * Normalizes Arabic adhkar and Quranic text so the AI voice reads accurately
 * and pauses ONLY at Arabic commas (،) and periods (.).
 */
export function normalizeArabicTextForSpeech(raw: string): string {
  const prepared = convertArabicSpeechNumbers(
    raw
      // Remove footnote markers like (1) or (٢) cleanly without adding pauses
      .replace(/\(\s*[\d٠-٩]{1,2}\s*\)/g, ' ')
      // Convert spaced ellipsis (". .", ". . .") and standard ellipsis into clean space
      .replace(/(?:\.\s*){2,}\.?|…/g, ' ')
      // Convert Quranic ayah separator asterisks (*) and ayah end markers into commas
      .replace(/\s*\*\s*/g, '، ')
      .replace(/[۝]/g, '، ')
      // Strip decorative Quranic stop/ornament glyphs & brackets so TTS never halts mid-phrase
      .replace(/[۞۩ۖۗۘۙۚۛۜ]/g, '')
      .replace(/[﴿﴾«»„“”"'`]/g, '')
      .replace(/[\[\]()]/g, ' ')
      // Remove colons, semicolons, exclamation marks
      .replace(/[:؛!]/g, ' ')
  );

  return (
    prepared
      // Remove leftover dashes after numeric ranges have already been expanded
      .replace(/\s*[-–—]+\s*/g, ' ')
      // Expand ﷺ and common honorifics with full vocalization
      .replace(/ﷺ/g, ' صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ ')
      .replace(/رضي الله عنهما/g, 'رَضِيَ اللَّهُ عَنْهُمَا')
      .replace(/رضي الله عنهم/g, 'رَضِيَ اللَّهُ عَنْهُمْ')
      .replace(/رضي الله عنها/g, 'رَضِيَ اللَّهُ عَنْهَا')
      .replace(/رضي الله عنه/g, 'رَضِيَ اللَّهُ عَنْهُ')
      // Replace line breaks with spaces (preserving any existing comma/period)
      .replace(/\r?\n+/g, ' ')
      // Normalize comma/period spacing and eliminate duplicate/conflicting marks
      .replace(/,/g, '،')
      .replace(/؟/g, '.')
      .replace(/،\s*،+/g, '،')
      .replace(/\.\s*\.+/g, '.')
      .replace(/،\s*\./g, '.')
      .replace(/\.\s*،/g, '.')
      .replace(/^[،.\s]+/, '')
      .replace(/\s+([،.])/g, '$1')
      .replace(/([،.])([^\s])/g, '$1 $2')
      .replace(/[ \t]{2,}/g, ' ')
      .trim()
  );
}

export function formatReferenceForSpeech(rawRef: string): string {
  let s = rawRef.trim();
  if (!s) return '';

  // Remove footnote numbers like (1)
  s = s.replace(/\(\s*[\d٠-٩]{1,2}\s*\)/g, ' ');
  s = s.replace(/[«»﴿﴾„“”"'`\[\]()]/g, ' ');
  s = s.replace(/ﷺ/g, ' صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ ');
  s = s.replace(/رضي الله عنهما/g, 'رَضِيَ اللَّهُ عَنْهُمَا');
  s = s.replace(/رضي الله عنهم/g, 'رَضِيَ اللَّهُ عَنْهُمْ');
  s = s.replace(/رضي الله عنها/g, 'رَضِيَ اللَّهُ عَنْهَا');
  s = s.replace(/رضي الله عنه/g, 'رَضِيَ اللَّهُ عَنْهُ');

  // Remove non-comma/period pause symbols BEFORE number expansion only for colons/semicolons
  s = s.replace(/[:؛!]/g, ' ');
  s = s.replace(/\r?\n+/g, ' ');
  s = s.replace(/,/g, '،');

  // Convert ALL volume/page, page abbreviations, ranges, hadith/ayah numbers, and digits to vocalized Arabic words
  s = convertArabicSpeechNumbers(s);

  // Strip any leftover dashes after numeric ranges have been expanded
  s = s.replace(/\s*[-–—]+\s*/g, ' ');

  // Tidy punctuation so only single commas and periods remain
  s = s
    .replace(/،\s*،+/g, '،')
    .replace(/\.\s*\.+/g, '.')
    .replace(/،\s*\./g, '.')
    .replace(/\.\s*،/g, '.')
    .replace(/^[،.\s]+/, '')
    .replace(/\s+([،.])/g, '$1')
    .replace(/([،.])([^\s])/g, '$1 $2')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  if (s && !s.endsWith('.')) {
    s = `${s}.`;
  }

  return s;
}

export function buildDhikrSpeechText(
  item: DhikrItem,
  prefs: DhikrAudioPreferences,
  meaning?: string | null,
  language?: LanguageCode
): string {
  const parts: string[] = [];

  const mainText = normalizeArabicTextForSpeech(item.text);
  if (mainText) {
    parts.push(mainText.endsWith('.') ? mainText : `${mainText}.`);
  }

  if (prefs.includeCount && item.count > 1) {
    const repeatPhrase = formatRepeatPhrase(item.count);
    if (repeatPhrase) {
      parts.push(repeatPhrase);
    }
  }

  if (prefs.includeMeaning && meaning && language === 'ar') {
    const cleanMeaning = normalizeArabicTextForSpeech(meaning);
    if (cleanMeaning) {
      parts.push(`الْمَعْنَى، ${cleanMeaning.endsWith('.') ? cleanMeaning : `${cleanMeaning}.`}`);
    }
  }

  if (prefs.includeSource && item.reference) {
    const cleanRef = formatReferenceForSpeech(item.reference);
    if (cleanRef) {
      parts.push(`التَّخْرِيجُ وَالْمَصْدَرُ، ${cleanRef}`);
    }
  }

  return parts.join(' ').trim();
}

export function hashStringFNV1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36).padStart(7, '0');
}

export function buildDhikrAudioCacheKey(
  chapterId: number,
  itemId: number,
  spokenText: string,
  voiceProfile: DhikrVoiceProfile
): string {
  const digest = hashStringFNV1a(`v3|${voiceProfile}|${spokenText}`);
  return `ai:ch${chapterId}_d${itemId}_${voiceProfile}_${digest}`;
}
