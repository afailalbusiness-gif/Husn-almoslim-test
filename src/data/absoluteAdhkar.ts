import type { AbsoluteDhikrCategory } from '../types/hisn';

export interface AbsoluteDhikrOption {
  text: string;
  reference: string;
  category: Exclude<AbsoluteDhikrCategory, 'custom'>;
}

export const TARGET_COUNT_CHOICES = [5, 10, 15, 20] as const;

export const ABSOLUTE_ADHKAR_POOL: Record<
  Exclude<AbsoluteDhikrCategory, 'custom'>,
  AbsoluteDhikrOption[]
> = {
  baqiyat: [
    {
      category: 'baqiyat',
      text: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
      reference: 'صحيح مسلم',
    },
    {
      category: 'baqiyat',
      text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ.',
      reference: 'متفق عليه',
    },
    {
      category: 'baqiyat',
      text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
      reference: 'متفق عليه',
    },
    {
      category: 'baqiyat',
      text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ: عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ.',
      reference: 'صحيح مسلم',
    },
  ],
  salawat: [
    {
      category: 'salawat',
      text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
      reference: 'صحيح مسلم',
    },
    {
      category: 'salawat',
      text: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ.',
      reference: 'متفق عليه',
    },
  ],
  istighfar: [
    {
      category: 'istighfar',
      text: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.',
      reference: 'البخاري ومسلم',
    },
    {
      category: 'istighfar',
      text: 'أَسْتَغْفِرُ اللَّهَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ.',
      reference: 'أبو داود والترمذي',
    },
    {
      category: 'istighfar',
      text: 'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ.',
      reference: 'أبو داود والترمذي',
    },
  ],
  hawqala: [
    {
      category: 'hawqala',
      text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ.',
      reference: 'البخاري ومسلم',
    },
    {
      category: 'hawqala',
      text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.',
      reference: 'متفق عليه',
    },
  ],
  jawami: [
    {
      category: 'jawami',
      text: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.',
      reference: 'متفق عليه',
    },
    {
      category: 'jawami',
      text: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
      reference: 'أبو داود والنسائي',
    },
    {
      category: 'jawami',
      text: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ.',
      reference: 'النسائي والحاكم',
    },
    {
      category: 'jawami',
      text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ.',
      reference: 'ابن ماجه وأبو داود',
    },
  ],
};

export function pickRandomTargetCount(): number {
  return TARGET_COUNT_CHOICES[Math.floor(Math.random() * TARGET_COUNT_CHOICES.length)];
}

export function pickAbsoluteDhikr(
  category: AbsoluteDhikrCategory,
  customText?: string
): { text: string; reference?: string; category: AbsoluteDhikrCategory } {
  if (category === 'custom' && customText && customText.trim()) {
    return {
      category: 'custom',
      text: customText.trim(),
    };
  }

  const resolvedCat: Exclude<AbsoluteDhikrCategory, 'custom'> =
    category === 'custom' ? 'baqiyat' : category;
  const list = ABSOLUTE_ADHKAR_POOL[resolvedCat];
  const chosen = list[Math.floor(Math.random() * list.length)];
  return {
    category: resolvedCat,
    text: chosen.text,
    reference: chosen.reference,
  };
}
