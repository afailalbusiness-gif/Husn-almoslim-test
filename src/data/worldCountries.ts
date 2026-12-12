import type { LanguageCode, PrayerCalculationMethodId } from '../types/hisn';

export interface WorldCountry {
  code: string; // ISO 3166-1 alpha-2
  ar: string;
  en: string;
  lat: number;
  lng: number;
  tz: string; // Official IANA timezone
  calculationMethod: PrayerCalculationMethodId; // Official national/regional calculation method
}

export const COUNTRIES: WorldCountry[] = [
  { code: 'SA', ar: 'المملكة العربية السعودية', en: 'Saudi Arabia', lat: 24.7136, lng: 46.6753, tz: 'Asia/Riyadh', calculationMethod: 'umm_al_qura' },
  { code: 'EG', ar: 'مصر', en: 'Egypt', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo', calculationMethod: 'egyptian' },
  { code: 'AE', ar: 'الإمارات العربية المتحدة', en: 'United Arab Emirates', lat: 24.4539, lng: 54.3773, tz: 'Asia/Dubai', calculationMethod: 'dubai' },
  { code: 'KW', ar: 'الكويت', en: 'Kuwait', lat: 29.3759, lng: 47.9774, tz: 'Asia/Kuwait', calculationMethod: 'kuwait' },
  { code: 'QA', ar: 'قطر', en: 'Qatar', lat: 25.2854, lng: 51.531, tz: 'Asia/Qatar', calculationMethod: 'qatar' },
  { code: 'BH', ar: 'البحرين', en: 'Bahrain', lat: 26.2285, lng: 50.586, tz: 'Asia/Bahrain', calculationMethod: 'umm_al_qura' },
  { code: 'OM', ar: 'عُمان', en: 'Oman', lat: 23.588, lng: 58.3829, tz: 'Asia/Muscat', calculationMethod: 'umm_al_qura' },
  { code: 'JO', ar: 'الأردن', en: 'Jordan', lat: 31.9454, lng: 35.9284, tz: 'Asia/Amman', calculationMethod: 'jordan' },
  { code: 'PS', ar: 'فلسطين', en: 'Palestine', lat: 31.7683, lng: 35.2137, tz: 'Asia/Gaza', calculationMethod: 'jordan' },
  { code: 'LB', ar: 'لبنان', en: 'Lebanon', lat: 33.8938, lng: 35.5018, tz: 'Asia/Beirut', calculationMethod: 'egyptian' },
  { code: 'SY', ar: 'سوريا', en: 'Syria', lat: 33.5138, lng: 36.2765, tz: 'Asia/Damascus', calculationMethod: 'egyptian' },
  { code: 'IQ', ar: 'العراق', en: 'Iraq', lat: 33.3152, lng: 44.3661, tz: 'Asia/Baghdad', calculationMethod: 'egyptian' },
  { code: 'YE', ar: 'اليمن', en: 'Yemen', lat: 15.3694, lng: 44.191, tz: 'Asia/Aden', calculationMethod: 'umm_al_qura' },
  { code: 'MA', ar: 'المغرب', en: 'Morocco', lat: 34.0209, lng: -6.8416, tz: 'Africa/Casablanca', calculationMethod: 'morocco' },
  { code: 'DZ', ar: 'الجزائر', en: 'Algeria', lat: 36.7538, lng: 3.0588, tz: 'Africa/Algiers', calculationMethod: 'algeria' },
  { code: 'TN', ar: 'تونس', en: 'Tunisia', lat: 36.8065, lng: 10.1815, tz: 'Africa/Tunis', calculationMethod: 'tunisia' },
  { code: 'LY', ar: 'ليبيا', en: 'Libya', lat: 32.8872, lng: 13.1913, tz: 'Africa/Tripoli', calculationMethod: 'egyptian' },
  { code: 'SD', ar: 'السودان', en: 'Sudan', lat: 15.5007, lng: 32.5599, tz: 'Africa/Khartoum', calculationMethod: 'egyptian' },
  { code: 'MR', ar: 'موريتانيا', en: 'Mauritania', lat: 18.0735, lng: -15.9582, tz: 'Africa/Nouakchott', calculationMethod: 'egyptian' },
  { code: 'SO', ar: 'الصومال', en: 'Somalia', lat: 2.0469, lng: 45.3182, tz: 'Africa/Mogadishu', calculationMethod: 'egyptian' },
  { code: 'DJ', ar: 'جيبوتي', en: 'Djibouti', lat: 11.8251, lng: 42.5903, tz: 'Africa/Djibouti', calculationMethod: 'egyptian' },
  { code: 'KM', ar: 'جزر القمر', en: 'Comoros', lat: -11.7172, lng: 43.2473, tz: 'Indian/Comoro', calculationMethod: 'egyptian' },
  { code: 'TR', ar: 'تركيا', en: 'Turkey', lat: 39.9334, lng: 32.8597, tz: 'Europe/Istanbul', calculationMethod: 'turkey' },
  { code: 'ID', ar: 'إندونيسيا', en: 'Indonesia', lat: -6.2088, lng: 106.8456, tz: 'Asia/Jakarta', calculationMethod: 'singapore' },
  { code: 'MY', ar: 'ماليزيا', en: 'Malaysia', lat: 3.139, lng: 101.6869, tz: 'Asia/Kuala_Lumpur', calculationMethod: 'singapore' },
  { code: 'PK', ar: 'باكستان', en: 'Pakistan', lat: 33.6844, lng: 73.0479, tz: 'Asia/Karachi', calculationMethod: 'karachi' },
  { code: 'BD', ar: 'بنغلاديش', en: 'Bangladesh', lat: 23.8103, lng: 90.4125, tz: 'Asia/Dhaka', calculationMethod: 'karachi' },
  { code: 'IN', ar: 'الهند', en: 'India', lat: 28.6139, lng: 77.209, tz: 'Asia/Kolkata', calculationMethod: 'karachi' },
  { code: 'AF', ar: 'أفغانستان', en: 'Afghanistan', lat: 34.5553, lng: 69.2075, tz: 'Asia/Kabul', calculationMethod: 'karachi' },
  { code: 'IR', ar: 'إيران', en: 'Iran', lat: 35.6892, lng: 51.389, tz: 'Asia/Tehran', calculationMethod: 'tehran' },
  { code: 'AZ', ar: 'أذربيجان', en: 'Azerbaijan', lat: 40.4093, lng: 49.8671, tz: 'Asia/Baku', calculationMethod: 'turkey' },
  { code: 'UZ', ar: 'أوزبكستان', en: 'Uzbekistan', lat: 41.2995, lng: 69.2401, tz: 'Asia/Tashkent', calculationMethod: 'russia' },
  { code: 'KZ', ar: 'كازاخستان', en: 'Kazakhstan', lat: 51.1605, lng: 71.4704, tz: 'Asia/Almaty', calculationMethod: 'russia' },
  { code: 'KG', ar: 'قرغيزستان', en: 'Kyrgyzstan', lat: 42.8746, lng: 74.5698, tz: 'Asia/Bishkek', calculationMethod: 'russia' },
  { code: 'TJ', ar: 'طاجيكستان', en: 'Tajikistan', lat: 38.5598, lng: 68.787, tz: 'Asia/Dushanbe', calculationMethod: 'russia' },
  { code: 'TM', ar: 'تركمانستان', en: 'Turkmenistan', lat: 37.9601, lng: 58.3261, tz: 'Asia/Ashgabat', calculationMethod: 'russia' },
  { code: 'BN', ar: 'بروناي', en: 'Brunei', lat: 4.9031, lng: 114.9398, tz: 'Asia/Brunei', calculationMethod: 'singapore' },
  { code: 'MV', ar: 'المالديف', en: 'Maldives', lat: 4.1755, lng: 73.5093, tz: 'Indian/Maldives', calculationMethod: 'karachi' },
  { code: 'NG', ar: 'نيجيريا', en: 'Nigeria', lat: 9.0765, lng: 7.3986, tz: 'Africa/Lagos', calculationMethod: 'egyptian' },
  { code: 'SN', ar: 'السنغال', en: 'Senegal', lat: 14.7167, lng: -17.4677, tz: 'Africa/Dakar', calculationMethod: 'egyptian' },
  { code: 'ML', ar: 'مالي', en: 'Mali', lat: 12.6392, lng: -8.0029, tz: 'Africa/Bamako', calculationMethod: 'egyptian' },
  { code: 'NE', ar: 'النيجر', en: 'Niger', lat: 13.5116, lng: 2.1254, tz: 'Africa/Niamey', calculationMethod: 'egyptian' },
  { code: 'TD', ar: 'تشاد', en: 'Chad', lat: 12.1348, lng: 15.0557, tz: 'Africa/Ndjamena', calculationMethod: 'egyptian' },
  { code: 'US', ar: 'الولايات المتحدة', en: 'United States', lat: 38.9072, lng: -77.0369, tz: 'America/New_York', calculationMethod: 'isna' },
  { code: 'GB', ar: 'المملكة المتحدة', en: 'United Kingdom', lat: 51.5072, lng: -0.1276, tz: 'Europe/London', calculationMethod: 'mwl' },
  { code: 'FR', ar: 'فرنسا', en: 'France', lat: 48.8566, lng: 2.3522, tz: 'Europe/Paris', calculationMethod: 'france' },
  { code: 'DE', ar: 'ألمانيا', en: 'Germany', lat: 52.52, lng: 13.405, tz: 'Europe/Berlin', calculationMethod: 'mwl' },
  { code: 'ES', ar: 'إسبانيا', en: 'Spain', lat: 40.4168, lng: -3.7038, tz: 'Europe/Madrid', calculationMethod: 'mwl' },
  { code: 'IT', ar: 'إيطاليا', en: 'Italy', lat: 41.9028, lng: 12.4964, tz: 'Europe/Rome', calculationMethod: 'mwl' },
  { code: 'CA', ar: 'كندا', en: 'Canada', lat: 45.4215, lng: -75.6972, tz: 'America/Toronto', calculationMethod: 'isna' },
  { code: 'AU', ar: 'أستراليا', en: 'Australia', lat: -35.2809, lng: 149.13, tz: 'Australia/Sydney', calculationMethod: 'mwl' },
  { code: 'NL', ar: 'هولندا', en: 'Netherlands', lat: 52.3676, lng: 4.9041, tz: 'Europe/Amsterdam', calculationMethod: 'mwl' },
  { code: 'BE', ar: 'بلجيكا', en: 'Belgium', lat: 50.8503, lng: 4.3517, tz: 'Europe/Brussels', calculationMethod: 'mwl' },
  { code: 'SE', ar: 'السويد', en: 'Sweden', lat: 59.3293, lng: 18.0686, tz: 'Europe/Stockholm', calculationMethod: 'mwl' },
  { code: 'NO', ar: 'النرويج', en: 'Norway', lat: 59.9139, lng: 10.7522, tz: 'Europe/Oslo', calculationMethod: 'mwl' },
  { code: 'DK', ar: 'الدنمارك', en: 'Denmark', lat: 55.6761, lng: 12.5683, tz: 'Europe/Copenhagen', calculationMethod: 'mwl' },
  { code: 'CH', ar: 'سويسرا', en: 'Switzerland', lat: 46.948, lng: 7.4474, tz: 'Europe/Zurich', calculationMethod: 'mwl' },
  { code: 'AT', ar: 'النمسا', en: 'Austria', lat: 48.2082, lng: 16.3738, tz: 'Europe/Vienna', calculationMethod: 'mwl' },
  { code: 'SG', ar: 'سنغافورة', en: 'Singapore', lat: 1.3521, lng: 103.8198, tz: 'Asia/Singapore', calculationMethod: 'singapore' },
  { code: 'JP', ar: 'اليابان', en: 'Japan', lat: 35.6762, lng: 139.6503, tz: 'Asia/Tokyo', calculationMethod: 'mwl' },
  { code: 'KR', ar: 'كوريا الجنوبية', en: 'South Korea', lat: 37.5665, lng: 126.978, tz: 'Asia/Seoul', calculationMethod: 'mwl' },
  { code: 'CN', ar: 'الصين', en: 'China', lat: 39.9042, lng: 116.4074, tz: 'Asia/Shanghai', calculationMethod: 'mwl' },
  { code: 'RU', ar: 'روسيا', en: 'Russia', lat: 55.7558, lng: 37.6173, tz: 'Europe/Moscow', calculationMethod: 'russia' },
  { code: 'BR', ar: 'البرازيل', en: 'Brazil', lat: -15.7975, lng: -47.8919, tz: 'America/Sao_Paulo', calculationMethod: 'isna' },
  { code: 'AL', ar: 'ألبانيا', en: 'Albania', lat: 41.3275, lng: 19.8187, tz: 'Europe/Tirane', calculationMethod: 'turkey' },
  { code: 'AD', ar: 'أندورا', en: 'Andorra', lat: 42.5063, lng: 1.5218, tz: 'Europe/Andorra', calculationMethod: 'mwl' },
  { code: 'AO', ar: 'أنغولا', en: 'Angola', lat: -8.839, lng: 13.2894, tz: 'Africa/Luanda', calculationMethod: 'egyptian' },
  { code: 'AG', ar: 'أنتيغوا وبربودا', en: 'Antigua and Barbuda', lat: 17.1175, lng: -61.8456, tz: 'America/Antigua', calculationMethod: 'isna' },
  { code: 'AR', ar: 'الأرجنتين', en: 'Argentina', lat: -34.6037, lng: -58.3816, tz: 'America/Argentina/Buenos_Aires', calculationMethod: 'isna' },
  { code: 'AM', ar: 'أرمينيا', en: 'Armenia', lat: 40.1792, lng: 44.4991, tz: 'Asia/Yerevan', calculationMethod: 'russia' },
  { code: 'BS', ar: 'جزر البهاما', en: 'Bahamas', lat: 25.0343, lng: -77.3963, tz: 'America/Nassau', calculationMethod: 'isna' },
  { code: 'BB', ar: 'بربادوس', en: 'Barbados', lat: 13.1132, lng: -59.5988, tz: 'America/Barbados', calculationMethod: 'isna' },
  { code: 'BY', ar: 'بيلاروسيا', en: 'Belarus', lat: 53.9006, lng: 27.559, tz: 'Europe/Minsk', calculationMethod: 'russia' },
  { code: 'BZ', ar: 'بليز', en: 'Belize', lat: 17.251, lng: -88.759, tz: 'America/Belize', calculationMethod: 'isna' },
  { code: 'BJ', ar: 'بنين', en: 'Benin', lat: 6.4969, lng: 2.6289, tz: 'Africa/Porto-Novo', calculationMethod: 'egyptian' },
  { code: 'BT', ar: 'بوتان', en: 'Bhutan', lat: 27.4728, lng: 89.6393, tz: 'Asia/Thimphu', calculationMethod: 'karachi' },
  { code: 'BO', ar: 'بوليفيا', en: 'Bolivia', lat: -16.4897, lng: -68.1193, tz: 'America/La_Paz', calculationMethod: 'isna' },
  { code: 'BA', ar: 'البوسنة والهرسك', en: 'Bosnia and Herzegovina', lat: 43.8563, lng: 18.4131, tz: 'Europe/Sarajevo', calculationMethod: 'turkey' },
  { code: 'BW', ar: 'بوتسوانا', en: 'Botswana', lat: -24.6282, lng: 25.9231, tz: 'Africa/Gaborone', calculationMethod: 'egyptian' },
  { code: 'BG', ar: 'بلغاريا', en: 'Bulgaria', lat: 42.6977, lng: 23.3219, tz: 'Europe/Sofia', calculationMethod: 'turkey' },
  { code: 'BF', ar: 'بوركينا فاسو', en: 'Burkina Faso', lat: 12.3714, lng: -1.5197, tz: 'Africa/Ouagadougou', calculationMethod: 'egyptian' },
  { code: 'BI', ar: 'بوروندي', en: 'Burundi', lat: -3.3822, lng: 29.3644, tz: 'Africa/Bujumbura', calculationMethod: 'egyptian' },
  { code: 'CV', ar: 'الرأس الأخضر', en: 'Cabo Verde', lat: 14.933, lng: -23.5133, tz: 'Atlantic/Cape_Verde', calculationMethod: 'egyptian' },
  { code: 'KH', ar: 'كمبوديا', en: 'Cambodia', lat: 11.5564, lng: 104.9282, tz: 'Asia/Phnom_Penh', calculationMethod: 'singapore' },
  { code: 'CM', ar: 'الكاميرون', en: 'Cameroon', lat: 3.848, lng: 11.5021, tz: 'Africa/Douala', calculationMethod: 'egyptian' },
  { code: 'CF', ar: 'جمهورية أفريقيا الوسطى', en: 'Central African Republic', lat: 4.3947, lng: 18.5582, tz: 'Africa/Bangui', calculationMethod: 'egyptian' },
  { code: 'CL', ar: 'تشيلي', en: 'Chile', lat: -33.4489, lng: -70.6693, tz: 'America/Santiago', calculationMethod: 'isna' },
  { code: 'CO', ar: 'كولومبيا', en: 'Colombia', lat: 4.711, lng: -74.0721, tz: 'America/Bogota', calculationMethod: 'isna' },
  { code: 'CG', ar: 'الكونغو', en: 'Congo', lat: -4.2634, lng: 15.2429, tz: 'Africa/Brazzaville', calculationMethod: 'egyptian' },
  { code: 'CD', ar: 'الكونغو الديمقراطية', en: 'DR Congo', lat: -4.4419, lng: 15.2663, tz: 'Africa/Kinshasa', calculationMethod: 'egyptian' },
  { code: 'CR', ar: 'كوستاريكا', en: 'Costa Rica', lat: 9.9281, lng: -84.0907, tz: 'America/Costa_Rica', calculationMethod: 'isna' },
  { code: 'CI', ar: 'ساحل العاج', en: 'Côte d’Ivoire', lat: 6.8276, lng: -5.2893, tz: 'Africa/Abidjan', calculationMethod: 'egyptian' },
  { code: 'HR', ar: 'كرواتيا', en: 'Croatia', lat: 45.815, lng: 15.9819, tz: 'Europe/Zagreb', calculationMethod: 'mwl' },
  { code: 'CU', ar: 'كوبا', en: 'Cuba', lat: 23.1136, lng: -82.3666, tz: 'America/Havana', calculationMethod: 'isna' },
  { code: 'CY', ar: 'قبرص', en: 'Cyprus', lat: 35.1856, lng: 33.3823, tz: 'Asia/Nicosia', calculationMethod: 'turkey' },
  { code: 'CZ', ar: 'التشيك', en: 'Czechia', lat: 50.0755, lng: 14.4378, tz: 'Europe/Prague', calculationMethod: 'mwl' },
  { code: 'DM', ar: 'دومينيكا', en: 'Dominica', lat: 15.301, lng: -61.387, tz: 'America/Dominica', calculationMethod: 'isna' },
  { code: 'DO', ar: 'جمهورية الدومينيكان', en: 'Dominican Republic', lat: 18.4861, lng: -69.9312, tz: 'America/Santo_Domingo', calculationMethod: 'isna' },
  { code: 'EC', ar: 'الإكوادور', en: 'Ecuador', lat: -0.1807, lng: -78.4678, tz: 'America/Guayaquil', calculationMethod: 'isna' },
  { code: 'SV', ar: 'السلفادور', en: 'El Salvador', lat: 13.6929, lng: -89.2182, tz: 'America/El_Salvador', calculationMethod: 'isna' },
  { code: 'GQ', ar: 'غينيا الاستوائية', en: 'Equatorial Guinea', lat: 3.7504, lng: 8.7371, tz: 'Africa/Malabo', calculationMethod: 'egyptian' },
  { code: 'ER', ar: 'إريتريا', en: 'Eritrea', lat: 15.3229, lng: 38.9251, tz: 'Africa/Asmara', calculationMethod: 'egyptian' },
  { code: 'EE', ar: 'إستونيا', en: 'Estonia', lat: 59.437, lng: 24.7536, tz: 'Europe/Tallinn', calculationMethod: 'mwl' },
  { code: 'SZ', ar: 'إسواتيني', en: 'Eswatini', lat: -26.3054, lng: 31.1367, tz: 'Africa/Mbabane', calculationMethod: 'egyptian' },
  { code: 'ET', ar: 'إثيوبيا', en: 'Ethiopia', lat: 9.03, lng: 38.74, tz: 'Africa/Addis_Ababa', calculationMethod: 'egyptian' },
  { code: 'FJ', ar: 'فيجي', en: 'Fiji', lat: -18.1248, lng: 178.4501, tz: 'Pacific/Fiji', calculationMethod: 'mwl' },
  { code: 'FI', ar: 'فنلندا', en: 'Finland', lat: 60.1699, lng: 24.9384, tz: 'Europe/Helsinki', calculationMethod: 'mwl' },
  { code: 'GA', ar: 'الغابون', en: 'Gabon', lat: 0.4162, lng: 9.4673, tz: 'Africa/Libreville', calculationMethod: 'egyptian' },
  { code: 'GM', ar: 'غامبيا', en: 'Gambia', lat: 13.4549, lng: -16.579, tz: 'Africa/Banjul', calculationMethod: 'egyptian' },
  { code: 'GE', ar: 'جورجيا', en: 'Georgia', lat: 41.7151, lng: 44.8271, tz: 'Asia/Tbilisi', calculationMethod: 'russia' },
  { code: 'GH', ar: 'غانا', en: 'Ghana', lat: 5.6037, lng: -0.187, tz: 'Africa/Accra', calculationMethod: 'egyptian' },
  { code: 'GR', ar: 'اليونان', en: 'Greece', lat: 37.9838, lng: 23.7275, tz: 'Europe/Athens', calculationMethod: 'turkey' },
  { code: 'GD', ar: 'غرينادا', en: 'Grenada', lat: 12.0561, lng: -61.7488, tz: 'America/Grenada', calculationMethod: 'isna' },
  { code: 'GT', ar: 'غواتيمالا', en: 'Guatemala', lat: 14.6349, lng: -90.5069, tz: 'America/Guatemala', calculationMethod: 'isna' },
  { code: 'GN', ar: 'غينيا', en: 'Guinea', lat: 9.6412, lng: -13.5784, tz: 'Africa/Conakry', calculationMethod: 'egyptian' },
  { code: 'GW', ar: 'غينيا بيساو', en: 'Guinea-Bissau', lat: 11.8817, lng: -15.6178, tz: 'Africa/Bissau', calculationMethod: 'egyptian' },
  { code: 'GY', ar: 'غيانا', en: 'Guyana', lat: 6.8013, lng: -58.1551, tz: 'America/Guyana', calculationMethod: 'isna' },
  { code: 'HT', ar: 'هايتي', en: 'Haiti', lat: 18.5944, lng: -72.3074, tz: 'America/Port-au-Prince', calculationMethod: 'isna' },
  { code: 'HN', ar: 'هندوراس', en: 'Honduras', lat: 14.0723, lng: -87.1921, tz: 'America/Tegucigalpa', calculationMethod: 'isna' },
  { code: 'HU', ar: 'المجر', en: 'Hungary', lat: 47.4979, lng: 19.0402, tz: 'Europe/Budapest', calculationMethod: 'mwl' },
  { code: 'IS', ar: 'آيسلندا', en: 'Iceland', lat: 64.1466, lng: -21.9426, tz: 'Atlantic/Reykjavik', calculationMethod: 'mwl' },
  { code: 'IE', ar: 'أيرلندا', en: 'Ireland', lat: 53.3498, lng: -6.2603, tz: 'Europe/Dublin', calculationMethod: 'mwl' },
  { code: 'IL', ar: 'الأراضي المحتلة', en: 'Israel', lat: 32.0853, lng: 34.7818, tz: 'Asia/Jerusalem', calculationMethod: 'jordan' },
  { code: 'JM', ar: 'جامايكا', en: 'Jamaica', lat: 17.9714, lng: -76.7931, tz: 'America/Jamaica', calculationMethod: 'isna' },
  { code: 'KE', ar: 'كينيا', en: 'Kenya', lat: -1.2921, lng: 36.8219, tz: 'Africa/Nairobi', calculationMethod: 'egyptian' },
  { code: 'KI', ar: 'كيريباتي', en: 'Kiribati', lat: 1.3382, lng: 173.0176, tz: 'Pacific/Tarawa', calculationMethod: 'mwl' },
  { code: 'KP', ar: 'كوريا الشمالية', en: 'North Korea', lat: 39.0392, lng: 125.7625, tz: 'Asia/Pyongyang', calculationMethod: 'mwl' },
  { code: 'XK', ar: 'كوسوفو', en: 'Kosovo', lat: 42.6629, lng: 21.1655, tz: 'Europe/Belgrade', calculationMethod: 'turkey' },
  { code: 'LA', ar: 'لاوس', en: 'Laos', lat: 17.9757, lng: 102.6331, tz: 'Asia/Vientiane', calculationMethod: 'singapore' },
  { code: 'LV', ar: 'لاتفيا', en: 'Latvia', lat: 56.9496, lng: 24.1052, tz: 'Europe/Riga', calculationMethod: 'mwl' },
  { code: 'LS', ar: 'ليسوتو', en: 'Lesotho', lat: -29.3167, lng: 27.4833, tz: 'Africa/Maseru', calculationMethod: 'egyptian' },
  { code: 'LR', ar: 'ليبيريا', en: 'Liberia', lat: 6.3156, lng: -10.8074, tz: 'Africa/Monrovia', calculationMethod: 'egyptian' },
  { code: 'LI', ar: 'ليختنشتاين', en: 'Liechtenstein', lat: 47.141, lng: 9.5209, tz: 'Europe/Vaduz', calculationMethod: 'mwl' },
  { code: 'LT', ar: 'ليتوانيا', en: 'Lithuania', lat: 54.6872, lng: 25.2797, tz: 'Europe/Vilnius', calculationMethod: 'mwl' },
  { code: 'LU', ar: 'لوكسمبورغ', en: 'Luxembourg', lat: 49.6116, lng: 6.1319, tz: 'Europe/Luxembourg', calculationMethod: 'mwl' },
  { code: 'MG', ar: 'مدغشقر', en: 'Madagascar', lat: -18.8792, lng: 47.5079, tz: 'Indian/Antananarivo', calculationMethod: 'egyptian' },
  { code: 'MW', ar: 'ملاوي', en: 'Malawi', lat: -13.9626, lng: 33.7741, tz: 'Africa/Blantyre', calculationMethod: 'egyptian' },
  { code: 'MT', ar: 'مالطا', en: 'Malta', lat: 35.8989, lng: 14.5146, tz: 'Europe/Malta', calculationMethod: 'mwl' },
  { code: 'MH', ar: 'جزر مارشال', en: 'Marshall Islands', lat: 7.1315, lng: 171.1845, tz: 'Pacific/Majuro', calculationMethod: 'mwl' },
  { code: 'MU', ar: 'موريشيوس', en: 'Mauritius', lat: -20.1609, lng: 57.5012, tz: 'Indian/Mauritius', calculationMethod: 'egyptian' },
  { code: 'MX', ar: 'المكسيك', en: 'Mexico', lat: 19.4326, lng: -99.1332, tz: 'America/Mexico_City', calculationMethod: 'isna' },
  { code: 'FM', ar: 'ميكرونيزيا', en: 'Micronesia', lat: 6.9248, lng: 158.161, tz: 'Pacific/Pohnpei', calculationMethod: 'mwl' },
  { code: 'MD', ar: 'مولدوفا', en: 'Moldova', lat: 47.0105, lng: 28.8638, tz: 'Europe/Chisinau', calculationMethod: 'russia' },
  { code: 'MC', ar: 'موناكو', en: 'Monaco', lat: 43.7384, lng: 7.4246, tz: 'Europe/Monaco', calculationMethod: 'france' },
  { code: 'MN', ar: 'منغوليا', en: 'Mongolia', lat: 47.8864, lng: 106.9057, tz: 'Asia/Ulaanbaatar', calculationMethod: 'mwl' },
  { code: 'ME', ar: 'الجبل الأسود', en: 'Montenegro', lat: 42.4304, lng: 19.2594, tz: 'Europe/Podgorica', calculationMethod: 'turkey' },
  { code: 'MZ', ar: 'موزمبيق', en: 'Mozambique', lat: -25.9692, lng: 32.5732, tz: 'Africa/Maputo', calculationMethod: 'egyptian' },
  { code: 'MM', ar: 'ميانمار', en: 'Myanmar', lat: 19.7633, lng: 96.0785, tz: 'Asia/Yangon', calculationMethod: 'singapore' },
  { code: 'NA', ar: 'ناميبيا', en: 'Namibia', lat: -22.5609, lng: 17.0658, tz: 'Africa/Windhoek', calculationMethod: 'egyptian' },
  { code: 'NR', ar: 'ناورو', en: 'Nauru', lat: -0.5477, lng: 166.9209, tz: 'Pacific/Nauru', calculationMethod: 'mwl' },
  { code: 'NP', ar: 'نيبال', en: 'Nepal', lat: 27.7172, lng: 85.324, tz: 'Asia/Kathmandu', calculationMethod: 'karachi' },
  { code: 'NZ', ar: 'نيوزيلندا', en: 'New Zealand', lat: -41.2865, lng: 174.7762, tz: 'Pacific/Auckland', calculationMethod: 'mwl' },
  { code: 'NI', ar: 'نيكاراغوا', en: 'Nicaragua', lat: 12.115, lng: -86.2362, tz: 'America/Managua', calculationMethod: 'isna' },
  { code: 'MK', ar: 'مقدونيا الشمالية', en: 'North Macedonia', lat: 41.9973, lng: 21.428, tz: 'Europe/Skopje', calculationMethod: 'turkey' },
  { code: 'PW', ar: 'بالاو', en: 'Palau', lat: 7.5004, lng: 134.6243, tz: 'Pacific/Palau', calculationMethod: 'mwl' },
  { code: 'PA', ar: 'بنما', en: 'Panama', lat: 8.9824, lng: -79.5199, tz: 'America/Panama', calculationMethod: 'isna' },
  { code: 'PG', ar: 'بابوا غينيا الجديدة', en: 'Papua New Guinea', lat: -9.4438, lng: 147.1803, tz: 'Pacific/Port_Moresby', calculationMethod: 'mwl' },
  { code: 'PY', ar: 'باراغواي', en: 'Paraguay', lat: -25.2637, lng: -57.5759, tz: 'America/Asuncion', calculationMethod: 'isna' },
  { code: 'PE', ar: 'بيرو', en: 'Peru', lat: -12.0464, lng: -77.0428, tz: 'America/Lima', calculationMethod: 'isna' },
  { code: 'PH', ar: 'الفلبين', en: 'Philippines', lat: 14.5995, lng: 120.9842, tz: 'Asia/Manila', calculationMethod: 'singapore' },
  { code: 'PL', ar: 'بولندا', en: 'Poland', lat: 52.2297, lng: 21.0122, tz: 'Europe/Warsaw', calculationMethod: 'mwl' },
  { code: 'PT', ar: 'البرتغال', en: 'Portugal', lat: 38.7223, lng: -9.1393, tz: 'Europe/Lisbon', calculationMethod: 'portugal' },
  { code: 'RO', ar: 'رومانيا', en: 'Romania', lat: 44.4268, lng: 26.1025, tz: 'Europe/Bucharest', calculationMethod: 'turkey' },
  { code: 'RW', ar: 'رواندا', en: 'Rwanda', lat: -1.9441, lng: 30.0619, tz: 'Africa/Kigali', calculationMethod: 'egyptian' },
  { code: 'KN', ar: 'سانت كيتس ونيفيس', en: 'Saint Kitts and Nevis', lat: 17.3026, lng: -62.7177, tz: 'America/St_Kitts', calculationMethod: 'isna' },
  { code: 'LC', ar: 'سانت لوسيا', en: 'Saint Lucia', lat: 14.0101, lng: -60.9875, tz: 'America/St_Lucia', calculationMethod: 'isna' },
  { code: 'VC', ar: 'سانت فنسنت والغرينادين', en: 'Saint Vincent and the Grenadines', lat: 13.1579, lng: -61.2248, tz: 'America/St_Vincent', calculationMethod: 'isna' },
  { code: 'WS', ar: 'ساموا', en: 'Samoa', lat: -13.8333, lng: -171.75, tz: 'Pacific/Apia', calculationMethod: 'mwl' },
  { code: 'SM', ar: 'سان مارينو', en: 'San Marino', lat: 43.9356, lng: 12.4473, tz: 'Europe/San_Marino', calculationMethod: 'mwl' },
  { code: 'ST', ar: 'ساو تومي وبرينسيبي', en: 'São Tomé and Príncipe', lat: 0.3365, lng: 6.7273, tz: 'Africa/Sao_Tome', calculationMethod: 'egyptian' },
  { code: 'RS', ar: 'صربيا', en: 'Serbia', lat: 44.7866, lng: 20.4489, tz: 'Europe/Belgrade', calculationMethod: 'turkey' },
  { code: 'SC', ar: 'سيشل', en: 'Seychelles', lat: -4.6191, lng: 55.4513, tz: 'Indian/Mahe', calculationMethod: 'egyptian' },
  { code: 'SL', ar: 'سيراليون', en: 'Sierra Leone', lat: 8.4657, lng: -13.2317, tz: 'Africa/Freetown', calculationMethod: 'egyptian' },
  { code: 'SK', ar: 'سلوفاكيا', en: 'Slovakia', lat: 48.1486, lng: 17.1077, tz: 'Europe/Bratislava', calculationMethod: 'mwl' },
  { code: 'SI', ar: 'سلوفينيا', en: 'Slovenia', lat: 46.0569, lng: 14.5058, tz: 'Europe/Ljubljana', calculationMethod: 'mwl' },
  { code: 'SB', ar: 'جزر سليمان', en: 'Solomon Islands', lat: -9.4456, lng: 159.9729, tz: 'Pacific/Guadalcanal', calculationMethod: 'mwl' },
  { code: 'ZA', ar: 'جنوب أفريقيا', en: 'South Africa', lat: -25.7479, lng: 28.2293, tz: 'Africa/Johannesburg', calculationMethod: 'egyptian' },
  { code: 'SS', ar: 'جنوب السودان', en: 'South Sudan', lat: 4.8594, lng: 31.5713, tz: 'Africa/Juba', calculationMethod: 'egyptian' },
  { code: 'LK', ar: 'سريلانكا', en: 'Sri Lanka', lat: 6.9271, lng: 79.8612, tz: 'Asia/Colombo', calculationMethod: 'karachi' },
  { code: 'SR', ar: 'سورينام', en: 'Suriname', lat: 5.852, lng: -55.2038, tz: 'America/Paramaribo', calculationMethod: 'isna' },
  { code: 'TW', ar: 'تايوان', en: 'Taiwan', lat: 25.033, lng: 121.5654, tz: 'Asia/Taipei', calculationMethod: 'mwl' },
  { code: 'TZ', ar: 'تنزانيا', en: 'Tanzania', lat: -6.163, lng: 35.7516, tz: 'Africa/Dar_es_Salaam', calculationMethod: 'egyptian' },
  { code: 'TH', ar: 'تايلاند', en: 'Thailand', lat: 13.7563, lng: 100.5018, tz: 'Asia/Bangkok', calculationMethod: 'singapore' },
  { code: 'TL', ar: 'تيمور الشرقية', en: 'Timor-Leste', lat: -8.5569, lng: 125.5603, tz: 'Asia/Dili', calculationMethod: 'singapore' },
  { code: 'TG', ar: 'توغو', en: 'Togo', lat: 6.1375, lng: 1.2123, tz: 'Africa/Lome', calculationMethod: 'egyptian' },
  { code: 'TO', ar: 'تونغا', en: 'Tonga', lat: -21.1394, lng: -175.2049, tz: 'Pacific/Tongatapu', calculationMethod: 'mwl' },
  { code: 'TT', ar: 'ترينيداد وتوباغو', en: 'Trinidad and Tobago', lat: 10.6549, lng: -61.5019, tz: 'America/Port_of_Spain', calculationMethod: 'isna' },
  { code: 'TV', ar: 'توفالو', en: 'Tuvalu', lat: -8.5211, lng: 179.1983, tz: 'Pacific/Funafuti', calculationMethod: 'mwl' },
  { code: 'UG', ar: 'أوغندا', en: 'Uganda', lat: 0.3476, lng: 32.5825, tz: 'Africa/Kampala', calculationMethod: 'egyptian' },
  { code: 'UA', ar: 'أوكرانيا', en: 'Ukraine', lat: 50.4501, lng: 30.5234, tz: 'Europe/Kyiv', calculationMethod: 'russia' },
  { code: 'UY', ar: 'الأوروغواي', en: 'Uruguay', lat: -34.9011, lng: -56.1645, tz: 'America/Montevideo', calculationMethod: 'isna' },
  { code: 'VU', ar: 'فانواتو', en: 'Vanuatu', lat: -17.7333, lng: 168.3273, tz: 'Pacific/Efate', calculationMethod: 'mwl' },
  { code: 'VA', ar: 'الفاتيكان', en: 'Vatican City', lat: 41.9029, lng: 12.4534, tz: 'Europe/Vatican', calculationMethod: 'mwl' },
  { code: 'VE', ar: 'فنزويلا', en: 'Venezuela', lat: 10.4806, lng: -66.9036, tz: 'America/Caracas', calculationMethod: 'isna' },
  { code: 'VN', ar: 'فيتنام', en: 'Vietnam', lat: 21.0285, lng: 105.8542, tz: 'Asia/Ho_Chi_Minh', calculationMethod: 'singapore' },
  { code: 'ZM', ar: 'زامبيا', en: 'Zambia', lat: -15.3875, lng: 28.3228, tz: 'Africa/Lusaka', calculationMethod: 'egyptian' },
  { code: 'ZW', ar: 'زيمبابوي', en: 'Zimbabwe', lat: -17.8252, lng: 31.0335, tz: 'Africa/Harare', calculationMethod: 'egyptian' },
];

export const WORLD_COUNTRIES = COUNTRIES;

const displayNamesCache = new Map<string, Intl.DisplayNames | null>();

function getRegionFormatter(lang: LanguageCode): Intl.DisplayNames | null {
  if (typeof Intl === 'undefined' || !('DisplayNames' in Intl)) return null;
  if (!displayNamesCache.has(lang)) {
    try {
      displayNamesCache.set(lang, new Intl.DisplayNames([lang], { type: 'region' }));
    } catch {
      displayNamesCache.set(lang, null);
    }
  }
  return displayNamesCache.get(lang) ?? null;
}

export function getLocalizedCountryName(country: WorldCountry, lang: LanguageCode): string {
  if (lang === 'ar') return country.ar;
  if (lang === 'en') return country.en;
  const formatter = getRegionFormatter(lang);
  if (formatter) {
    try {
      const resolved = formatter.of(country.code);
      if (resolved && resolved !== country.code) return resolved;
    } catch {
      // Fallback
    }
  }
  return country.en;
}

export function findCountryByCode(code?: string | null): WorldCountry | undefined {
  if (!code) return undefined;
  const upper = code.toUpperCase();
  return COUNTRIES.find((c) => c.code === upper);
}
