import type { LanguageCode, ThemeId } from '../types/hisn';

export interface Translations {
  appName: string;
  navChapters: string;
  navFavorites: string;
  navRemind: string;
  quickSettings: string;
  searchPlaceholder: string;
  allChapters: string;
  filterMorningEvening: string;
  filterPrayer: string;
  filterDailyLife: string;
  filterProtection: string;
  morningAdhkarTitle: string;
  eveningAdhkarTitle: string;
  morningAdhkarSubtitle: string;
  eveningAdhkarSubtitle: string;
  completedToday: string;
  continueReading: string;
  startReading: string;
  daylightTitle: string;
  nighttimeTitle: string;
  sunriseLabel: string;
  sunsetLabel: string;
  remainingUntilSunset: string;
  remainingUntilSunrise: string;
  hoursShort: string;
  minutesShort: string;
  secondsShort: string;
  chaptersCountLabel: string;
  dhikrCountLabel: string;
  chapterLabel: string;
  backToChapters: string;
  fontSizeLabel: string;
  autoAdvanceLabel: string;
  resetChapter: string;
  repeatLabel: string;
  completedLabel: string;
  tapToCount: string;
  sourceReference: string;
  copyText: string;
  copiedToast: string;
  addToFavorites: string;
  removeFromFavorites: string;
  favoritesEmptyTitle: string;
  favoritesEmptySubtitle: string;
  favoriteChaptersTitle: string;
  favoriteAdhkarTitle: string;
  noSearchResults: string;
  clearSearch: string;
  remindTitle: string;
  remindSubtitle: string;
  testPopupButton: string;
  browserAlertsTitle: string;
  browserAlertsGranted: string;
  browserAlertsDenied: string;
  browserAlertsPrompt: string;
  enableAlertsButton: string;
  addReminderButton: string;
  reminderModeRandom: string;
  reminderModeCustom: string;
  reminderCustomPlaceholder: string;
  reminderFrequencyLabel: string;
  freq15m: string;
  freq30m: string;
  freq1h: string;
  freqDaily: string;
  dailyTimeLabel: string;
  saveReminder: string;
  cancelLabel: string;
  deleteLabel: string;
  activeRemindersTitle: string;
  bannerDismiss: string;
  bannerOpenChapter: string;
  settingsTitle: string;
  themeLabel: string;
  accentLabel: string;
  resetAccent: string;
  languageLabel: string;
  readingSizeLabel: string;
  themeNames: Record<ThemeId, string>;
  dataSyncOffline: string;
  dataSyncComplete: string;
  offlineBanner: string;
  nextChapter: string;
  prevChapter: string;
  absoluteFilterNote: string;
  dhikrCategoryLabel: string;
  absoluteCategories: Record<
    'baqiyat' | 'salawat' | 'istighfar' | 'hawqala' | 'jawami' | 'custom',
    string
  >;
  tapNowLabel: string;
  plusOneLabel: string;
  targetLabel: string;
  timesLabel: string;
  tasbihCompletedMessage: string;
  dailyTasbihTitle: string;
  dailyTasbihCountLabel: string;
  dailyTasbihSessionsLabel: string;
  popupStudioTitle: string;
  popupStudioSubtitle: string;
  popupStyleLabel: string;
  popupAnimationStyleLabel: string;
  popupStyles: Record<string, string>;
  popupAnimations: Record<string, string>;
  statsAnalyticsTitle: string;
  statsAnalyticsSub: string;
  challengeHubTitle: string;
  challengeHubSub: string;
}

export const TRANSLATIONS: Record<LanguageCode, Translations> = {
  ar: {
    appName: 'حصن المسلم',
    navChapters: 'الأبواب',
    navFavorites: 'المفضلة',
    navRemind: 'ذَكِّرني',
    quickSettings: 'المظهر واللغة',
    searchPlaceholder: 'ابحث في الأبواب أو الأذكار...',
    allChapters: 'جميع الأبواب',
    filterMorningEvening: 'الصباح والمساء',
    filterPrayer: 'الصلاة والمسجد',
    filterDailyLife: 'اليوم والليلة',
    filterProtection: 'الحصن والأدعية',
    morningAdhkarTitle: 'أذكار الصباح',
    eveningAdhkarTitle: 'أذكار المساء',
    morningAdhkarSubtitle: 'وِرد الصباح اليومي',
    eveningAdhkarSubtitle: 'وِرد المساء اليومي',
    completedToday: 'المُنجَز اليوم',
    continueReading: 'متابعة القراءة',
    startReading: 'ابدأ الأذكار',
    daylightTitle: 'مسار النهار',
    nighttimeTitle: 'مسار الليل',
    sunriseLabel: 'الشروق',
    sunsetLabel: 'الغروب',
    remainingUntilSunset: 'المتبقي حتى الغروب',
    remainingUntilSunrise: 'المتبقي حتى الشروق',
    hoursShort: 'س',
    minutesShort: 'د',
    secondsShort: 'ث',
    chaptersCountLabel: 'باباً',
    dhikrCountLabel: 'ذكراً',
    chapterLabel: 'الباب',
    backToChapters: 'العودة إلى الأبواب',
    fontSizeLabel: 'حجم الخط',
    autoAdvanceLabel: 'انتقال تلقائي',
    resetChapter: 'إعادة العداد',
    repeatLabel: 'التكرار',
    completedLabel: 'تم بحمد الله',
    tapToCount: 'اضغط للعد',
    sourceReference: 'التخريج والمصدر',
    copyText: 'نسخ الذكر',
    copiedToast: 'تم نسخ الذكر',
    addToFavorites: 'إضافة للمفضلة',
    removeFromFavorites: 'إزالة من المفضلة',
    favoritesEmptyTitle: 'لا توجد أذكار أو أبواب محفوظة بعد',
    favoritesEmptySubtitle: 'اضغط على أيقونة القلب في أي باب أو ذكر لحفظه والوصول إليه سريعاً.',
    favoriteChaptersTitle: 'الأبواب المحفوظة',
    favoriteAdhkarTitle: 'الأذكار المحفوظة',
    noSearchResults: 'لم يتم العثور على نتائج مطابقة لبحثك.',
    clearSearch: 'مسح البحث',
    remindTitle: 'ذَكِّرني بالله',
    remindSubtitle: 'اضبط تذكيرات لطيفة للأذكار على مدار يومك أو في أوقات محددة.',
    testPopupButton: 'اختبار الإشعار المنبثق',
    browserAlertsTitle: 'تنبيهات المتصفح',
    browserAlertsGranted: 'الإشعارات مفعّلة وتعمل في الخلفية.',
    browserAlertsDenied: 'الإشعارات محظورة من إعدادات المتصفح، ستظهر التنبيهات داخل التطبيق.',
    browserAlertsPrompt: 'اسمح بالإشعارات لتصلك تذكيرات الأذكار حتى أثناء التصفح.',
    enableAlertsButton: 'تفعيل الإشعارات',
    addReminderButton: 'إضافة تذكير جديد',
    reminderModeRandom: 'ذكر عشوائي من حصن المسلم',
    reminderModeCustom: 'كتابة ذكر مخصص',
    reminderCustomPlaceholder: 'اكتب الذكر أو الدعاء الذي تود التذكير به...',
    reminderFrequencyLabel: 'تكرار التذكير',
    freq15m: 'كل 15 دقيقة',
    freq30m: 'كل 30 دقيقة',
    freq1h: 'كل ساعة',
    freqDaily: 'وقت محدد يومياً',
    dailyTimeLabel: 'وقت التذكير اليومي',
    saveReminder: 'حفظ التذكير',
    cancelLabel: 'إلغاء',
    deleteLabel: 'حذف',
    activeRemindersTitle: 'التذكيرات المجدولة',
    bannerDismiss: 'إغلاق',
    bannerOpenChapter: 'فتح الأذكار',
    settingsTitle: 'الإعدادات السريعة',
    themeLabel: 'السمة البصرية',
    accentLabel: 'لون التمييز المخصص',
    resetAccent: 'الافتراضي',
    languageLabel: 'لغة الواجهة',
    readingSizeLabel: 'حجم خط الأذكار',
    themeNames: {
      'royal-emerald': 'الزمرد الملكي',
      'midnight-blue': 'أزرق منتصف الليل',
      'warm-gold': 'الذهب الدافئ',
      'pearl-light': 'اللؤلؤ المضيء',
      'cosmic-nebula': 'السديم البنفسجي',
      'frosted-crystal': 'الزجاج الكريستالي',
      'digital-aurora': 'الأورورا الشمالية',
      'obsidian-titanium': 'التيتانيوم الداكن',
    },
    dataSyncOffline: 'النسخة المدمجة (غير متصل)',
    dataSyncComplete: 'الكتاب الكامل · 132 باباً',
    offlineBanner: 'يتم عرض النسخة المدمجة حالياً؛ سيتم تحديث كافة الأبواب تلقائياً عند توفر الاتصال.',
    nextChapter: 'الباب التالي',
    prevChapter: 'الباب السابق',
    absoluteFilterNote: 'تقتصر التذكيرات على الأذكار المطلقة العامة ويُستبعد منها أذكار الأحوال الخاصة كالخلاء والسفر والطعام واللباس.',
    dhikrCategoryLabel: 'قائمة الذكر المطلوب',
    absoluteCategories: {
      baqiyat: 'الباقيات الصالحات',
      salawat: 'الصلاة على النبي ﷺ',
      istighfar: 'الاستغفار',
      hawqala: 'الحوقلة',
      jawami: 'جوامع الدعاء',
      custom: 'ذكر تكتبه بنفسك',
    },
    tapNowLabel: 'سبّح الآن',
    plusOneLabel: 'تسبيحة إضافية',
    targetLabel: 'العدد المطلوب',
    timesLabel: 'مرات',
    tasbihCompletedMessage: 'تقبّل الله طاعتك',
    dailyTasbihTitle: 'سجل تسبيحاتك اليوم عبر الإشعارات',
    dailyTasbihCountLabel: 'تسبيحة اليوم',
    dailyTasbihSessionsLabel: 'جولة مكتملة',
    popupStudioTitle: 'مظهر وطريقة ظهور الإشعار',
    popupStudioSubtitle: 'خصص شكل النافذة المنبثقة وحركة دخولها عند تلقي تذكيرات الأذكار.',
    popupStyleLabel: 'تصميم النافذة المنبثقة',
    popupAnimationStyleLabel: 'حركة الدخول والخروج',
    popupStyles: {
      'dynamic-island': 'الجزيرة التفاعلية',
      'glass-card': 'البطاقة الزجاجية العائمة',
      'side-ribbon': 'الشريط الجانبي المنزلق',
      'islamic-frame': 'البطاقة الإسلامية المزخرفة',
      'floating-bubble': 'الفقاعة العائمة المصغرة',
    },
    popupAnimations: {
      'slide-top': 'انزلاق ناعم من الأعلى',
      'glow-fade': 'نبضة ضوئية متلاشية',
      'elastic-bounce': 'ارتداد مرن',
      'center-expand': 'تمدد من المركز',
    },
    statsAnalyticsTitle: 'سجل الإحصائيات والرسم البياني',
    statsAnalyticsSub: 'يعمل بدون إنترنت تماماً',
    challengeHubTitle: 'ساحة التحدي والمتصدرين',
    challengeHubSub: 'تنافس أونلاين (يتطلب إنترنت)',
  },
  en: {
    appName: 'Hisn al-Muslim',
    navChapters: 'Chapters',
    navFavorites: 'Favorites',
    navRemind: 'Remind Me',
    quickSettings: 'Appearance',
    searchPlaceholder: 'Search chapters or adhkar...',
    allChapters: 'All Chapters',
    filterMorningEvening: 'Morning & Evening',
    filterPrayer: 'Prayer & Mosque',
    filterDailyLife: 'Daily Routine',
    filterProtection: 'Protection & Duas',
    morningAdhkarTitle: 'Morning Adhkar',
    eveningAdhkarTitle: 'Evening Adhkar',
    morningAdhkarSubtitle: 'Daily Morning Remembrance',
    eveningAdhkarSubtitle: 'Daily Evening Remembrance',
    completedToday: 'Completed Today',
    continueReading: 'Continue',
    startReading: 'Start Adhkar',
    daylightTitle: 'Daylight Cycle',
    nighttimeTitle: 'Nighttime Cycle',
    sunriseLabel: 'Sunrise',
    sunsetLabel: 'Sunset',
    remainingUntilSunset: 'Remaining until sunset',
    remainingUntilSunrise: 'Remaining until sunrise',
    hoursShort: 'h',
    minutesShort: 'm',
    secondsShort: 's',
    chaptersCountLabel: 'chapters',
    dhikrCountLabel: 'adhkar',
    chapterLabel: 'Chapter',
    backToChapters: 'Back to Chapters',
    fontSizeLabel: 'Font Size',
    autoAdvanceLabel: 'Auto-advance',
    resetChapter: 'Reset Counts',
    repeatLabel: 'Repeat',
    completedLabel: 'Completed',
    tapToCount: 'Tap to Count',
    sourceReference: 'Reference',
    copyText: 'Copy Dhikr',
    copiedToast: 'Copied to clipboard',
    addToFavorites: 'Save to Favorites',
    removeFromFavorites: 'Remove Favorite',
    favoritesEmptyTitle: 'No saved chapters or adhkar yet',
    favoritesEmptySubtitle: 'Tap the heart icon on any chapter or dhikr to keep it within quick reach.',
    favoriteChaptersTitle: 'Saved Chapters',
    favoriteAdhkarTitle: 'Saved Adhkar',
    noSearchResults: 'No matching chapters or adhkar found.',
    clearSearch: 'Clear Search',
    remindTitle: 'Remind Me',
    remindSubtitle: 'Schedule gentle dhikr reminders throughout your day or at exact daily times.',
    testPopupButton: 'Test Pop-up Notification',
    browserAlertsTitle: 'Browser Notifications',
    browserAlertsGranted: 'Notifications are active and ready.',
    browserAlertsDenied: 'Browser notifications are blocked; alerts will still appear in-app.',
    browserAlertsPrompt: 'Allow notifications to receive dhikr alerts even while browsing.',
    enableAlertsButton: 'Enable Notifications',
    addReminderButton: 'Add New Reminder',
    reminderModeRandom: 'Random dhikr from Hisn al-Muslim',
    reminderModeCustom: 'Custom dhikr message',
    reminderCustomPlaceholder: 'Enter the dhikr or dua you want to be reminded of...',
    reminderFrequencyLabel: 'Reminder Schedule',
    freq15m: 'Every 15 min',
    freq30m: 'Every 30 min',
    freq1h: 'Every 1 hour',
    freqDaily: 'Daily at exact time',
    dailyTimeLabel: 'Daily Time',
    saveReminder: 'Save Reminder',
    cancelLabel: 'Cancel',
    deleteLabel: 'Delete',
    activeRemindersTitle: 'Scheduled Reminders',
    bannerDismiss: 'Dismiss',
    bannerOpenChapter: 'Open Adhkar',
    settingsTitle: 'Quick Settings',
    themeLabel: 'Luxury Theme',
    accentLabel: 'Custom Accent Color',
    resetAccent: 'Reset',
    languageLabel: 'Interface Language',
    readingSizeLabel: 'Dhikr Text Size',
    themeNames: {
      'royal-emerald': 'Royal Emerald',
      'midnight-blue': 'Deep Midnight',
      'warm-gold': 'Warm Gold',
      'pearl-light': 'Pearl Light',
      'cosmic-nebula': 'Cosmic Nebula',
      'frosted-crystal': 'Frosted Crystal',
      'digital-aurora': 'Digital Aurora',
      'obsidian-titanium': 'Obsidian Titanium',
    },
    dataSyncOffline: 'Offline Built-in Edition',
    dataSyncComplete: 'Complete Book · 132 Chapters',
    offlineBanner: 'Showing built-in offline chapters; full 132 chapters sync automatically when online.',
    nextChapter: 'Next Chapter',
    prevChapter: 'Previous Chapter',
    absoluteFilterNote: 'Reminders include only general unrestricted adhkar (situation-specific ones like travel, food, or restroom are excluded).',
    dhikrCategoryLabel: 'Dhikr Category',
    absoluteCategories: {
      baqiyat: 'Al-Baqiyat Al-Salihat',
      salawat: 'Salawat Upon the Prophet ﷺ',
      istighfar: 'Istighfar (Forgiveness)',
      hawqala: 'Al-Hawqalah',
      jawami: 'Comprehensive Duas',
      custom: 'Custom Dhikr',
    },
    tapNowLabel: 'Tasbih Now',
    plusOneLabel: 'Extra Tap',
    targetLabel: 'Target',
    timesLabel: 'times',
    tasbihCompletedMessage: 'May Allah accept your obedience',
    dailyTasbihTitle: 'Today’s Notification Tasbih Log',
    dailyTasbihCountLabel: 'Today’s Tasbih',
    dailyTasbihSessionsLabel: 'Completed Rounds',
    popupStudioTitle: 'Notification Pop-up Studio',
    popupStudioSubtitle: 'Customize the visual style and entrance animation of dhikr reminder pop-ups.',
    popupStyleLabel: 'Pop-up Visual Style',
    popupAnimationStyleLabel: 'Entrance Animation',
    popupStyles: {
      'dynamic-island': 'Dynamic Island Pill',
      'glass-card': 'Glassmorphic Floating Card',
      'side-ribbon': 'Slide-in Side Ribbon',
      'islamic-frame': 'Royal Islamic Frame',
      'floating-bubble': 'Floating Orb Bubble',
    },
    popupAnimations: {
      'slide-top': 'Smooth Top Slide',
      'glow-fade': 'Ambient Glow Fade-in',
      'elastic-bounce': 'Elastic Bounce Pop',
      'center-expand': 'Center Expand',
    },
    statsAnalyticsTitle: 'Analytics & Charts',
    statsAnalyticsSub: 'Works 100% Offline',
    challengeHubTitle: 'Dhikr Challenge & Leaderboard',
    challengeHubSub: 'Requires Internet',
  },
  fr: {
    appName: 'Hisn al-Muslim',
    navChapters: 'Chapitres',
    navFavorites: 'Favoris',
    navRemind: 'Rappels',
    quickSettings: 'Apparence',
    searchPlaceholder: 'Rechercher chapitres ou invocations...',
    allChapters: 'Tous les chapitres',
    filterMorningEvening: 'Matin & Soir',
    filterPrayer: 'Prière & Mosquée',
    filterDailyLife: 'Vie quotidienne',
    filterProtection: 'Protection & Douas',
    morningAdhkarTitle: 'Invocations du Matin',
    eveningAdhkarTitle: 'Invocations du Soir',
    morningAdhkarSubtitle: 'Rappel quotidien du matin',
    eveningAdhkarSubtitle: 'Rappel quotidien du soir',
    completedToday: 'Accompli aujourd’hui',
    continueReading: 'Continuer',
    startReading: 'Commencer',
    daylightTitle: 'Cycle du Jour',
    nighttimeTitle: 'Cycle de la Nuit',
    sunriseLabel: 'Lever',
    sunsetLabel: 'Coucher',
    remainingUntilSunset: 'Temps restant avant le coucher',
    remainingUntilSunrise: 'Temps restant avant le lever',
    hoursShort: 'h',
    minutesShort: 'm',
    secondsShort: 's',
    chaptersCountLabel: 'chapitres',
    dhikrCountLabel: 'invocations',
    chapterLabel: 'Chapitre',
    backToChapters: 'Retour aux chapitres',
    fontSizeLabel: 'Taille du texte',
    autoAdvanceLabel: 'Avance auto',
    resetChapter: 'Réinitialiser',
    repeatLabel: 'Répétitions',
    completedLabel: 'Accompli',
    tapToCount: 'Appuyer',
    sourceReference: 'Source et référence',
    copyText: 'Copier',
    copiedToast: 'Copié dans le presse-papiers',
    addToFavorites: 'Ajouter aux favoris',
    removeFromFavorites: 'Retirer des favoris',
    favoritesEmptyTitle: 'Aucun favori enregistré',
    favoritesEmptySubtitle: 'Appuyez sur le cœur d’un chapitre ou d’une invocation pour le retrouver ici.',
    favoriteChaptersTitle: 'Chapitres favoris',
    favoriteAdhkarTitle: 'Invocations favorites',
    noSearchResults: 'Aucun résultat trouvé pour votre recherche.',
    clearSearch: 'Effacer',
    remindTitle: 'Rappelle-moi',
    remindSubtitle: 'Planifiez des rappels bienveillants d’invocations tout au long de la journée.',
    testPopupButton: 'Tester la notification',
    browserAlertsTitle: 'Alertes du navigateur',
    browserAlertsGranted: 'Les notifications sont activées.',
    browserAlertsDenied: 'Notifications bloquées par le navigateur ; les alertes s’afficheront ici.',
    browserAlertsPrompt: 'Autorisez les notifications pour recevoir vos rappels d’adhkar.',
    enableAlertsButton: 'Activer les alertes',
    addReminderButton: 'Nouveau rappel',
    reminderModeRandom: 'Invocation aléatoire de Hisn al-Muslim',
    reminderModeCustom: 'Invocation personnalisée',
    reminderCustomPlaceholder: 'Saisissez l’invocation ou la doua souhaitée...',
    reminderFrequencyLabel: 'Fréquence',
    freq15m: 'Toutes les 15 min',
    freq30m: 'Toutes les 30 min',
    freq1h: 'Toutes les heures',
    freqDaily: 'Heure fixe quotidienne',
    dailyTimeLabel: 'Heure quotidienne',
    saveReminder: 'Enregistrer',
    cancelLabel: 'Annuler',
    deleteLabel: 'Supprimer',
    activeRemindersTitle: 'Rappels programmés',
    bannerDismiss: 'Fermer',
    bannerOpenChapter: 'Ouvrir',
    settingsTitle: 'Paramètres rapides',
    themeLabel: 'Thème visuel',
    accentLabel: 'Couleur d’accent',
    resetAccent: 'Réinitialiser',
    languageLabel: 'Langue de l’interface',
    readingSizeLabel: 'Taille des invocations',
    themeNames: {
      'royal-emerald': 'Émeraude Royale',
      'midnight-blue': 'Bleu de Minuit',
      'warm-gold': 'Or Chaleureux',
      'pearl-light': 'Perle Claire',
      'cosmic-nebula': 'Nébuleuse Cosmique',
      'frosted-crystal': 'Cristal Givré',
      'digital-aurora': 'Aurore Boréale',
      'obsidian-titanium': 'Titane Obsidien',
    },
    dataSyncOffline: 'Édition intégrée hors ligne',
    dataSyncComplete: 'Livre complet · 132 Chapitres',
    offlineBanner: 'Affichage hors ligne ; les 132 chapitres se synchronisent dès la connexion.',
    nextChapter: 'Chapitre suivant',
    prevChapter: 'Chapitre précédent',
    absoluteFilterNote: 'Les rappels n’incluent que les invocations générales (les invocations liées à un lieu ou état précis sont exclues).',
    dhikrCategoryLabel: 'Catégorie d’invocation',
    absoluteCategories: {
      baqiyat: 'Al-Baqiyat Al-Salihat',
      salawat: 'Prière sur le Prophète ﷺ',
      istighfar: 'Istighfar (Pardon)',
      hawqala: 'Al-Hawqala',
      jawami: 'Invocations complètes',
      custom: 'Invocation personnalisée',
    },
    tapNowLabel: 'Réciter',
    plusOneLabel: 'Récit. sup.',
    targetLabel: 'Objectif',
    timesLabel: 'fois',
    tasbihCompletedMessage: 'Qu’Allah accepte votre adoration',
    dailyTasbihTitle: 'Journal des rappels du jour',
    dailyTasbihCountLabel: 'Récitations aujourd’hui',
    dailyTasbihSessionsLabel: 'Séries terminées',
    popupStudioTitle: 'Studio de personnalisation des pop-ups',
    popupStudioSubtitle: 'Personnalisez le style visuel et l’animation d’apparition des rappels.',
    popupStyleLabel: 'Style visuel de la pop-up',
    popupAnimationStyleLabel: 'Animation d’apparition',
    popupStyles: {
      'dynamic-island': 'Île Dynamique (Dynamic Island)',
      'glass-card': 'Carte Flottante (Glassmorphic)',
      'side-ribbon': 'Bandeau Latéral (Slide-in)',
      'islamic-frame': 'Cadre Islamique Orné',
      'floating-bubble': 'Bulle Flottante (Orb)',
    },
    popupAnimations: {
      'slide-top': 'Glissement Doux par le Haut',
      'glow-fade': 'Fondu Lumineux (Glow Fade)',
      'elastic-bounce': 'Rebond Élastique (Bounce)',
      'center-expand': 'Expansion depuis le Centre',
    },
    statsAnalyticsTitle: 'Statistiques et Graphiques',
    statsAnalyticsSub: 'Hors ligne',
    challengeHubTitle: 'Défi et Classement',
    challengeHubSub: 'En ligne',
  },
};
