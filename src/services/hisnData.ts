import { FALLBACK_CHAPTERS } from '../data/fallbackHisn';
import type { Chapter, DhikrItem } from '../types/hisn';
import { classifyChapterGroup, normalizeArabic } from '../utils/arabicText';

const CACHE_KEY = 'hisn_almuslim_dataset_v6';
const CACHE_TIME_KEY = 'hisn_almuslim_dataset_time_v6';

const LEGACY_CACHE_KEYS = [
  'hisn_almuslim_dataset_v1',
  'hisn_almuslim_dataset_v2',
  'hisn_almuslim_dataset_v3',
  'hisn_almuslim_dataset_time_v3',
  'hisn_almuslim_dataset_v4',
  'hisn_almuslim_dataset_time_v4',
  'hisn_almuslim_dataset_v5',
  'hisn_almuslim_dataset_time_v5',
];

function purgeLegacyDatasetCaches(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    for (const key of LEGACY_CACHE_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage errors
  }
}

export function sanitizeDhikrItem(item: DhikrItem): DhikrItem {
  return {
    ...item,
    text: (item.text || '').trim(),
    count: Math.max(1, Number(item.count) || 1),
    reference: item.reference ? item.reference.trim() : undefined,
  };
}

export function sanitizeChapter(ch: Chapter): Chapter {
  const title = (ch.title || '').trim();
  const normTitle = normalizeArabic(title);
  const categoryGroup =
    ch.categoryGroup ||
    (normTitle.includes('الصباح والمساء')
      ? 'morning-evening'
      : classifyChapterGroup(title));

  return {
    ...ch,
    title,
    categoryGroup,
    items: (ch.items || []).map(sanitizeDhikrItem),
  };
}

export const HISN_DATASET_URLS: string[] = [];

let memoizedDataset: { chapters: Chapter[]; isComplete: boolean } | null = null;
let cacheSyncScheduled = false;

function scheduleDeferredLegacyCleanup(): void {
  if (cacheSyncScheduled || typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return;
  }
  cacheSyncScheduled = true;
  const run = () => {
    try {
      purgeLegacyDatasetCaches();
      localStorage.removeItem(CACHE_KEY);
      localStorage.removeItem(CACHE_TIME_KEY);
    } catch {
      // Ignore storage quota issues
    }
  };
  const win = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof win.requestIdleCallback === 'function') {
    win.requestIdleCallback(run, { timeout: 3500 });
  } else {
    window.setTimeout(run, 2500);
  }
}

export function getCachedChapters(): {
  chapters: Chapter[];
  isComplete: boolean;
} {
  if (memoizedDataset) {
    return memoizedDataset;
  }
  const verifiedChapters = FALLBACK_CHAPTERS.map(sanitizeChapter);
  memoizedDataset = {
    chapters: verifiedChapters,
    isComplete: verifiedChapters.length >= 132,
  };
  scheduleDeferredLegacyCleanup();
  return memoizedDataset;
}

export async function fetchAndCacheHisnChapters(): Promise<{
  chapters: Chapter[];
  isComplete: boolean;
}> {
  return getCachedChapters();
}
