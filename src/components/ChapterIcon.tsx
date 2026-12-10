import React from 'react';
import { normalizeArabic } from '../utils/arabicText';

interface ChapterIconProps {
  title: string;
  className?: string;
}

type IconKind =
  | 'sun-moon'
  | 'sunrise'
  | 'moon-stars'
  | 'garment'
  | 'water-drop'
  | 'mosque'
  | 'door-home'
  | 'prayer-mat'
  | 'adhan-wave'
  | 'hands-dua'
  | 'heart-calm'
  | 'shield'
  | 'utensils'
  | 'travel-compass'
  | 'rain-cloud'
  | 'wind'
  | 'lightning'
  | 'crescent'
  | 'healing-leaf'
  | 'tasbih'
  | 'coin'
  | 'kaaba'
  | 'eye-shield'
  | 'people'
  | 'book-open'
  | 'feather';

function resolveIconKind(title: string): IconKind {
  const n = normalizeArabic(title);

  if (n.includes('الصباح') || n.includes('المساء')) return 'sun-moon';
  if (n.includes('الاستيقاظ')) return 'sunrise';
  if (n.includes('النوم') || n.includes('تقلب') || n.includes('الفزع') || n.includes('الرؤيا'))
    return 'moon-stars';
  if (n.includes('ثوب') || n.includes('الثوب')) return 'garment';
  if (n.includes('الوضوء') || n.includes('الخلاء')) return 'water-drop';
  if (n.includes('المسجد')) return 'mosque';
  if (n.includes('الاذان')) return 'adhan-wave';
  if (n.includes('المنزل')) return 'door-home';
  if (
    n.includes('الركوع') ||
    n.includes('السجود') ||
    n.includes('التشهد') ||
    n.includes('الاستفتاح') ||
    n.includes('الوتر') ||
    n.includes('القنوت') ||
    n.includes('الصلاه')
  )
    return 'prayer-mat';
  if (n.includes('الاستخاره') || n.includes('الجمعه') || n.includes('القران')) return 'book-open';
  if (n.includes('الهم') || n.includes('الحزن') || n.includes('الكرب') || n.includes('الغضب'))
    return 'heart-calm';
  if (
    n.includes('العدو') ||
    n.includes('السلطان') ||
    n.includes('الخوف') ||
    n.includes('الشرك') ||
    n.includes('الشيطان') ||
    n.includes('وسوسه') ||
    n.includes('الشياطين')
  )
    return 'shield';
  if (n.includes('الطعام') || n.includes('الافطار') || n.includes('الضيف') || n.includes('الشراب') || n.includes('صائم'))
    return 'utensils';
  if (n.includes('السفر') || n.includes('المركب') || n.includes('الدابه') || n.includes('البلده') || n.includes('السوق'))
    return 'travel-compass';
  if (n.includes('المطر') || n.includes('الاستسقاء')) return 'rain-cloud';
  if (n.includes('الريح')) return 'wind';
  if (n.includes('الرعد')) return 'lightning';
  if (n.includes('الهلال') || n.includes('الصوم')) return 'crescent';
  if (n.includes('المريض') || n.includes('وجعا') || n.includes('عياده') || n.includes('المبتلي'))
    return 'healing-leaf';
  if (n.includes('التسبيح') || n.includes('الاستغفار') || n.includes('يسبح') || n.includes('التعجب'))
    return 'tasbih';
  if (n.includes('الدين') || n.includes('الذبح') || n.includes('قضاء')) return 'coin';
  if (n.includes('الحج') || n.includes('العمره') || n.includes('عرفه') || n.includes('الطواف') || n.includes('الركن') || n.includes('المشعر'))
    return 'kaaba';
  if (n.includes('عينه') || n.includes('العين')) return 'eye-shield';
  if (
    n.includes('المتزوج') ||
    n.includes('السلام') ||
    n.includes('العطاس') ||
    n.includes('المجلس') ||
    n.includes('المغفره') ||
    n.includes('الوالدين') ||
    n.includes('المعروف')
  )
    return 'people';
  if (n.includes('الميت') || n.includes('القبور') || n.includes('الجنازه') || n.includes('التعزيه'))
    return 'feather';

  return 'hands-dua';
}

export const ChapterIcon: React.FC<ChapterIconProps> = React.memo(({ title, className = 'w-7 h-7' }) => {
  const kind = resolveIconKind(title);

  const primary = 'var(--accent)';
  const secondary = 'var(--accent-gold)';

  switch (kind) {
    case 'sun-moon':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="12.5" cy="14" r="5.5" fill={secondary} fillOpacity="0.28" stroke={secondary} strokeWidth="1.75" />
          <path d="M6.5 8L8 9.5M18.5 8L17 9.5M6.5 20L8 18.5" stroke={secondary} strokeWidth="1.65" strokeLinecap="round" />
          <path d="M23 13.5C20.7 13.5 18.8 15.4 18.8 17.7C18.8 20 20.7 21.9 23 21.9C24.3 21.9 25.5 21.3 26.2 20.4C25.4 20.6 24.5 20.4 23.8 19.8C22.6 18.8 22.6 16.9 23.7 15.8C24.3 15.2 25.2 15 26.1 15.2C25.4 14.1 24.3 13.5 23 13.5Z" fill={primary} fillOpacity="0.35" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
        </svg>
      );
    case 'sunrise':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M9 19.5C9 15.634 12.134 12.5 16 12.5C19.866 12.5 23 15.634 23 19.5" fill={secondary} fillOpacity="0.28" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M8 11L9.8 12.8M24 11L22.2 12.8" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="16" cy="7.5" r="1.4" fill={secondary} />
          <path d="M4.5 21H27.5M8.5 25H23.5" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'moon-stars':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M20.5 24C14.7 24 10 19.3 10 13.5C10 10.6 11.2 8 13.1 6.1C8.5 7 5 11 5 15.9C5 21.4 9.5 25.9 15 25.9C19.3 25.9 22.9 23.2 24.3 19.4C23.2 22.1 22 24 20.5 24Z" fill={primary} fillOpacity="0.28" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <circle cx="22.5" cy="9.5" r="2" fill={secondary} fillOpacity="0.65" stroke={secondary} strokeWidth="1.2" />
          <circle cx="17.5" cy="7.5" r="1.1" fill={secondary} />
        </svg>
      );
    case 'garment':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M11 6L6 9.5L8.5 14L11 12.5V26H21V12.5L23.5 14L26 9.5L21 6C19.8 7.5 18 8.3 16 8.3C14 8.3 12.2 7.5 11 6Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M13.5 7.5C14.3 9 15.1 9.5 16 9.5C16.9 9.5 17.7 9 18.5 7.5" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'water-drop':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 4.5C16 4.5 8 13.5 8 19.2C8 23.6 11.6 27 16 27C20.4 27 24 23.6 24 19.2C24 13.5 16 4.5 16 4.5Z" fill={primary} fillOpacity="0.25" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M12.5 19.5C12.5 21.5 14 23 16 23" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'mosque':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M8 15C8 10.6 11.6 7.5 16 6C20.4 7.5 24 10.6 24 15H8Z" fill={secondary} fillOpacity="0.26" stroke={secondary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M6 15H26V26H6V15Z" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M13.5 26V20.5C13.5 19.1 14.6 18 16 18C17.4 18 18.5 19.1 18.5 20.5V26" stroke={secondary} strokeWidth="1.75" />
          <circle cx="16" cy="4.2" r="1.3" fill={secondary} />
        </svg>
      );
    case 'adhan-wave':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M7 14V18H11L17 22.5V9.5L11 14H7Z" fill={primary} fillOpacity="0.28" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M20.5 12.5C21.8 13.7 22.5 14.8 22.5 16C22.5 17.2 21.8 18.3 20.5 19.5" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M23.5 9.5C25.5 11.4 26.5 13.6 26.5 16C26.5 18.4 25.5 20.6 23.5 22.5" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'door-home':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M5 14.5L16 5.5L27 14.5V26H5V14.5Z" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M13 26V18C13 16.6 14.3 15.5 16 15.5C17.7 15.5 19 16.6 19 18V26" fill={secondary} fillOpacity="0.25" stroke={secondary} strokeWidth="1.75" />
        </svg>
      );
    case 'prayer-mat':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="8.5" y="5" width="15" height="22" rx="2.5" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" />
          <path d="M12 23V14C12 11.4 16 9.2 16 9.2C16 9.2 20 11.4 20 14V23" fill={secondary} fillOpacity="0.26" stroke={secondary} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="16" cy="17.2" r="1.6" fill={secondary} />
        </svg>
      );
    case 'book-open':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 9C13.5 7.2 9.5 6.8 5.5 7.5V24.5C9.5 23.8 13.5 24.2 16 26C18.5 24.2 22.5 23.8 26.5 24.5V7.5C22.5 6.8 18.5 7.2 16 9Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M16 10.5V24.5" stroke={secondary} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M9 12.5H13M9 16.5H13M19 12.5H23M19 16.5H23" stroke={secondary} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'heart-calm':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 26C16 26 6 19.8 6 12.5C6 9.2 8.6 6.5 11.8 6.5C13.7 6.5 15.2 7.5 16 8.9C16.8 7.5 18.3 6.5 20.2 6.5C23.4 6.5 26 9.2 26 12.5C26 19.8 16 26 16 26Z" fill={primary} fillOpacity="0.25" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M12.5 14.8C13.6 16.6 15.5 17.5 17.5 17C19 16.6 20 15.4 20.3 14" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M16 4.5L6.5 8.5V15.5C6.5 21.4 10.5 26.3 16 27.8C21.5 26.3 25.5 21.4 25.5 15.5V8.5L16 4.5Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M18.3 18.8C16.1 18.8 14.3 17 14.3 14.8C14.3 13.7 14.7 12.7 15.5 12C13.3 12.4 11.7 14.2 11.7 16.4C11.7 18.8 13.7 20.8 16.1 20.8C17.8 20.8 19.3 19.8 20 18.4C19.5 18.7 18.9 18.8 18.3 18.8Z" fill={secondary} fillOpacity="0.5" stroke={secondary} strokeWidth="1.35" strokeLinejoin="round" />
        </svg>
      );
    case 'utensils':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="17.5" r="7.5" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" />
          <circle cx="16" cy="17.5" r="3.8" stroke={secondary} strokeWidth="1.5" />
          <path d="M12 6C12 6 13.5 7.5 12 9M16 5C16 5 17.5 6.5 16 8M20 6C20 6 21.5 7.5 20 9" stroke={secondary} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'travel-compass':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="10.2" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" />
          <polygon points="16,9.5 19,16 16,22.5 13,16" fill={secondary} fillOpacity="0.45" stroke={secondary} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'rain-cloud':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M9.5 19H22.5C24.7 19 26.5 17.2 26.5 15C26.5 12.9 24.9 11.2 22.8 11C22.1 7.9 19.3 5.5 16 5.5C12.2 5.5 9.2 8.4 9 12.1C7 12.5 5.5 14.3 5.5 16.4C5.5 17.8 6.7 19 9.5 19Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M11 22.5L9.5 26M16 22.5L14.5 26M21 22.5L19.5 26" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'wind':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M5 12H20.5C22.4 12 24 10.4 24 8.5C24 6.6 22.4 5 20.5 5C18.9 5 17.6 6 17.2 7.5" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M5 16.5H24.5C26.2 16.5 27.5 17.8 27.5 19.5C27.5 21.2 26.2 22.5 24.5 22.5C23.1 22.5 22 21.6 21.6 20.4" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M7 21H16.5C18.2 21 19.5 22.3 19.5 24C19.5 25.7 18.2 27 16.5 27" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case 'lightning':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M17.5 4.5L8 17.5H15.5L14 27.5L24 14.5H16.5L17.5 4.5Z" fill={secondary} fillOpacity="0.32" stroke={secondary} strokeWidth="1.75" strokeLinejoin="round" />
        </svg>
      );
    case 'crescent':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M21.5 23.5C15.5 23.5 10.5 18.5 10.5 12.5C10.5 9.2 12 6.3 14.4 4.3C9.2 5.2 5.5 9.8 5.5 15.2C5.5 21.4 10.5 26.5 16.8 26.5C21.2 26.5 25 24 26.8 20.3C25.2 22.3 23.5 23.5 21.5 23.5Z" fill={secondary} fillOpacity="0.3" stroke={secondary} strokeWidth="1.75" strokeLinejoin="round" />
        </svg>
      );
    case 'healing-leaf':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M25.5 6.5C17 6.5 9 11.2 8.5 21.5C8.5 22.2 8.6 22.9 8.8 23.5C9.4 23.7 10.1 23.8 10.8 23.8C21.1 23.3 25.5 15 25.5 6.5Z" fill={primary} fillOpacity="0.25" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M7.5 24.5C11.5 20.5 16 16 21 11.5" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="11.5" cy="10.5" r="2.2" fill={secondary} fillOpacity="0.45" stroke={secondary} strokeWidth="1.3" />
        </svg>
      );
    case 'tasbih':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="15.5" r="8.2" stroke={primary} strokeWidth="1.5" strokeDasharray="2 3.5" />
          <circle cx="16" cy="7.3" r="2.1" fill={secondary} fillOpacity="0.5" stroke={secondary} strokeWidth="1.5" />
          <circle cx="23.2" cy="11.5" r="2.1" fill={primary} fillOpacity="0.4" stroke={primary} strokeWidth="1.5" />
          <circle cx="8.8" cy="11.5" r="2.1" fill={primary} fillOpacity="0.4" stroke={primary} strokeWidth="1.5" />
          <circle cx="16" cy="23.7" r="2.4" fill={secondary} fillOpacity="0.5" stroke={secondary} strokeWidth="1.5" />
        </svg>
      );
    case 'coin':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="16" cy="16" r="10" fill={secondary} fillOpacity="0.22" stroke={secondary} strokeWidth="1.75" />
          <circle cx="16" cy="16" r="6.5" stroke={primary} strokeWidth="1.35" strokeDasharray="3 2.5" />
          <path d="M18 18.8C15.8 18.8 14 17 14 14.8C14 13.9 14.3 13.1 14.8 12.4C13.1 12.8 11.8 14.3 11.8 16.2C11.8 18.4 13.6 20.2 15.8 20.2C17.2 20.2 18.5 19.4 19.2 18.2C18.8 18.6 18.4 18.8 18 18.8Z" fill={primary} fillOpacity="0.4" stroke={primary} strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
      );
    case 'kaaba':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="7" width="18" height="19" rx="1.5" fill={primary} fillOpacity="0.25" stroke={primary} strokeWidth="1.75" />
          <path d="M7.8 12.5H24.2" stroke={secondary} strokeWidth="2.4" />
          <rect x="13.5" y="18.5" width="5" height="7" rx="0.8" fill={secondary} fillOpacity="0.4" stroke={secondary} strokeWidth="1.4" />
        </svg>
      );
    case 'eye-shield':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M4.5 16C7 11 11.2 8.5 16 8.5C20.8 8.5 25 11 27.5 16C25 21 20.8 23.5 16 23.5C11.2 23.5 7 21 4.5 16Z" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="3.5" fill={secondary} fillOpacity="0.45" stroke={secondary} strokeWidth="1.75" />
        </svg>
      );
    case 'people':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <circle cx="12.5" cy="11.5" r="3.5" fill={primary} fillOpacity="0.28" stroke={primary} strokeWidth="1.75" />
          <path d="M6.5 23.5C6.5 19.9 9.2 17.5 12.5 17.5C15.8 17.5 18.5 19.9 18.5 23.5" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="21" cy="12.5" r="2.8" fill={secondary} fillOpacity="0.3" stroke={secondary} strokeWidth="1.6" />
          <path d="M19.5 18C22.4 18 25.5 20.1 25.5 23.5" stroke={secondary} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'feather':
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M24.5 7.5C20.5 7.5 13 10.5 9.5 19.5L7.5 25.5L13.5 23.5C22.5 20 24.5 11.5 24.5 7.5Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M7.5 25.5L19.5 13.5" stroke={secondary} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'hands-dua':
    default:
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          <path d="M18.2 11.6C15.9 11.6 14.1 9.8 14.1 7.5C14.1 6.5 14.5 5.6 15.1 4.9C13.1 5.3 11.6 7 11.6 9.1C11.6 11.5 13.6 13.5 16 13.5C17.7 13.5 19.2 12.6 19.9 11.2C19.3 11.5 18.8 11.6 18.2 11.6Z" fill={secondary} fillOpacity="0.45" stroke={secondary} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M7 18.5C7 22.8 10.5 26 15 26H17C21.5 26 25 22.8 25 18.5V15.5C25 14.4 24.1 13.5 23 13.5C21.9 13.5 21 14.4 21 15.5V19.5H11V15.5C11 14.4 10.1 13.5 9 13.5C7.9 13.5 7 14.4 7 15.5V18.5Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
        </svg>
      );
  }
});
