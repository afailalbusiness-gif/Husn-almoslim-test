import type { FastingReminderConfig, LanguageCode } from '../types/hisn';

export const FASTING_STORAGE_KEY = 'hisn_fasting_reminder_v1';
const FASTING_ENABLED_MIGRATION_KEY = 'hisn_fasting_enabled_v2';

export const DEFAULT_FASTING_CONFIG: FastingReminderConfig = {
  enabled: true,
  mode: 'auto',
  notifyTime: '20:30',
  days: {
    monday: true,
    thursday: true,
    whiteDays: true,
  },
  soundId: 'special',
  customFileName: null,
};

export function loadFastingConfig(): FastingReminderConfig {
  try {
    const raw = localStorage.getItem(FASTING_STORAGE_KEY);
    const migrated = localStorage.getItem(FASTING_ENABLED_MIGRATION_KEY) === '1';
    if (!raw) {
      if (!migrated) {
        localStorage.setItem(FASTING_ENABLED_MIGRATION_KEY, '1');
        saveFastingConfig(DEFAULT_FASTING_CONFIG);
      }
      return DEFAULT_FASTING_CONFIG;
    }
    const parsed = JSON.parse(raw) as Partial<FastingReminderConfig>;
    const validSoundIds = ['special', 'special2', 'special3', 'special-silent', 'special-custom'];
    const soundId = validSoundIds.includes(parsed.soundId as string)
      ? (parsed.soundId as FastingReminderConfig['soundId'])
      : 'special';
    const loaded: FastingReminderConfig = {
      enabled: !migrated ? true : Boolean(parsed.enabled),
      mode: parsed.mode === 'custom' ? 'custom' : 'auto',
      notifyTime: typeof parsed.notifyTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.notifyTime)
        ? parsed.notifyTime
        : '20:30',
      days: {
        monday: parsed.days?.monday ?? true,
        thursday: parsed.days?.thursday ?? true,
        whiteDays: parsed.days?.whiteDays ?? true,
      },
      soundId,
      customFileName: typeof parsed.customFileName === 'string' ? parsed.customFileName : null,
    };
    if (!migrated) {
      localStorage.setItem(FASTING_ENABLED_MIGRATION_KEY, '1');
      saveFastingConfig(loaded);
    }
    return loaded;
  } catch {
    return DEFAULT_FASTING_CONFIG;
  }
}

export function saveFastingConfig(config: FastingReminderConfig): void {
  try {
    localStorage.setItem(FASTING_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getHijriDayNumber(date: Date): number {
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric' });
    const dayStr = formatter.format(date);
    const num = parseInt(dayStr, 10);
    return isNaN(num) ? 1 : num;
  } catch {
    // Arithmetic fallback based on known reference date (2026-12-09 ~ 29 Jumada II 1448)
    const refDate = new Date(2026, 11, 9);
    const diffDays = Math.round((date.getTime() - refDate.getTime()) / (24 * 60 * 60 * 1000));
    return ((29 + diffDays - 1) % 30) + 1;
  }
}

export interface ScheduledFastingEvent {
  idKey: string;
  category: 'monday' | 'thursday' | 'white-days';
  at: Date;
  fastingDate: Date;
  title: string;
  body: string;
  dhikrArabic: string;
}

export const FASTING_EVENT_COPY: Record<
  'monday' | 'thursday' | 'white-days',
  Record<
    LanguageCode,
    { title: string; body: string; dhikrArabic: string }
  >
> = {
  monday: {
    ar: {
      title: 'تذكير بصيام الإثنين غداً',
      body: 'سُنّة نبوية مؤكدة: تُعرض الأعمال على الله يوم الإثنين، فاستحضر النية لتنال عظيم الأجر.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    en: {
      title: 'Reminder: Monday Sunnah Fast Tomorrow',
      body: 'Prophetic tradition: deeds are presented to Allah on Mondays. Set your intention for great reward.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    fr: {
      title: 'Rappel : Jeûne prophétique du lundi demain',
      body: 'Tradition prophétique : les actes sont présentés à Allah le lundi. Renouvelez votre intention.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    es: {
      title: 'Recordatorio: Ayuno Sunnah del lunes mañana',
      body: 'Tradición profética: las acciones son presentadas a Dios los lunes. Renueva tu intención.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    tr: {
      title: 'Yarın Pazartesi Sünnet Orucu Hatırlatıcısı',
      body: 'Peygamber Efendimiz (s.a.v): Ameller Pazartesi günleri Allah’a arz olunur. Niyetinizi tazeleyin.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    ur: {
      title: 'کل پیر کے نفلی روزے کی یاد دہانی',
      body: 'سنتِ نبوی: پیر کے دن اعمال اللہ کے حضور پیش کیے جاتے ہیں۔ نیت فرما کر عظیم ثواب پائیں۔',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    id: {
      title: 'Pengingat Puasa Sunnah Senin Besok',
      body: 'Sunnah Rasulullah ﷺ: amalan dihadapkan kepada Allah pada hari Senin. Pasang niat terbaik Anda.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
  },
  thursday: {
    ar: {
      title: 'تذكير بصيام الخميس غداً',
      body: 'سُنّة نبوية مؤكدة: تُعرض الأعمال على الله يوم الخميس، فانوِ الصيام لتُعرض أعمالك وأنت صائم.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    en: {
      title: 'Reminder: Thursday Sunnah Fast Tomorrow',
      body: 'Prophetic tradition: deeds are presented to Allah on Thursdays. Fast to have your deeds raised in worship.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    fr: {
      title: 'Rappel : Jeûne prophétique du jeudi demain',
      body: 'Tradition prophétique : les œuvres sont exposées à Allah le jeudi. Jeûnez pour un immense mérite.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    es: {
      title: 'Recordatorio: Ayuno Sunnah del jueves mañana',
      body: 'Tradición profética: las obras son expuestas a Dios los jueves. Ayuna con sincera devoción.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    tr: {
      title: 'Yarın Perşembe Sünnet Orucu Hatırlatıcısı',
      body: 'Peygamber Efendimiz (s.a.v): Ameller Perşembe günleri Allah’a arz olunur. Oruçla bereketlenin.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    ur: {
      title: 'کل جمعرات کے نفلی روزے کی یاد دہانی',
      body: 'سنتِ نبوی: جمعرات کو اعمال پیش ہوتے ہیں۔ روزہ رکھ کر اپنے اعمال کو تقویٰ کی حالت میں پیش فرمائیں۔',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    id: {
      title: 'Pengingat Puasa Sunnah Kamis Besok',
      body: 'Sunnah Rasulullah ﷺ: amalan diperlihatkan kepada Allah hari Kamis. Niatkan puasa untuk berkah berlipat.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
  },
  'white-days': {
    ar: {
      title: 'تذكير بصيام الأيام البيض غداً',
      body: 'صيام ثلاثة أيام من كل شهر كصيام الدهر كله (13، 14، 15 من الشهر الهجري).',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    en: {
      title: 'Reminder: White Days Fast Tomorrow',
      body: 'Fasting 3 days of each month equals a lifetime of fasting (13th, 14th, 15th of Hijri month).',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    fr: {
      title: 'Rappel : Jeûne des Jours Blancs demain',
      body: 'Jeûner 3 jours par mois équivaut au jeûne de toute une vie (13, 14 et 15 du mois hégirien).',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    es: {
      title: 'Recordatorio: Ayuno de los Días Blancos mañana',
      body: 'Ayunar 3 días de cada mes equivale al ayuno de toda una vida (13, 14 y 15 del mes islámico).',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    tr: {
      title: 'Yarın Eyyam-ı Bîz Orucu Hatırlatıcısı',
      body: 'Her aydan 3 gün (Hicri 13, 14, 15) oruç tutmak bütün bir yılı oruçlu geçirmek gibidir.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    ur: {
      title: 'کل ایامِ بیض کے روزے کی یاد دہانی',
      body: 'ہر قمری مہینے کے تین دن (13، 14، 15 تاریخ) کے روزے عمر بھر کے روزوں کے برابر ثواب رکھتے ہیں۔',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
    id: {
      title: 'Pengingat Puasa Ayyamul Bidh Besok',
      body: 'Puasa tiga hari setiap bulan (tanggal 13, 14, 15 Hijriyah) pahalanya seperti berpuasa sepanjang tahun.',
      dhikrArabic: 'اللَّهُمَّ أَعِنِّي عَلَى صِيَامِهِ وَقِيَامِهِ، وَتَقَبَّلْ مِنِّي.',
    },
  },
};

export function getUpcomingFastingEvents(
  now: Date,
  config: FastingReminderConfig,
  language: LanguageCode,
  daysAhead = 14
): ScheduledFastingEvent[] {
  if (!config.enabled) return [];

  const events: ScheduledFastingEvent[] = [];
  const nowMs = now.getTime();

  // Determine notification time (Auto is 20:30, Custom is parsed from config.notifyTime)
  const timeStr = config.mode === 'auto' ? '20:30' : config.notifyTime || '20:30';
  const [hStr, mStr] = timeStr.split(':');
  const alertHour = Math.min(23, Math.max(0, parseInt(hStr, 10) || 20));
  const alertMinute = Math.min(59, Math.max(0, parseInt(mStr, 10) || 30));

  const shouldMonday = config.days.monday;
  const shouldThursday = config.days.thursday;
  const shouldWhiteDays = config.days.whiteDays;

  for (let offset = 0; offset < daysAhead; offset++) {
    // nightDate is the evening of the notification
    const nightDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, alertHour, alertMinute, 0, 0);
    const nightMs = nightDate.getTime();

    // fastingDate is the next day when the fasting is actually performed
    const fastingDate = new Date(nightDate);
    fastingDate.setDate(fastingDate.getDate() + 1);

    const fastingDayOfWeek = fastingDate.getDay(); // 0: Sun, 1: Mon, ..., 4: Thu, 5: Fri, 6: Sat
    const fastingHijriDay = getHijriDayNumber(fastingDate);

    let matchedCategory: 'monday' | 'thursday' | 'white-days' | null = null;

    if (fastingDayOfWeek === 1 && shouldMonday) {
      matchedCategory = 'monday';
    } else if (fastingDayOfWeek === 4 && shouldThursday) {
      matchedCategory = 'thursday';
    } else if (shouldWhiteDays && (fastingHijriDay === 13 || fastingHijriDay === 14 || fastingHijriDay === 15)) {
      matchedCategory = 'white-days';
    }

    if (matchedCategory && nightMs > nowMs + 15_000) {
      const copy = FASTING_EVENT_COPY[matchedCategory][language] ?? FASTING_EVENT_COPY[matchedCategory].ar;
      const dateKey = `${fastingDate.getFullYear()}-${String(fastingDate.getMonth() + 1).padStart(2, '0')}-${String(fastingDate.getDate()).padStart(2, '0')}`;
      events.push({
        idKey: `fasting:${matchedCategory}:${dateKey}`,
        category: matchedCategory,
        at: nightDate,
        fastingDate,
        title: copy.title,
        body: copy.body,
        dhikrArabic: copy.dhikrArabic,
      });
    }
  }

  return events.sort((a, b) => a.at.getTime() - b.at.getTime());
}
