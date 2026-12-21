export interface MajorCity {
  id: string;
  countryCode: string;
  ar: string;
  en: string;
  lat: number;
  lng: number;
  tz?: string;
}

export const MAJOR_CITIES: MajorCity[] = [
  // --- المغرب (المملكة المغربية) ---
  { id: 'ma-rabat', countryCode: 'MA', ar: 'الرباط', en: 'Rabat', lat: 34.0209, lng: -6.8416, tz: 'Africa/Casablanca' },
  { id: 'ma-casablanca', countryCode: 'MA', ar: 'الدار البيضاء', en: 'Casablanca', lat: 33.5731, lng: -7.5898, tz: 'Africa/Casablanca' },
  { id: 'ma-fes', countryCode: 'MA', ar: 'فاس', en: 'Fes', lat: 34.0181, lng: -5.0078, tz: 'Africa/Casablanca' },
  { id: 'ma-marrakech', countryCode: 'MA', ar: 'مراكش', en: 'Marrakech', lat: 31.6295, lng: -7.9811, tz: 'Africa/Casablanca' },
  { id: 'ma-tangier', countryCode: 'MA', ar: 'طنجة', en: 'Tangier', lat: 35.7595, lng: -5.8340, tz: 'Africa/Casablanca' },
  { id: 'ma-tetouan', countryCode: 'MA', ar: 'تطوان', en: 'Tetouan', lat: 35.5889, lng: -5.3626, tz: 'Africa/Casablanca' },
  { id: 'ma-oujda', countryCode: 'MA', ar: 'وجدة', en: 'Oujda', lat: 34.6867, lng: -1.9114, tz: 'Africa/Casablanca' },
  { id: 'ma-agadir', countryCode: 'MA', ar: 'أكادير', en: 'Agadir', lat: 30.4278, lng: -9.5981, tz: 'Africa/Casablanca' },
  { id: 'ma-meknes', countryCode: 'MA', ar: 'مكناس', en: 'Meknes', lat: 33.8935, lng: -5.5473, tz: 'Africa/Casablanca' },
  { id: 'ma-kenitra', countryCode: 'MA', ar: 'القنيطرة', en: 'Kenitra', lat: 34.2610, lng: -6.5802, tz: 'Africa/Casablanca' },
  { id: 'ma-nador', countryCode: 'MA', ar: 'الناظور', en: 'Nador', lat: 35.1681, lng: -2.9335, tz: 'Africa/Casablanca' },
  { id: 'ma-safi', countryCode: 'MA', ar: 'آسفي', en: 'Safi', lat: 32.2994, lng: -9.2372, tz: 'Africa/Casablanca' },
  { id: 'ma-el-jadida', countryCode: 'MA', ar: 'الجديدة', en: 'El Jadida', lat: 33.2316, lng: -8.5007, tz: 'Africa/Casablanca' },
  { id: 'ma-beni-mellal', countryCode: 'MA', ar: 'بني ملال', en: 'Beni Mellal', lat: 32.3373, lng: -6.3498, tz: 'Africa/Casablanca' },
  { id: 'ma-taza', countryCode: 'MA', ar: 'تازة', en: 'Taza', lat: 34.2133, lng: -4.0103, tz: 'Africa/Casablanca' },
  { id: 'ma-essaouira', countryCode: 'MA', ar: 'الصويرة', en: 'Essaouira', lat: 31.5085, lng: -9.7595, tz: 'Africa/Casablanca' },
  { id: 'ma-al-hoceima', countryCode: 'MA', ar: 'الحسيمة', en: 'Al Hoceima', lat: 35.2517, lng: -3.9372, tz: 'Africa/Casablanca' },
  { id: 'ma-larache', countryCode: 'MA', ar: 'العرائش', en: 'Larache', lat: 35.1932, lng: -6.1559, tz: 'Africa/Casablanca' },
  { id: 'ma-ksar-el-kebir', countryCode: 'MA', ar: 'القصر الكبير', en: 'Ksar El Kebir', lat: 35.0044, lng: -5.9038, tz: 'Africa/Casablanca' },
  { id: 'ma-berrechid', countryCode: 'MA', ar: 'برشيد', en: 'Berrechid', lat: 33.2655, lng: -7.5875, tz: 'Africa/Casablanca' },
  { id: 'ma-settat', countryCode: 'MA', ar: 'سطات', en: 'Settat', lat: 33.0010, lng: -7.6166, tz: 'Africa/Casablanca' },
  { id: 'ma-errachidia', countryCode: 'MA', ar: 'الرشيدية', en: 'Errachidia', lat: 31.9315, lng: -4.4280, tz: 'Africa/Casablanca' },
  { id: 'ma-ouarzazate', countryCode: 'MA', ar: 'ورزازات', en: 'Ouarzazate', lat: 30.9335, lng: -6.9370, tz: 'Africa/Casablanca' },
  { id: 'ma-taroudant', countryCode: 'MA', ar: 'تارودانت', en: 'Taroudant', lat: 30.4703, lng: -8.8770, tz: 'Africa/Casablanca' },
  { id: 'ma-guelmim', countryCode: 'MA', ar: 'كلميم', en: 'Guelmim', lat: 28.9870, lng: -10.0574, tz: 'Africa/Casablanca' },
  { id: 'ma-laayoune', countryCode: 'MA', ar: 'العيون', en: 'Laayoune', lat: 27.1536, lng: -13.2033, tz: 'Africa/Casablanca' },
  { id: 'ma-dakhla', countryCode: 'MA', ar: 'الداخلة', en: 'Dakhla', lat: 23.6848, lng: -15.9570, tz: 'Africa/Casablanca' },

  // --- المملكة العربية السعودية ---
  { id: 'sa-makkah', countryCode: 'SA', ar: 'مكة المكرمة', en: 'Makkah', lat: 21.4225, lng: 39.8262, tz: 'Asia/Riyadh' },
  { id: 'sa-madinah', countryCode: 'SA', ar: 'المدينة المنورة', en: 'Madinah', lat: 24.4672, lng: 39.6111, tz: 'Asia/Riyadh' },
  { id: 'sa-riyadh', countryCode: 'SA', ar: 'الرياض', en: 'Riyadh', lat: 24.7136, lng: 46.6753, tz: 'Asia/Riyadh' },
  { id: 'sa-jeddah', countryCode: 'SA', ar: 'جدة', en: 'Jeddah', lat: 21.5433, lng: 39.1728, tz: 'Asia/Riyadh' },
  { id: 'sa-dammam', countryCode: 'SA', ar: 'الدمام', en: 'Dammam', lat: 26.4207, lng: 50.0888, tz: 'Asia/Riyadh' },
  { id: 'sa-khobar', countryCode: 'SA', ar: 'الخبر', en: 'Al Khobar', lat: 26.2172, lng: 50.1971, tz: 'Asia/Riyadh' },
  { id: 'sa-taif', countryCode: 'SA', ar: 'الطائف', en: 'Taif', lat: 21.2854, lng: 40.4222, tz: 'Asia/Riyadh' },
  { id: 'sa-tabuk', countryCode: 'SA', ar: 'تبوك', en: 'Tabuk', lat: 28.3835, lng: 36.5662, tz: 'Asia/Riyadh' },
  { id: 'sa-buraidah', countryCode: 'SA', ar: 'بريدة', en: 'Buraidah', lat: 26.3592, lng: 43.9818, tz: 'Asia/Riyadh' },
  { id: 'sa-abha', countryCode: 'SA', ar: 'أبها', en: 'Abha', lat: 18.2164, lng: 42.5053, tz: 'Asia/Riyadh' },
  { id: 'sa-khamis', countryCode: 'SA', ar: 'خميس مشيط', en: 'Khamis Mushait', lat: 18.3000, lng: 42.7333, tz: 'Asia/Riyadh' },
  { id: 'sa-hail', countryCode: 'SA', ar: 'حائل', en: 'Hail', lat: 27.5219, lng: 41.6907, tz: 'Asia/Riyadh' },
  { id: 'sa-najran', countryCode: 'SA', ar: 'نجران', en: 'Najran', lat: 17.4924, lng: 44.1277, tz: 'Asia/Riyadh' },
  { id: 'sa-jizan', countryCode: 'SA', ar: 'جازان', en: 'Jizan', lat: 16.8892, lng: 42.5706, tz: 'Asia/Riyadh' },
  { id: 'sa-yanbu', countryCode: 'SA', ar: 'ينبع', en: 'Yanbu', lat: 24.0232, lng: 38.1900, tz: 'Asia/Riyadh' },
  { id: 'sa-jubail', countryCode: 'SA', ar: 'الجبيل', en: 'Al Jubail', lat: 27.0112, lng: 49.6583, tz: 'Asia/Riyadh' },
  { id: 'sa-ahsa', countryCode: 'SA', ar: 'الأحساء', en: 'Al Ahsa', lat: 25.3835, lng: 49.5862, tz: 'Asia/Riyadh' },

  // --- جمهورية مصر العربية ---
  { id: 'eg-cairo', countryCode: 'EG', ar: 'القاهرة', en: 'Cairo', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo' },
  { id: 'eg-alexandria', countryCode: 'EG', ar: 'الإسكندرية', en: 'Alexandria', lat: 31.2001, lng: 29.9187, tz: 'Africa/Cairo' },
  { id: 'eg-giza', countryCode: 'EG', ar: 'الجيزة', en: 'Giza', lat: 30.0131, lng: 31.2089, tz: 'Africa/Cairo' },
  { id: 'eg-portsaid', countryCode: 'EG', ar: 'بورسعيد', en: 'Port Said', lat: 31.2653, lng: 32.3019, tz: 'Africa/Cairo' },
  { id: 'eg-suez', countryCode: 'EG', ar: 'السويس', en: 'Suez', lat: 29.9668, lng: 32.5498, tz: 'Africa/Cairo' },
  { id: 'eg-mansoura', countryCode: 'EG', ar: 'المنصورة', en: 'Mansoura', lat: 31.0409, lng: 31.3785, tz: 'Africa/Cairo' },
  { id: 'eg-tanta', countryCode: 'EG', ar: 'طنطا', en: 'Tanta', lat: 30.7865, lng: 31.0004, tz: 'Africa/Cairo' },
  { id: 'eg-asyut', countryCode: 'EG', ar: 'أسيوط', en: 'Asyut', lat: 27.1809, lng: 31.1837, tz: 'Africa/Cairo' },
  { id: 'eg-aswan', countryCode: 'EG', ar: 'أسوان', en: 'Aswan', lat: 24.0889, lng: 32.8998, tz: 'Africa/Cairo' },
  { id: 'eg-luxor', countryCode: 'EG', ar: 'الأقصر', en: 'Luxor', lat: 25.6872, lng: 32.6396, tz: 'Africa/Cairo' },
  { id: 'eg-ismailia', countryCode: 'EG', ar: 'الإسماعيلية', en: 'Ismailia', lat: 30.5965, lng: 32.2715, tz: 'Africa/Cairo' },
  { id: 'eg-fayoum', countryCode: 'EG', ar: 'الفيوم', en: 'Fayoum', lat: 29.3084, lng: 30.8428, tz: 'Africa/Cairo' },
  { id: 'eg-zagazig', countryCode: 'EG', ar: 'الزقازيق', en: 'Zagazig', lat: 30.5765, lng: 31.5041, tz: 'Africa/Cairo' },

  // --- الإمارات العربية المتحدة ---
  { id: 'ae-abudhabi', countryCode: 'AE', ar: 'أبو ظبي', en: 'Abu Dhabi', lat: 24.4539, lng: 54.3773, tz: 'Asia/Dubai' },
  { id: 'ae-dubai', countryCode: 'AE', ar: 'دبي', en: 'Dubai', lat: 25.2048, lng: 55.2708, tz: 'Asia/Dubai' },
  { id: 'ae-sharjah', countryCode: 'AE', ar: 'الشارقة', en: 'Sharjah', lat: 25.3463, lng: 55.4209, tz: 'Asia/Dubai' },
  { id: 'ae-ajman', countryCode: 'AE', ar: 'عجمان', en: 'Ajman', lat: 25.4052, lng: 55.5136, tz: 'Asia/Dubai' },
  { id: 'ae-rak', countryCode: 'AE', ar: 'رأس الخيمة', en: 'Ras Al Khaimah', lat: 25.7895, lng: 55.9432, tz: 'Asia/Dubai' },
  { id: 'ae-fujairah', countryCode: 'AE', ar: 'الفجيرة', en: 'Fujairah', lat: 25.1288, lng: 56.3265, tz: 'Asia/Dubai' },
  { id: 'ae-alain', countryCode: 'AE', ar: 'العين', en: 'Al Ain', lat: 24.2075, lng: 55.7447, tz: 'Asia/Dubai' },

  // --- الجزائر ---
  { id: 'dz-algiers', countryCode: 'DZ', ar: 'الجزائر العاصمة', en: 'Algiers', lat: 36.7538, lng: 3.0588, tz: 'Africa/Algiers' },
  { id: 'dz-oran', countryCode: 'DZ', ar: 'وهران', en: 'Oran', lat: 35.6987, lng: -0.6349, tz: 'Africa/Algiers' },
  { id: 'dz-constantine', countryCode: 'DZ', ar: 'قسنطينة', en: 'Constantine', lat: 36.3650, lng: 6.6147, tz: 'Africa/Algiers' },
  { id: 'dz-annaba', countryCode: 'DZ', ar: 'عنابة', en: 'Annaba', lat: 36.9000, lng: 7.7667, tz: 'Africa/Algiers' },
  { id: 'dz-blida', countryCode: 'DZ', ar: 'البليدة', en: 'Blida', lat: 36.4700, lng: 2.8300, tz: 'Africa/Algiers' },
  { id: 'dz-setif', countryCode: 'DZ', ar: 'سطيف', en: 'Setif', lat: 36.1900, lng: 5.4100, tz: 'Africa/Algiers' },
  { id: 'dz-batna', countryCode: 'DZ', ar: 'باتنة', en: 'Batna', lat: 35.5559, lng: 6.1741, tz: 'Africa/Algiers' },
  { id: 'dz-tlemcen', countryCode: 'DZ', ar: 'تلمسان', en: 'Tlemcen', lat: 34.8783, lng: -1.3150, tz: 'Africa/Algiers' },

  // --- تونس ---
  { id: 'tn-tunis', countryCode: 'TN', ar: 'تونس العاصمة', en: 'Tunis', lat: 36.8065, lng: 10.1815, tz: 'Africa/Tunis' },
  { id: 'tn-sfax', countryCode: 'TN', ar: 'صفاقس', en: 'Sfax', lat: 34.7406, lng: 10.7603, tz: 'Africa/Tunis' },
  { id: 'tn-sousse', countryCode: 'TN', ar: 'سوسة', en: 'Sousse', lat: 35.8256, lng: 10.6370, tz: 'Africa/Tunis' },
  { id: 'tn-kairouan', countryCode: 'TN', ar: 'القيروان', en: 'Kairouan', lat: 35.6781, lng: 10.0963, tz: 'Africa/Tunis' },
  { id: 'tn-bizerte', countryCode: 'TN', ar: 'بنزرت', en: 'Bizerte', lat: 37.2744, lng: 9.8739, tz: 'Africa/Tunis' },
  { id: 'tn-gabes', countryCode: 'TN', ar: 'قابس', en: 'Gabes', lat: 33.8815, lng: 10.0982, tz: 'Africa/Tunis' },

  // --- الكويت، قطر، البحرين، عمان ---
  { id: 'kw-city', countryCode: 'KW', ar: 'مدينة الكويت', en: 'Kuwait City', lat: 29.3759, lng: 47.9774, tz: 'Asia/Kuwait' },
  { id: 'qa-doha', countryCode: 'QA', ar: 'الدوحة', en: 'Doha', lat: 25.2854, lng: 51.5310, tz: 'Asia/Qatar' },
  { id: 'qa-wakrah', countryCode: 'QA', ar: 'الوكرة', en: 'Al Wakrah', lat: 25.1768, lng: 51.6048, tz: 'Asia/Qatar' },
  { id: 'bh-manama', countryCode: 'BH', ar: 'المنامة', en: 'Manama', lat: 26.2285, lng: 50.5860, tz: 'Asia/Bahrain' },
  { id: 'bh-riffa', countryCode: 'BH', ar: 'الرفاع', en: 'Riffa', lat: 26.1300, lng: 50.5550, tz: 'Asia/Bahrain' },
  { id: 'om-muscat', countryCode: 'OM', ar: 'مسقط', en: 'Muscat', lat: 23.5880, lng: 58.3829, tz: 'Asia/Muscat' },
  { id: 'om-salalah', countryCode: 'OM', ar: 'صلالة', en: 'Salalah', lat: 17.0151, lng: 54.0924, tz: 'Asia/Muscat' },
  { id: 'om-sohar', countryCode: 'OM', ar: 'صحار', en: 'Sohar', lat: 24.3644, lng: 56.7468, tz: 'Asia/Muscat' },

  // --- الأردن، فلسطين، العراق، لبنان، سوريا ---
  { id: 'jo-amman', countryCode: 'JO', ar: 'عمّان', en: 'Amman', lat: 31.9454, lng: 35.9284, tz: 'Asia/Amman' },
  { id: 'jo-zarqa', countryCode: 'JO', ar: 'الزرقاء', en: 'Zarqa', lat: 32.0728, lng: 36.0880, tz: 'Asia/Amman' },
  { id: 'jo-irbid', countryCode: 'JO', ar: 'إربد', en: 'Irbid', lat: 32.5568, lng: 35.8469, tz: 'Asia/Amman' },
  { id: 'jo-aqaba', countryCode: 'JO', ar: 'العقبة', en: 'Aqaba', lat: 29.5321, lng: 35.0063, tz: 'Asia/Amman' },
  { id: 'ps-jerusalem', countryCode: 'PS', ar: 'القدس الشريف', en: 'Jerusalem', lat: 31.7683, lng: 35.2137, tz: 'Asia/Hebron' },
  { id: 'ps-gaza', countryCode: 'PS', ar: 'غزة', en: 'Gaza', lat: 31.5017, lng: 34.4668, tz: 'Asia/Gaza' },
  { id: 'ps-hebron', countryCode: 'PS', ar: 'الخليل', en: 'Hebron', lat: 31.5326, lng: 35.0998, tz: 'Asia/Hebron' },
  { id: 'ps-nablus', countryCode: 'PS', ar: 'نابلس', en: 'Nablus', lat: 32.2211, lng: 35.2544, tz: 'Asia/Hebron' },
  { id: 'ps-ramallah', countryCode: 'PS', ar: 'رام الله', en: 'Ramallah', lat: 31.9038, lng: 35.2034, tz: 'Asia/Hebron' },
  { id: 'iq-baghdad', countryCode: 'IQ', ar: 'بغداد', en: 'Baghdad', lat: 33.3152, lng: 44.3661, tz: 'Asia/Baghdad' },
  { id: 'iq-basra', countryCode: 'IQ', ar: 'البصرة', en: 'Basra', lat: 30.5081, lng: 47.7835, tz: 'Asia/Baghdad' },
  { id: 'iq-erbil', countryCode: 'IQ', ar: 'أربيل', en: 'Erbil', lat: 36.1901, lng: 44.0091, tz: 'Asia/Baghdad' },
  { id: 'iq-mosul', countryCode: 'IQ', ar: 'الموصل', en: 'Mosul', lat: 36.3400, lng: 43.1300, tz: 'Asia/Baghdad' },
  { id: 'iq-najaf', countryCode: 'IQ', ar: 'النجف', en: 'Najaf', lat: 31.9962, lng: 44.3314, tz: 'Asia/Baghdad' },
  { id: 'lb-beirut', countryCode: 'LB', ar: 'بيروت', en: 'Beirut', lat: 33.8938, lng: 35.5018, tz: 'Asia/Beirut' },
  { id: 'lb-tripoli', countryCode: 'LB', ar: 'طرابلس الشام', en: 'Tripoli', lat: 34.4367, lng: 35.8497, tz: 'Asia/Beirut' },
  { id: 'sy-damascus', countryCode: 'SY', ar: 'دمشق', en: 'Damascus', lat: 33.5138, lng: 36.2765, tz: 'Asia/Damascus' },
  { id: 'sy-aleppo', countryCode: 'SY', ar: 'حلب', en: 'Aleppo', lat: 36.2021, lng: 37.1343, tz: 'Asia/Damascus' },

  // --- تركيا ---
  { id: 'tr-istanbul', countryCode: 'TR', ar: 'إسطنبول', en: 'Istanbul', lat: 41.0082, lng: 28.9784, tz: 'Europe/Istanbul' },
  { id: 'tr-ankara', countryCode: 'TR', ar: 'أنقرة', en: 'Ankara', lat: 39.9334, lng: 32.8597, tz: 'Europe/Istanbul' },
  { id: 'tr-izmir', countryCode: 'TR', ar: 'إزمير', en: 'Izmir', lat: 38.4237, lng: 27.1428, tz: 'Europe/Istanbul' },
  { id: 'tr-bursa', countryCode: 'TR', ar: 'بورصة', en: 'Bursa', lat: 40.1885, lng: 29.0610, tz: 'Europe/Istanbul' },
  { id: 'tr-konya', countryCode: 'TR', ar: 'قونية', en: 'Konya', lat: 37.8746, lng: 32.4932, tz: 'Europe/Istanbul' },
  { id: 'tr-antalya', countryCode: 'TR', ar: 'أنطاليا', en: 'Antalya', lat: 36.8969, lng: 30.7133, tz: 'Europe/Istanbul' },

  // --- السودان، ليبيا، اليمن ---
  { id: 'sd-khartoum', countryCode: 'SD', ar: 'الخرطوم', en: 'Khartoum', lat: 15.5007, lng: 32.5599, tz: 'Africa/Khartoum' },
  { id: 'ly-tripoli', countryCode: 'LY', ar: 'طرابلس الغرب', en: 'Tripoli', lat: 32.8872, lng: 13.1913, tz: 'Africa/Tripoli' },
  { id: 'ly-benghazi', countryCode: 'LY', ar: 'بنغازي', en: 'Benghazi', lat: 32.1167, lng: 20.0667, tz: 'Africa/Tripoli' },
  { id: 'ye-sanaa', countryCode: 'YE', ar: 'صنعاء', en: 'Sanaa', lat: 15.3694, lng: 44.1910, tz: 'Asia/Aden' },
  { id: 'ye-aden', countryCode: 'YE', ar: 'عدن', en: 'Aden', lat: 12.7855, lng: 45.0187, tz: 'Asia/Aden' },

  // --- مدن وعواصم عالمية أخرى ---
  { id: 'gb-london', countryCode: 'GB', ar: 'لندن', en: 'London', lat: 51.5074, lng: -0.1278, tz: 'Europe/London' },
  { id: 'fr-paris', countryCode: 'FR', ar: 'باريس', en: 'Paris', lat: 48.8566, lng: 2.3522, tz: 'Europe/Paris' },
  { id: 'de-berlin', countryCode: 'DE', ar: 'برلين', en: 'Berlin', lat: 52.5200, lng: 13.4050, tz: 'Europe/Berlin' },
  { id: 'us-nyc', countryCode: 'US', ar: 'نيويورك', en: 'New York', lat: 40.7128, lng: -74.0060, tz: 'America/New_York' },
  { id: 'us-la', countryCode: 'US', ar: 'لوس أنجلوس', en: 'Los Angeles', lat: 34.0522, lng: -118.2437, tz: 'America/Los_Angeles' },
  { id: 'ca-toronto', countryCode: 'CA', ar: 'تورونتو', en: 'Toronto', lat: 43.6532, lng: -79.3832, tz: 'America/Toronto' },
  { id: 'id-jakarta', countryCode: 'ID', ar: 'جاكرتا', en: 'Jakarta', lat: -6.2088, lng: 106.8456, tz: 'Asia/Jakarta' },
  { id: 'my-kl', countryCode: 'MY', ar: 'كوالالمبور', en: 'Kuala Lumpur', lat: 3.1390, lng: 101.6869, tz: 'Asia/Kuala_Lumpur' },
  { id: 'pk-karachi', countryCode: 'PK', ar: 'كراتشي', en: 'Karachi', lat: 24.8607, lng: 67.0011, tz: 'Asia/Karachi' },
  { id: 'pk-islamabad', countryCode: 'PK', ar: 'إسلام آباد', en: 'Islamabad', lat: 33.6844, lng: 73.0479, tz: 'Asia/Karachi' },
];

export function findCitiesByCountry(countryCode?: string): MajorCity[] {
  if (!countryCode) return [];
  const code = countryCode.toUpperCase();
  return MAJOR_CITIES.filter((c) => c.countryCode.toUpperCase() === code);
}

export function findCityById(cityId?: string): MajorCity | undefined {
  if (!cityId) return undefined;
  return MAJOR_CITIES.find((c) => c.id === cityId);
}

export function findNearestCity(
  lat: number,
  lng: number,
  countryCode?: string
): MajorCity | undefined {
  const pool = countryCode ? findCitiesByCountry(countryCode) : MAJOR_CITIES;
  if (pool.length === 0) return countryCode ? findNearestCity(lat, lng) : MAJOR_CITIES[0];

  let best = pool[0];
  let bestDist = Number.POSITIVE_INFINITY;
  const toRad = Math.PI / 180;
  const lat1 = lat * toRad;

  for (const city of pool) {
    const dLat = (city.lat - lat) * toRad;
    const dLng = (city.lng - lng) * toRad;
    const lat2 = city.lat * toRad;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
    const dist = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    if (dist < bestDist) {
      bestDist = dist;
      best = city;
    }
  }
  return best;
}
