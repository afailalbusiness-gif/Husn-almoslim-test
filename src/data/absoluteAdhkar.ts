import type { AbsoluteDhikrCategory, LanguageCode } from '../types/hisn';

type NonArabicLang = Exclude<LanguageCode, 'ar'>;

export interface AbsoluteDhikrOption {
  text: string;
  reference: string;
  category: Exclude<AbsoluteDhikrCategory, 'custom' | 'auto'>;
  translations: Record<NonArabicLang, string>;
}

export const TARGET_COUNT_CHOICES = [5, 10, 15, 20, 30, 33, 50, 100] as const;

export const ABSOLUTE_ADHKAR_POOL: Record<
  Exclude<AbsoluteDhikrCategory, 'custom' | 'auto'>,
  AbsoluteDhikrOption[]
> = {
  baqiyat: [
    {
      category: 'baqiyat',
      text: 'سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ.',
      reference: 'صحيح مسلم',
      translations: {
        en: 'Glory be to Allah, all praise is due to Allah, there is no deity worthy of worship except Allah, and Allah is the Greatest.',
        fr: 'Gloire à Allah, louange à Allah, il n’y a de divinité digne d’adoration qu’Allah, et Allah est le Plus Grand.',
        es: 'Gloria a Allah, alabado sea Allah, no hay más divinidad que Allah y Allah es el Más Grande.',
        tr: 'Allah’ı tenzih ederim, hamd Allah’adır, Allah’tan başka ilah yoktur ve Allah en büyüktür.',
        ur: 'اللہ پاک ہے، تمام تعریفیں اللہ کے لیے ہیں، اللہ کے سوا کوئی معبود نہیں اور اللہ سب سے بڑا ہے۔',
        id: 'Mahasuci Allah, segala puji bagi Allah, tiada tuhan selain Allah, dan Allah Mahabesar.',
      },
    },
    {
      category: 'baqiyat',
      text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ.',
      reference: 'متفق عليه',
      translations: {
        en: 'Glory be to Allah and praise Him; glory be to Allah, the Supreme.',
        fr: 'Gloire et louange à Allah ; gloire à Allah le Tout-Puissant.',
        es: 'Gloria y alabanza a Allah; gloria a Allah el Magnífico.',
        tr: 'Allah’a hamd ile tesbih ederim; yüce Allah’ı tüm noksanlıklardan tenzih ederim.',
        ur: 'اللہ اپنی حمد کے ساتھ پاک ہے، عظمت والا اللہ پاک ہے۔',
        id: 'Mahasuci Allah dengan memuji-Nya; Mahasuci Allah Yang Maha Agung.',
      },
    },
    {
      category: 'baqiyat',
      text: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.',
      reference: 'متفق عليه',
      translations: {
        en: 'There is no deity worthy of worship except Allah alone without partner; to Him belongs the dominion and all praise, and He is over all things Omnipotent.',
        fr: 'Il n’y a de divinité qu’Allah Seul sans associé ; à Lui la royauté et la louange, et Il est Omnipotent.',
        es: 'No hay más divinidad que Allah Único sin asociados; Suyo es el dominio y la alabanza, y Él es Todopoderoso.',
        tr: 'Allah’tan başka ilah yoktur, O tektir ve ortağı yoktur. Mülk O’nundur, hamd O’nadır ve O her şeye kadirdir.',
        ur: 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے اس کا کوئی شریک نہیں، اسی کی بادشاہت اور اسی کے لیے تمام تعریف ہے اور وہ ہر چیز پر قادر ہے۔',
        id: 'Tiada tuhan selain Allah Yang Maha Esa tanpa sekutu; milik-Nya kerajaan dan segala puji, dan Dia Mahakuasa atas segala sesuatu.',
      },
    },
    {
      category: 'baqiyat',
      text: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ: عَدَدَ خَلْقِهِ، وَرِضَا نَفْسِهِ، وَزِنَةَ عَرْشِهِ، وَمِدَادَ كَلِمَاتِهِ.',
      reference: 'صحيح مسلم',
      translations: {
        en: 'Glory and praise be to Allah as many times as His creation, as much as pleases Him, as heavy as His Throne, and as vast as the ink of His words.',
        fr: 'Gloire et louange à Allah autant de fois que Ses créatures, selon Sa satisfaction, le poids de Son Trône et l’encre de Ses paroles.',
        es: 'Gloria y alabanza a Allah tantas veces como Su creación, cuanto Le complazca, el peso de Su Trono y la tinta de Sus palabras.',
        tr: 'Yaratıklarının sayısınca, kendisinin hoşnut olacağı kadar, Arş’ının ağırlığınca ve kelimelerinin mürekkebince Allah’a hamd ile tesbih ederim.',
        ur: 'اللہ اپنی حمد کے ساتھ پاک ہے، اس کی مخلوق کی تعداد، اس کی رضا، اس کے عرش کے وزن اور اس کے کلمات کی سیاہی کے برابر۔',
        id: 'Mahasuci Allah dengan memuji-Nya sebanyak bilangan ciptaan-Nya, sejauh keridhaan-Nya, seberat Arsy-Nya, dan sebanyak tinta kalimat-Nya.',
      },
    },
  ],
  salawat: [
    {
      category: 'salawat',
      text: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ.',
      reference: 'صحيح مسلم',
      translations: {
        en: 'O Allah, send Your prayers and peace upon our Prophet Muhammad.',
        fr: 'Ô Allah, accorde Ta grâce et Ta paix à notre Prophète Mouhammad.',
        es: 'Oh Allah, envía Tus bendiciones y paz sobre nuestro Profeta Muhammad.',
        tr: 'Allah’ım, Peygamberimiz Muhammed’e salat ve selam eyle.',
        ur: 'اے اللہ! ہمارے نبی محمد ﷺ پر درود و سلام نازل فرما۔',
        id: 'Ya Allah, limpahkanlah shalawat dan salam kepada Nabi kami Muhammad.',
      },
    },
    {
      category: 'salawat',
      text: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ كَمَا صَلَّيْتَ عَلَى إِبْرَاهِيمَ وَعَلَى آلِ إِبْرَاهِيمَ إِنَّكَ حَمِيدٌ مَجِيدٌ.',
      reference: 'متفق عليه',
      translations: {
        en: 'O Allah, exalt Muhammad and the family of Muhammad as You exalted Ibrahim and the family of Ibrahim; indeed You are Praiseworthy and Glorious.',
        fr: 'Ô Allah, prie sur Mouhammad et la famille de Mouhammad comme Tu as prié sur Ibrahim et sa famille ; Tu es certes Digne de louange et de gloire.',
        es: 'Oh Allah, bendice a Muhammad y a la familia de Muhammad como bendijiste a Ibrahim y su familia; en verdad eres Digno de alabanza y glorioso.',
        tr: 'Allah’ım, İbrahim’e ve ailesine rahmet ettiğin gibi Muhammed’e ve ailesine de rahmet eyle; şüphesiz Sen övülmeye layık ve yücesin.',
        ur: 'اے اللہ! محمد ﷺ اور آلِ محمد پر رحمت نازل فرما جیسے تو نے ابراہیمؑ اور آلِ ابراہیم پر فرمائی، بے شک تو قابلِ تعریف اور بزرگی والا ہے۔',
        id: 'Ya Allah, limpahkanlah rahmat kepada Muhammad dan keluarganya sebagaimana Engkau melimpahkan rahmat kepada Ibrahim dan keluarganya; sungguh Engkau Maha Terpuji lagi Maha Mulia.',
      },
    },
  ],
  istighfar: [
    {
      category: 'istighfar',
      text: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ.',
      reference: 'البخاري ومسلم',
      translations: {
        en: 'I seek the forgiveness of Allah, the Almighty, and I repent to Him.',
        fr: 'Je demande pardon à Allah le Tout-Puissant et je me repens à Lui.',
        es: 'Pido perdón a Allah el Grandioso y me arrepiento ante Él.',
        tr: 'Yüce Allah’tan bağışlanma diler ve O’na tövbe ederim.',
        ur: 'میں عظمت والے اللہ سے مغفرت طلب کرتا ہوں اور اسی کی طرف توبہ کرتا ہوں۔',
        id: 'Aku memohon ampunan kepada Allah Yang Maha Agung dan bertobat kepada-Nya.',
      },
    },
    {
      category: 'istighfar',
      text: 'أَسْتَغْفِرُ اللَّهَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيَّ الْقَيُّومَ وَأَتُوبُ إِلَيْهِ.',
      reference: 'أبو داود والترمذي',
      translations: {
        en: 'I seek forgiveness from Allah, there is no deity except Him, the Ever-Living, the Sustainer of all, and I turn to Him in repentance.',
        fr: 'Je demande pardon à Allah, nul n’est digne d’être adoré que Lui, le Vivant, l’Immuable, et je me repens à Lui.',
        es: 'Pido perdón a Allah, no hay divinidad sino Él, el Viviente, el Sustentador, y me arrepiento ante Él.',
        tr: 'Kendisinden başka ilah olmayan, Hayy ve Kayyum olan Allah’tan bağışlanma diler, O’na tövbe ederim.',
        ur: 'میں اس اللہ سے مغفرت مانگتا ہوں جس کے سوا کوئی معبود نہیں، جو زندہ و قائم ہے، اور میں اسی کی طرف توبہ کرتا ہوں۔',
        id: 'Aku memohon ampun kepada Allah yang tiada tuhan selain Dia, Yang Mahahidup lagi terus-menerus mengurus makhluk-Nya, dan aku bertobat kepada-Nya.',
      },
    },
    {
      category: 'istighfar',
      text: 'رَبِّ اغْفِرْ لِي وَتُبْ عَلَيَّ إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ.',
      reference: 'أبو داود والترمذي',
      translations: {
        en: 'My Lord, forgive me and accept my repentance; truly You are the Acceptor of Repentance, the Most Merciful.',
        fr: 'Seigneur, pardonne-moi et accepte mon repentir ; Tu es certes Celui qui accueille le repentir, le Miséricordieux.',
        es: 'Señor mío, perdóname y acepta mi arrepentimiento; en verdad Tú eres Quien acepta el arrepentimiento, el Misericordioso.',
        tr: 'Rabbim, beni bağışla ve tövbemi kabul et; şüphesiz Sen tövbeleri çokça kabul eden ve çok merhamet edensin.',
        ur: 'اے میرے رب! مجھے بخش دے اور میری توبہ قبول فرما، بے شک تو ہی توبہ قبول کرنے والا اور نہایت رحم والا ہے۔',
        id: 'Ya Tuhanku, ampunilah aku dan terimalah tobatku; sesungguhnya Engkau Maha Penerima tobat lagi Maha Penyayang.',
      },
    },
  ],
  hawqala: [
    {
      category: 'hawqala',
      text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ.',
      reference: 'البخاري ومسلم',
      translations: {
        en: 'There is neither might nor power except through Allah, the Most High, the Almighty.',
        fr: 'Il n’y a de force ni de puissance qu’en Allah le Très-Haut, le Tout-Puissant.',
        es: 'No hay poder ni fuerza sino en Allah, el Altísimo, el Grandioso.',
        tr: 'Yüce ve azamet sahibi Allah’ın yardımı olmadan hiçbir güç ve kuvvet yoktur.',
        ur: 'نیکی کرنے کی طاقت اور برائی سے بچنے کی قوت صرف بلند و عظمت والے اللہ ہی کی توفیق سے ہے۔',
        id: 'Tiada daya dan upaya melainkan dengan pertolongan Allah Yang Mahatinggi lagi Maha Agung.',
      },
    },
    {
      category: 'hawqala',
      text: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.',
      reference: 'متفق عليه',
      translations: {
        en: 'There is no might nor power except with Allah.',
        fr: 'Il n’y a de force ni de puissance qu’en Allah.',
        es: 'No hay poder ni fuerza sino con Allah.',
        tr: 'Allah’tan başka güç ve kuvvet kaynağı yoktur.',
        ur: 'اللہ کے سوا کوئی طاقت اور کوئی قوت نہیں۔',
        id: 'Tiada daya dan upaya melainkan dengan pertolongan Allah.',
      },
    },
  ],
  jawami: [
    {
      category: 'jawami',
      text: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.',
      reference: 'متفق عليه',
      translations: {
        en: 'Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.',
        fr: 'Seigneur, accorde-nous un bien ici-bas et un bien dans l’au-delà, et préserve-nous du châtiment du Feu.',
        es: 'Señor nuestro, concédenos el bien en esta vida y el bien en la otra, y protégenos del castigo del Fuego.',
        tr: 'Rabbimiz! Bize dünyada da ahirette de iyilik ver ve bizi ateşin azabından koru.',
        ur: 'اے ہمارے رب! ہمیں دنیا میں بھی بھلائی عطا فرما اور آخرت میں بھی بھلائی، اور ہمیں آگ کے عذاب سے بچا لے۔',
        id: 'Ya Tuhan kami, berilah kami kebaikan di dunia dan kebaikan di akhirat, serta peliharalah kami dari siksa neraka.',
      },
    },
    {
      category: 'jawami',
      text: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ.',
      reference: 'أبو داود والنسائي',
      translations: {
        en: 'O Allah, help me to remember You, thank You, and worship You in the best manner.',
        fr: 'Ô Allah, aide-moi à T’invoquer, à Te remercier et à T’adorer de la meilleure manière.',
        es: 'Oh Allah, ayúdame a recordarte, agradecerte y adorarte de la mejor manera.',
        tr: 'Allah’ım, Seni zikretmekte, Sana şükretmekte ve Sana güzelce ibadet etmekte bana yardım et.',
        ur: 'اے اللہ! اپنے ذکر، اپنے شکر اور اپنی بہترین عبادت میں میری مدد فرما۔',
        id: 'Ya Allah, tolonglah aku untuk selalu mengingat-Mu, bersyukur kepada-Mu, dan beribadah kepada-Mu dengan baik.',
      },
    },
    {
      category: 'jawami',
      text: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ.',
      reference: 'النسائي والحاكم',
      translations: {
        en: 'O Ever-Living, O Sustainer, in Your mercy I seek relief; rectify all my affairs and do not leave me to myself even for the blink of an eye.',
        fr: 'Ô Vivant, Ô Immuable, j’implore secours par Ta miséricorde ; réforme toutes mes affaires et ne me laisse pas à moi-même un seul instant.',
        es: 'Oh Viviente, oh Sustentador, en Tu misericordia busco auxilio; corrige todos mis asuntos y no me dejes a mi suerte ni un abrir y cerrar de ojos.',
        tr: 'Ey Hayy ve Kayyum olan Allah’ım, rahmetinle yardım diliyorum; bütün işlerimi düzelt ve beni göz açıp kapayıncaya kadar bile nefsime bırakma.',
        ur: 'اے زندہ و قائم رہنے والے! تیری رحمت سے مدد مانگتا ہوں، میرے سارے معاملات سنوار دے اور پلک جھپکنے کے برابر بھی مجھے میرے نفس کے سپرد نہ کر۔',
        id: 'Wahai Yang Mahahidup lagi terus-menerus mengurus makhluk-Nya, dengan rahmat-Mu aku memohon pertolongan; perbaikilah segala urusanku dan jangan Engkau serahkan aku kepada diriku sendiri sekejap mata pun.',
      },
    },
    {
      category: 'jawami',
      text: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ.',
      reference: 'ابن ماجه وأبو داود',
      translations: {
        en: 'O Allah, I ask You for pardon and well-being in this world and in the Hereafter.',
        fr: 'Ô Allah, je Te demande le pardon et la préservation en ce monde et dans l’au-delà.',
        es: 'Oh Allah, Te pido perdón y bienestar en esta vida y en la otra.',
        tr: 'Allah’ım, Senden dünyada ve ahirette af ve afiyet dilerim.',
        ur: 'اے اللہ! میں تجھ سے دنیا اور آخرت میں معافی اور عافیت کا سوال کرتا ہوں۔',
        id: 'Ya Allah, sesungguhnya aku memohon kepada-Mu ampunan dan keselamatan di dunia dan di akhirat.',
      },
    },
  ],
};

export function pickRandomTargetCount(): number {
  return TARGET_COUNT_CHOICES[Math.floor(Math.random() * TARGET_COUNT_CHOICES.length)];
}

export function pickAbsoluteDhikr(
  category: AbsoluteDhikrCategory,
  customText?: string,
  language: LanguageCode = 'ar'
): { text: string; meaning?: string; reference?: string; category: AbsoluteDhikrCategory } {
  if (category === 'custom' && customText && customText.trim()) {
    return {
      category: 'custom',
      text: customText.trim(),
    };
  }

  const allCategories: Exclude<AbsoluteDhikrCategory, 'custom' | 'auto'>[] = [
    'baqiyat',
    'salawat',
    'istighfar',
    'hawqala',
    'jawami',
  ];

  const resolvedCat: Exclude<AbsoluteDhikrCategory, 'custom' | 'auto'> =
    category === 'auto'
      ? allCategories[Math.floor(Math.random() * allCategories.length)]
      : category === 'custom'
        ? 'baqiyat'
        : category;
  const list = ABSOLUTE_ADHKAR_POOL[resolvedCat];
  const chosen = list[Math.floor(Math.random() * list.length)];
  return {
    category: resolvedCat,
    text: chosen.text,
    meaning: language === 'ar' ? undefined : chosen.translations[language],
    reference: chosen.reference,
  };
}
