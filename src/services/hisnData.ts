import { FALLBACK_CHAPTERS } from '../data/fallbackHisn';
import type { Chapter, DhikrItem } from '../types/hisn';
import { classifyChapterGroup, normalizeArabic } from '../utils/arabicText';

const CACHE_KEY = 'hisn_almuslim_dataset_v3';
const CACHE_TIME_KEY = 'hisn_almuslim_dataset_time_v3';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

const GT_HISN_URL =
  'https://raw.githubusercontent.com/SalehGNUTUX/GT_HISNMUSLIM/main/hisnmuslim.json';
const RN0X_HISN_URL =
  'https://raw.githubusercontent.com/rn0x/hisn_almuslim_json/main/hisn_almuslim.json';

interface RawGtItem {
  id: number;
  text: string;
  count?: number;
  audio?: string;
}

interface RawGtChapter {
  id: number;
  category: string;
  array: RawGtItem[];
}

interface RawRnChapter {
  text?: string[];
  footnote?: string[];
}

type RawRnDataset = Record<string, RawRnChapter>;

function cleanFootnoteText(note: string): string {
  return note
    .replace(/^[\d٠-٩]+\s*[-–.)]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildNormalizedRnMap(rnData: RawRnDataset | null): Map<string, RawRnChapter> {
  const map = new Map<string, RawRnChapter>();
  if (!rnData) return map;
  for (const [key, value] of Object.entries(rnData)) {
    map.set(normalizeArabic(key), value);
  }
  return map;
}

function findBestReference(
  itemIndex: number,
  totalItems: number,
  rnChapter: RawRnChapter | undefined
): string | undefined {
  if (!rnChapter?.footnote || rnChapter.footnote.length === 0) {
    return undefined;
  }
  const notes = rnChapter.footnote.map(cleanFootnoteText).filter(Boolean);
  if (notes.length === 0) return undefined;

  if (notes.length === totalItems) {
    return notes[itemIndex];
  }

  // Filter out short variation notes like "وإذا أمسى قال..." when matching direct hadith references
  const hadithNotes = notes.filter(
    (n) =>
      n.includes('البخاري') ||
      n.includes('مسلم') ||
      n.includes('أبو داود') ||
      n.includes('الترمذي') ||
      n.includes('النسائي') ||
      n.includes('ابن ماجه') ||
      n.includes('أحمد') ||
      n.includes('الحاكم') ||
      n.includes('الطبراني') ||
      n.includes('سورة') ||
      n.includes('أخرجه') ||
      n.includes('صحيح') ||
      n.includes('متفق')
  );

  if (hadithNotes.length === totalItems) {
    return hadithNotes[itemIndex];
  }

  if (itemIndex < notes.length) {
    return notes[itemIndex];
  }

  return hadithNotes[itemIndex % Math.max(1, hadithNotes.length)] ?? notes[0];
}

export function sanitizeDhikrItem(item: DhikrItem): DhikrItem {
  const text = item.text || '';
  const norm = normalizeArabic(text);
  let count = Math.max(1, Number(item.count) || 1);

  if (norm.includes('سبع مرات') || norm.includes('سبع مرار') || norm.includes('(سبع)')) {
    count = 7;
  } else if (norm.includes('اربع مرات') || norm.includes('اربع مرار')) {
    count = 4;
  } else if (
    norm.includes('مائه مره') ||
    norm.includes('مئه مره') ||
    norm.includes('مائه في اليوم') ||
    norm.includes('مائه تسبيحه')
  ) {
    count = 100;
  } else if (
    norm.includes('ثلاث مرات') ||
    norm.includes('ثلاث مرار') ||
    norm.includes('(ثلاثا)') ||
    norm.includes('ثلاثا)') ||
    norm.includes('(ثلاث)')
  ) {
    count = 3;
  } else if (norm.includes('عشر مرات') || norm.includes('عشر مرار')) {
    count = 10;
  }

  return {
    ...item,
    count,
  };
}

export function sanitizeChapter(ch: Chapter): Chapter {
  // Enforce authentic 24 items for Morning & Evening Adhkar (Chapter 1)
  if (ch.id === 1 || normalizeArabic(ch.title).includes('الصباح والمساء')) {
    const fallbackCh1 = FALLBACK_CHAPTERS.find((c) => c.id === 1);
    if (fallbackCh1 && fallbackCh1.items.length >= 24) {
      return {
        ...ch,
        items: fallbackCh1.items,
      };
    }
  }

  return {
    ...ch,
    items: (ch.items || []).map(sanitizeDhikrItem),
  };
}

function parseGtDataset(
  gtChapters: RawGtChapter[],
  rnData: RawRnDataset | null
): Chapter[] {
  const rnMap = buildNormalizedRnMap(rnData);

  return gtChapters.map((raw) => {
    const normTitle = normalizeArabic(raw.category);
    const rnChapter = rnMap.get(normTitle);
    const items: DhikrItem[] = (raw.array || []).map((entry, idx) => ({
      id: entry.id || idx + 1,
      text: (entry.text || '').trim(),
      count: Math.max(1, Number(entry.count) || 1),
      reference: findBestReference(idx, raw.array.length, rnChapter),
      audio: entry.audio,
    }));

    return sanitizeChapter({
      id: raw.id,
      title: raw.category.trim(),
      categoryGroup: classifyChapterGroup(raw.category),
      items,
    });
  });
}

function parseRnOnlyDataset(rnData: RawRnDataset): Chapter[] {
  const entries = Object.entries(rnData).filter(
    ([title]) => title !== 'المقدمة' && title !== 'فضل الذكر'
  );

  return entries.map(([title, data], idx) => {
    const texts = data.text || [];
    const items: DhikrItem[] = texts.map((text, itemIdx) => ({
      id: itemIdx + 1,
      text: text.trim(),
      count: inferCountFromText(text),
      reference: findBestReference(itemIdx, texts.length, data),
    }));

    return sanitizeChapter({
      id: idx + 1,
      title: title.trim(),
      categoryGroup: classifyChapterGroup(title),
      items,
    });
  });
}

function inferCountFromText(text: string): number {
  const norm = normalizeArabic(text);
  if (norm.includes('مائه مره') || norm.includes('مئه مره') || norm.includes('مائه في اليوم') || norm.includes('مائه تسبيحه')) return 100;
  if (norm.includes('سبع مرات') || norm.includes('سبع مرار') || norm.includes('(سبع)')) return 7;
  if (norm.includes('اربع مرات') || norm.includes('اربع مرار')) return 4;
  if (norm.includes('ثلاث مرات') || norm.includes('ثلاث مرار') || norm.includes('(ثلاثا)') || norm.includes('ثلاثا)')) return 3;
  if (norm.includes('عشر مرات') || norm.includes('عشر مرار')) return 10;
  return 1;
}

export function getCachedChapters(): {
  chapters: Chapter[];
  isComplete: boolean;
} {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('hisn_almuslim_dataset_v1');
      localStorage.removeItem('hisn_almuslim_dataset_v2');
      const raw = localStorage.getItem(CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Chapter[];
        if (Array.isArray(parsed) && parsed.length >= 130) {
          const sanitized = parsed.map(sanitizeChapter);
          return { chapters: sanitized, isComplete: true };
        }
      }
    }
  } catch {
    // Ignore cache read error
  }
  const fallbackSanitized = FALLBACK_CHAPTERS.map(sanitizeChapter);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CACHE_KEY, JSON.stringify(fallbackSanitized));
      localStorage.setItem(CACHE_TIME_KEY, String(Date.now()));
    }
  } catch {
    // Ignore
  }
  return { chapters: fallbackSanitized, isComplete: true };
}

export const HISN_DATASET_URLS = [GT_HISN_URL, RN0X_HISN_URL];

export async function fetchAndCacheHisnChapters(): Promise<{
  chapters: Chapter[];
  isComplete: boolean;
}> {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('hisn_almuslim_dataset_v1');
      localStorage.removeItem('hisn_almuslim_dataset_v2');
      const cachedRaw = localStorage.getItem(CACHE_KEY);
      const cachedTime = Number(localStorage.getItem(CACHE_TIME_KEY) || '0');
      if (cachedRaw) {
        const parsed = JSON.parse(cachedRaw) as Chapter[];
        const isFresh = Date.now() - cachedTime < CACHE_TTL_MS;
        const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
        if (Array.isArray(parsed) && parsed.length >= 132 && (isFresh || isOffline)) {
          const sanitized = parsed.map(sanitizeChapter);
          return { chapters: sanitized, isComplete: true };
        }
      }
    }
  } catch {
    // Proceed to fetch
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return getCachedChapters();
  }

  try {
    const [gtRes, rnRes] = await Promise.allSettled([
      fetch(GT_HISN_URL),
      fetch(RN0X_HISN_URL),
    ]);

    let rnData: RawRnDataset | null = null;
    if (rnRes.status === 'fulfilled' && rnRes.value.ok) {
      rnData = (await rnRes.value.json()) as RawRnDataset;
    }

    let chapters: Chapter[] | null = null;

    if (gtRes.status === 'fulfilled' && gtRes.value.ok) {
      const gtData = (await gtRes.value.json()) as RawGtChapter[];
      if (Array.isArray(gtData) && gtData.length > 0) {
        chapters = parseGtDataset(gtData, rnData);
      }
    }

    if (!chapters && rnData) {
      chapters = parseRnOnlyDataset(rnData);
    }

    if (chapters && chapters.length > 0) {
      const sanitized = chapters.map(sanitizeChapter);
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(CACHE_KEY, JSON.stringify(sanitized));
          localStorage.setItem(CACHE_TIME_KEY, String(Date.now()));
        }
      } catch {
        // Storage quota fallback
      }
      return { chapters: sanitized, isComplete: sanitized.length >= 132 };
    }
  } catch {
    // Offline fallback
  }

  return getCachedChapters();
}
