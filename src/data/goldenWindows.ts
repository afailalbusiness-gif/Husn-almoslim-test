import type { LanguageCode } from '../types/hisn';
import type { GoldenWindowType } from '../utils/solarTime';
import type { SunnahCheckKey } from '../utils/sunnahStorage';

export interface GoldenDuaItem {
  arabic: string;
  meaning?: string;
  reference: string;
}

export interface GoldenWindowCopy {
  modalTitle: string;
  modalSubtitle: string;
  duas: GoldenDuaItem[];
}

export interface SunnahChecklistItemMeta {
  key: SunnahCheckKey;
  label: string;
  rakatsLabel: string;
  rakats: number;
  isRawatib: boolean;
}

type NonArabicLang = Exclude<LanguageCode, 'ar'>;

const CHECKLIST_LABELS: Record<
  LanguageCode,
  Record<Exclude<SunnahCheckKey, 'asrWindow'>, { label: string; rakatsLabel: string }>
> = {
  ar: {
    fajr: { label: 'سُنة الفجر القبلية', rakatsLabel: '2 ركعتان' },
    duha: { label: 'صلاة الضحى', rakatsLabel: '2 ركعتان فأكثر' },
    dhuhrPre: { label: 'سُنة الظهر القبلية', rakatsLabel: '4 ركعات' },
    dhuhrPost: { label: 'سُنة الظهر البعدية', rakatsLabel: '2 ركعتان' },
    maghrib: { label: 'سُنة المغرب البعدية', rakatsLabel: '2 ركعتان' },
    isha: { label: 'سُنة العشاء البعدية', rakatsLabel: '2 ركعتان' },
    witr: { label: 'صلاة الوتر', rakatsLabel: 'وتر الليل' },
  },
  en: {
    fajr: { label: 'Fajr Sunnah (Before)', rakatsLabel: '2 Rak‘ahs' },
    duha: { label: 'Duha Prayer', rakatsLabel: '2+ Rak‘ahs' },
    dhuhrPre: { label: 'Dhuhr Sunnah (Before)', rakatsLabel: '4 Rak‘ahs' },
    dhuhrPost: { label: 'Dhuhr Sunnah (After)', rakatsLabel: '2 Rak‘ahs' },
    maghrib: { label: 'Maghrib Sunnah (After)', rakatsLabel: '2 Rak‘ahs' },
    isha: { label: 'Isha Sunnah (After)', rakatsLabel: '2 Rak‘ahs' },
    witr: { label: 'Witr Prayer', rakatsLabel: '1–3 Rak‘ahs' },
  },
  fr: {
    fajr: { label: 'Sunna Fajr (Avant)', rakatsLabel: '2 Rak‘at' },
    duha: { label: 'Prière de Douha', rakatsLabel: '2+ Rak‘at' },
    dhuhrPre: { label: 'Sunna Dhuhr (Avant)', rakatsLabel: '4 Rak‘at' },
    dhuhrPost: { label: 'Sunna Dhuhr (Après)', rakatsLabel: '2 Rak‘at' },
    maghrib: { label: 'Sunna Maghrib (Après)', rakatsLabel: '2 Rak‘at' },
    isha: { label: 'Sunna Isha (Après)', rakatsLabel: '2 Rak‘at' },
    witr: { label: 'Prière du Witr', rakatsLabel: '1–3 Rak‘at' },
  },
  es: {
    fajr: { label: 'Sunnah del Fajr (Antes)', rakatsLabel: '2 Rakaat' },
    duha: { label: 'Oración del Duha', rakatsLabel: '2+ Rakaat' },
    dhuhrPre: { label: 'Sunnah del Dhuhr (Antes)', rakatsLabel: '4 Rakaat' },
    dhuhrPost: { label: 'Sunnah del Dhuhr (Después)', rakatsLabel: '2 Rakaat' },
    maghrib: { label: 'Sunnah del Magrib (Después)', rakatsLabel: '2 Rakaat' },
    isha: { label: 'Sunnah del Isha (Después)', rakatsLabel: '2 Rakaat' },
    witr: { label: 'Oración del Witr', rakatsLabel: '1–3 Rakaat' },
  },
  tr: {
    fajr: { label: 'Sabah Sünneti (İlk)', rakatsLabel: '2 Rekât' },
    duha: { label: 'Kuşluk (Duha) Namazı', rakatsLabel: '2+ Rekât' },
    dhuhrPre: { label: 'Öğle Sünneti (İlk)', rakatsLabel: '4 Rekât' },
    dhuhrPost: { label: 'Öğle Sünneti (Son)', rakatsLabel: '2 Rekât' },
    maghrib: { label: 'Akşam Sünneti (Son)', rakatsLabel: '2 Rekât' },
    isha: { label: 'Yatsı Sünneti (Son)', rakatsLabel: '2 Rekât' },
    witr: { label: 'Vitir Namazı', rakatsLabel: '1–3 Rekât' },
  },
  ur: {
    fajr: { label: 'فجر کی سنتیں (قبل)', rakatsLabel: '2 رکعت' },
    duha: { label: 'نمازِ چاشت (ضحیٰ)', rakatsLabel: '2+ رکعت' },
    dhuhrPre: { label: 'ظہر کی سنتیں (قبل)', rakatsLabel: '4 رکعت' },
    dhuhrPost: { label: 'ظہر کی سنتیں (بعد)', rakatsLabel: '2 رکعت' },
    maghrib: { label: 'مغرب کی سنتیں (بعد)', rakatsLabel: '2 رکعت' },
    isha: { label: 'عشاء کی سنتیں (بعد)', rakatsLabel: '2 رکعت' },
    witr: { label: 'نمازِ وتر', rakatsLabel: '1–3 رکعت' },
  },
  id: {
    fajr: { label: 'Sunnah Qabliyah Subuh', rakatsLabel: '2 Rakaat' },
    duha: { label: 'Shalat Dhuha', rakatsLabel: '2+ Rakaat' },
    dhuhrPre: { label: 'Sunnah Qabliyah Dzuhur', rakatsLabel: '4 Rakaat' },
    dhuhrPost: { label: 'Sunnah Ba’diyah Dzuhur', rakatsLabel: '2 Rakaat' },
    maghrib: { label: 'Sunnah Ba’diyah Maghrib', rakatsLabel: '2 Rakaat' },
    isha: { label: 'Sunnah Ba’diyah Isya', rakatsLabel: '2 Rakaat' },
    witr: { label: 'Shalat Witir', rakatsLabel: '1–3 Rakaat' },
  },
};

export function getSunnahChecklistMeta(lang: LanguageCode): SunnahChecklistItemMeta[] {
  const dict = CHECKLIST_LABELS[lang] ?? CHECKLIST_LABELS.ar;
  return [
    { key: 'fajr', ...dict.fajr, rakats: 2, isRawatib: true },
    { key: 'duha', ...dict.duha, rakats: 0, isRawatib: false },
    { key: 'dhuhrPre', ...dict.dhuhrPre, rakats: 4, isRawatib: true },
    { key: 'dhuhrPost', ...dict.dhuhrPost, rakats: 2, isRawatib: true },
    { key: 'maghrib', ...dict.maghrib, rakats: 2, isRawatib: true },
    { key: 'isha', ...dict.isha, rakats: 2, isRawatib: true },
    { key: 'witr', ...dict.witr, rakats: 0, isRawatib: false },
  ];
}

interface LocalizedWindowTemplate {
  titles: Record<LanguageCode, string>;
  subtitles: Record<LanguageCode, string>;
  fridayTitles?: Record<LanguageCode, string>;
  fridaySubtitles?: Record<LanguageCode, string>;
  duas: Array<{
    arabic: string;
    reference: Record<LanguageCode, string>;
    meanings: Record<NonArabicLang, string>;
  }>;
}

const WINDOW_TEMPLATES: Record<GoldenWindowType, LocalizedWindowTemplate> = {
  fajr: {
    titles: {
      ar: 'ركعتا سُنّة الفجر وأذكار البكور',
      en: 'Fajr Sunnah & Dawn Supplications',
      fr: 'Sunna du Fajr et Invocations de l’Aube',
      es: 'Sunnah del Fajr y Súplicas del Alba',
      tr: 'Sabah Sünneti ve Seher Duaları',
      ur: 'سنتِ فجر اور صبح کے اذکار',
      id: 'Sunnah Subuh & Dzikir Fajar',
    },
    subtitles: {
      ar: '«ركعتا الفجر خيرٌ من الدنيا وما فيها» — لا تفوّت سُنّة الفجر والدعاء بين الأذان والإقامة',
      en: '“The two Sunnah rak‘ahs of Fajr are better than the world and everything in it.”',
      fr: '« Les deux unités avant le Fajr valent mieux que ce monde et tout ce qu’il contient. »',
      es: '“Las dos rakaat antes del Fajr son mejores que el mundo y todo lo que contiene.”',
      tr: '“Sabah namazının iki rekât sünneti dünyadan ve içindekilerden daha hayırlıdır.”',
      ur: '«فجر کی دو رکعت سنت دنیا اور اس میں جو کچھ ہے اس سے بہتر ہے»',
      id: '“Dua rakaat sebelum Subuh lebih baik daripada dunia dan seisinya.”',
    },
    duas: [
      {
        arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً',
        reference: {
          ar: 'دعاء بعد صلاة الفجر · حصن المسلم',
          en: 'After Fajr Prayer · Hisn al-Muslim',
          fr: 'Après le Fajr · Hisn al-Muslim',
          es: 'Después del Fajr · Hisn al-Muslim',
          tr: 'Sabah Namazı Sonrası · Hisnü’l-Müslim',
          ur: 'نمازِ فجر کے بعد · حصن المسلم',
          id: 'Setelah Shalat Subuh · Hisnul Muslim',
        },
        meanings: {
          en: 'O Allah, I ask You for beneficial knowledge, pure provision, and accepted deeds.',
          fr: 'Ô Allah, je Te demande une science utile, une subsistance pure et des œuvres acceptées.',
          es: 'Oh Allah, Te pido conocimiento útil, sustento puro y obras aceptadas.',
          tr: 'Allah’ım, Senden faydalı ilim, helal rızık ve makbul amel dilerim.',
          ur: 'اے اللہ! میں تجھ سے نفع بخش علم، پاکیزہ رزق اور مقبول عمل مانگتا ہوں۔',
          id: 'Ya Allah, aku memohon ilmu yang bermanfaat, rezeki yang halal, dan amal yang diterima.',
        },
      },
      {
        arabic: 'رَضِيتُ بِاللَّهِ رَبّاً، وَبِالْإِسْلَامِ دِيناً، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيّاً',
        reference: {
          ar: 'أذكار الصباح والفجر · حصن المسلم',
          en: 'Morning & Fajr Adhkar · Hisn al-Muslim',
          fr: 'Invocations du matin · Hisn al-Muslim',
          es: 'Adhkar de la mañana · Hisn al-Muslim',
          tr: 'Sabah Zikirleri · Hisnü’l-Müslim',
          ur: 'صبح کے اذکار · حصن المسلم',
          id: 'Dzikir Pagi & Subuh · Hisnul Muslim',
        },
        meanings: {
          en: 'I am pleased with Allah as my Lord, Islam as my religion, and Muhammad as my Prophet.',
          fr: 'Je suis satisfait d’Allah comme Seigneur, de l’Islam comme religion et de Mouhammad comme Prophète.',
          es: 'Estoy complacido con Allah como Señor, con el Islam como religión y con Muhammad como Profeta.',
          tr: 'Rab olarak Allah’tan, din olarak İslam’dan ve peygamber olarak Muhammed’den razı oldum.',
          ur: 'میں اللہ کے رب، اسلام کے دین اور محمد ﷺ کے نبی ہونے پر راضی ہوں۔',
          id: 'Aku ridha Allah sebagai Tuhan, Islam sebagai agama, dan Muhammad sebagai Nabi.',
        },
      },
    ],
  },
  duha: {
    titles: {
      ar: 'صلاة الضحى (صلاة الأوّابين)',
      en: 'Duha Prayer & Forenoon Blessings',
      fr: 'Prière de Douha & Bénédictions',
      es: 'Oración del Duha (De los Arrepentidos)',
      tr: 'Kuşluk (Duha) Namazı',
      ur: 'نمازِ چاشت (اوابین کی نماز)',
      id: 'Shalat Dhuha (Shalat Awwabin)',
    },
    subtitles: {
      ar: 'تُجزئ صدقةً عن كل مَفصل في جسدك — وقتها من بعد الشروق بربع ساعة حتى قبل الظهر بعشر دقائق',
      en: 'Charity for every joint in your body — recommended from 15 min after sunrise until 10 min before Dhuhr.',
      fr: 'Aumône pour chaque articulation — de 15 min après le lever jusqu’à 10 min avant Dhuhr.',
      es: 'Caridad por cada articulación del cuerpo — desde 15 min tras el amanecer hasta 10 min antes del Dhuhr.',
      tr: 'Vücudun her eklemi için bir sadakadır — güneş doğduktan 15 dk sonra öğleden 10 dk öncesine kadar.',
      ur: 'جسم کے ہر جوڑ کا صدقہ — طلوعِ آفتاب کے 15 منٹ بعد سے ظہر سے 10 منٹ پہلے تک۔',
      id: 'Sedekah bagi setiap persendian tubuh — waktunya 15 menit setelah terbit hingga 10 menit sebelum Dzuhur.',
    },
    duas: [
      {
        arabic: 'اللَّهُمَّ اغْفِرْ لِي، وَتُبْ عَلَيَّ، إِنَّكَ أَنْتَ التَّوَّابُ الرَّحِيمُ (مائة مرة)',
        reference: {
          ar: 'الاستغفار والتوبة في الضحى · حصن المسلم',
          en: 'Istighfar at Duha · Hisn al-Muslim',
          fr: 'Istighfar de Douha · Hisn al-Muslim',
          es: 'Istighfar en Duha · Hisn al-Muslim',
          tr: 'Kuşluk Vakti İstiğfar · Hisnü’l-Müslim',
          ur: 'چاشت کے وقت استغفار · حصن المسلم',
          id: 'Istighfar di Waktu Dhuha · Hisnul Muslim',
        },
        meanings: {
          en: 'O Allah, forgive me and accept my repentance; indeed You are the Acceptor of Repentance, Most Merciful.',
          fr: 'Ô Allah, pardonne-moi et accepte mon repentir ; Tu es certes Celui qui pardonne, le Miséricordieux.',
          es: 'Oh Allah, perdóname y acepta mi arrepentimiento; Tú eres Quien acepta el arrepentimiento, el Misericordioso.',
          tr: 'Allah’ım, beni bağışla ve tövbemi kabul et; şüphesiz Sen tövbeleri kabul eden ve merhamet edensin.',
          ur: 'اے اللہ! مجھے بخش دے اور میری توبہ قبول فرما، بے شک تو توبہ قبول کرنے والا اور مہربان ہے۔',
          id: 'Ya Allah, ampunilah aku dan terimalah tobatku; sungguh Engkau Maha Penerima tobat lagi Maha Penyayang.',
        },
      },
      {
        arabic: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ أَصْلِحْ لِي شَأْنِي كُلَّهُ وَلَا تَكِلْنِي إِلَى نَفْسِي طَرْفَةَ عَيْنٍ',
        reference: {
          ar: 'أذكار الصباح · حصن المسلم',
          en: 'Morning Remembrance · Hisn al-Muslim',
          fr: 'Invocations du matin · Hisn al-Muslim',
          es: 'Adhkar de la mañana · Hisn al-Muslim',
          tr: 'Sabah Zikirleri · Hisnü’l-Müslim',
          ur: 'صبح کے اذکار · حصن المسلم',
          id: 'Dzikir Pagi · Hisnul Muslim',
        },
        meanings: {
          en: 'O Ever-Living, O Sustainer, in Your mercy I seek relief; rectify all my affairs and do not leave me to myself for a blink of an eye.',
          fr: 'Ô Vivant, Ô Immuable, j’implore Ton secours par Ta miséricorde ; réforme toutes mes affaires et ne me laisse pas à moi-même un seul instant.',
          es: 'Oh Viviente, oh Sustentador, en Tu misericordia busco auxilio; corrige todos mis asuntos y no me dejes solo ni un instante.',
          tr: 'Ey Hayy ve Kayyum olan Allah’ım, rahmetinle yardım dilerim; bütün işlerimi düzelt ve beni göz açıp kapayıncaya kadar nefsime bırakma.',
          ur: 'اے زندہ و قائم رہنے والے! تیری رحمت سے فریاد کرتا ہوں، میرے تمام کام سنوار دے اور پلک جھپکنے بھر کے لیے بھی مجھے میرے نفس کے حوالے نہ کر۔',
          id: 'Wahai Yang Mahahidup lagi Maha Mengurus, dengan rahmat-Mu aku memohon pertolongan; perbaikilah segala urusanku dan jangan biarkan aku sendirian sekejap mata pun.',
        },
      },
    ],
  },
  dhuhr: {
    titles: {
      ar: 'السنن الرواتب للظهر (4 قبلية + 2 بعدية)',
      en: 'Dhuhr Sunnah Rawatib (4 Before + 2 After)',
      fr: 'Sunna Rawatib de Dhuhr (4 Avant + 2 Après)',
      es: 'Sunnah Rawatib del Dhuhr (4 Antes + 2 Después)',
      tr: 'Öğle Sünnetleri (4 İlk + 2 Son)',
      ur: 'ظہر کی سننِ رواتب (4 قبل + 2 بعد)',
      id: 'Sunnah Rawatib Dzuhur (4 Sebelum + 2 Sesudah)',
    },
    subtitles: {
      ar: 'تُفتح أبواب السماء عند الزوال — حافظ على أربع ركعات قبل الظهر وركعتين بعده',
      en: 'The doors of heaven open at solar noon — keep the 4 rak‘ahs before and 2 after Dhuhr.',
      fr: 'Les portes du ciel s’ouvrent au zénith — préservez les 4 rak‘at avant et 2 après Dhuhr.',
      es: 'Las puertas del cielo se abren al mediodía — mantén 4 rakaat antes y 2 después del Dhuhr.',
      tr: 'Zeval vaktinde gök kapıları açılır — öğleden önce 4 ve sonra 2 rekât sünneti koruyun.',
      ur: 'زوال کے وقت آسمان کے دروازے کھل جاتے ہیں — ظہر سے پہلے 4 اور بعد میں 2 رکعت سنت کی حفاظت کریں۔',
      id: 'Pintu-pintu langit dibuka saat matahari tergelincir — jagalah 4 rakaat sebelum dan 2 rakaat sesudah Dzuhur.',
    },
    duas: [
      {
        arabic: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ، وَشُكْرِكَ، وَحُسْنِ عِبَادَتِكَ',
        reference: {
          ar: 'دبر كل صلاة · حصن المسلم',
          en: 'After Every Prayer · Hisn al-Muslim',
          fr: 'Après chaque prière · Hisn al-Muslim',
          es: 'Después de cada oración · Hisn al-Muslim',
          tr: 'Her Namaz Sonrası · Hisnü’l-Müslim',
          ur: 'ہر نماز کے بعد · حصن المسلم',
          id: 'Setelah Setiap Shalat · Hisnul Muslim',
        },
        meanings: {
          en: 'O Allah, help me to remember You, thank You, and worship You in the best manner.',
          fr: 'Ô Allah, aide-moi à T’invoquer, Te remercier et T’adorer de la meilleure manière.',
          es: 'Oh Allah, ayúdame a recordarte, agradecerte y adorarte de la mejor manera.',
          tr: 'Allah’ım, Seni zikretmekte, Sana şükretmekte ve Sana güzelce kulluk etmekte bana yardım et.',
          ur: 'اے اللہ! اپنے ذکر، شکر اور بہترین عبادت پر میری مدد فرما۔',
          id: 'Ya Allah, bantulah aku untuk mengingat-Mu, bersyukur kepada-Mu, dan beribadah dengan baik kepada-Mu.',
        },
      },
      {
        arabic: 'أَسْتَغْفِرُ اللَّهَ (ثلاثاً) اللَّهُمَّ أَنْتَ السَّلَامُ، وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ',
        reference: {
          ar: 'الأذكار بعد السلام من الصلاة · حصن المسلم',
          en: 'After Prayer Salam · Hisn al-Muslim',
          fr: 'Dhikr après la prière · Hisn al-Muslim',
          es: 'Zikr después de la oración · Hisn al-Muslim',
          tr: 'Selam Sonrası Zikir · Hisnü’l-Müslim',
          ur: 'سلام کے بعد کا ذکر · حصن المسلم',
          id: 'Dzikir Setelah Salam · Hisnul Muslim',
        },
        meanings: {
          en: 'I seek Allah’s forgiveness (3x). O Allah, You are Peace and from You comes peace; blessed are You, O Possessor of Majesty and Honor.',
          fr: 'Je demande pardon à Allah (3x). Ô Allah, Tu es la Paix et de Toi vient la paix ; béni sois-Tu, Détenteur de majesté et de générosité.',
          es: 'Pido perdón a Allah (3x). Oh Allah, Tú eres la Paz y de Ti viene la paz; bendito seas, Dueño de Majestad y Honor.',
          tr: 'Allah’tan bağışlanma dilerim (3x). Allah’ım, Sen esenliksin ve esenlik Sendendir; ey celal ve ikram sahibi, Sen yücesin.',
          ur: 'میں اللہ سے معافی مانگتا ہوں (3 بار)۔ اے اللہ! تو سلامتی والا ہے اور تیری ہی طرف سے سلامتی ہے، تو بابرکت ہے اے بزرگی اور عزت والے۔',
          id: 'Aku memohon ampun kepada Allah (3x). Ya Allah, Engkaulah Sang Pemberi Keselamatan dan dari-Mu keselamatan; Mahaberkah Engkau wahai Pemilik Keagungan dan Kemuliaan.',
        },
      },
    ],
  },
  asr: {
    titles: {
      ar: 'نفحات العصر وما بين الأذان والإقامة',
      en: 'Asr & Pre-Maghrib Golden Window',
      fr: 'Moment Béni d’Asr & Avant Maghrib',
      es: 'Ventana Bendita del Asr y Pre-Magrib',
      tr: 'İkindi ve Akşam Öncesi Bereket Vakti',
      ur: 'عصر کی ساعت اور اذان و اقامت کا درمیانی وقت',
      id: 'Waktu Mustajab Ashar & Jelang Maghrib',
    },
    subtitles: {
      ar: 'الدعاء بين الأذان والإقامة لا يُرد، مع أذكار المساء المبكرة قبل الغروب',
      en: 'Supplications between Adhan & Iqamah are never rejected — along with early Evening Adhkar.',
      fr: 'L’invocation entre l’Adhan et l’Iqama n’est pas rejetée — avec les invocations du soir.',
      es: 'La súplica entre el Adhan y el Iqamah no es rechazada — junto con el Adhkar de la tarde.',
      tr: 'Ezan ile kamet arasındaki dua geri çevrilmez — güneş batmadan akşam zikirleriyle birlikte.',
      ur: 'اذان اور اقامت کے درمیان دعا رد نہیں کی جاتی، نیز غروب سے پہلے شام کے اذکار پڑھیں۔',
      id: 'Doa antara adzan dan iqamah tidak ditolak — beserta dzikir petang sebelum terbenam matahari.',
    },
    fridayTitles: {
      ar: 'ساعة الاستجابة (قبل المغرب يوم الجمعة)',
      en: 'Friday Hour of Response (Before Maghrib)',
      fr: 'Heure d’Exaucement du Vendredi',
      es: 'Hora de Respuesta del Viernes (Antes del Magrib)',
      tr: 'Cuma İcabet Saati (Akşamdan Önce)',
      ur: 'جمعہ کی قبولیتِ دعا کی گھڑی (مغرب سے پہلے)',
      id: 'Waktu Mustajab Hari Jumat (Jelang Maghrib)',
    },
    fridaySubtitles: {
      ar: 'آخر ساعة بعد العصر يوم الجمعة أرجى أوقات الإجابة — أكثر من الدعاء والصلاة على النبي ﷺ',
      en: 'The final blessed hour of Friday before sunset — raise your hands in earnest dua and salawat.',
      fr: 'Dernière heure bénie du vendredi avant le coucher du soleil — multipliez les invocations et les salawat.',
      es: 'La última hora bendita del viernes antes del atardecer — multiplica las súplicas y bendiciones.',
      tr: 'Cuma günü ikindiden sonra güneş batmadan önceki son mübarek saat — duayı ve salavatı artırın.',
      ur: 'جمعہ کے دن عصر کے بعد غروبِ آفتاب سے پہلے کی آخری گھڑی دعا کی قبولیت کا بہترین وقت ہے — کثرت سے دعا اور درود پڑھیں۔',
      id: 'Jam terakhir hari Jumat sebelum terbenam matahari adalah waktu paling mustajab — perbanyaklah doa dan shalawat.',
    },
    duas: [
      {
        arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ بِأَنَّ لَكَ الْحَمْدُ لَا إِلَهَ إِلَّا أَنْتَ الْمَنَّانُ بَدِيعُ السَّمَاوَاتِ وَالْأَرْضِ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ يَا حَيُّ يَا قَيُّومُ',
        reference: {
          ar: 'الدعاء باسم الله الأعظم · حصن المسلم',
          en: 'Dua by the Greatest Name · Hisn al-Muslim',
          fr: 'Invocation par le Nom Suprême · Hisn al-Muslim',
          es: 'Súplica por el Nombre Supremo · Hisn al-Muslim',
          tr: 'İsm-i Azam Duası · Hisnü’l-Müslim',
          ur: 'اسمِ اعظم سے دعا · حصن المسلم',
          id: 'Doa dengan Nama Teragung · Hisnul Muslim',
        },
        meanings: {
          en: 'O Allah, I ask You by virtue of the fact that all praise is Yours; there is no deity except You, the Bestower of favors, Originator of the heavens and the earth, O Possessor of Majesty and Honor, O Ever-Living, O Sustainer.',
          fr: 'Ô Allah, je Te demande par le fait que toute louange T’appartient, nul autre que Toi n’est digne d’adoration, le Bienfaiteur, Créateur des cieux et de la terre, Détenteur de majesté et de générosité, Ô Vivant, Ô Immuable.',
          es: 'Oh Allah, Te pido porque toda alabanza es Tuya; no hay divinidad sino Tú, el Otorgador, Creador de los cielos y la tierra, Dueño de Majestad y Honor, Oh Viviente y Sustentador.',
          tr: 'Allah’ım, hamdın Sana ait olması hürmetine Senden dilerim; Senden başka ilah yoktur, Sen çokça ihsan eden, göklerin ve yerin eşsiz yaratıcısısın; ey celal, ikram, hayat ve kayyumiyet sahibi.',
          ur: 'اے اللہ! میں تجھ سے اس وسیلے سے مانگتا ہوں کہ تمام تعریفیں تیرے ہی لیے ہیں، تیرے سوا کوئی معبود نہیں، تو احسان کرنے والا، آسمانوں و زمین کا موجد، بزرگی و عزت والا اور زندہ و قائم ہے۔',
          id: 'Ya Allah, aku memohon kepada-Mu karena segala puji hanya milik-Mu; tiada tuhan selain Engkau, Yang Maha Pemberi karunia, Pencipta langit dan bumi, wahai Pemilik Keagungan dan Kemuliaan, Yang Mahahidup lagi Maha Mengurus.',
        },
      },
      {
        arabic: 'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ',
        reference: {
          ar: 'دعاء ذي النون · حصن المسلم',
          en: 'Supplication of Yunus · Hisn al-Muslim',
          fr: 'Invocation de Younous · Hisn al-Muslim',
          es: 'Súplica de Yunus · Hisn al-Muslim',
          tr: 'Yunus (a.s.) Duası · Hisnü’l-Müslim',
          ur: 'دعائے یونسؑ · حصن المسلم',
          id: 'Doa Nabi Yunus · Hisnul Muslim',
        },
        meanings: {
          en: 'There is no deity except You; exalted are You! Indeed, I have been among the wrongdoers.',
          fr: 'Il n’y a de divinité que Toi ! Gloire à Toi, j’ai certes été parmi les injustes.',
          es: 'No hay más divinidad que Tú, ¡gloria a Ti! En verdad he sido de los injustos.',
          tr: 'Senden başka ilah yoktur, Seni tenzih ederim; gerçekten ben zalimlerden oldum.',
          ur: 'تیرے سوا کوئی معبود نہیں، تو پاک ہے، بے شک میں ہی قصورواروں میں سے تھا۔',
          id: 'Tiada tuhan selain Engkau, Mahasuci Engkau; sungguh aku termasuk orang-orang yang zalim.',
        },
      },
    ],
  },
  maghrib: {
    titles: {
      ar: 'ركعتا سُنّة المغرب البعدية وأذكار المساء',
      en: 'Maghrib Sunnah (2 Rak‘ahs After) & Evening Protection',
      fr: 'Sunna du Maghrib (2 Rak‘at Après)',
      es: 'Sunnah del Magrib (2 Rakaat Después) y Protección',
      tr: 'Akşam Sünneti (2 Rekât Son) ve Akşam Zikirleri',
      ur: 'مغرب کی دو رکعت سنت اور شام کے اذکار',
      id: 'Sunnah Maghrib (2 Rakaat Sesudah) & Dzikir Petang',
    },
    subtitles: {
      ar: 'حافظ على الركعتين بعد صلاة المغرب وأذكار التحصين المسائية',
      en: 'Two authentic Rawatib rak‘ahs after Maghrib with evening remembrance and protection.',
      fr: 'Préservez les deux unités après Maghrib et les invocations du soir.',
      es: 'Mantén las dos rakaat después del Magrib junto con las súplicas de protección vespertinas.',
      tr: 'Akşam namazından sonraki iki rekât sünneti ve akşam koruma zikirlerini ihmal etmeyin.',
      ur: 'مغرب کی نماز کے بعد دو رکعت سنت اور شام کے حفاظتی اذکار کی پابندی کریں۔',
      id: 'Jagalah dua rakaat rawatib setelah Maghrib beserta dzikir perlindungan petang.',
    },
    duas: [
      {
        arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
        reference: {
          ar: 'أذكار المساء · حصن المسلم',
          en: 'Evening Adhkar · Hisn al-Muslim',
          fr: 'Invocations du Soir · Hisn al-Muslim',
          es: 'Adhkar de la tarde · Hisn al-Muslim',
          tr: 'Akşam Zikirleri · Hisnü’l-Müslim',
          ur: 'شام کے اذکار · حصن المسلم',
          id: 'Dzikir Petang · Hisnul Muslim',
        },
        meanings: {
          en: 'We have reached the evening and unto Allah belongs all sovereignty, and all praise is for Allah. None has the right to be worshipped except Allah alone without partner; to Him belongs the dominion and all praise, and He is over all things Omnipotent.',
          fr: 'Nous voilà au soir et la royauté appartient à Allah, louange à Allah. Nul n’est digne d’adoration qu’Allah Seul sans associé ; à Lui la royauté, la louange et Il est Omnipotent.',
          es: 'Hemos llegado a la tarde y el dominio pertenece a Allah, alabado sea Allah. No hay divinidad sino Allah Único sin asociados; Suyo es el dominio, la alabanza y Él es Todopoderoso.',
          tr: 'Akşama ulaştık, mülk Allah’ındır; hamd Allah’a mahsustur. O’ndan başka ilah yoktur, tektir ve ortağı yoktur. Mülk O’nundur, hamd O’nadır ve O her şeye kadirdir.',
          ur: 'ہم نے شام کی اور اللہ کی بادشاہت نے شام کی، اور تمام تعریفیں اللہ کے لیے ہیں، اس کے سوا کوئی معبود نہیں، وہ اکیلا ہے اس کا کوئی شریک نہیں، اسی کی بادشاہت اور حمد ہے اور وہ ہر چیز پر قادر ہے۔',
          id: 'Kami telah memasuki waktu petang dan kerajaan milik Allah, segala puji bagi Allah. Tiada tuhan selain Allah Yang Maha Esa tanpa sekutu; milik-Nya kerajaan dan segala puji, dan Dia Mahakuasa atas segala sesuatu.',
        },
      },
      {
        arabic: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ (ثلاث مرات)',
        reference: {
          ar: 'أذكار التحصين · حصن المسلم',
          en: 'Evening Protection · Hisn al-Muslim',
          fr: 'Protection du soir · Hisn al-Muslim',
          es: 'Protección de la tarde · Hisn al-Muslim',
          tr: 'Akşam Korunma Duası · Hisnü’l-Müslim',
          ur: 'حفاظت کے اذکار · حصن المسلم',
          id: 'Dzikir Perlindungan Petang · Hisnul Muslim',
        },
        meanings: {
          en: 'I seek refuge in the perfect words of Allah from the evil of what He has created (3 times).',
          fr: 'Je cherche refuge dans les paroles parfaites d’Allah contre le mal de ce qu’Il a créé (3 fois).',
          es: 'Me refugio en las palabras perfectas de Allah del mal de lo que ha creado (3 veces).',
          tr: 'Yarattıklarının şerrinden Allah’ın eksiksiz kelimelerine sığınırım (3 defa).',
          ur: 'میں اللہ کے کامل کلمات کے ذریعے اس کی مخلوق کے شر سے پناہ مانگتا ہوں (تین بار)۔',
          id: 'Aku berlindung dengan kalimat-kalimat Allah yang sempurna dari kejahatan makhluk ciptaan-Nya (3x).',
        },
      },
    ],
  },
  'isha-night': {
    titles: {
      ar: 'سُنّة العشاء، الوتر، والثلث الأخير من الليل',
      en: 'Isha Sunnah, Witr & Last Third of the Night',
      fr: 'Sunna d’Isha, Witr & Dernier Tiers de la Nuit',
      es: 'Sunnah del Isha, Witr y Último Tercio de la Noche',
      tr: 'Yatsı Sünneti, Vitir ve Gecenin Son Üçte Biri',
      ur: 'سنتِ عشاء، وتر اور رات کا آخری تہائی حصہ',
      id: 'Sunnah Isya, Witir & Sepertiga Malam Terakhir',
    },
    subtitles: {
      ar: 'ركعتا سُنّة العشاء البعدية + صلاة الوتر ختام الليل + مناجاة الثلث الأخير',
      en: '2 Rawatib rak‘ahs after Isha, Witr prayer, and authentic Qiyam supplications.',
      fr: '2 Rak‘at après Isha, prière du Witr et invocations nocturnes authentiques.',
      es: '2 rakaat después del Isha, oración del Witr y súplicas nocturnas auténticas.',
      tr: 'Yatsıdan sonra 2 rekât sünnet, vitir namazı ve seher vakti niyazları.',
      ur: 'عشاء کے بعد دو رکعت سنت + نمازِ وتر + تہجد اور آخری شب کی مناجات۔',
      id: '2 rakaat sunnah setelah Isya, shalat Witir, dan doa qiyamul lail yang shahih.',
    },
    duas: [
      {
        arabic: 'اللَّهُمَّ لَكَ الْحَمْدُ أَنْتَ نُورُ السَّمَاوَاتِ وَالأَرْضِ وَمَنْ فِيهِنَّ، أَنْتَ الْحَقُّ وَوَعْدُكَ حَقٌّ',
        reference: {
          ar: 'دعاء صلاة الليل · حصن المسلم',
          en: 'Night Prayer Dua · Hisn al-Muslim',
          fr: 'Prière nocturne · Hisn al-Muslim',
          es: 'Súplica de la oración nocturna · Hisn al-Muslim',
          tr: 'Gece Namazı Duası · Hisnü’l-Müslim',
          ur: 'تہجد کی دعا · حصن المسلم',
          id: 'Doa Shalat Malam · Hisnul Muslim',
        },
        meanings: {
          en: 'O Allah, to You belongs all praise; You are the Light of the heavens and the earth and all within them. You are the Truth and Your promise is true.',
          fr: 'Ô Allah, à Toi la louange ; Tu es la Lumière des cieux, de la terre et de ce qu’ils contiennent. Tu es la Vérité et Ta promesse est vérité.',
          es: 'Oh Allah, a Ti pertenece la alabanza; Tú eres la Luz de los cielos y la tierra y de cuanto hay en ellos. Tú eres la Verdad y Tu promesa es verdad.',
          tr: 'Allah’ım hamd Sana mahsustur; Sen göklerin, yerin ve içindekilerin nurusun. Sen haksın ve vaadin de haktır.',
          ur: 'اے اللہ! تمام تعریفیں تیرے ہی لیے ہیں، تو آسمانوں و زمین اور ان میں موجود ہر چیز کا نور ہے، تو حق ہے اور تیرا وعدہ سچا ہے۔',
          id: 'Ya Allah, segala puji hanya bagi-Mu; Engkaulah Cahaya langit dan bumi serta segala isinya. Engkaulah Al-Haq dan janji-Mu adalah benar.',
        },
      },
      {
        arabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
        reference: {
          ar: 'سيد الاستغفار · حصن المسلم',
          en: 'Sayyid Al-Istighfar · Hisn al-Muslim',
          fr: 'Sayyid Al-Istighfar · Hisn al-Muslim',
          es: 'Sayyid Al-Istighfar · Hisn al-Muslim',
          tr: 'Seyyidü’l-İstiğfar · Hisnü’l-Müslim',
          ur: 'سید الاستغفار · حصن المسلم',
          id: 'Sayyidul Istighfar · Hisnul Muslim',
        },
        meanings: {
          en: 'O Allah, You are my Lord; there is no deity except You. You created me and I am Your servant; I acknowledge Your favor and confess my sin, so forgive me for none forgives sins except You.',
          fr: 'Ô Allah, Tu es mon Seigneur, nul n’est digne d’être adoré que Toi. Tu m’as créé et je suis Ton serviteur ; je reconnais Tes bienfaits et mes péchés, pardonne-moi car nul ne pardonne les péchés excepté Toi.',
          es: 'Oh Allah, Tú eres mi Señor, no hay divinidad sino Tú. Me creaste y soy Tu siervo; reconozco Tu favor y confieso mi pecado, perdóname pues nadie perdona los pecados excepto Tú.',
          tr: 'Allah’ım, Sen benim Rabbimsin, Senden başka ilah yoktur. Beni Sen yarattın, ben Senin kulunum; nimetini itiraf ve günahımı ikrar ederim, beni bağışla çünkü günahları ancak Sen bağışlarsın.',
          ur: 'اے اللہ! تو میرا رب ہے، تیرے سوا کوئی معبود نہیں، تو نے مجھے پیدا کیا اور میں تیرا بندہ ہوں، تیری نعمت اور اپنے گناہ کا اقرار کرتا ہوں، مجھے بخش دے کہ تیرے سوا کوئی گناہ معاف نہیں کرتا۔',
          id: 'Ya Allah, Engkau Tuhanku, tiada tuhan selain Engkau. Engkau menciptakanku dan aku hamba-Mu; aku mengakui nikmat-Mu dan dosaku, maka ampunilah aku karena tiada yang mengampuni dosa selain Engkau.',
        },
      },
      {
        arabic: 'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي',
        reference: {
          ar: 'دعاء السَّحَر والوتر · حصن المسلم',
          en: 'Pre-Dawn & Witr Dua · Hisn al-Muslim',
          fr: 'Invocation nocturne · Hisn al-Muslim',
          es: 'Súplica de la madrugada y Witr · Hisn al-Muslim',
          tr: 'Seher ve Vitir Duası · Hisnü’l-Müslim',
          ur: 'سحر اور وتر کی دعا · حصن المسلم',
          id: 'Doa Sahur dan Witir · Hisnul Muslim',
        },
        meanings: {
          en: 'O Allah, You are Pardoning and love to pardon, so pardon me.',
          fr: 'Ô Allah, Tu es Pardonneur et Tu aimes le pardon, alors pardonne-moi.',
          es: 'Oh Allah, Tú eres Indulgente y amas perdonar, así que perdóname.',
          tr: 'Allah’ım, Sen affedicisin, affetmeyi seversin; beni affet.',
          ur: 'اے اللہ! تو معاف فرمانے والا ہے اور معافی کو پسند فرماتا ہے، پس مجھے معاف فرما دے۔',
          id: 'Ya Allah, Engkau Maha Pemaaf dan menyukai pemaafan, maka maafkanlah aku.',
        },
      },
    ],
  },
};

export function getGoldenWindowCopy(
  type: GoldenWindowType,
  isFriday: boolean,
  lang: LanguageCode
): GoldenWindowCopy {
  const tmpl = WINDOW_TEMPLATES[type];
  const modalTitle =
    isFriday && tmpl.fridayTitles
      ? tmpl.fridayTitles[lang] ?? tmpl.fridayTitles.ar
      : tmpl.titles[lang] ?? tmpl.titles.ar;
  const modalSubtitle =
    isFriday && tmpl.fridaySubtitles
      ? tmpl.fridaySubtitles[lang] ?? tmpl.fridaySubtitles.ar
      : tmpl.subtitles[lang] ?? tmpl.subtitles.ar;

  return {
    modalTitle,
    modalSubtitle,
    duas: tmpl.duas.map((dua) => ({
      arabic: dua.arabic,
      meaning: lang === 'ar' ? undefined : dua.meanings[lang] ?? dua.meanings.en,
      reference: dua.reference[lang] ?? dua.reference.ar,
    })),
  };
}
