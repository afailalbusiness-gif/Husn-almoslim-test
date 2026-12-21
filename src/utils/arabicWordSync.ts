import dhikrTimingsRaw from '../data/dhikrTimings.json';
import type { DhikrReciterId } from './arabicTtsFormatter';

export interface DhikrWordSegment {
  text: string;
  isWord: boolean;
  wordIndex: number;
  startRatio: number;
  endRatio: number;
  startSec?: number;
  endSec?: number;
}

export interface DhikrClipBounds {
  clipStartSec: number;
  clipEndSec: number;
}

export interface WordSyncState {
  activeWordIdx: number;
  readThroughIdx: number;
  hasCalibratedTimings: boolean;
}

interface CompactTrackTiming {
  cs: number;
  ce: number;
  w: number[];
}

type TimingsCatalog = Record<DhikrReciterId, Record<string, CompactTrackTiming>>;

const TIMINGS_CATALOG = dhikrTimingsRaw as unknown as TimingsCatalog;

const DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const PUNCTUATION_REGEX = /[.,،؛:!؟«»﴿﴾()\[\]"'ـ\-–—*]/g;
const ARABIC_OR_WORD_REGEX = /[\u0621-\u064A0-9\uFDFA]/;
const LONG_VOWEL_REGEX = /[اويىآ]/g;
const SHADDA_REGEX = /\u0651/g;
const MADD_REGEX = /[آ\u0653]/g;
const SOFT_PAUSE_END_REGEX = /[،؛:ـ]$/;
const STRONG_PAUSE_END_REGEX = /[.؟!﴾»\])]$/;
const OPEN_BRACKET_START_REGEX = /^[﴿«(\[]/;

function isSpokenWordToken(token: string): boolean {
  return ARABIC_OR_WORD_REGEX.test(token);
}

function computeWordWeight(token: string): number {
  if (token.includes('\uFDFA')) {
    return 17.5;
  }
  const shaddas = (token.match(SHADDA_REGEX) || []).length;
  const madds = (token.match(MADD_REGEX) || []).length;
  const stripped = token.replace(DIACRITICS_REGEX, '').replace(PUNCTUATION_REGEX, '');
  const longVowels = (stripped.match(LONG_VOWEL_REGEX) || []).length;

  let weight =
    1.15 +
    stripped.length * 0.85 +
    longVowels * 0.55 +
    shaddas * 0.65 +
    madds * 0.9;

  if (SOFT_PAUSE_END_REGEX.test(token)) {
    weight += 0.9;
  } else if (STRONG_PAUSE_END_REGEX.test(token)) {
    weight += 1.4;
  }
  if (OPEN_BRACKET_START_REGEX.test(token)) {
    weight += 0.25;
  }

  return Math.max(1.4, weight);
}

function lookupTrackTiming(
  reciterId?: DhikrReciterId,
  chapterId?: number,
  dhikrId?: number
): CompactTrackTiming | null {
  if (!reciterId || chapterId == null || dhikrId == null) return null;
  const bucket = TIMINGS_CATALOG[reciterId];
  if (!bucket) return null;
  return bucket[`${chapterId}:${dhikrId}`] ?? null;
}

export function getDhikrClipBounds(
  reciterId?: DhikrReciterId,
  chapterId?: number,
  dhikrId?: number
): DhikrClipBounds | null {
  const entry = lookupTrackTiming(reciterId, chapterId, dhikrId);
  if (!entry) return null;
  return {
    clipStartSec: entry.cs / 100,
    clipEndSec: entry.ce / 100,
  };
}

export function hasCalibratedDhikrTrack(
  reciterId: DhikrReciterId,
  chapterId: number,
  dhikrId: number
): boolean {
  return Boolean(lookupTrackTiming(reciterId, chapterId, dhikrId));
}

export function resolveEffectiveReciterId(
  reciterId: DhikrReciterId,
  chapterId: number,
  dhikrId: number
): { effectiveReciterId: DhikrReciterId; isFallback: boolean } {
  if (reciterId === 'abbad' && !lookupTrackTiming('abbad', chapterId, dhikrId)) {
    return { effectiveReciterId: 'duraihem', isFallback: true };
  }
  return { effectiveReciterId: reciterId, isFallback: false };
}

/**
 * Splits Arabic dhikr text into whitespace-preserving segments so cursive
 * ligatures inside every word remain 100% intact, attaching calibrated
 * acoustic word timestamps when available for the active reciter & track.
 */
export function buildDhikrWordSegments(
  text: string,
  reciterId?: DhikrReciterId,
  chapterId?: number,
  dhikrId?: number
): {
  segments: DhikrWordSegment[];
  wordCount: number;
  hasCalibratedTimings: boolean;
} {
  if (!text) return { segments: [], wordCount: 0, hasCalibratedTimings: false };

  const rawParts = text.split(/(\s+)/);
  const weights: number[] = [];
  const tokenMeta: Array<{ text: string; isWord: boolean; wordIndex: number }> = [];

  let wordIdx = 0;
  for (const part of rawParts) {
    if (!part) continue;
    const isWord = isSpokenWordToken(part);
    if (isWord) {
      weights.push(computeWordWeight(part));
      tokenMeta.push({ text: part, isWord: true, wordIndex: wordIdx });
      wordIdx += 1;
    } else {
      tokenMeta.push({ text: part, isWord: false, wordIndex: -1 });
    }
  }

  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  if (totalWeight <= 0 || wordIdx === 0) {
    return {
      segments: tokenMeta.map((m) => ({
        ...m,
        startRatio: 0,
        endRatio: 1,
      })),
      wordCount: 0,
      hasCalibratedTimings: false,
    };
  }

  const calibrated = lookupTrackTiming(reciterId, chapterId, dhikrId);
  const hasCalibratedTimings = Boolean(calibrated && calibrated.w.length === wordIdx * 2);

  let acc = 0;
  const segments: DhikrWordSegment[] = tokenMeta.map((m) => {
    if (!m.isWord) {
      return { ...m, startRatio: 0, endRatio: 0 };
    }
    const w = weights[m.wordIndex];
    const startRatio = acc / totalWeight;
    acc += w;
    const endRatio = acc / totalWeight;

    if (hasCalibratedTimings && calibrated) {
      const startSec = calibrated.w[m.wordIndex * 2] / 100;
      const endSec = calibrated.w[m.wordIndex * 2 + 1] / 100;
      return {
        ...m,
        startRatio,
        endRatio,
        startSec,
        endSec,
      };
    }

    return {
      ...m,
      startRatio,
      endRatio,
    };
  });

  return { segments, wordCount: wordIdx, hasCalibratedTimings };
}

/**
 * Resolves exact active word highlight AND read-through progress against calibrated
 * acoustic timestamps (waiting cleanly through chapter intros and breath pauses),
 * with phonetic morae fallback when uncalibrated.
 */
export function findWordSyncState(
  segments: DhikrWordSegment[],
  currentTime: number,
  duration: number,
  activeSpanRatio = 1
): WordSyncState {
  if (!Number.isFinite(currentTime) || currentTime < 0) {
    return { activeWordIdx: -1, readThroughIdx: -1, hasCalibratedTimings: false };
  }

  // Extract word-only list efficiently
  let firstWord: DhikrWordSegment | null = null;
  let lastWord: DhikrWordSegment | null = null;
  for (let i = 0; i < segments.length; i += 1) {
    const s = segments[i];
    if (!s.isWord) continue;
    if (!firstWord) firstWord = s;
    lastWord = s;
  }

  if (!firstWord || !lastWord) {
    return { activeWordIdx: -1, readThroughIdx: -1, hasCalibratedTimings: false };
  }

  if (firstWord.startSec !== undefined && firstWord.endSec !== undefined) {
    // Lead-in anticipation (40ms helps human eye land right on articulation onset)
    const lookAhead = 0.04;
    const t = currentTime + lookAhead;

    // Before the actual dhikr starts (e.g. spoken chapter title / "يقول" intro)
    if (t < firstWord.startSec) {
      return { activeWordIdx: -1, readThroughIdx: -1, hasCalibratedTimings: true };
    }

    let lastStartedIdx = -1;
    let lastStartedEndSec = 0;

    for (let i = 0; i < segments.length; i += 1) {
      const seg = segments[i];
      if (!seg.isWord || seg.startSec === undefined || seg.endSec === undefined) continue;

      if (t >= seg.startSec) {
        if (currentTime <= seg.endSec + 0.09) {
          return {
            activeWordIdx: seg.wordIndex,
            readThroughIdx: seg.wordIndex - 1,
            hasCalibratedTimings: true,
          };
        }
        lastStartedIdx = seg.wordIndex;
        lastStartedEndSec = seg.endSec;
      } else {
        // Between words: if tiny gap (< 160ms) between adjacent spoken words, hold previous active
        const gapFromPrev = seg.startSec - lastStartedEndSec;
        if (lastStartedIdx >= 0 && gapFromPrev <= 0.16) {
          return {
            activeWordIdx: lastStartedIdx,
            readThroughIdx: lastStartedIdx - 1,
            hasCalibratedTimings: true,
          };
        }
        // Longer breath pause or silence gap: soften glow into read-through while waiting
        return {
          activeWordIdx: -1,
          readThroughIdx: lastStartedIdx,
          hasCalibratedTimings: true,
        };
      }
    }

    // At/past final word
    if (currentTime <= (lastWord.endSec ?? 0) + 0.25) {
      return {
        activeWordIdx: lastWord.wordIndex,
        readThroughIdx: lastWord.wordIndex - 1,
        hasCalibratedTimings: true,
      };
    }

    return {
      activeWordIdx: -1,
      readThroughIdx: lastWord.wordIndex,
      hasCalibratedTimings: true,
    };
  }

  // Fallback ratio mapping if uncalibrated (e.g. AI Voice reading dhikr + count + source/takhrij)
  if (!Number.isFinite(duration) || duration <= 0) {
    return { activeWordIdx: -1, readThroughIdx: -1, hasCalibratedTimings: false };
  }

  const span = Math.max(0.15, Math.min(1, activeSpanRatio));
  const mainDuration = duration * span;
  const rawProgress = Math.max(0, currentTime / mainDuration);
  if (rawProgress >= 1) {
    return {
      activeWordIdx: -1,
      readThroughIdx: lastWord.wordIndex,
      hasCalibratedTimings: false,
    };
  }

  const useInset = mainDuration > 4;
  const leadIn = useInset ? 0.015 : 0;
  const tailOut = useInset ? 0.015 : 0;
  const effectiveSpan = Math.max(0.01, 1 - leadIn - tailOut);
  const adjusted = Math.max(0, Math.min(1, (rawProgress - leadIn) / effectiveSpan));

  let lastWordIdx = -1;
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (!seg.isWord) continue;
    lastWordIdx = seg.wordIndex;
    if (adjusted < seg.endRatio) {
      return {
        activeWordIdx: seg.wordIndex,
        readThroughIdx: seg.wordIndex - 1,
        hasCalibratedTimings: false,
      };
    }
  }

  return {
    activeWordIdx: lastWordIdx,
    readThroughIdx: lastWordIdx - 1,
    hasCalibratedTimings: false,
  };
}

export function findActiveWordIndex(
  segments: DhikrWordSegment[],
  currentTime: number,
  duration: number
): number {
  return findWordSyncState(segments, currentTime, duration).activeWordIdx;
}

export function applyAnalyzedWordTimings(
  segments: DhikrWordSegment[],
  analyzed: Array<{ startSec: number; endSec: number }> | null | undefined
): DhikrWordSegment[] {
  if (!analyzed || analyzed.length === 0) return segments;
  return segments.map((seg) => {
    if (!seg.isWord || seg.wordIndex < 0) return seg;
    const timing = analyzed[seg.wordIndex];
    if (!timing) return seg;
    return {
      ...seg,
      startSec: timing.startSec,
      endSec: timing.endSec,
    };
  });
}
