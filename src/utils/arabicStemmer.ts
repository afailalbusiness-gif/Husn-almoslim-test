import { normalizeArabic } from '../utils/arabicText';

interface SynonymMapping {
  keywords: string[];
  targetTerms: string[];
}

const SYNONYM_DICTIONARY: SynonymMapping[] = [
  {
    keywords: ['حمام', 'مرحاض', 'دورة المياه', 'مراحيض', 'الخلاء', 'الحمامات', 'البول', 'الغائط'],
    targetTerms: ['الخلاء', 'دخول', 'الخروج'],
  },
  {
    keywords: ['سيارة', 'طائرة', 'قطار', 'سفر', 'مركبة', 'دابة', 'طريق', 'سياقة', 'سفرة', 'القطار'],
    targetTerms: ['الركوب', 'السفر', 'المركوب'],
  },
  {
    keywords: ['زواج', 'عرس', 'زوجة', 'خطوبة', 'زفاف', 'نكاح', 'متزوج', 'عروس'],
    targetTerms: ['المتزوج', 'النكاح', 'إتيان الزوجة'],
  },
  {
    keywords: ['مرض', 'ألم', 'صداع', 'مستشفى', 'وجع', 'تعبان', 'سخونة', 'مريض', 'عيادة', 'إصابة'],
    targetTerms: ['المريض', 'وجعاً في جسده', 'عيادة المريض'],
  },
  {
    keywords: ['فلوس', 'رزق', 'دين', 'فقر', 'قرض', 'أموال', 'سداد', 'مال'],
    targetTerms: ['قضاء الدين', 'المال'],
  },
  {
    keywords: ['خوف', 'قلق', 'حزن', 'ضيق', 'هم', 'كرب', 'فزع', 'مرعوب', 'توتر'],
    targetTerms: ['الهم', 'الحزن', 'الكرب', 'الفزع'],
  },
  {
    keywords: ['مطر', 'رعد', 'برق', 'ريح', 'سحاب', 'عاصفة', 'مطرنا', 'الماء'],
    targetTerms: ['الريح', 'الرعد', 'المطر', 'الاستسقاء'],
  },
  {
    keywords: ['أكل', 'شرب', 'فطور', 'عشاء', 'طعام', 'وجبة', 'جائع', 'عطشان', 'المائدة'],
    targetTerms: ['الطعام', 'الإفطار', 'الضيف'],
  },
  {
    keywords: ['بيت', 'دار', 'منزل', 'شقة', 'خروج', 'دخول', 'البيوت'],
    targetTerms: ['المنزل', 'دخول المنزل', 'الخروج من المنزل'],
  },
  {
    keywords: ['نوم', 'استيقاظ', 'فراش', 'أحلام', 'رؤيا', 'حلم', 'نعاس'],
    targetTerms: ['النوم', 'الاستيقاظ', 'الرؤيا'],
  },
  {
    keywords: ['صلاة', 'مسجد', 'أذان', 'وضوء', 'ركوع', 'سجود', 'تشهد', 'القبلة'],
    targetTerms: ['الصلاة', 'المسجد', 'الآذان', 'الوضوء', 'الركوع', 'السجود', 'التشهد'],
  },
  {
    keywords: ['استغفار', 'توبة', 'ذنب', 'معصية', 'خططي', 'مغفرة'],
    targetTerms: ['الاستغفار', 'التوبة', 'أذنب ذنبا'],
  },
  {
    keywords: ['حج', 'عمرة', 'طواف', 'صفا', 'مروة', 'عرفة', 'منى', 'جمار'],
    targetTerms: ['الحج', 'العمرة', 'الطواف', 'الصفا والمروة', 'عرفة'],
  },
];

/**
 * Strips Al-Definite Article (الـ) from word beginnings and normalizes Arabic.
 */
export function stemArabicWord(word: string): string {
  let w = normalizeArabic(word);
  if (w.startsWith('ال') && w.length > 3) {
    w = w.slice(2);
  }
  return w;
}

export function stemArabicText(text: string): string {
  const norm = normalizeArabic(text);
  const words = norm.split(/\s+/);
  return words.map(stemArabicWord).join(' ');
}

/**
 * Expands a search query with semantic synonyms and stem tokens.
 */
export function expandSearchQuery(query: string): string[] {
  const cleanQ = query.trim().toLowerCase();
  if (!cleanQ) return [];

  const normQ = normalizeArabic(cleanQ);
  const results = new Set<string>([normQ, stemArabicText(cleanQ)]);

  // Check synonym dictionary
  for (const group of SYNONYM_DICTIONARY) {
    const matched = group.keywords.some(
      (kw) => normQ.includes(kw) || kw.includes(normQ)
    );
    if (matched) {
      for (const target of group.targetTerms) {
        results.add(normalizeArabic(target));
        results.add(stemArabicText(target));
      }
    }
  }

  return Array.from(results);
}
