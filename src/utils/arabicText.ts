import type { ChapterFilter } from '../types/hisn';

const DIACRITICS_REGEX = /[\u064B-\u065F\u0670\u06D6-\u06ED]/g;
const TATWEEL_REGEX = /\u0640/g;

/**
 * Strips Arabic diacritics (Tashkeel), tatweel, and normalizes Alef/Teh-Marbuta/Yeh
 * so search is instant and diacritic-insensitive.
 */
export function normalizeArabic(input: string): string {
  return input
    .normalize('NFKC')
    .replace(DIACRITICS_REGEX, '')
    .replace(TATWEEL_REGEX, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[﴿﴾{}()«».,،؛:!؟*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function classifyChapterGroup(title: string): ChapterFilter {
  const norm = normalizeArabic(title);

  if (
    norm.includes('الصباح') ||
    norm.includes('المساء') ||
    norm.includes('النوم') ||
    norm.includes('الاستيقاظ') ||
    norm.includes('تقلب ليلا') ||
    norm.includes('الفزع في النوم') ||
    norm.includes('الرؤيا')
  ) {
    return 'morning-evening';
  }

  if (
    norm.includes('الصلاه') ||
    norm.includes('الاذان') ||
    norm.includes('الوضوء') ||
    norm.includes('المسجد') ||
    norm.includes('الركوع') ||
    norm.includes('السجود') ||
    norm.includes('التشهد') ||
    norm.includes('القنوت') ||
    norm.includes('الوتر') ||
    norm.includes('الاستفتاح') ||
    norm.includes('الاستخاره') ||
    norm.includes('القبور') ||
    norm.includes('الميت') ||
    norm.includes('التعزيه') ||
    norm.includes('الجنازه') ||
    norm.includes('الجمعه') ||
    norm.includes('العرفه') ||
    norm.includes('الطواف') ||
    norm.includes('الحج')
  ) {
    return 'prayer';
  }

  if (
    norm.includes('الخلاء') ||
    norm.includes('الثوب') ||
    norm.includes('المنزل') ||
    norm.includes('الطعام') ||
    norm.includes('الضيف') ||
    norm.includes('العطاس') ||
    norm.includes('المتزوج') ||
    norm.includes('السفر') ||
    norm.includes('المركب') ||
    norm.includes('الدابه') ||
    norm.includes('السوق') ||
    norm.includes('المجلس') ||
    norm.includes('الغضب') ||
    norm.includes('النكاح') ||
    norm.includes('الولاده') ||
    norm.includes('السلام') ||
    norm.includes('صياح')
  ) {
    return 'daily-life';
  }

  return 'protection';
}
