import React from 'react';
import { normalizeArabic } from '../utils/arabicText';
import { useUiStyle } from '../contexts/UiStyleContext';
import type { UiStyleMode } from '../types/hisn';

interface ChapterIconProps {
  title: string;
  className?: string;
  uiStyleOverride?: UiStyleMode;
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
    n.includes('شك') ||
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

function renderClassicGlyph(kind: IconKind, primary: string, secondary: string) {
  switch (kind) {
    case 'sun-moon':
      return (
        <>
          <circle cx="12.5" cy="14" r="5.5" fill={secondary} fillOpacity="0.28" stroke={secondary} strokeWidth="1.75" />
          <path d="M6.5 8L8 9.5M18.5 8L17 9.5M6.5 20L8 18.5" stroke={secondary} strokeWidth="1.65" strokeLinecap="round" />
          <path d="M23 13.5C20.7 13.5 18.8 15.4 18.8 17.7C18.8 20 20.7 21.9 23 21.9C24.3 21.9 25.5 21.3 26.2 20.4C25.4 20.6 24.5 20.4 23.8 19.8C22.6 18.8 22.6 16.9 23.7 15.8C24.3 15.2 25.2 15 26.1 15.2C25.4 14.1 24.3 13.5 23 13.5Z" fill={primary} fillOpacity="0.35" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
        </>
      );
    case 'sunrise':
      return (
        <>
          <path d="M9 19.5C9 15.634 12.134 12.5 16 12.5C19.866 12.5 23 15.634 23 19.5" fill={secondary} fillOpacity="0.28" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M8 11L9.8 12.8M24 11L22.2 12.8" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="16" cy="7.5" r="1.4" fill={secondary} />
          <path d="M4.5 21H27.5M8.5 25H23.5" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case 'moon-stars':
      return (
        <>
          <path d="M20.5 24C14.7 24 10 19.3 10 13.5C10 10.6 11.2 8 13.1 6.1C8.5 7 5 11 5 15.9C5 21.4 9.5 25.9 15 25.9C19.3 25.9 22.9 23.2 24.3 19.4C23.2 22.1 22 24 20.5 24Z" fill={primary} fillOpacity="0.28" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <circle cx="22.5" cy="9.5" r="2" fill={secondary} fillOpacity="0.65" stroke={secondary} strokeWidth="1.2" />
          <circle cx="17.5" cy="7.5" r="1.1" fill={secondary} />
        </>
      );
    case 'garment':
      return (
        <>
          <path d="M11 6L6 9.5L8.5 14L11 12.5V26H21V12.5L23.5 14L26 9.5L21 6C19.8 7.5 18 8.3 16 8.3C14 8.3 12.2 7.5 11 6Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M13.5 7.5C14.3 9 15.1 9.5 16 9.5C16.9 9.5 17.7 9 18.5 7.5" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case 'water-drop':
      return (
        <>
          <path d="M16 4.5C16 4.5 8 13.5 8 19.2C8 23.6 11.6 27 16 27C20.4 27 24 23.6 24 19.2C24 13.5 16 4.5 16 4.5Z" fill={primary} fillOpacity="0.25" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M12.5 19.5C12.5 21.5 14 23 16 23" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case 'mosque':
      return (
        <>
          <path d="M8 15C8 10.6 11.6 7.5 16 6C20.4 7.5 24 10.6 24 15H8Z" fill={secondary} fillOpacity="0.26" stroke={secondary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M6 15H26V26H6V15Z" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M13.5 26V20.5C13.5 19.1 14.6 18 16 18C17.4 18 18.5 19.1 18.5 20.5V26" stroke={secondary} strokeWidth="1.75" />
          <circle cx="16" cy="4.2" r="1.3" fill={secondary} />
        </>
      );
    case 'adhan-wave':
      return (
        <>
          <path d="M7 14V18H11L17 22.5V9.5L11 14H7Z" fill={primary} fillOpacity="0.28" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M20.5 12.5C21.8 13.7 22.5 14.8 22.5 16C22.5 17.2 21.8 18.3 20.5 19.5" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M23.5 9.5C25.5 11.4 26.5 13.6 26.5 16C26.5 18.4 25.5 20.6 23.5 22.5" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case 'door-home':
      return (
        <>
          <path d="M5 14.5L16 5.5L27 14.5V26H5V14.5Z" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M13 26V18C13 16.6 14.3 15.5 16 15.5C17.7 15.5 19 16.6 19 18V26" fill={secondary} fillOpacity="0.25" stroke={secondary} strokeWidth="1.75" />
        </>
      );
    case 'prayer-mat':
      return (
        <>
          <rect x="8.5" y="5" width="15" height="22" rx="2.5" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" />
          <path d="M12 23V14C12 11.4 16 9.2 16 9.2C16 9.2 20 11.4 20 14V23" fill={secondary} fillOpacity="0.26" stroke={secondary} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="16" cy="17.2" r="1.6" fill={secondary} />
        </>
      );
    case 'book-open':
      return (
        <>
          <path d="M16 9C13.5 7.2 9.5 6.8 5.5 7.5V24.5C9.5 23.8 13.5 24.2 16 26C18.5 24.2 22.5 23.8 26.5 24.5V7.5C22.5 6.8 18.5 7.2 16 9Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M16 10.5V24.5" stroke={secondary} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M9 12.5H13M9 16.5H13M19 12.5H23M19 16.5H23" stroke={secondary} strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case 'heart-calm':
      return (
        <>
          <path d="M16 26C16 26 6 19.8 6 12.5C6 9.2 8.6 6.5 11.8 6.5C13.7 6.5 15.2 7.5 16 8.9C16.8 7.5 18.3 6.5 20.2 6.5C23.4 6.5 26 9.2 26 12.5C26 19.8 16 26 16 26Z" fill={primary} fillOpacity="0.25" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M12.5 14.8C13.6 16.6 15.5 17.5 17.5 17C19 16.6 20 15.4 20.3 14" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case 'shield':
      return (
        <>
          <path d="M16 4.5L6.5 8.5V15.5C6.5 21.4 10.5 26.3 16 27.8C21.5 26.3 25.5 21.4 25.5 15.5V8.5L16 4.5Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M18.3 18.8C16.1 18.8 14.3 17 14.3 14.8C14.3 13.7 14.7 12.7 15.5 12C13.3 12.4 11.7 14.2 11.7 16.4C11.7 18.8 13.7 20.8 16.1 20.8C17.8 20.8 19.3 19.8 20 18.4C19.5 18.7 18.9 18.8 18.3 18.8Z" fill={secondary} fillOpacity="0.5" stroke={secondary} strokeWidth="1.35" strokeLinejoin="round" />
        </>
      );
    case 'utensils':
      return (
        <>
          <circle cx="16" cy="17.5" r="7.5" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" />
          <circle cx="16" cy="17.5" r="3.8" stroke={secondary} strokeWidth="1.5" />
          <path d="M12 6C12 6 13.5 7.5 12 9M16 5C16 5 17.5 6.5 16 8M20 6C20 6 21.5 7.5 20 9" stroke={secondary} strokeWidth="1.5" strokeLinecap="round" />
        </>
      );
    case 'travel-compass':
      return (
        <>
          <circle cx="16" cy="16" r="10.2" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" />
          <polygon points="16,9.5 19,16 16,22.5 13,16" fill={secondary} fillOpacity="0.45" stroke={secondary} strokeWidth="1.6" strokeLinejoin="round" />
        </>
      );
    case 'rain-cloud':
      return (
        <>
          <path d="M9.5 19H22.5C24.7 19 26.5 17.2 26.5 15C26.5 12.9 24.9 11.2 22.8 11C22.1 7.9 19.3 5.5 16 5.5C12.2 5.5 9.2 8.4 9 12.1C7 12.5 5.5 14.3 5.5 16.4C5.5 17.8 6.7 19 9.5 19Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M11 22.5L9.5 26M16 22.5L14.5 26M21 22.5L19.5 26" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case 'wind':
      return (
        <>
          <path d="M5 12H20.5C22.4 12 24 10.4 24 8.5C24 6.6 22.4 5 20.5 5C18.9 5 17.6 6 17.2 7.5" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M5 16.5H24.5C26.2 16.5 27.5 17.8 27.5 19.5C27.5 21.2 26.2 22.5 24.5 22.5C23.1 22.5 22 21.6 21.6 20.4" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <path d="M7 21H16.5C18.2 21 19.5 22.3 19.5 24C19.5 25.7 18.2 27 16.5 27" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
        </>
      );
    case 'lightning':
      return (
        <path d="M17.5 4.5L8 17.5H15.5L14 27.5L24 14.5H16.5L17.5 4.5Z" fill={secondary} fillOpacity="0.32" stroke={secondary} strokeWidth="1.75" strokeLinejoin="round" />
      );
    case 'crescent':
      return (
        <path d="M21.5 23.5C15.5 23.5 10.5 18.5 10.5 12.5C10.5 9.2 12 6.3 14.4 4.3C9.2 5.2 5.5 9.8 5.5 15.2C5.5 21.4 10.5 26.5 16.8 26.5C21.2 26.5 25 24 26.8 20.3C25.2 22.3 23.5 23.5 21.5 23.5Z" fill={secondary} fillOpacity="0.3" stroke={secondary} strokeWidth="1.75" strokeLinejoin="round" />
      );
    case 'healing-leaf':
      return (
        <>
          <path d="M25.5 6.5C17 6.5 9 11.2 8.5 21.5C8.5 22.2 8.6 22.9 8.8 23.5C9.4 23.7 10.1 23.8 10.8 23.8C21.1 23.3 25.5 15 25.5 6.5Z" fill={primary} fillOpacity="0.25" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M7.5 24.5C11.5 20.5 16 16 21 11.5" stroke={secondary} strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="11.5" cy="10.5" r="2.2" fill={secondary} fillOpacity="0.45" stroke={secondary} strokeWidth="1.3" />
        </>
      );
    case 'tasbih':
      return (
        <>
          <circle cx="16" cy="15.5" r="8.2" stroke={primary} strokeWidth="1.5" strokeDasharray="2 3.5" />
          <circle cx="16" cy="7.3" r="2.1" fill={secondary} fillOpacity="0.5" stroke={secondary} strokeWidth="1.5" />
          <circle cx="23.2" cy="11.5" r="2.1" fill={primary} fillOpacity="0.4" stroke={primary} strokeWidth="1.5" />
          <circle cx="8.8" cy="11.5" r="2.1" fill={primary} fillOpacity="0.4" stroke={primary} strokeWidth="1.5" />
          <circle cx="16" cy="23.7" r="2.4" fill={secondary} fillOpacity="0.5" stroke={secondary} strokeWidth="1.5" />
        </>
      );
    case 'coin':
      return (
        <>
          <circle cx="16" cy="16" r="10" fill={secondary} fillOpacity="0.22" stroke={secondary} strokeWidth="1.75" />
          <circle cx="16" cy="16" r="6.5" stroke={primary} strokeWidth="1.35" strokeDasharray="3 2.5" />
          <path d="M18 18.8C15.8 18.8 14 17 14 14.8C14 13.9 14.3 13.1 14.8 12.4C13.1 12.8 11.8 14.3 11.8 16.2C11.8 18.4 13.6 20.2 15.8 20.2C17.2 20.2 18.5 19.4 19.2 18.2C18.8 18.6 18.4 18.8 18 18.8Z" fill={primary} fillOpacity="0.4" stroke={primary} strokeWidth="1.4" strokeLinejoin="round" />
        </>
      );
    case 'kaaba':
      return (
        <>
          <rect x="7" y="7" width="18" height="19" rx="1.5" fill={primary} fillOpacity="0.25" stroke={primary} strokeWidth="1.75" />
          <path d="M7.8 12.5H24.2" stroke={secondary} strokeWidth="2.4" />
          <rect x="13.5" y="18.5" width="5" height="7" rx="0.8" fill={secondary} fillOpacity="0.4" stroke={secondary} strokeWidth="1.4" />
        </>
      );
    case 'eye-shield':
      return (
        <>
          <path d="M4.5 16C7 11 11.2 8.5 16 8.5C20.8 8.5 25 11 27.5 16C25 21 20.8 23.5 16 23.5C11.2 23.5 7 21 4.5 16Z" fill={primary} fillOpacity="0.2" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <circle cx="16" cy="16" r="3.5" fill={secondary} fillOpacity="0.45" stroke={secondary} strokeWidth="1.75" />
        </>
      );
    case 'people':
      return (
        <>
          <circle cx="12.5" cy="11.5" r="3.5" fill={primary} fillOpacity="0.28" stroke={primary} strokeWidth="1.75" />
          <path d="M6.5 23.5C6.5 19.9 9.2 17.5 12.5 17.5C15.8 17.5 18.5 19.9 18.5 23.5" stroke={primary} strokeWidth="1.75" strokeLinecap="round" />
          <circle cx="21" cy="12.5" r="2.8" fill={secondary} fillOpacity="0.3" stroke={secondary} strokeWidth="1.6" />
          <path d="M19.5 18C22.4 18 25.5 20.1 25.5 23.5" stroke={secondary} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'feather':
      return (
        <>
          <path d="M24.5 7.5C20.5 7.5 13 10.5 9.5 19.5L7.5 25.5L13.5 23.5C22.5 20 24.5 11.5 24.5 7.5Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
          <path d="M7.5 25.5L19.5 13.5" stroke={secondary} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'hands-dua':
    default:
      return (
        <>
          <path d="M18.2 11.6C15.9 11.6 14.1 9.8 14.1 7.5C14.1 6.5 14.5 5.6 15.1 4.9C13.1 5.3 11.6 7 11.6 9.1C11.6 11.5 13.6 13.5 16 13.5C17.7 13.5 19.2 12.6 19.9 11.2C19.3 11.5 18.8 11.6 18.2 11.6Z" fill={secondary} fillOpacity="0.45" stroke={secondary} strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M7 18.5C7 22.8 10.5 26 15 26H17C21.5 26 25 22.8 25 18.5V15.5C25 14.4 24.1 13.5 23 13.5C21.9 13.5 21 14.4 21 15.5V19.5H11V15.5C11 14.4 10.1 13.5 9 13.5C7.9 13.5 7 14.4 7 15.5V18.5Z" fill={primary} fillOpacity="0.22" stroke={primary} strokeWidth="1.75" strokeLinejoin="round" />
        </>
      );
  }
}

/**
 * Volumetric filled glyphs used for both Apple Liquid Glass 3D (white glossy volumetric)
 * and Islamic Heritage (solid antique gold inside Rub el Hizb octagram medallion).
 */
function renderFilledGlyph(kind: IconKind, main: string, highlight: string) {
  switch (kind) {
    case 'sun-moon':
      return (
        <>
          <circle cx="11.5" cy="14" r="5.6" fill={highlight} />
          <path d="M11.5 5.5v1.8M11.5 20.7v1.8M4.6 8.3l1.3 1.3M4.6 19.7l1.3-1.3M3 14h1.8" stroke={highlight} strokeWidth="2" strokeLinecap="round" />
          <path d="M22.8 12.6C20.2 12.6 18.1 14.7 18.1 17.3C18.1 19.9 20.2 22 22.8 22C24.3 22 25.6 21.3 26.5 20.2C25.6 20.5 24.5 20.3 23.7 19.6C22.4 18.5 22.4 16.4 23.6 15.2C24.3 14.5 25.4 14.2 26.4 14.4C25.5 13.3 24.2 12.6 22.8 12.6Z" fill={main} />
        </>
      );
    case 'sunrise':
      return (
        <>
          <path d="M7.5 20A8.5 8.5 0 0 1 24.5 20Z" fill={highlight} />
          <path d="M16 5.5v2.8M7.8 9.2l2 2M24.2 9.2l-2 2" stroke={highlight} strokeWidth="2.2" strokeLinecap="round" />
          <rect x="4" y="21.5" width="24" height="2.6" rx="1.3" fill={main} />
          <rect x="8.5" y="25.5" width="15" height="2.2" rx="1.1" fill={main} fillOpacity="0.7" />
        </>
      );
    case 'moon-stars':
      return (
        <>
          <path d="M20.8 23.8C14.7 23.8 9.8 18.9 9.8 12.8C9.8 9.8 11 7 13 5C8.1 6 4.4 10.2 4.4 15.4C4.4 21.3 9.2 26.1 15.1 26.1C19.6 26.1 23.4 23.2 24.9 19.2C23.8 22 22.5 23.8 20.8 23.8Z" fill={main} />
          <path d="M22.5 6.8l.9 2.2 2.2.9-2.2.9-.9 2.2-.9-2.2-2.2-.9 2.2-.9z" fill={highlight} />
          <circle cx="17.5" cy="7.5" r="1.4" fill={highlight} />
        </>
      );
    case 'garment':
      return (
        <>
          <path d="M11 5.5L5.2 9.5L8.2 14.5L10.8 12.8V26.2C10.8 26.8 11.2 27.2 11.8 27.2H20.2C20.8 27.2 21.2 26.8 21.2 26.2V12.8L23.8 14.5L26.8 9.5L21 5.5C19.7 7.4 18 8.3 16 8.3C14 8.3 12.3 7.4 11 5.5Z" fill={main} />
          <path d="M13.2 7C14 8.6 15 9.2 16 9.2C17 9.2 18 8.6 18.8 7" stroke={highlight} strokeWidth="1.9" strokeLinecap="round" fill="none" />
        </>
      );
    case 'water-drop':
      return (
        <>
          <path d="M16 4C16 4 7.5 13.4 7.5 19.3C7.5 24 11.3 27.5 16 27.5C20.7 27.5 24.5 24 24.5 19.3C24.5 13.4 16 4 16 4Z" fill={main} />
          <path d="M12.2 19.5C12.2 21.8 13.9 23.5 16 23.5" stroke={highlight} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        </>
      );
    case 'mosque':
      return (
        <>
          <circle cx="16" cy="4.4" r="1.6" fill={highlight} />
          <path d="M7.8 15C7.8 10.3 11.5 7 16 5.5C20.5 7 24.2 10.3 24.2 15H7.8Z" fill={highlight} />
          <rect x="5.5" y="15.4" width="21" height="11.2" rx="1.6" fill={main} />
          <path d="M13.2 26.6V20.5C13.2 18.9 14.5 17.7 16 17.7C17.5 17.7 18.8 18.9 18.8 20.5V26.6Z" fill={highlight} fillOpacity="0.92" />
        </>
      );
    case 'adhan-wave':
      return (
        <>
          <path d="M6.2 13.2V18.8H10.6L17.4 23.8V8.2L10.6 13.2H6.2Z" fill={main} />
          <path d="M20.6 12C22 13.3 22.8 14.6 22.8 16C22.8 17.4 22 18.7 20.6 20" stroke={highlight} strokeWidth="2.2" strokeLinecap="round" fill="none" />
          <path d="M23.8 8.8C26 10.9 27.1 13.4 27.1 16C27.1 18.6 26 21.1 23.8 23.2" stroke={highlight} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        </>
      );
    case 'door-home':
      return (
        <>
          <path d="M4.5 14.8L16 5L27.5 14.8V26.2C27.5 26.8 27 27.2 26.4 27.2H5.6C5 27.2 4.5 26.8 4.5 26.2V14.8Z" fill={main} />
          <path d="M12.8 27.2V18.2C12.8 16.5 14.2 15.2 16 15.2C17.8 15.2 19.2 16.5 19.2 18.2V27.2Z" fill={highlight} />
        </>
      );
    case 'prayer-mat':
      return (
        <>
          <rect x="7.8" y="4.5" width="16.4" height="23" rx="3" fill={main} />
          <path d="M11.6 23.5V13.8C11.6 10.9 16 8.4 16 8.4C16 8.4 20.4 10.9 20.4 13.8V23.5Z" fill={highlight} fillOpacity="0.92" />
          <circle cx="16" cy="17.2" r="2" fill={main} />
        </>
      );
    case 'book-open':
      return (
        <>
          <path d="M15.4 8.5C12.8 6.8 9 6.3 5 7V24.5C9 23.8 12.8 24.3 15.4 26V8.5Z" fill={main} />
          <path d="M16.6 8.5C19.2 6.8 23 6.3 27 7V24.5C23 23.8 19.2 24.3 16.6 26V8.5Z" fill={highlight} />
          <path d="M8.5 12.2h4.2M8.5 16h4.2" stroke={highlight} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M19.3 12.2h4.2M19.3 16h4.2" stroke={main} strokeWidth="1.6" strokeLinecap="round" />
        </>
      );
    case 'heart-calm':
      return (
        <>
          <path d="M16 26.8C16 26.8 5.2 20.2 5.2 12.4C5.2 8.8 8 6 11.5 6C13.5 6 15.2 7 16 8.6C16.8 7 18.5 6 20.5 6C24 6 26.8 8.8 26.8 12.4C26.8 20.2 16 26.8 16 26.8Z" fill={main} />
          <path d="M11.8 14.5C13.1 16.7 15.3 17.8 17.7 17.2C19.3 16.8 20.4 15.6 20.9 14" stroke={highlight} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        </>
      );
    case 'shield':
      return (
        <>
          <path d="M16 4L6 8.2V15.5C6 21.8 10.2 26.9 16 28.4C21.8 26.9 26 21.8 26 15.5V8.2L16 4Z" fill={main} />
          <path d="M18.6 18.8C16.1 18.8 14.1 16.8 14.1 14.3C14.1 13 14.6 11.9 15.4 11.1C12.9 11.5 11.1 13.6 11.1 16.1C11.1 18.9 13.4 21.2 16.2 21.2C18.1 21.2 19.7 20.1 20.6 18.5C20 18.7 19.3 18.8 18.6 18.8Z" fill={highlight} />
        </>
      );
    case 'utensils':
      return (
        <>
          <circle cx="16" cy="18" r="8.2" fill={main} />
          <circle cx="16" cy="18" r="4.1" fill={highlight} />
          <path d="M11.8 5.2v4M16 4.2v4.5M20.2 5.2v4" stroke={highlight} strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case 'travel-compass':
      return (
        <>
          <circle cx="16" cy="16" r="10.8" fill={main} />
          <polygon points="16,8.2 20,16 16,23.8 12,16" fill={highlight} />
          <circle cx="16" cy="16" r="1.8" fill={main} />
        </>
      );
    case 'rain-cloud':
      return (
        <>
          <path d="M9.2 19.2H22.8C25.1 19.2 27 17.3 27 15C27 12.8 25.3 11 23.1 10.8C22.3 7.5 19.4 5 16 5C12 5 8.8 8 8.6 12C6.4 12.4 5 14.3 5 16.5C5 18 6.3 19.2 9.2 19.2Z" fill={main} />
          <path d="M11 22.2L9.4 26.4M16 22.2L14.4 26.4M21 22.2L19.4 26.4" stroke={highlight} strokeWidth="2.3" strokeLinecap="round" />
        </>
      );
    case 'wind':
      return (
        <>
          <path d="M4.5 11.5H20.5C22.5 11.5 24.2 9.9 24.2 8C24.2 6.1 22.5 4.5 20.5 4.5C18.8 4.5 17.4 5.6 17 7.1" stroke={main} strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M4.5 16.5H24.6C26.4 16.5 27.8 17.9 27.8 19.7C27.8 21.5 26.4 22.9 24.6 22.9C23.1 22.9 21.9 21.9 21.5 20.6" stroke={highlight} strokeWidth="2.6" strokeLinecap="round" fill="none" />
          <path d="M7 21.5H16.5C18.3 21.5 19.7 22.9 19.7 24.6C19.7 26.3 18.3 27.6 16.5 27.6" stroke={main} strokeWidth="2.4" strokeLinecap="round" fill="none" />
        </>
      );
    case 'lightning':
      return (
        <path d="M18 3.8L7.2 17.6H15.2L13.5 28.2L24.8 14.2H16.8L18 3.8Z" fill={highlight} />
      );
    case 'crescent':
      return (
        <path d="M21.8 23.6C15.5 23.6 10.4 18.5 10.4 12.2C10.4 8.9 11.9 5.9 14.4 3.9C9 4.8 5 9.6 5 15.2C5 21.6 10.2 26.8 16.6 26.8C21.2 26.8 25.2 24.1 27.1 20.3C25.5 22.4 23.8 23.6 21.8 23.6Z" fill={highlight} />
      );
    case 'healing-leaf':
      return (
        <>
          <path d="M26 5.8C17 5.8 8.6 10.8 8.1 21.6C8.1 22.4 8.2 23.1 8.4 23.7C9 23.9 9.7 24 10.5 24C21.3 23.5 26 14.8 26 5.8Z" fill={main} />
          <path d="M7 25C11.4 20.6 16 16 21.2 11.2" stroke={highlight} strokeWidth="2.1" strokeLinecap="round" fill="none" />
          <circle cx="11.2" cy="10.2" r="2.6" fill={highlight} />
        </>
      );
    case 'tasbih':
      return (
        <>
          <circle cx="16" cy="15.5" r="8.2" stroke={main} strokeWidth="1.9" strokeDasharray="1.8 3.2" fill="none" />
          <circle cx="16" cy="7.2" r="2.5" fill={highlight} />
          <circle cx="23.4" cy="11.5" r="2.4" fill={main} />
          <circle cx="8.6" cy="11.5" r="2.4" fill={main} />
          <circle cx="22.8" cy="20.2" r="2.3" fill={main} />
          <circle cx="9.2" cy="20.2" r="2.3" fill={main} />
          <circle cx="16" cy="23.8" r="2.8" fill={highlight} />
        </>
      );
    case 'coin':
      return (
        <>
          <circle cx="16" cy="16" r="10.8" fill={highlight} />
          <circle cx="16" cy="16" r="7.5" fill={main} fillOpacity="0.22" stroke={main} strokeWidth="1.6" strokeDasharray="3 2.2" />
          <path d="M18.2 19C15.9 19 14 17.1 14 14.8C14 13.8 14.3 12.9 14.9 12.2C13 12.6 11.6 14.2 11.6 16.2C11.6 18.6 13.5 20.5 15.9 20.5C17.4 20.5 18.8 19.6 19.5 18.4C19.1 18.8 18.7 19 18.2 19Z" fill={main} />
        </>
      );
    case 'kaaba':
      return (
        <>
          <rect x="6.5" y="6.5" width="19" height="20" rx="2" fill={main} />
          <rect x="6.5" y="11" width="19" height="3.2" fill={highlight} />
          <rect x="13.2" y="18.2" width="5.6" height="8.3" rx="1" fill={highlight} />
        </>
      );
    case 'eye-shield':
      return (
        <>
          <path d="M3.8 16C6.6 10.6 11 8 16 8C21 8 25.4 10.6 28.2 16C25.4 21.4 21 24 16 24C11 24 6.6 21.4 3.8 16Z" fill={main} />
          <circle cx="16" cy="16" r="4.2" fill={highlight} />
          <circle cx="16" cy="16" r="1.8" fill={main} />
        </>
      );
    case 'people':
      return (
        <>
          <circle cx="12.2" cy="11" r="3.9" fill={main} />
          <path d="M5.8 24.5C5.8 20.2 8.7 17.2 12.2 17.2C15.7 17.2 18.6 20.2 18.6 24.5Z" fill={main} />
          <circle cx="21.4" cy="12.2" r="3.2" fill={highlight} />
          <path d="M19.2 17.8C22.8 17.8 26 20.4 26 24.5H20.2C20.2 21.8 19.9 19.7 19.2 17.8Z" fill={highlight} />
        </>
      );
    case 'feather':
      return (
        <>
          <path d="M25 6.8C20.5 6.8 12.5 10.2 8.8 19.6L7 26L13.6 23.8C22.8 20.2 25 11.4 25 6.8Z" fill={main} />
          <path d="M7 26L19.8 13.2" stroke={highlight} strokeWidth="2.1" strokeLinecap="round" fill="none" />
        </>
      );
    case 'hands-dua':
    default:
      return (
        <>
          <path d="M18.4 11.4C16 11.4 14 9.5 14 7.1C14 6 14.4 5 15.1 4.2C12.9 4.6 11.3 6.4 11.3 8.7C11.3 11.2 13.4 13.3 16 13.3C17.8 13.3 19.4 12.3 20.2 10.9C19.6 11.2 19 11.4 18.4 11.4Z" fill={highlight} />
          <path d="M6.5 18.8C6.5 23.4 10.2 26.8 15 26.8H17C21.8 26.8 25.5 23.4 25.5 18.8V15.5C25.5 14.2 24.5 13.2 23.2 13.2C21.9 13.2 20.9 14.2 20.9 15.5V19.6H11.1V15.5C11.1 14.2 10.1 13.2 8.8 13.2C7.5 13.2 6.5 14.2 6.5 15.5V18.8Z" fill={main} />
        </>
      );
  }
}

export const ChapterIcon: React.FC<ChapterIconProps> = React.memo(
  ({ title, className = 'w-7 h-7', uiStyleOverride }) => {
    const contextStyle = useUiStyle();
    const uiStyle = uiStyleOverride || contextStyle;
    const kind = resolveIconKind(title);

    if (uiStyle === 'ios-glass') {
      return (
        <svg
          viewBox="0 0 32 32"
          fill="none"
          className={className}
          style={{ filter: 'drop-shadow(0 2px 3px rgba(0, 0, 0, 0.34))' }}
          aria-hidden="true"
        >
          {renderFilledGlyph(kind, '#FFFFFF', 'var(--accent-gold)')}
        </svg>
      );
    }

    if (uiStyle === 'islamic-heritage') {
      return (
        <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
          {renderFilledGlyph(kind, 'var(--accent-gold)', 'var(--accent)')}
        </svg>
      );
    }

    return (
      <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
        {renderClassicGlyph(kind, 'var(--accent)', 'var(--accent-gold)')}
      </svg>
    );
  }
);
ChapterIcon.displayName = 'ChapterIcon';

/**
 * Style-aware container wrapping ChapterIcon so every card, list row, and header
 * automatically swaps between:
 * - classic: outlined rounded luminous tile
 * - ios-glass: glossy 3D squircle tile with specular rim & inner bevel
 * - islamic-heritage: 8-point Islamic geometric star medallion (Rub el Hizb)
 */
export const ChapterIconBadge: React.FC<{
  title: string;
  sizeClassName?: string;
  iconClassName?: string;
  uiStyleOverride?: UiStyleMode;
}> = React.memo(
  ({
    title,
    sizeClassName = 'w-10 h-10',
    iconClassName = 'w-5 h-5',
    uiStyleOverride,
  }) => {
    const contextStyle = useUiStyle();
    const uiStyle = uiStyleOverride || contextStyle;

    if (uiStyle === 'ios-glass') {
      return (
        <div
          className={`relative flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${sizeClassName}`}
          style={{
            borderRadius: '26%',
            background:
              'linear-gradient(180deg, color-mix(in srgb, var(--accent) 95%, #ffffff 30%) 0%, var(--accent) 56%, color-mix(in srgb, var(--accent) 76%, #000000 32%) 100%)',
            boxShadow:
              '0 8px 18px -6px rgba(var(--accent-rgb), 0.6), 0 2px 6px rgba(0, 0, 0, 0.28), inset 0 1.5px 1px rgba(255, 255, 255, 0.62), inset 0 -2px 3px rgba(0, 0, 0, 0.24)',
          }}
        >
          {/* Specular top glass sheen */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[12%] top-[7%] h-[36%] rounded-full"
            style={{
              background:
                'linear-gradient(180deg, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0.02) 100%)',
            }}
          />
          <ChapterIcon
            title={title}
            className={`relative z-10 ${iconClassName}`}
            uiStyleOverride="ios-glass"
          />
        </div>
      );
    }

    if (uiStyle === 'islamic-heritage') {
      return (
        <div
          className={`relative flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${sizeClassName}`}
        >
          {/* 8-Point Islamic Geometric Star (Rub el Hizb) Medallion */}
          <svg
            viewBox="0 0 48 48"
            className="w-full h-full absolute inset-0"
            aria-hidden="true"
          >
            <rect
              x="9"
              y="9"
              width="30"
              height="30"
              rx="1.5"
              fill="rgba(var(--accent-gold-rgb), 0.12)"
              stroke="var(--accent-gold)"
              strokeWidth="1.5"
              strokeOpacity="0.65"
            />
            <rect
              x="9"
              y="9"
              width="30"
              height="30"
              rx="1.5"
              transform="rotate(45 24 24)"
              fill="rgba(var(--accent-gold-rgb), 0.1)"
              stroke="var(--accent-gold)"
              strokeWidth="1.5"
              strokeOpacity="0.65"
            />
            <circle
              cx="24"
              cy="24"
              r="14.5"
              fill="var(--bg-canvas-2)"
              stroke="rgba(var(--accent-gold-rgb), 0.42)"
              strokeWidth="1"
            />
          </svg>
          <ChapterIcon
            title={title}
            className={`relative z-10 ${iconClassName}`}
            uiStyleOverride="islamic-heritage"
          />
        </div>
      );
    }

    return (
      <div
        className={`rounded-lg sm:rounded-2xl flex items-center justify-center border shrink-0 transition-transform duration-200 group-hover:scale-105 ${sizeClassName}`}
        style={{
          backgroundColor: 'rgba(var(--accent-rgb), 0.1)',
          borderColor: 'var(--border-luminous)',
        }}
      >
        <ChapterIcon
          title={title}
          className={iconClassName}
          uiStyleOverride="classic"
        />
      </div>
    );
  }
);
ChapterIconBadge.displayName = 'ChapterIconBadge';
