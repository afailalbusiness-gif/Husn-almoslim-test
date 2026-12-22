import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type LanguageCode, type FloatingTasbihShapeOption } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { useDraggableEdgeOrb } from '../utils/draggableOrb';
import { useDraggableVerticalPopup } from '../utils/draggablePopup';
import { useBackCloseHandler } from '../utils/backNavigation';

export interface FloatingTasbihState {
  enabled: boolean;
  count: number;
  target: number; // 0 = Open / Infinity
  presetId: string;
  shapeStyle?: FloatingTasbihShapeOption;
}

export interface FloatingTasbihShapeMeta {
  id: FloatingTasbihShapeOption;
  title: Record<LanguageCode, string>;
  category: 'classic' | 'modern' | 'arabesque';
}

export const FLOATING_TASBIH_SHAPES: FloatingTasbihShapeMeta[] = [
  {
    id: 'classic-ring',
    category: 'classic',
    title: {
      ar: 'الحلقة الكلاسيكية',
      en: 'Classic Ring',
      fr: 'Anneau Classique',
      es: 'Anillo Clásico',
      tr: 'Klasik Halka',
      ur: 'کلاسیکی رنگ',
      id: 'Cincin Klasik',
    },
  },
  {
    id: 'golden-rosary',
    category: 'classic',
    title: {
      ar: 'المسبحة الذهبية',
      en: 'Golden Rosary',
      fr: 'Chapelet Doré',
      es: 'Rosario Dorado',
      tr: 'Altın Tesbih',
      ur: 'سنہری تسبیح',
      id: 'Tasbih Emas',
    },
  },
  {
    id: 'modern-capsule',
    category: 'modern',
    title: {
      ar: 'الكبسولة العصرية',
      en: 'Modern Capsule',
      fr: 'Capsule Moderne',
      es: 'Cápsula Moderna',
      tr: 'Modern Kapsül',
      ur: 'جدید کیپسول',
      id: 'Kapsul Modern',
    },
  },
  {
    id: 'digital-tally',
    category: 'modern',
    title: {
      ar: 'العداد الذكي',
      en: 'Smart Tally',
      fr: 'Compteur Intelligent',
      es: 'Contador Inteligente',
      tr: 'Akıllı Sayaç',
      ur: 'اسمارٹ کاؤنٹر',
      id: 'Pencacah Pintar',
    },
  },
  {
    id: 'arabesque-octagram',
    category: 'arabesque',
    title: {
      ar: 'النجمة الثمانية',
      en: 'Arabesque Star',
      fr: 'Étoile Arabesque',
      es: 'Estrella Arabesca',
      tr: 'Selçuklu Yıldızı',
      ur: 'ہشت پہلو ستارہ',
      id: 'Bintang Delapan',
    },
  },
  {
    id: 'lotus-mihrab',
    category: 'arabesque',
    title: {
      ar: 'المحراب المضيء',
      en: 'Luminous Mihrab',
      fr: 'Mihrab Lumineux',
      es: 'Mihrab Luminoso',
      tr: 'Nurlu Mihrap',
      ur: 'نورانی محراب',
      id: 'Mihrab Bercahaya',
    },
  },
];

interface FloatingDhikrPreset {
  id: string;
  arabic: string;
  shortLabel: Record<LanguageCode, string>;
  meaning: Record<Exclude<LanguageCode, 'ar'>, string>;
}

export const FLOATING_DHIKR_PRESETS: FloatingDhikrPreset[] = [
  {
    id: 'free',
    arabic: '',
    shortLabel: {
      ar: 'تسبيح حر مفتوح',
      en: 'Free Open Tasbih',
      fr: 'Tasbih Libre',
      es: 'Tasbih Libre',
      tr: 'Serbest Zikir',
      ur: 'آزاد تسبیح',
      id: 'Tasbih Bebas',
    },
    meaning: {
      en: 'Recite any remembrance freely and tap to count.',
      fr: 'Récitez librement toute évocation et appuyez pour compter.',
      es: 'Recita cualquier recuerdo libremente y pulsa para contar.',
      tr: 'Dilediğiniz zikri okuyun ve saymak için dokunun.',
      ur: 'اپنی پسند کا کوئی بھی ذکر پڑھیں اور گنتی کے لیے دبائیں۔',
      id: 'Baca dzikir apa saja secara bebas dan ketuk untuk menghitung.',
    },
  },
  {
    id: 'subhanallah',
    arabic: 'سُبْحَانَ اللَّهِ',
    shortLabel: {
      ar: 'سُبْحَانَ اللَّهِ',
      en: 'SubhanAllah',
      fr: 'SubhanAllah',
      es: 'SubhanAllah',
      tr: 'Sübhanallah',
      ur: 'سبحان اللہ',
      id: 'Subhanallah',
    },
    meaning: {
      en: 'Glory be to Allah.',
      fr: 'Gloire à Allah.',
      es: 'Gloria a Allah.',
      tr: 'Allah tüm noksanlıklardan münezzehtir.',
      ur: 'اللہ پاک ہے۔',
      id: 'Mahasuci Allah.',
    },
  },
  {
    id: 'alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    shortLabel: {
      ar: 'الْحَمْدُ لِلَّهِ',
      en: 'Alhamdulillah',
      fr: 'Al-Hamdoulillah',
      es: 'Alhamdulillah',
      tr: 'Elhamdülillah',
      ur: 'الحمد للہ',
      id: 'Alhamdulillah',
    },
    meaning: {
      en: 'All praise is due to Allah.',
      fr: 'Louange à Allah.',
      es: 'Alabado sea Allah.',
      tr: 'Hamd Allah’a mahsustur.',
      ur: 'تمام تعریفیں اللہ کے لیے ہیں۔',
      id: 'Segala puji bagi Allah.',
    },
  },
  {
    id: 'allahuakbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    shortLabel: {
      ar: 'اللَّهُ أَكْبَرُ',
      en: 'Allahu Akbar',
      fr: 'Allahou Akbar',
      es: 'Allahu Akbar',
      tr: 'Allahu Ekber',
      ur: 'اللہ اکبر',
      id: 'Allahu Akbar',
    },
    meaning: {
      en: 'Allah is the Greatest.',
      fr: 'Allah est le Plus Grand.',
      es: 'Allah es el Más Grande.',
      tr: 'Allah en büyüktür.',
      ur: 'اللہ سب سے بڑا ہے۔',
      id: 'Allah Mahabesar.',
    },
  },
  {
    id: 'tahlil',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ',
    shortLabel: {
      ar: 'لَا إِلَهَ إِلَّا اللَّهُ',
      en: 'La ilaha illallah',
      fr: 'La ilaha illa Allah',
      es: 'La ilaha illa Allah',
      tr: 'Lâ ilâhe illallah',
      ur: 'لا الہ الا اللہ',
      id: 'La ilaha illallah',
    },
    meaning: {
      en: 'There is no deity worthy of worship except Allah.',
      fr: 'Il n’y a de divinité digne d’adoration qu’Allah.',
      es: 'No hay más divinidad que Allah.',
      tr: 'Allah’tan başka ilah yoktur.',
      ur: 'اللہ کے سوا کوئی معبود نہیں۔',
      id: 'Tiada tuhan selain Allah.',
    },
  },
  {
    id: 'istighfar',
    arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ',
    shortLabel: {
      ar: 'الاستغفار',
      en: 'Astaghfirullah',
      fr: 'Astaghfiroullah',
      es: 'Astaghfirullah',
      tr: 'Estağfirullah',
      ur: 'استغفار',
      id: 'Istighfar',
    },
    meaning: {
      en: 'I seek the forgiveness of Allah, the Almighty, and repent to Him.',
      fr: 'Je demande pardon à Allah le Tout-Puissant et je me repens à Lui.',
      es: 'Pido perdón a Allah el Grandioso y me arrepiento ante Él.',
      tr: 'Yüce Allah’tan bağışlanma diler ve O’na tövbe ederim.',
      ur: 'میں عظمت والے اللہ سے مغفرت مانگتا ہوں اور توبہ کرتا ہوں۔',
      id: 'Aku memohon ampun kepada Allah Yang Maha Agung dan bertobat kepada-Nya.',
    },
  },
  {
    id: 'salawat',
    arabic: 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ',
    shortLabel: {
      ar: 'الصلاة على النبي ﷺ',
      en: 'Salawat',
      fr: 'Salawat',
      es: 'Salawat',
      tr: 'Salavat',
      ur: 'درود شریف',
      id: 'Shalawat',
    },
    meaning: {
      en: 'O Allah, send blessings and peace upon our Prophet Muhammad.',
      fr: 'Ô Allah, accorde Ta grâce et Ta paix à notre Prophète Mouhammad.',
      es: 'Oh Allah, bendice y concede paz a nuestro Profeta Muhammad.',
      tr: 'Allah’ım, Peygamberimiz Muhammed’e salat ve selam eyle.',
      ur: 'اے اللہ! ہمارے نبی محمد ﷺ پر درود و سلام نازل فرما۔',
      id: 'Ya Allah, limpahkan shalawat dan salam kepada Nabi kami Muhammad.',
    },
  },
  {
    id: 'hawqala',
    arabic: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    shortLabel: {
      ar: 'الحوقلة',
      en: 'Hawqala',
      fr: 'Hawqala',
      es: 'Hawqala',
      tr: 'Havkale',
      ur: 'حوقلہ',
      id: 'Hauqalah',
    },
    meaning: {
      en: 'There is no might nor power except with Allah.',
      fr: 'Il n’y a de force ni de puissance qu’en Allah.',
      es: 'No hay poder ni fuerza sino con Allah.',
      tr: 'Güç ve kuvvet yalnızca Allah’tandır.',
      ur: 'اللہ کے سوا کوئی طاقت اور قوت نہیں۔',
      id: 'Tiada daya dan upaya melainkan dengan Allah.',
    },
  },
];

interface FloatingTasbihOrbProps {
  t: Translations;
  language: LanguageCode;
  state: FloatingTasbihState;
  onIncrement: () => void;
  onReset: () => void;
  onChangeTarget: (target: number) => void;
  onChangePreset: (presetId: string) => void;
  onChangeShape?: (shape: FloatingTasbihShapeOption) => void;
  onHide: () => void;
}

const TARGET_PRESETS = [0, 5, 10, 15, 20, 30, 33, 50, 100, 1000] as const;

const ROSARY_BEAD_COUNT = 12;

export const FloatingTasbihShapeContour: React.FC<{
  shapeId: FloatingTasbihShapeOption;
  strokeColor?: string;
  strokeWidth?: number;
}> = ({ shapeId, strokeColor = 'currentColor', strokeWidth = 1.8 }) => {
  switch (shapeId) {
    case 'classic-ring':
      return (
        <svg viewBox="0 0 68 68" className="w-full h-full overflow-visible pointer-events-none" fill="none">
          <circle cx="34" cy="34" r="32" stroke={strokeColor} strokeWidth={strokeWidth} />
        </svg>
      );
    case 'golden-rosary':
      return (
        <svg viewBox="0 0 68 68" className="w-full h-full overflow-visible pointer-events-none" fill="none">
          <circle cx="34" cy="34" r="32" stroke={strokeColor} strokeWidth={strokeWidth} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <circle
                key={deg}
                cx={34 + Math.cos(rad) * 32}
                cy={34 + Math.sin(rad) * 32}
                r="2.2"
                fill={strokeColor}
              />
            );
          })}
        </svg>
      );
    case 'modern-capsule':
      return (
        <svg viewBox="0 0 68 68" className="w-full h-full overflow-visible pointer-events-none" fill="none">
          <rect x="2" y="2" width="64" height="64" rx="26" stroke={strokeColor} strokeWidth={strokeWidth} />
        </svg>
      );
    case 'digital-tally':
      return (
        <svg viewBox="0 0 68 68" className="w-full h-full overflow-visible pointer-events-none" fill="none">
          <rect x="3" y="3" width="62" height="62" rx="18" stroke={strokeColor} strokeWidth={strokeWidth} />
        </svg>
      );
    case 'arabesque-octagram':
      return (
        <svg viewBox="0 0 68 68" className="w-full h-full overflow-visible pointer-events-none" fill="none">
          <rect x="10" y="10" width="48" height="48" rx="7" stroke={strokeColor} strokeWidth={strokeWidth} />
          <rect
            x="10"
            y="10"
            width="48"
            height="48"
            rx="7"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            transform="rotate(45 34 34)"
          />
        </svg>
      );
    case 'lotus-mihrab':
      return (
        <svg viewBox="0 0 68 68" className="w-full h-full overflow-visible pointer-events-none" fill="none">
          <path
            d="M 16,58 C 16,59.5 17.5,61 19.5,61 H 48.5 C 50.5,61 52,59.5 52,58 V 34 C 52,24 45,16 34,7 C 23,16 16,24 16,34 Z"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 68 68" className="w-full h-full overflow-visible pointer-events-none" fill="none">
          <circle cx="34" cy="34" r="32" stroke={strokeColor} strokeWidth={strokeWidth} />
        </svg>
      );
  }
};

export const FloatingTasbihShapePreview: React.FC<{
  shapeId: FloatingTasbihShapeOption;
  count?: number;
  className?: string;
}> = ({ shapeId, className = 'w-7 h-7' }) => {
  switch (shapeId) {
    case 'classic-ring':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <circle cx="18" cy="18" r="14.5" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.35" />
          <circle
            cx="18"
            cy="18"
            r="14.5"
            stroke="var(--accent)"
            strokeWidth="2.2"
            strokeDasharray="91.1"
            strokeDashoffset="25"
            strokeLinecap="round"
            transform="rotate(-90 18 18)"
          />
          <circle cx="18" cy="18" r="9.5" stroke="currentColor" strokeWidth="1" strokeDasharray="2 3" strokeOpacity="0.4" />
        </svg>
      );
    case 'golden-rosary':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <circle cx="18" cy="18" r="13.5" stroke="var(--accent-gold)" strokeWidth="1.5" strokeOpacity="0.4" />
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const rad = ((i * 45 - 90) * Math.PI) / 180;
            const bx = 18 + Math.cos(rad) * 13.5;
            const by = 18 + Math.sin(rad) * 13.5;
            return (
              <circle
                key={i}
                cx={bx}
                cy={by}
                r={i === 0 ? 2.4 : 1.7}
                fill={i < 5 ? 'var(--accent-gold)' : 'currentColor'}
                fillOpacity={i < 5 ? 1 : 0.3}
              />
            );
          })}
        </svg>
      );
    case 'modern-capsule':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="3" y="3" width="30" height="30" rx="12" stroke="var(--accent)" strokeWidth="1.8" />
          <line x1="8" y1="28" x2="28" y2="28" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.25" />
          <line x1="8" y1="28" x2="22" y2="28" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="18" cy="8" r="1.5" fill="var(--accent-gold)" />
        </svg>
      );
    case 'digital-tally':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="4" y="4" width="28" height="28" rx="8" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.5" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            const x1 = 18 + Math.cos(rad) * 10;
            const y1 = 18 + Math.sin(rad) * 10;
            const x2 = 18 + Math.cos(rad) * 12.5;
            const y2 = 18 + Math.sin(rad) * 12.5;
            return (
              <line
                key={deg}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={deg < 200 ? 'var(--accent)' : 'currentColor'}
                strokeOpacity={deg < 200 ? 1 : 0.35}
                strokeWidth="1.4"
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      );
    case 'arabesque-octagram':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <rect x="6" y="6" width="24" height="24" rx="4" stroke="var(--accent-gold)" strokeWidth="1.4" strokeOpacity="0.75" />
          <rect
            x="6"
            y="6"
            width="24"
            height="24"
            rx="4"
            stroke="var(--accent-gold)"
            strokeWidth="1.4"
            transform="rotate(45 18 18)"
          />
          <circle cx="18" cy="18" r="7" stroke="var(--accent)" strokeWidth="1.2" />
        </svg>
      );
    case 'lotus-mihrab':
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <path
            d="M 9,30 C 9,31 10,31.5 11,31.5 H 25 C 26,31.5 27,31 27,30 V 17 C 27,12 23,8 18,4 C 13,8 9,12 9,17 Z"
            stroke="var(--accent-gold)"
            strokeWidth="1.5"
          />
          <path
            d="M 12,28 V 18 C 12,14.5 15,11.5 18,8.5 C 21,11.5 24,14.5 24,18 V 28 Z"
            fill="var(--accent)"
            fillOpacity="0.22"
            stroke="var(--accent)"
            strokeWidth="1"
          />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
          <circle cx="18" cy="18" r="14" stroke="currentColor" strokeWidth="1.6" />
        </svg>
      );
  }
};

const TasbihRosaryCrestSvg: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <circle cx="12" cy="13" r="7" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.45" />
    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
      const deg = i * 45 - 90;
      const rad = (deg * Math.PI) / 180;
      const bx = 12 + Math.cos(rad) * 7;
      const by = 13 + Math.sin(rad) * 7;
      return (
        <circle
          key={i}
          cx={bx}
          cy={by}
          r={i === 0 ? 1.8 : 1.35}
          fill={i === 0 ? 'var(--accent)' : 'currentColor'}
        />
      );
    })}
    <path d="M12 4.2V2.2M10.8 2.4h2.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

export const FloatingTasbihOrb: React.FC<FloatingTasbihOrbProps> = ({
  t,
  language,
  state,
  onIncrement,
  onReset,
  onChangeTarget,
  onChangePreset,
  onChangeShape,
  onHide,
}) => {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [tapRipples, setTapRipples] = useState<number[]>([]);
  const [burstKey, setBurstKey] = useState(0);
  const [customTargetInput, setCustomTargetInput] = useState('');
  const [isShapeDrawerOpen, setIsShapeDrawerOpen] = useState(false);
  const isRtl = isRtlLanguage(language);
  useBackCloseHandler(isPanelOpen, () => setIsPanelOpen(false));

  const resolvedShape: FloatingTasbihShapeOption = state.shapeStyle || 'golden-rosary';
  const activeShapeMeta =
    FLOATING_TASBIH_SHAPES.find((s) => s.id === resolvedShape) ?? FLOATING_TASBIH_SHAPES[1];

  const orb = useDraggableEdgeOrb({
    storageKey: 'hisn_floating_tasbih_pos_v1',
    defaultEdge: isRtl ? 'right' : 'left',
    defaultBottomOffset: 178,
    width: 64,
    height: 64,
  });

  const panelPos = useDraggableVerticalPopup({
    presetPosition: 'center',
    storageKey: 'hisn_tasbih_panel_y_v1',
    topSafePx: 64,
    bottomSafePx: 74,
  });

  if (!state.enabled || typeof document === 'undefined') return null;

  const activePreset =
    FLOATING_DHIKR_PRESETS.find((p) => p.id === state.presetId) ?? FLOATING_DHIKR_PRESETS[0];

  const hasTarget = state.target > 0;
  const reachedTarget = hasTarget && state.count > 0 && state.count % state.target === 0;
  const progressPct = hasTarget
    ? state.count === 0
      ? 0
      : state.count % state.target === 0
        ? 100
        : Math.round(((state.count % state.target) / state.target) * 100)
    : 100;

  const radius = 25;
  const circ = 2 * Math.PI * radius;
  const dashOffset = circ - (progressPct / 100) * circ;
  const litBeadCount = !hasTarget
    ? ROSARY_BEAD_COUNT
    : state.count === 0
      ? 0
      : reachedTarget
        ? ROSARY_BEAD_COUNT
        : Math.max(1, Math.round(((state.count % state.target) / state.target) * ROSARY_BEAD_COUNT));

  const triggerGoldenRipple = () => {
    const id = Date.now() + Math.random();
    setBurstKey((k) => k + 1);
    setTapRipples((prev) => [...prev.slice(-2), id]);
    window.setTimeout(() => {
      setTapRipples((prev) => prev.filter((item) => item !== id));
    }, 950);
  };

  const handleTap = () => {
    if (orb.shouldBlockClick()) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      const willReach = hasTarget && (state.count + 1) % state.target === 0;
      navigator.vibrate(willReach ? [22, 35, 24] : 14);
    }
    triggerGoldenRipple();
    onIncrement();
  };

  const applyCustomTarget = (val: string) => {
    setCustomTargetInput(val);
    const parsed = parseInt(val, 10);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1000000) {
      onChangeTarget(parsed);
    }
  };

  const getOrbShellProps = () => {
    switch (resolvedShape) {
      case 'classic-ring':
        return {
          shapeClass: 'rounded-full border',
          borderColor: reachedTarget ? 'var(--accent-gold)' : 'rgba(var(--accent-rgb), 0.55)',
          background:
            'radial-gradient(circle at 50% 50%, rgba(var(--accent-rgb), 0.22), var(--bg-orb-glass) 75%)',
          boxShadow: orb.isDragging
            ? '0 14px 32px -6px rgba(var(--accent-rgb), 0.55)'
            : '0 8px 24px -6px rgba(0, 0, 0, 0.35), 0 0 18px -4px rgba(var(--accent-rgb), 0.4)',
        };
      case 'golden-rosary':
        return {
          shapeClass: 'rounded-full border',
          borderColor: 'rgba(var(--accent-gold-rgb), 0.55)',
          background:
            'radial-gradient(circle at 30% 24%, rgba(var(--accent-gold-rgb), 0.28), var(--bg-orb-glass) 72%)',
          boxShadow: orb.isDragging
            ? '0 14px 32px -6px rgba(var(--accent-gold-rgb), 0.55)'
            : '0 8px 24px -6px rgba(0, 0, 0, 0.35), 0 0 20px -4px rgba(var(--accent-gold-rgb), 0.42)',
        };
      case 'modern-capsule':
        return {
          shapeClass: 'rounded-[24px] border',
          borderColor: reachedTarget ? 'var(--accent-gold)' : 'rgba(var(--accent-rgb), 0.55)',
          background:
            'radial-gradient(circle at 50% 20%, rgba(var(--accent-rgb), 0.24), var(--bg-orb-glass) 80%)',
          boxShadow: orb.isDragging
            ? '0 14px 32px -6px rgba(var(--accent-rgb), 0.55)'
            : '0 8px 24px -6px rgba(0, 0, 0, 0.35), 0 0 20px -4px rgba(var(--accent-rgb), 0.42)',
        };
      case 'digital-tally':
        return {
          shapeClass: 'rounded-[18px] border',
          borderColor: reachedTarget ? 'var(--accent-gold)' : 'rgba(var(--accent-rgb), 0.52)',
          background:
            'linear-gradient(145deg, rgba(var(--accent-rgb), 0.2), var(--bg-orb-glass) 68%)',
          boxShadow: orb.isDragging
            ? '0 14px 32px -6px rgba(var(--accent-rgb), 0.55)'
            : '0 8px 24px -6px rgba(0, 0, 0, 0.4), 0 0 18px -4px rgba(var(--accent-rgb), 0.38)',
        };
      case 'arabesque-octagram':
        return {
          shapeClass: 'rounded-2xl',
          borderColor: 'transparent',
          background: 'transparent',
          boxShadow: orb.isDragging
            ? '0 14px 32px -6px rgba(var(--accent-gold-rgb), 0.55)'
            : '0 8px 24px -6px rgba(0, 0, 0, 0.35), 0 0 20px -4px rgba(var(--accent-gold-rgb), 0.42)',
        };
      case 'lotus-mihrab':
        return {
          shapeClass: 'rounded-t-[34px] rounded-b-xl',
          borderColor: 'transparent',
          background: 'transparent',
          boxShadow: orb.isDragging
            ? '0 14px 32px -6px rgba(var(--accent-gold-rgb), 0.55)'
            : '0 8px 24px -6px rgba(0, 0, 0, 0.35), 0 0 20px -4px rgba(var(--accent-gold-rgb), 0.42)',
        };
    }
  };

  const orbShell = getOrbShellProps();

  return createPortal(
    <AnimatePresence mode="wait">
      {!isPanelOpen ? (
        <div
          key="floating-tasbih-orb"
          className="fixed left-0 top-0 z-40 pointer-events-none"
          style={{
            transform: `translate3d(${orb.pos.x}px, ${orb.pos.y}px, 0)`,
            transition: orb.isDragging
              ? 'none'
              : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.78 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.78 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto relative overflow-visible"
          >
            {/* Outer Expanding Shaped Contour Ripples on Tap */}
            {tapRipples.map((rId) => (
              <div
                key={rId}
                className="absolute inset-0 pointer-events-none overflow-visible flex items-center justify-center"
              >
                <div className="tasbih-shape-ripple-1 absolute inset-0 flex items-center justify-center pointer-events-none">
                  <FloatingTasbihShapeContour
                    shapeId={resolvedShape}
                    strokeColor={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                    strokeWidth={2}
                  />
                </div>
                <div className="tasbih-shape-ripple-2 absolute inset-0 flex items-center justify-center pointer-events-none">
                  <FloatingTasbihShapeContour
                    shapeId={resolvedShape}
                    strokeColor="var(--accent-gold)"
                    strokeWidth={1.5}
                  />
                </div>
              </div>
            ))}

            {/* Overlapping Circular Settings Button anchored on the inward edge */}
            <button
              type="button"
              data-no-drag="true"
              onClick={(e) => {
                e.stopPropagation();
                setIsPanelOpen(true);
              }}
              className="absolute z-20 w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer shadow-md transition-transform hover:scale-110 active:scale-95"
              style={{
                ...(orb.edge === 'left' ? { right: '-14px' } : { left: '-14px' }),
                top: '6px',
                borderColor: 'rgba(var(--accent-gold-rgb), 0.65)',
                color: 'var(--accent-gold)',
                backgroundColor: 'var(--bg-orb-glass)',
                backdropFilter: 'blur(12px)',
                WebkitBackdropFilter: 'blur(12px)',
              }}
              aria-label={t.floatingTasbihExpandPanel}
              title={t.floatingTasbihExpandPanel}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            {/* Primary Morphing Floating Tasbih Medallion */}
            <button
              type="button"
              onPointerDown={orb.handlePointerDown}
              onClick={handleTap}
              className={`relative w-[68px] h-[68px] ${orbShell.shapeClass} flex items-center justify-center select-none touch-none overflow-visible ${
                orb.isDragging
                  ? 'scale-105 cursor-grabbing'
                  : 'cursor-grab transition-transform active:scale-95 hover:scale-105 popup-breathing-bob'
              } shadow-xl`}
              style={{
                borderColor: orbShell.borderColor,
                background: orbShell.background,
                backdropFilter: 'blur(10px)',
                WebkitBackdropFilter: 'blur(10px)',
                boxShadow: orbShell.boxShadow,
              }}
              aria-label={`${t.floatingTasbihTitle} (${activeShapeMeta.title[language] ?? activeShapeMeta.title.ar}): ${state.count}`}
            >
              <svg viewBox="0 0 68 68" className="w-full h-full pointer-events-none overflow-visible">
                {/* 1. Classic Ring */}
                {resolvedShape === 'classic-ring' && (
                  <>
                    <circle
                      cx="34"
                      cy="34"
                      r={radius}
                      fill="none"
                      stroke="rgba(var(--accent-rgb), 0.22)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="34"
                      cy="34"
                      r={radius}
                      fill="none"
                      stroke={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={dashOffset}
                      transform="rotate(-90 34 34)"
                      style={{ transition: 'stroke-dashoffset 200ms ease-out' }}
                    />
                    <circle
                      cx="34"
                      cy="34"
                      r="19"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1"
                      strokeDasharray="3 4"
                      strokeOpacity="0.32"
                    />
                    {[0, 90, 180, 270].map((deg) => {
                      const rad = ((deg - 90) * Math.PI) / 180;
                      return (
                        <circle
                          key={deg}
                          cx={34 + Math.cos(rad) * 19}
                          cy={34 + Math.sin(rad) * 19}
                          r="1.6"
                          fill={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                        />
                      );
                    })}
                  </>
                )}

                {/* 2. Golden Rosary */}
                {resolvedShape === 'golden-rosary' && (
                  <>
                    <circle
                      cx="34"
                      cy="34"
                      r={radius}
                      fill="none"
                      stroke="rgba(var(--accent-gold-rgb), 0.24)"
                      strokeWidth="2.5"
                    />
                    <circle
                      cx="34"
                      cy="34"
                      r={radius}
                      fill="none"
                      stroke={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeDasharray={circ}
                      strokeDashoffset={dashOffset}
                      transform="rotate(-90 34 34)"
                      style={{ transition: 'stroke-dashoffset 200ms ease-out' }}
                    />
                    {Array.from({ length: ROSARY_BEAD_COUNT }).map((_, i) => {
                      const angle = ((i * 360) / ROSARY_BEAD_COUNT - 90) * (Math.PI / 180);
                      const bx = 34 + Math.cos(angle) * 30.2;
                      const by = 34 + Math.sin(angle) * 30.2;
                      const isTopShahid = i === 0;
                      const isLit = i < litBeadCount;
                      const beadR = isTopShahid ? 3.4 : 2.55;
                      return (
                        <g key={i}>
                          <circle
                            cx={bx}
                            cy={by}
                            r={beadR}
                            fill={isLit ? 'var(--accent-gold)' : 'var(--bg-surface-strong)'}
                            stroke="var(--accent-gold)"
                            strokeOpacity={isLit ? 1 : 0.48}
                            strokeWidth={isTopShahid ? 1.3 : 1.0}
                          />
                          {isLit && (
                            <circle
                              cx={bx - beadR * 0.28}
                              cy={by - beadR * 0.28}
                              r={beadR * 0.32}
                              fill="#FFFBEB"
                              fillOpacity="0.82"
                            />
                          )}
                        </g>
                      );
                    })}
                  </>
                )}

                {/* 3. Modern Capsule */}
                {resolvedShape === 'modern-capsule' && (
                  <>
                    <rect
                      x="22"
                      y="5.5"
                      width="24"
                      height="2.5"
                      rx="1.25"
                      fill="#FFFFFF"
                      fillOpacity="0.32"
                    />
                    <circle
                      cx="34"
                      cy="12"
                      r="2.2"
                      fill={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                      stroke={reachedTarget ? '#FFFBEB' : 'currentColor'}
                      strokeWidth="0.8"
                    />
                    <rect
                      x="15"
                      y="53"
                      width="38"
                      height="3.8"
                      rx="1.9"
                      fill="rgba(var(--accent-rgb), 0.22)"
                    />
                    <rect
                      x="15"
                      y="53"
                      width={Math.max(3.8, (progressPct / 100) * 38)}
                      height="3.8"
                      rx="1.9"
                      fill={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                      style={{ transition: 'width 200ms ease-out' }}
                    />
                  </>
                )}

                {/* 4. Smart Digital Tally */}
                {resolvedShape === 'digital-tally' && (
                  <>
                    {Array.from({ length: 16 }).map((_, i) => {
                      const deg = i * 22.5 - 90;
                      const rad = (deg * Math.PI) / 180;
                      const x1 = 34 + Math.cos(rad) * 25.5;
                      const y1 = 34 + Math.sin(rad) * 25.5;
                      const x2 = 34 + Math.cos(rad) * 29;
                      const y2 = 34 + Math.sin(rad) * 29;
                      const isLit = !hasTarget || reachedTarget || i / 16 <= progressPct / 100;
                      return (
                        <line
                          key={i}
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={
                            isLit
                              ? reachedTarget
                                ? 'var(--accent-gold)'
                                : 'var(--accent)'
                              : 'currentColor'
                          }
                          strokeOpacity={isLit ? 1 : 0.22}
                          strokeWidth={i % 4 === 0 ? 1.8 : 1.2}
                          strokeLinecap="round"
                        />
                      );
                    })}
                    <rect
                      x="13"
                      y="15"
                      width="42"
                      height="38"
                      rx="10"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="0.8"
                      strokeOpacity="0.25"
                      strokeDasharray="3 3"
                    />
                  </>
                )}

                {/* 5. Arabesque Star (Rub el Hizb) */}
                {resolvedShape === 'arabesque-octagram' && (
                  <>
                    <rect
                      x="10"
                      y="10"
                      width="48"
                      height="48"
                      rx="8"
                      fill="var(--bg-orb-glass)"
                      stroke="rgba(var(--accent-gold-rgb), 0.72)"
                      strokeWidth="1.8"
                    />
                    <rect
                      x="10"
                      y="10"
                      width="48"
                      height="48"
                      rx="8"
                      fill="var(--bg-orb-glass)"
                      stroke="rgba(var(--accent-gold-rgb), 0.72)"
                      strokeWidth="1.8"
                      transform="rotate(45 34 34)"
                    />
                    <circle
                      cx="34"
                      cy="34"
                      r="18"
                      fill="none"
                      stroke="rgba(var(--accent-gold-rgb), 0.25)"
                      strokeWidth="2"
                    />
                    <circle
                      cx="34"
                      cy="34"
                      r="18"
                      fill="none"
                      stroke={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                      strokeWidth="2.5"
                      strokeDasharray={2 * Math.PI * 18}
                      strokeDashoffset={2 * Math.PI * 18 * (1 - progressPct / 100)}
                      strokeLinecap="round"
                      transform="rotate(-90 34 34)"
                      style={{ transition: 'stroke-dashoffset 200ms ease-out' }}
                    />
                    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
                      const rad = (deg * Math.PI) / 180;
                      return (
                        <circle
                          key={deg}
                          cx={34 + Math.cos(rad) * 23.5}
                          cy={34 + Math.sin(rad) * 23.5}
                          r="1.2"
                          fill="var(--accent-gold)"
                        />
                      );
                    })}
                  </>
                )}

                {/* 6. Luminous Mihrab */}
                {resolvedShape === 'lotus-mihrab' && (
                  <>
                    <defs>
                      <clipPath id="tasbih-mihrab-clip">
                        <path d="M 16,58 C 16,59.5 17.5,61 19.5,61 H 48.5 C 50.5,61 52,59.5 52,58 V 34 C 52,24 45,16 34,7 C 23,16 16,24 16,34 Z" />
                      </clipPath>
                    </defs>
                    <path
                      d="M 16,58 C 16,59.5 17.5,61 19.5,61 H 48.5 C 50.5,61 52,59.5 52,58 V 34 C 52,24 45,16 34,7 C 23,16 16,24 16,34 Z"
                      fill="var(--bg-orb-glass)"
                      stroke="rgba(var(--accent-gold-rgb), 0.75)"
                      strokeWidth="1.8"
                    />
                    <g clipPath="url(#tasbih-mihrab-clip)">
                      <rect
                        x="0"
                        y={61 - (progressPct / 100) * 54}
                        width="68"
                        height="68"
                        fill={
                          reachedTarget
                            ? 'rgba(var(--accent-gold-rgb), 0.32)'
                            : 'rgba(var(--accent-rgb), 0.26)'
                        }
                        style={{ transition: 'y 220ms ease-out' }}
                      />
                      <line
                        x1="16"
                        y1={61 - (progressPct / 100) * 54}
                        x2="52"
                        y2={61 - (progressPct / 100) * 54}
                        stroke={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                        strokeWidth="1.5"
                        strokeOpacity="0.85"
                      />
                    </g>
                    <path
                      d="M 21,57 V 34 C 21,26.5 27,20.5 34,14 C 41,20.5 47,26.5 47,34 V 57"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="0.8"
                      strokeOpacity="0.25"
                      strokeDasharray="2.5 3"
                    />
                    <circle cx="34" cy="11.5" r="1.5" fill="var(--accent-gold)" />
                  </>
                )}
              </svg>

              <span className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-1">
                <span
                  className="text-base font-extrabold tabular-nums leading-none drop-shadow-sm"
                  style={{ color: reachedTarget ? 'var(--accent-gold)' : 'var(--text-primary)' }}
                  dir="ltr"
                >
                  {state.count}
                </span>
                <span
                  className="text-[10px] font-bold tabular-nums mt-0.5 leading-none"
                  style={{ color: 'var(--accent-gold)' }}
                  dir="ltr"
                >
                  {hasTarget ? `/ ${state.target}` : '∞'}
                </span>
              </span>
            </button>
          </motion.div>
        </div>
      ) : (
        <div
          key="floating-tasbih-panel"
          ref={panelPos.containerRef}
          className={`fixed z-40 pointer-events-none ${
            orb.edge === 'left' ? 'left-3 sm:left-6' : 'right-3 sm:right-6'
          }`}
          style={{
            top: `${panelPos.topPx}px`,
            transition: panelPos.isDragging
              ? 'none'
              : 'top 280ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-label={t.floatingTasbihTitle}
            title={t.popupDragHint}
            onPointerDown={panelPos.handleDragPointerDown}
            className={`pointer-events-auto touch-pan-y box-border w-[min(330px,92vw)] max-w-[92vw] glass-panel rounded-3xl p-4 pt-2 border shadow-2xl max-h-[76dvh] overflow-y-auto overscroll-contain space-y-3 select-none touch-none ${
              panelPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'rgba(var(--accent-gold-rgb), 0.52)',
              boxShadow:
                '0 22px 52px -12px rgba(0, 0, 0, 0.48), 0 0 28px -6px rgba(var(--accent-gold-rgb), 0.32)',
            }}
          >
            {/* Vertical Drag Handle Bar */}
            <div
              onPointerDown={panelPos.handleDragPointerDown}
              title={t.popupDragHint}
              className={`flex items-center justify-between gap-2 -mx-1 px-1 pb-1 select-none touch-none ${
                panelPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
              }`}
            >
              <button
                type="button"
                data-no-popup-drag="true"
                disabled={!panelPos.canMoveUp}
                onClick={(e) => {
                  e.stopPropagation();
                  panelPos.nudgeByPresetStep('up');
                }}
                className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-25 hover-surface transition-opacity shrink-0"
                style={{ color: 'var(--text-muted)' }}
                aria-label={t.popupMoveUp}
                title={t.popupMoveUp}
              >
                <ChevronUp className="w-3.5 h-3.5" />
              </button>
              <div className="flex-1 flex items-center justify-center py-1" aria-hidden="true">
                <span
                  className={`h-1 rounded-full transition-all ${
                    panelPos.isDragging ? 'w-14 opacity-95' : 'w-10 opacity-45'
                  }`}
                  style={{
                    backgroundColor: panelPos.isDragging ? 'var(--accent-gold)' : 'var(--text-muted)',
                  }}
                />
              </div>
              <button
                type="button"
                data-no-popup-drag="true"
                disabled={!panelPos.canMoveDown}
                onClick={(e) => {
                  e.stopPropagation();
                  panelPos.nudgeByPresetStep('down');
                }}
                className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-25 hover-surface transition-opacity shrink-0"
                style={{ color: 'var(--text-muted)' }}
                aria-label={t.popupMoveDown}
                title={t.popupMoveDown}
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Golden Rosary Header */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-9 h-9 rounded-full flex items-center justify-center border shrink-0"
                  style={{
                    backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                    borderColor: 'rgba(var(--accent-gold-rgb), 0.5)',
                    color: 'var(--accent-gold)',
                  }}
                >
                  <TasbihRosaryCrestSvg className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold whitespace-normal break-words leading-snug" style={{ color: 'var(--text-primary)' }}>
                    {t.floatingTasbihTitle}
                  </div>
                  <div className="text-[11px] font-bold tabular-nums" style={{ color: 'var(--accent-gold)' }} dir="ltr">
                    {state.count} {hasTarget ? `/ ${state.target}` : '· ∞'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsPanelOpen(false)}
                  className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-colors"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                  aria-label={t.orbMinimizeLabel}
                  title={t.orbMinimizeLabel}
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsPanelOpen(false);
                    onHide();
                  }}
                  className="w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer transition-colors"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                  aria-label={t.floatingTasbihHideBtn}
                  title={t.floatingTasbihHideBtn}
                >
                  <EyeOff className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Active Dhikr Text Box */}
            <div
              className="rounded-2xl p-3 border text-center space-y-1"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {activePreset.arabic ? (
                <>
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-amiri text-lg font-bold leading-relaxed"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {activePreset.arabic}
                  </p>
                  {language !== 'ar' && (
                    <p
                      dir={isRtl ? 'rtl' : 'ltr'}
                      className="text-xs leading-snug"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {activePreset.meaning[language]}
                    </p>
                  )}
                </>
              ) : (
                <p
                  dir={isRtl ? 'rtl' : 'ltr'}
                  className="text-xs leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {language === 'ar'
                    ? t.floatingTasbihFreeMode
                    : activePreset.meaning[language]}
                </p>
              )}
            </div>

            {/* Select Dhikr Preset */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                {t.floatingTasbihSelectDhikr}
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FLOATING_DHIKR_PRESETS.map((preset) => {
                  const selected = preset.id === activePreset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChangePreset(preset.id)}
                      className="touch-pan-y select-none px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                      style={{
                        backgroundColor: selected
                          ? 'rgba(var(--accent-rgb), 0.18)'
                          : 'var(--bg-surface)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                        color: selected ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      {preset.shortLabel[language] ?? preset.shortLabel.ar}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Target Selector + Custom Numeric Input */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold" style={{ color: 'var(--accent-gold)' }}>
                {t.floatingTasbihTargetLabel}
              </label>
              <div className="grid grid-cols-5 gap-1.5" dir="ltr">
                {TARGET_PRESETS.map((val) => {
                  const active = state.target === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setCustomTargetInput('');
                        onChangeTarget(val);
                      }}
                      className="touch-pan-y select-none min-h-[36px] py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer tabular-nums transition-colors"
                      style={{
                        backgroundColor: active
                          ? 'rgba(var(--accent-gold-rgb), 0.22)'
                          : 'var(--bg-surface)',
                        borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                        color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                      }}
                    >
                      {val === 0 ? '∞' : val}
                    </button>
                  );
                })}
                <input
                  type="number"
                  min={1}
                  max={1000000}
                  value={customTargetInput}
                  onChange={(e) => applyCustomTarget(e.target.value)}
                  placeholder={t.floatingTasbihCustomTargetPlaceholder}
                  className="col-span-5 min-h-[38px] py-1.5 px-2.5 rounded-xl border text-[11px] font-bold text-center tabular-nums focus:outline-none focus:ring-1"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor:
                      !TARGET_PRESETS.includes(state.target as (typeof TARGET_PRESETS)[number])
                        ? 'var(--accent-gold)'
                        : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>
            </div>

            {/* Shape Selector Collapsible Drawer (Hidden Pocket) */}
            <div className="rounded-2xl border p-2.5 space-y-2" style={{ backgroundColor: 'var(--bg-canvas)', borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => setIsShapeDrawerOpen(!isShapeDrawerOpen)}
                className="w-full flex items-center justify-between text-xs font-semibold cursor-pointer py-0.5"
                style={{ color: 'var(--accent)' }}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-6 h-6 rounded-lg flex items-center justify-center border shrink-0"
                    style={{
                      backgroundColor: 'rgba(var(--accent-gold-rgb), 0.16)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.4)',
                      color: 'var(--accent-gold)',
                    }}
                  >
                    <FloatingTasbihShapePreview shapeId={resolvedShape} className="w-3.5 h-3.5" />
                  </span>
                  <span>{t.floatingTasbihShapeLabel}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[10px] font-bold" style={{ color: 'var(--accent-gold)' }}>
                    {activeShapeMeta.title[language] ?? activeShapeMeta.title.ar}
                  </span>
                  {isShapeDrawerOpen ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </div>
              </button>

              <AnimatePresence>
                {isShapeDrawerOpen && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                    className="overflow-hidden pt-1"
                  >
                    <div className="grid grid-cols-3 gap-1.5">
                      {FLOATING_TASBIH_SHAPES.map((shape) => {
                        const isSelected = resolvedShape === shape.id;
                        return (
                          <button
                            key={shape.id}
                            type="button"
                            onClick={() => onChangeShape?.(shape.id)}
                            className={`touch-pan-y select-none p-2 rounded-xl border text-center flex flex-col items-center gap-1 cursor-pointer transition-all ${
                              isSelected ? 'scale-[1.02] shadow-sm' : 'hover:scale-[1.01]'
                            }`}
                            style={{
                              backgroundColor: isSelected
                                ? 'rgba(var(--accent-gold-rgb), 0.16)'
                                : 'var(--bg-surface)',
                              borderColor: isSelected ? 'var(--accent-gold)' : 'var(--border-subtle)',
                              boxShadow: isSelected
                                ? '0 0 10px -2px rgba(var(--accent-gold-rgb), 0.3)'
                                : undefined,
                            }}
                          >
                            <div className="w-7 h-7 flex items-center justify-center">
                              <FloatingTasbihShapePreview shapeId={shape.id} count={state.count} />
                            </div>
                            <span
                              className="text-[10px] font-bold truncate max-w-full leading-tight"
                              style={{ color: isSelected ? 'var(--accent-gold)' : 'var(--text-primary)' }}
                            >
                              {shape.title[language] ?? shape.title.ar}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Actions Footer: +1 Tap Button & Reset */}
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={onReset}
                className="touch-pan-y select-none px-3.5 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.floatingTasbihReset}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                    navigator.vibrate(14);
                  }
                  setBurstKey((k) => k + 1);
                  onIncrement();
                }}
                className="touch-pan-y select-none relative flex-1 py-2.5 px-4 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-95"
                style={{
                  background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                  color: 'var(--accent-contrast)',
                  boxShadow: '0 8px 20px -6px rgba(var(--accent-rgb), 0.5)',
                }}
              >
                {burstKey > 0 && (
                  <span key={burstKey} className="tap-burst-ring" aria-hidden="true" />
                )}
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="whitespace-normal break-words leading-snug">{t.tapNowLabel}</span>
                <span className="tabular-nums" dir="ltr">
                  ({state.count})
                </span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
