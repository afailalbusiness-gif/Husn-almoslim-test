/**
 * Deterministic Arabic number-to-words converter with full tashkeel.
 * Ensures zero raw Western/Eastern digits ever reach Gemini TTS so RTL BiDi
 * reversal bugs (e.g. 39 read as 93) cannot occur.
 */

export interface ArabicNumberOptions {
  feminine?: boolean;
  genitive?: boolean;
}

const EASTERN_ARABIC_DIGITS: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

export function normalizeWesternDigits(input: string): string {
  return input.replace(/[٠-٩۰-۹]/g, (ch) => EASTERN_ARABIC_DIGITS[ch] ?? ch);
}

const ORDINAL_VOLUMES: Record<number, string> = {
  1: 'الْأَوَّلُ',
  2: 'الثَّانِي',
  3: 'الثَّالِثُ',
  4: 'الرَّابِعُ',
  5: 'الْخَامِسُ',
  6: 'السَّادِسُ',
  7: 'السَّابِعُ',
  8: 'الثَّامِنُ',
  9: 'التَّاسِعُ',
  10: 'الْعَاشِرُ',
  11: 'الْحَادِي عَشَرَ',
  12: 'الثَّانِي عَشَرَ',
  13: 'الثَّالِثَ عَشَرَ',
  14: 'الرَّابِعَ عَشَرَ',
  15: 'الْخَامِسَ عَشَرَ',
  16: 'السَّادِسَ عَشَرَ',
  17: 'السَّابِعَ عَشَرَ',
  18: 'الثَّامِنَ عَشَرَ',
  19: 'التَّاسِعَ عَشَرَ',
  20: 'الْعِشْرُونَ',
};

const MASC_ONES_NOM = [
  '',
  'وَاحِدٌ',
  'اثْنَانِ',
  'ثَلَاثَةٌ',
  'أَرْبَعَةٌ',
  'خَمْسَةٌ',
  'سِتَّةٌ',
  'سَبْعَةٌ',
  'ثَمَانِيَةٌ',
  'تِسْعَةٌ',
];

const MASC_ONES_GEN = [
  '',
  'وَاحِدٍ',
  'اثْنَيْنِ',
  'ثَلَاثَةٍ',
  'أَرْبَعَةٍ',
  'خَمْسَةٍ',
  'سِتَّةٍ',
  'سَبْعَةٍ',
  'ثَمَانِيَةٍ',
  'تِسْعَةٍ',
];

const FEM_ONES_NOM = [
  '',
  'وَاحِدَةٌ',
  'اثْنَتَانِ',
  'ثَلَاثٌ',
  'أَرْبَعٌ',
  'خَمْسٌ',
  'سِتٌّ',
  'سَبْعٌ',
  'ثَمَانٍ',
  'تِسْعٌ',
];

const FEM_ONES_GEN = [
  '',
  'وَاحِدَةٍ',
  'اثْنَتَيْنِ',
  'ثَلَاثٍ',
  'أَرْبَعٍ',
  'خَمْسٍ',
  'سِتٍّ',
  'سَبْعٍ',
  'ثَمَانٍ',
  'تِسْعٍ',
];

const TENS_NOM = [
  '',
  'عَشَرَةٌ',
  'عِشْرُونَ',
  'ثَلَاثُونَ',
  'أَرْبَعُونَ',
  'خَمْسُونَ',
  'سِتُّونَ',
  'سَبْعُونَ',
  'ثَمَانُونَ',
  'تِسْعُونَ',
];

const TENS_GEN = [
  '',
  'عَشَرَةٍ',
  'عِشْرِينَ',
  'ثَلَاثِينَ',
  'أَرْبَعِينَ',
  'خَمْسِينَ',
  'سِتِّينَ',
  'سَبْعِينَ',
  'ثَمَانِينَ',
  'تِسْعِينَ',
];

const MASC_TEENS_NOM = [
  'عَشَرَةٌ',
  'أَحَدَ عَشَرَ',
  'اثْنَا عَشَرَ',
  'ثَلَاثَةَ عَشَرَ',
  'أَرْبَعَةَ عَشَرَ',
  'خَمْسَةَ عَشَرَ',
  'سِتَّةَ عَشَرَ',
  'سَبْعَةَ عَشَرَ',
  'ثَمَانِيَةَ عَشَرَ',
  'تِسْعَةَ عَشَرَ',
];

const MASC_TEENS_GEN = [
  'عَشَرَةٍ',
  'أَحَدَ عَشَرَ',
  'اثْنَيْ عَشَرَ',
  'ثَلَاثَةَ عَشَرَ',
  'أَرْبَعَةَ عَشَرَ',
  'خَمْسَةَ عَشَرَ',
  'سِتَّةَ عَشَرَ',
  'سَبْعَةَ عَشَرَ',
  'ثَمَانِيَةَ عَشَرَ',
  'تِسْعَةَ عَشَرَ',
];

const FEM_TEENS_NOM = [
  'عَشْرٌ',
  'إِحْدَى عَشْرَةَ',
  'اثْنَتَا عَشْرَةَ',
  'ثَلَاثَ عَشْرَةَ',
  'أَرْبَعَ عَشْرَةَ',
  'خَمْسَ عَشْرَةَ',
  'سِتَّ عَشْرَةَ',
  'سَبْعَ عَشْرَةَ',
  'ثَمَانِيَ عَشْرَةَ',
  'تِسْعَ عَشْرَةَ',
];

const FEM_TEENS_GEN = [
  'عَشْرٍ',
  'إِحْدَى عَشْرَةَ',
  'اثْنَتَيْ عَشْرَةَ',
  'ثَلَاثَ عَشْرَةَ',
  'أَرْبَعَ عَشْرَةَ',
  'خَمْسَ عَشْرَةَ',
  'سِتَّ عَشْرَةَ',
  'سَبْعَ عَشْرَةَ',
  'ثَمَانِيَ عَشْرَةَ',
  'تِسْعَ عَشْرَةَ',
];

const HUNDREDS_NOM = [
  '',
  'مِائَةٌ',
  'مِائَتَانِ',
  'ثَلَاثُمِائَةٍ',
  'أَرْبَعُمِائَةٍ',
  'خَمْسُمِائَةٍ',
  'سِتُّمِائَةٍ',
  'سَبْعُمِائَةٍ',
  'ثَمَانُمِائَةٍ',
  'تِسْعُمِائَةٍ',
];

const HUNDREDS_GEN = [
  '',
  'مِائَةٍ',
  'مِائَتَيْنِ',
  'ثَلَاثِمِائَةٍ',
  'أَرْبَعِمِائَةٍ',
  'خَمْسِمِائَةٍ',
  'سِتِّمِائَةٍ',
  'سَبْعِمِائَةٍ',
  'ثَمَانِمِائَةٍ',
  'تِسْعِمِائَةٍ',
];

const DIGIT_WORDS = [
  'صِفْر',
  'وَاحِد',
  'اثْنَان',
  'ثَلَاثَة',
  'أَرْبَعَة',
  'خَمْسَة',
  'سِتَّة',
  'سَبْعَة',
  'ثَمَانِيَة',
  'تِسْعَة',
];

function convertUnder1000(
  n: number,
  feminine: boolean,
  genitive: boolean
): string {
  const parts: string[] = [];
  const hundreds = Math.floor(n / 100);
  const rem = n % 100;

  if (hundreds > 0) {
    parts.push(genitive ? HUNDREDS_GEN[hundreds] : HUNDREDS_NOM[hundreds]);
  }

  if (rem > 0) {
    const onesTable = feminine
      ? genitive
        ? FEM_ONES_GEN
        : FEM_ONES_NOM
      : genitive
      ? MASC_ONES_GEN
      : MASC_ONES_NOM;
    const teensTable = feminine
      ? genitive
        ? FEM_TEENS_GEN
        : FEM_TEENS_NOM
      : genitive
      ? MASC_TEENS_GEN
      : MASC_TEENS_NOM;
    const tensTable = genitive ? TENS_GEN : TENS_NOM;

    if (rem < 10) {
      parts.push(onesTable[rem]);
    } else if (rem === 10) {
      parts.push(feminine ? (genitive ? 'عَشْرٍ' : 'عَشْرٌ') : tensTable[1]);
    } else if (rem < 20) {
      parts.push(teensTable[rem - 10]);
    } else {
      const ones = rem % 10;
      const tens = Math.floor(rem / 10);
      if (ones === 1 && feminine) {
        parts.push(`إِحْدَى وَ${tensTable[tens]}`);
      } else if (ones > 0) {
        parts.push(`${onesTable[ones]} وَ${tensTable[tens]}`);
      } else {
        parts.push(tensTable[tens]);
      }
    }
  }

  return parts.join(' وَ');
}

const THOUSAND_PLURAL_MASC_CONSTRUCT = [
  '',
  '',
  '',
  'ثَلَاثَةِ',
  'أَرْبَعَةِ',
  'خَمْسَةِ',
  'سِتَّةِ',
  'سَبْعَةِ',
  'ثَمَانِيَةِ',
  'تِسْعَةِ',
  'عَشَرَةِ',
];

export function arabicNumberToWords(
  value: number,
  opts: ArabicNumberOptions = {}
): string {
  const feminine = Boolean(opts.feminine);
  const genitive = Boolean(opts.genitive);

  if (!Number.isFinite(value) || value < 0) return '';
  const n = Math.floor(value);
  if (n === 0) return genitive ? 'صِفْرٍ' : 'صِفْرٌ';

  if (n >= 1_000_000) {
    return String(n)
      .split('')
      .map((d) => DIGIT_WORDS[Number(d)] ?? d)
      .join(' ');
  }

  const parts: string[] = [];
  const thousands = Math.floor(n / 1000);
  const rem = n % 1000;

  if (thousands > 0) {
    if (thousands === 1) {
      parts.push(genitive ? 'أَلْفٍ' : 'أَلْفٌ');
    } else if (thousands === 2) {
      parts.push(genitive ? 'أَلْفَيْنِ' : 'أَلْفَانِ');
    } else if (thousands <= 10) {
      const prefix = THOUSAND_PLURAL_MASC_CONSTRUCT[thousands];
      const nomPrefix = genitive ? prefix : prefix.replace(/ِ$/, 'ُ');
      parts.push(`${nomPrefix} آلَافٍ`);
    } else if (thousands < 100) {
      parts.push(`${convertUnder1000(thousands, false, genitive)} أَلْفًا`);
    } else {
      parts.push(`${convertUnder1000(thousands, false, genitive)} أَلْفٍ`);
    }
  }

  if (rem > 0) {
    parts.push(convertUnder1000(rem, feminine, genitive));
  }

  return parts.join(' وَ');
}

export function arabicOrdinalVolume(vol: number): string {
  if (ORDINAL_VOLUMES[vol]) {
    return `الْجُزْءُ ${ORDINAL_VOLUMES[vol]}`;
  }
  return `الْجُزْءُ ${arabicNumberToWords(vol, { feminine: false, genitive: false })}`;
}

export function formatRepeatCountPhrase(count: number): string {
  if (count <= 1) return '';
  if (count === 2) return 'يُقَالُ مَرَّتَيْنِ.';
  if (count === 3) return 'يُقَالُ ثَلَاثَ مَرَّاتٍ.';
  if (count === 4) return 'يُقَالُ أَرْبَعَ مَرَّاتٍ.';
  if (count === 5) return 'يُقَالُ خَمْسَ مَرَّاتٍ.';
  if (count === 6) return 'يُقَالُ سِتَّ مَرَّاتٍ.';
  if (count === 7) return 'يُقَالُ سَبْعَ مَرَّاتٍ.';
  if (count === 8) return 'يُقَالُ ثَمَانِيَ مَرَّاتٍ.';
  if (count === 9) return 'يُقَالُ تِسْعَ مَرَّاتٍ.';
  if (count === 10) return 'يُقَالُ عَشْرَ مَرَّاتٍ.';
  if (count === 33) return 'يُقَالُ ثَلَاثًا وَثَلَاثِينَ مَرَّةً.';
  if (count === 34) return 'يُقَالُ أَرْبَعًا وَثَلَاثِينَ مَرَّةً.';
  if (count === 70) return 'يُقَالُ سَبْعِينَ مَرَّةً.';
  if (count === 100) return 'يُقَالُ مِائَةَ مَرَّةٍ.';
  if (count < 100) {
    const tens = Math.floor(count / 10);
    const ones = count % 10;
    const femAccOnes = [
      '',
      'وَاحِدَةً',
      'اثْنَتَيْنِ',
      'ثَلَاثًا',
      'أَرْبَعًا',
      'خَمْسًا',
      'سِتًّا',
      'سَبْعًا',
      'ثَمَانِيًا',
      'تِسْعًا',
    ];
    if (count < 20) {
      return `يُقَالُ ${FEM_TEENS_GEN[count - 10]} مَرَّةً.`;
    }
    const tensWord = TENS_GEN[tens];
    if (ones === 0) return `يُقَالُ ${tensWord} مَرَّةً.`;
    return `يُقَالُ ${femAccOnes[ones]} وَ${tensWord} مَرَّةً.`;
  }
  return `يُقَالُ ${arabicNumberToWords(count, { feminine: true, genitive: true })} مَرَّةً.`;
}

function stripDiacriticsSimple(s: string): string {
  return s.replace(/[\u064B-\u065F\u0670]/g, '');
}

/**
 * Converts a numeric token string into Arabic words, respecting leading zeros
 * (e.g. "05") so no digit order is ever lost or reversed.
 */
function numberTokenToWords(
  token: string,
  opts: ArabicNumberOptions
): string {
  if (token.length > 1 && token.startsWith('0')) {
    return token
      .split('')
      .map((d) => DIGIT_WORDS[Number(d)] ?? d)
      .join(' ');
  }
  const num = Number(token);
  return arabicNumberToWords(num, opts);
}

/**
 * Deterministically converts ALL Arabic citation patterns (volume/page, page
 * abbreviations, ranges, hadith/ayah numbers, attached "و" prefixes, and any
 * leftover digits) into fully vocalized Arabic words.
 */
export function convertArabicSpeechNumbers(raw: string): string {
  let s = normalizeWesternDigits(raw);
  if (!/\d/.test(s)) return s;

  // 1) Volume / page references such as "11/ 113", "3/ 39", "1/ 128-129", "و5/ 493"
  // Avoid adding awkward commas before "و" or right after the page when followed by prose.
  s = s.replace(
    /(^|[\s،,.])(و\s*)?(\d{1,2})\s*\/\s*(\d{1,5})(?:\s*[-–—]\s*(\d{1,5}))?/g,
    (match, lead, waw, volStr, p1, p2) => {
      const vol = Number(volStr);
      if (vol <= 0 || vol > 50) return match;
      const volWord = arabicOrdinalVolume(vol);
      const p1Word = numberTokenToWords(p1, { feminine: true, genitive: true });
      const hasWaw = Boolean(waw);
      const trimmedLead = lead === '' || lead === ' ' ? '' : lead;
      const prefix = hasWaw
        ? `${trimmedLead ? `${trimmedLead} ` : ' '}و${volWord}`
        : `${trimmedLead && /[،.]$/.test(trimmedLead) ? `${trimmedLead} ` : '، '}${volWord}`;
      if (p2) {
        const p2Word = numberTokenToWords(p2, { feminine: true, genitive: true });
        return `${prefix}، مِنْ صَفْحَةِ ${p1Word} إِلَى ${p2Word} `;
      }
      return `${prefix}، صَفْحَةُ ${p1Word} `;
    }
  );

  // 2) "ص 39" / "ص. 39" / "ص39" with optional range "ص 39-40"
  s = s.replace(
    /(^|[\s،,.])(و\s*)?ص\.?\s*(\d{1,5})(?:\s*[-–—]\s*(\d{1,5}))?/g,
    (_match, lead, waw, p1, p2) => {
      const p1Word = numberTokenToWords(p1, { feminine: true, genitive: true });
      if (p2) {
        const p2Word = numberTokenToWords(p2, { feminine: true, genitive: true });
        return `${lead}${waw ? 'وَمِنْ' : 'مِنْ'} صَفْحَةِ ${p1Word} إِلَى ${p2Word}`;
      }
      const prefix = waw ? `${lead}وَصَفْحَةُ` : `${lead}صَفْحَةُ`;
      return `${prefix} ${p1Word}`;
    }
  );

  // 3) Diacritic-tolerant "برقم N" / "رقم N" (including optional range "برقم 296-298")
  const DIAC = '[\\u064B-\\u065F\\u0670]*';
  const raqamRangeRe = new RegExp(
    `(ب${DIAC})?(ر${DIAC}ق${DIAC}م${DIAC})\\s*(\\d{1,6})(?:\\s*[-–—]\\s*(\\d{1,6}))?`,
    'g'
  );
  s = s.replace(raqamRangeRe, (_match, bi, raqam, n1, n2) => {
    const n1Word = numberTokenToWords(n1, { feminine: false, genitive: true });
    if (n2) {
      const n2Word = numberTokenToWords(n2, { feminine: false, genitive: true });
      return `مِنْ رَقْمِ ${n1Word} إِلَى ${n2Word}`;
    }
    const label = bi ? 'بِرَقْمِ' : stripDiacriticsSimple(raqam) === 'رقم' ? 'رَقْمِ' : raqam;
    return `${label} ${n1Word}`;
  });

  // 4) Remaining ranges such as "190 – 200", "285-286", "98-99"
  s = s.replace(
    /(\d{1,6})\s*[-–—]\s*(\d{1,6})/g,
    (_match, n1, n2, offset, whole) => {
      const before = stripDiacriticsSimple(whole.slice(Math.max(0, offset - 25), offset));
      const isFem = /صفحة|آية|اية|آيتان|ايتان|سورة|الآية|الآيتان/.test(before);
      const n1Word = numberTokenToWords(n1, { feminine: isFem, genitive: true });
      const n2Word = numberTokenToWords(n2, { feminine: isFem, genitive: true });
      return `مِنْ ${n1Word} إِلَى ${n2Word}`;
    }
  );

  // 5) Handle conjunction "و" directly attached to digits (e.g., "و390 و414")
  s = s.replace(
    /(^|[\s،,.])و(\d{1,6})/g,
    (_match, lead, digits, offset, whole) => {
      const before = stripDiacriticsSimple(whole.slice(Math.max(0, offset - 60), offset));
      const isFem = /صفحة|آية|اية|الآية|آيتان/.test(before);
      const isGen = /صفحة|برقم|رقم|من|إلى|الى|و/.test(before);
      const word = numberTokenToWords(digits, { feminine: isFem, genitive: isGen });
      return `${lead}وَ${word}`;
    }
  );

  // 6) Final catch-all: convert EVERY remaining digit sequence into vocalized Arabic words
  s = s.replace(/\d+/g, (digits, offset, whole) => {
    const before = stripDiacriticsSimple(whole.slice(Math.max(0, offset - 35), offset));
    const isFem = /صفحة|آية|اية|الآية|آيتان|ايتان|مرات|مرة/.test(before);
    const isGen = /صفحة|برقم|رقم|من|إلى|الى|في|عن|بعد|قبل|سنة/.test(before);
    return numberTokenToWords(digits, { feminine: isFem, genitive: isGen });
  });

  return s
    .replace(/^[،\s]+/, '')
    .replace(/\s+([،.])/g, '$1')
    .replace(/([،.])([^\s])/g, '$1 $2')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}
