import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  EyeOff,
  Hash,
  Minimize2,
  PenLine,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
  Vibrate,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type LanguageCode } from '../types/hisn';
import type { Translations } from '../data/i18n';
import { useDraggableEdgeOrb } from '../utils/draggableOrb';
import { useDraggableVerticalPopup } from '../utils/draggablePopup';
import { useBackCloseHandler } from '../utils/backNavigation';
import { TasbihRippleButton } from './TasbihRippleButton';

export interface FloatingTasbihState {
  enabled: boolean;
  count: number;
  target: number; // 0 = Open / Infinity
  presetId: string;
}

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
      ar: 'تسبيح حر',
      en: 'Free',
      fr: 'Libre',
      es: 'Libre',
      tr: 'Serbest',
      ur: 'آزاد',
      id: 'Bebas',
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
    id: 'tasbih_bi_hamdih',
    arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ',
    shortLabel: {
      ar: 'سبحان الله وبحمده',
      en: 'SubhanAllahi wa bihamdihi',
      fr: 'SubhanAllahi wa bihamdihi',
      es: 'SubhanAllahi wa bihamdihi',
      tr: 'Sübhanallahi ve bihamdihi',
      ur: 'سبحان اللہ وبحمدہ',
      id: 'Subhanallahi wa bihamdihi',
    },
    meaning: {
      en: 'Glory and praise be to Allah; Glory be to Allah, the Almighty.',
      fr: 'Gloire et louange à Allah, Gloire à Allah le Tout-Puissant.',
      es: 'Gloria y alabanza a Allah, Gloria a Allah el Grandioso.',
      tr: 'Allah’ı hamd ile tesbih ederim, Yüce Allah’ı tesbih ederim.',
      ur: 'اللہ پاک ہے اپنی حمد کے ساتھ، عظمت والا اللہ پاک ہے۔',
      id: 'Mahasuci Allah dan segala puji bagi-Nya, Mahasuci Allah Yang Maha Agung.',
    },
  },
  {
    id: 'tawhid',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ',
    shortLabel: {
      ar: 'كلمة التوحيد',
      en: 'Tawhid',
      fr: 'Tawhid',
      es: 'Tawhid',
      tr: 'Tevhid',
      ur: 'کلمہ توحید',
      id: 'Tahlil Lengkap',
    },
    meaning: {
      en: 'None has the right to be worshipped but Allah alone; to Him belongs dominion and praise, and He is over all things omnipotent.',
      fr: 'Nul n’est digne d’être adoré qu’Allah Seul ; à Lui la royauté et la louange, Il est Omnipotent.',
      es: 'Nadie merece adoración sino Allah Único; Suyo es el dominio y la alabanza, y Él es Todopoderoso.',
      tr: 'Allah’tan başka ilah yoktur, O tektir ve ortağı yoktur; mülk ve hamd O’nundur, O her şeye kadirdir.',
      ur: 'اللہ کے سوا کوئی معبود نہیں وہ اکیلا ہے، اسی کی بادشاہی اور تعریف ہے اور وہ ہر چیز پر قادر ہے۔',
      id: 'Tiada ilah selain Allah semata; milik-Nya kerajaan dan pujian, dan Dia Mahakuasa atas segala sesuatu.',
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
  {
    id: 'custom',
    arabic: '',
    shortLabel: {
      ar: 'ذكر مخصص',
      en: 'Custom',
      fr: 'Personnalisé',
      es: 'Personalizado',
      tr: 'Özel',
      ur: 'مخصوص',
      id: 'Kustom',
    },
    meaning: {
      en: 'Write your own personal dhikr to display here.',
      fr: 'Écrivez votre propre dhikr à afficher ici.',
      es: 'Escribe tu propio dhikr para mostrarlo aquí.',
      tr: 'Burada göstermek için kendi zikrinizi yazın.',
      ur: 'یہاں دکھانے کے لیے اپنا ذاتی ذکر لکھیں۔',
      id: 'Tulis dzikir pribadi Anda untuk ditampilkan di sini.',
    },
  },
];

interface FloatingTasbihOrbProps {
  t: Translations;
  language: LanguageCode;
  state: FloatingTasbihState;
  onIncrement: () => void;
  onDecrement: () => void;
  onReset: () => void;
  onChangeTarget: (target: number) => void;
  onChangePreset: (presetId: string) => void;
  onHide: () => void;
}

const TARGET_PRESETS = [0, 33, 100, 10, 5, 15, 20, 30, 50, 1000] as const;
const CUSTOM_DHIKR_KEY = 'hisn_tasbih_custom_dhikr_v1';
const TASBIH_SOUND_KEY = 'hisn_tasbih_sound_v1';
const VIBRATION_KEY = 'hisn_vibration_enabled_v1';

const PANEL_LABELS: Record<
  LanguageCode,
  {
    undo: string;
    rounds: string;
    confirm: string;
    customDhikrPlaceholder: string;
    customTargetBtn: string;
    soundOn: string;
    soundOff: string;
    vibrateToggle: string;
    prevDhikr: string;
    nextDhikr: string;
  }
> = {
  ar: {
    undo: 'تراجع',
    rounds: 'دورة',
    confirm: 'تأكيد',
    customDhikrPlaceholder: 'اكتب ذكراً مخصصاً...',
    customTargetBtn: 'مخصص',
    soundOn: 'إيقاف صوت النقرة',
    soundOff: 'تفعيل صوت النقرة',
    vibrateToggle: 'الاهتزاز عند التسبيح',
    prevDhikr: 'الذكر السابق',
    nextDhikr: 'الذكر التالي',
  },
  en: {
    undo: 'Undo',
    rounds: 'rounds',
    confirm: 'Confirm',
    customDhikrPlaceholder: 'Write custom dhikr...',
    customTargetBtn: 'Custom',
    soundOn: 'Mute tap sound',
    soundOff: 'Enable tap sound',
    vibrateToggle: 'Toggle vibration',
    prevDhikr: 'Previous dhikr',
    nextDhikr: 'Next dhikr',
  },
  fr: {
    undo: 'Annuler',
    rounds: 'cycles',
    confirm: 'Valider',
    customDhikrPlaceholder: 'Écrire un dhikr...',
    customTargetBtn: 'Autre',
    soundOn: 'Couper le son',
    soundOff: 'Activer le son',
    vibrateToggle: 'Vibration',
    prevDhikr: 'Dhikr précédent',
    nextDhikr: 'Dhikr suivant',
  },
  es: {
    undo: 'Deshacer',
    rounds: 'ciclos',
    confirm: 'Confirmar',
    customDhikrPlaceholder: 'Escribir dhikr...',
    customTargetBtn: 'Otro',
    soundOn: 'Silenciar toque',
    soundOff: 'Sonido al tocar',
    vibrateToggle: 'Vibración',
    prevDhikr: 'Dhikr anterior',
    nextDhikr: 'Siguiente dhikr',
  },
  tr: {
    undo: 'Geri Al',
    rounds: 'tur',
    confirm: 'Onayla',
    customDhikrPlaceholder: 'Özel zikir yazın...',
    customTargetBtn: 'Özel',
    soundOn: 'Sesi kapat',
    soundOff: 'Dokunma sesi',
    vibrateToggle: 'Titreşim',
    prevDhikr: 'Önceki zikir',
    nextDhikr: 'Sonraki zikir',
  },
  ur: {
    undo: 'واپس',
    rounds: 'چکر',
    confirm: 'تصدیق',
    customDhikrPlaceholder: 'اپنا ذکر لکھیں...',
    customTargetBtn: 'مخصوص',
    soundOn: 'آواز بند کریں',
    soundOff: 'کلک کی آواز',
    vibrateToggle: 'وائبریشن',
    prevDhikr: 'پچھلا ذکر',
    nextDhikr: 'اگلا ذکر',
  },
  id: {
    undo: 'Urungkan',
    rounds: 'putaran',
    confirm: 'Konfirmasi',
    customDhikrPlaceholder: 'Tulis dzikir kustom...',
    customTargetBtn: 'Kustom',
    soundOn: 'Matikan suara',
    soundOff: 'Suara ketukan',
    vibrateToggle: 'Getaran',
    prevDhikr: 'Dzikir sebelumnya',
    nextDhikr: 'Dzikir berikutnya',
  },
};

let sharedBeadAudioCtx: AudioContext | null = null;

function playTasbihBeadTick(isMilestone: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedBeadAudioCtx) {
      sharedBeadAudioCtx = new AudioCtx();
    }
    const ctx = sharedBeadAudioCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isMilestone ? 880 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(isMilestone ? 1320 : 380, now + 0.055);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isMilestone ? 0.14 : 0.09, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (isMilestone ? 0.14 : 0.065));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + (isMilestone ? 0.15 : 0.07));
  } catch {
    // Ignore blocked audio context
  }
}

const ModernRingBadgeIcon: React.FC<{
  progressPct: number;
  reachedTarget: boolean;
  className?: string;
}> = ({ progressPct, reachedTarget, className = 'w-6 h-6' }) => {
  const r = 12.5;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - Math.max(0, Math.min(100, progressPct)) / 100);
  const stroke = reachedTarget ? 'var(--accent-gold)' : 'var(--accent)';
  return (
    <svg viewBox="0 0 36 36" className={className} fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="15.5" stroke={stroke} strokeWidth="0.9" strokeOpacity="0.35" />
      <circle cx="18" cy="18" r={r} stroke={stroke} strokeWidth="2.8" strokeOpacity="0.20" />
      <circle
        cx="18"
        cy="18"
        r={r}
        stroke={stroke}
        strokeWidth="3"
        strokeDasharray={c}
        strokeDashoffset={offset}
        strokeLinecap="round"
        transform="rotate(-90 18 18)"
        style={{ transition: 'stroke-dashoffset 200ms ease-out' }}
      />
    </svg>
  );
};

export const FloatingTasbihOrb: React.FC<FloatingTasbihOrbProps> = ({
  t,
  language,
  state,
  onIncrement,
  onDecrement,
  onReset,
  onChangeTarget,
  onChangePreset,
  onHide,
}) => {
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [tapRipples, setTapRipples] = useState<number[]>([]);
  const [orbWaves, setOrbWaves] = useState<Array<{ id: number; x: number; y: number; diameter: number }>>([]);
  const [orbPulseSeq, setOrbPulseSeq] = useState(0);
  const [panelCounterSeq, setPanelCounterSeq] = useState(0);
  const [customTargetInput, setCustomTargetInput] = useState('');
  const [isCustomTargetOpen, setIsCustomTargetOpen] = useState(false);
  const [customDhikr, setCustomDhikr] = useState<string>(() => {
    try {
      return localStorage.getItem(CUSTOM_DHIKR_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [isEditingCustomDhikr, setIsEditingCustomDhikr] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(TASBIH_SOUND_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [vibrationEnabled, setVibrationEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(VIBRATION_KEY) !== 'false';
    } catch {
      return true;
    }
  });

  const presetStripRef = useRef<HTMLDivElement | null>(null);
  const orbButtonRef = useRef<HTMLButtonElement | null>(null);
  const customTargetRowRef = useRef<HTMLDivElement | null>(null);
  const customTargetInputRef = useRef<HTMLInputElement | null>(null);
  const pendingFallbackVibrateRef = useRef<number | number[] | null>(null);
  const lastOrbWaveAtRef = useRef(0);

  const isRtl = isRtlLanguage(language);
  const ui = PANEL_LABELS[language] ?? PANEL_LABELS.ar;
  useBackCloseHandler(isPanelOpen, () => setIsPanelOpen(false));

  const orb = useDraggableEdgeOrb({
    storageKey: 'hisn_floating_tasbih_pos_v1',
    defaultEdge: isRtl ? 'right' : 'left',
    defaultBottomOffset: 178,
    width: 68,
    height: 68,
  });

  const panelPos = useDraggableVerticalPopup({
    presetPosition: 'center',
    storageKey: 'hisn_tasbih_panel_y_v1',
    topSafePx: 64,
    bottomSafePx: 74,
  });

  useEffect(() => {
    const el = presetStripRef.current?.querySelector<HTMLElement>('[data-active-preset="true"]');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [state.presetId, isPanelOpen]);

  useEffect(() => {
    const syncVibration = (ev?: Event) => {
      if (ev && 'detail' in ev && typeof (ev as CustomEvent<boolean>).detail === 'boolean') {
        setVibrationEnabled((ev as CustomEvent<boolean>).detail);
        return;
      }
      try {
        setVibrationEnabled(localStorage.getItem(VIBRATION_KEY) !== 'false');
      } catch {
        // Ignore storage error
      }
    };
    window.addEventListener('hisn-vibration-changed', syncVibration);
    window.addEventListener('storage', syncVibration);
    return () => {
      window.removeEventListener('hisn-vibration-changed', syncVibration);
      window.removeEventListener('storage', syncVibration);
    };
  }, []);

  if (!state.enabled || typeof document === 'undefined') return null;

  const activePresetIndex = Math.max(
    0,
    FLOATING_DHIKR_PRESETS.findIndex((p) => p.id === state.presetId)
  );
  const activePreset = FLOATING_DHIKR_PRESETS[activePresetIndex] ?? FLOATING_DHIKR_PRESETS[0];

  const hasTarget = state.target > 0;
  const reachedTarget = hasTarget && state.count > 0 && state.count % state.target === 0;
  const completedRounds = hasTarget && state.count > 0 ? Math.floor(state.count / state.target) : 0;
  const progressPct = hasTarget
    ? state.count === 0
      ? 0
      : state.count % state.target === 0
        ? 100
        : Math.round(((state.count % state.target) / state.target) * 100)
    : 100;

  const ringRadius = 26.5;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progressPct / 100);

  const fireHaptic = (pattern: number | number[]): boolean => {
    if (!vibrationEnabled) return false;
    try {
      const bridge = (window as unknown as { HisnNative?: { vibrate?: (ms: number) => void } }).HisnNative;
      if (typeof bridge?.vibrate === 'function') {
        bridge.vibrate(Array.isArray(pattern) ? pattern[0] ?? 40 : pattern);
        return true;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        return navigator.vibrate(pattern);
      }
    } catch {
      // Ignore blocked vibration
    }
    return false;
  };

  const spawnOrbWave = (clientX?: number, clientY?: number) => {
    const el = orbButtonRef.current;
    const width = el?.getBoundingClientRect().width || 68;
    const rect = el?.getBoundingClientRect();
    const x =
      rect && typeof clientX === 'number' && clientX !== 0
        ? Math.max(0, Math.min(width, clientX - rect.left))
        : width / 2;
    const y =
      rect && typeof clientY === 'number' && clientY !== 0
        ? Math.max(0, Math.min(width, clientY - rect.top))
        : width / 2;
    const id = Date.now() + Math.random();
    setOrbWaves((prev) => [...prev.slice(-3), { id, x, y, diameter: Math.ceil(width * 2.1) }]);
    setOrbPulseSeq((s) => s + 1);
    window.setTimeout(() => {
      setOrbWaves((prev) => prev.filter((item) => item.id !== id));
    }, 640);
  };

  const triggerOuterRipple = () => {
    const id = Date.now() + Math.random();
    setTapRipples((prev) => [...prev.slice(-3), id]);
    window.setTimeout(() => {
      setTapRipples((prev) => prev.filter((item) => item !== id));
    }, 880);
  };

  const triggerTapSensory = () => {
    const willReach = hasTarget && (state.count + 1) % state.target === 0;
    if (soundEnabled) {
      playTasbihBeadTick(willReach);
    }
    const pattern: number | number[] = willReach ? [50, 45, 75] : 35;
    const fired = fireHaptic(pattern);
    pendingFallbackVibrateRef.current = fired ? null : pattern;
  };

  const handleTap = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (orb.shouldBlockClick()) return;
    triggerTapSensory();
    triggerOuterRipple();
    if (e.detail === 0 || performance.now() - lastOrbWaveAtRef.current > 450) {
      spawnOrbWave();
    }
    onIncrement();
  };

  const handlePanelTap = () => {
    triggerTapSensory();
    setPanelCounterSeq((s) => s + 1);
    onIncrement();
  };

  const handlePanelClickFallback = () => {
    const pending = pendingFallbackVibrateRef.current;
    if (pending) {
      pendingFallbackVibrateRef.current = null;
      fireHaptic(pending);
    }
  };

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    try {
      localStorage.setItem(TASBIH_SOUND_KEY, next ? '1' : '0');
    } catch {
      // Ignore storage error
    }
    if (next) playTasbihBeadTick(false);
  };

  const toggleVibration = () => {
    const next = !vibrationEnabled;
    setVibrationEnabled(next);
    try {
      localStorage.setItem(VIBRATION_KEY, next ? 'true' : 'false');
      window.dispatchEvent(new CustomEvent('hisn-vibration-changed', { detail: next }));
    } catch {
      // Ignore storage error
    }
    const bridge = (window as unknown as { HisnNative?: { setVibrationEnabled?: (v: boolean) => void } })
      .HisnNative;
    bridge?.setVibrationEnabled?.(next);
    if (next && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(45);
      } catch {
        // Ignore blocked vibration
      }
    }
  };

  const cyclePreset = (delta: number) => {
    const total = FLOATING_DHIKR_PRESETS.length;
    const nextIndex = (activePresetIndex + delta + total) % total;
    const nextId = FLOATING_DHIKR_PRESETS[nextIndex].id;
    onChangePreset(nextId);
    if (nextId === 'custom' && !customDhikr.trim()) {
      setIsEditingCustomDhikr(true);
    } else {
      setIsEditingCustomDhikr(false);
    }
  };

  const saveCustomDhikr = (val: string) => {
    setCustomDhikr(val);
    try {
      localStorage.setItem(CUSTOM_DHIKR_KEY, val);
    } catch {
      // Ignore storage error
    }
  };

  const parsedCustomTarget = parseInt(customTargetInput.trim(), 10);
  const isCustomTargetValid =
    Number.isFinite(parsedCustomTarget) && parsedCustomTarget >= 1 && parsedCustomTarget <= 1000000;

  const confirmCustomTarget = () => {
    if (!isCustomTargetValid) return;
    onChangeTarget(parsedCustomTarget);
    setIsCustomTargetOpen(false);
    if (soundEnabled) playTasbihBeadTick(true);
    fireHaptic(40);
  };

  const toggleCustomTargetBox = () => {
    const nextOpen = !isCustomTargetOpen;
    setIsCustomTargetOpen(nextOpen);
    if (nextOpen) {
      setCustomTargetInput(isCustomTargetActive ? String(state.target) : '');
      window.setTimeout(() => {
        customTargetRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        customTargetInputRef.current?.focus();
      }, 60);
    }
  };

  const isCustomTargetActive =
    hasTarget && !TARGET_PRESETS.includes(state.target as (typeof TARGET_PRESETS)[number]);

  const frostedChipBg = 'color-mix(in srgb, var(--bg-canvas) 32%, rgba(255, 255, 255, 0.08))';
  const frostedChipBorder = 'color-mix(in srgb, var(--border-subtle) 58%, rgba(255, 255, 255, 0.22))';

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
            {/* Outer Expanding Circular Ripples on Tap */}
            {tapRipples.map((rId) => (
              <div
                key={rId}
                className="absolute inset-0 pointer-events-none overflow-visible flex items-center justify-center"
              >
                <span className="tasbih-outer-ripple-1" aria-hidden="true" />
                <span className="tasbih-outer-ripple-2" aria-hidden="true" />
              </div>
            ))}

            {/* Translucent Frosted Glass Satellite Settings Button */}
            <button
              type="button"
              data-no-drag="true"
              onClick={(e) => {
                e.stopPropagation();
                setIsPanelOpen(true);
              }}
              className="absolute z-20 w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer shadow-md transition-transform hover:scale-110 active:scale-95 overflow-hidden"
              style={{
                ...(orb.edge === 'left' ? { right: '-13px' } : { left: '-13px' }),
                top: '5px',
                borderColor: 'color-mix(in srgb, var(--border-subtle) 60%, rgba(255, 255, 255, 0.24))',
                color: 'var(--accent-gold)',
                background:
                  'linear-gradient(145deg, color-mix(in srgb, var(--bg-surface-strong) 54%, rgba(255, 255, 255, 0.12)) 0%, color-mix(in srgb, var(--bg-surface-strong) 46%, transparent) 100%)',
                backdropFilter: 'blur(14px) saturate(160%)',
                WebkitBackdropFilter: 'blur(14px) saturate(160%)',
                clipPath: 'circle(50%)',
                isolation: 'isolate',
                transform: 'translateZ(0)',
                boxShadow:
                  '0 6px 14px -4px rgba(0, 0, 0, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.28)',
              }}
              aria-label={t.floatingTasbihExpandPanel}
              title={t.floatingTasbihExpandPanel}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            {/* Translucent Frosted Misty Glass Ring Orb */}
            <button
              ref={orbButtonRef}
              type="button"
              onPointerDown={(e) => {
                if (!(e.pointerType === 'mouse' && e.button !== 0)) {
                  lastOrbWaveAtRef.current = performance.now();
                  spawnOrbWave(e.clientX, e.clientY);
                }
                orb.handlePointerDown(e);
              }}
              onClick={handleTap}
              className={`relative w-[68px] h-[68px] rounded-full border flex items-center justify-center select-none touch-none overflow-hidden ${
                orb.isDragging
                  ? 'scale-105 cursor-grabbing'
                  : `cursor-grab transition-transform active:scale-95 hover:scale-105 ${orbPulseSeq > 0 ? 'tasbih-cta-rebound' : ''}`
              }`}
              style={{
                borderColor: reachedTarget
                  ? 'rgba(var(--accent-gold-rgb), 0.85)'
                  : 'color-mix(in srgb, var(--accent) 40%, rgba(255, 255, 255, 0.32))',
                background:
                  'radial-gradient(circle at 30% 24%, color-mix(in srgb, var(--bg-surface-strong) 46%, rgba(255, 255, 255, 0.12)) 0%, color-mix(in srgb, var(--bg-surface-strong) 42%, transparent) 54%, color-mix(in srgb, var(--bg-canvas) 54%, transparent) 100%)',
                backdropFilter: 'blur(18px) saturate(165%)',
                WebkitBackdropFilter: 'blur(18px) saturate(165%)',
                clipPath: 'circle(50%)',
                isolation: 'isolate',
                willChange: 'transform',
                boxShadow: orb.isDragging
                  ? '0 0 28px 2px rgba(var(--accent-rgb), 0.5), 0 14px 28px -6px rgba(0, 0, 0, 0.5), inset 0 1.5px 2px rgba(255, 255, 255, 0.35)'
                  : '0 0 20px -2px rgba(var(--accent-rgb), 0.38), 0 10px 22px -6px rgba(0, 0, 0, 0.4), inset 0 1.5px 2px rgba(255, 255, 255, 0.3)',
              }}
              aria-label={`${t.floatingTasbihTitle}: ${state.count}`}
            >
              {/* Soft internal glass mist sheen */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-2 top-1 h-4 rounded-full opacity-45"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(255, 255, 255, 0.48) 0%, transparent 100%)',
                }}
              />

              {/* Inner touch-point water wave & tap flash inside orb */}
              <span aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-full">
                {orbPulseSeq > 0 && <span key={`orb-flash-${orbPulseSeq}`} className="tasbih-cta-flash" />}
                {orbWaves.map((w) => (
                  <span
                    key={w.id}
                    className="tasbih-cta-point-wave"
                    style={{
                      left: `${w.x}px`,
                      top: `${w.y}px`,
                      width: `${w.diameter}px`,
                      height: `${w.diameter}px`,
                    }}
                  />
                ))}
              </span>

              <svg viewBox="0 0 68 68" className="w-full h-full pointer-events-none relative z-[1]">
                <circle
                  cx="34"
                  cy="34"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.22)"
                  strokeWidth="3.6"
                />
                <circle
                  cx="34"
                  cy="34"
                  r={ringRadius}
                  fill="none"
                  stroke={reachedTarget ? 'var(--accent-gold)' : 'var(--accent)'}
                  strokeWidth="4.0"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringDashOffset}
                  transform="rotate(-90 34 34)"
                  style={{
                    transition: 'stroke-dashoffset 110ms ease-out',
                    filter: reachedTarget
                      ? 'drop-shadow(0 0 5px rgba(var(--accent-gold-rgb), 0.75))'
                      : 'drop-shadow(0 0 5px rgba(var(--accent-rgb), 0.65))',
                  }}
                />
              </svg>

              <span className="absolute inset-0 z-[2] flex flex-col items-center justify-center pointer-events-none px-1">
                <span
                  key={`orb-num-${state.count}`}
                  className={`text-[17px] font-extrabold tabular-nums leading-none ${
                    state.count > 0 ? 'tasbih-counter-pop' : ''
                  }`}
                  style={{
                    color: reachedTarget ? 'var(--accent-gold)' : 'var(--text-primary)',
                    textShadow: '0 1px 6px rgba(0, 0, 0, 0.35)',
                  }}
                  dir="ltr"
                >
                  {state.count}
                </span>
                <span
                  className="text-[9.5px] font-bold tabular-nums mt-0.5 leading-none opacity-85"
                  style={{
                    color: reachedTarget ? 'var(--accent-gold)' : 'var(--text-secondary)',
                    textShadow: '0 1px 4px rgba(0, 0, 0, 0.28)',
                  }}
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
            initial={{ opacity: 0, scale: 0.92, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 10 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-label={t.floatingTasbihTitle}
            title={t.popupDragHint}
            onPointerDown={panelPos.handleDragPointerDown}
            className={`pointer-events-auto box-border w-[min(352px,93vw)] max-w-[93vw] max-h-[calc(100vh-140px)] flex flex-col overflow-hidden rounded-[26px] border select-none touch-none ${
              panelPos.isDragging ? 'cursor-grabbing' : 'cursor-grab'
            }`}
            style={{
              background:
                'linear-gradient(155deg, color-mix(in srgb, var(--bg-surface-strong) 54%, rgba(255, 255, 255, 0.1)) 0%, color-mix(in srgb, var(--bg-surface-strong) 46%, transparent) 42%, color-mix(in srgb, var(--bg-canvas) 56%, transparent) 100%)',
              color: 'var(--text-primary)',
              borderColor: 'color-mix(in srgb, var(--accent) 30%, rgba(255, 255, 255, 0.24))',
              backdropFilter: 'blur(22px) saturate(165%)',
              WebkitBackdropFilter: 'blur(22px) saturate(165%)',
              isolation: 'isolate',
              willChange: 'transform',
              boxShadow:
                '0 24px 56px -14px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 0 28px -10px rgba(var(--accent-rgb), 0.28)',
            }}
          >
            {/* Top Drag Handle + Compact Header (Fixed, never scrolls out) */}
            <div className="px-3.5 pt-1.5 pb-1.5 border-b shrink-0 space-y-1" style={{ borderColor: frostedChipBorder }}>
              {/* Slim Vertical Drag Bar */}
              <div
                onPointerDown={panelPos.handleDragPointerDown}
                title={t.popupDragHint}
                className={`flex items-center justify-between gap-2 -mx-1 px-1 select-none touch-none ${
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
                  className="w-6 h-5 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-25 hover-surface transition-opacity shrink-0"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label={t.popupMoveUp}
                  title={t.popupMoveUp}
                >
                  <ChevronUp className="w-3.5 h-3.5" />
                </button>
                <div className="flex-1 flex items-center justify-center py-0.5" aria-hidden="true">
                  <span
                    className={`h-[3px] rounded-full transition-all ${
                      panelPos.isDragging ? 'w-12 opacity-95' : 'w-9 opacity-45'
                    }`}
                    style={{
                      backgroundColor: panelPos.isDragging ? 'var(--accent)' : 'rgba(255, 255, 255, 0.55)',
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
                  className="w-6 h-5 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-25 hover-surface transition-opacity shrink-0"
                  style={{ color: 'var(--text-muted)' }}
                  aria-label={t.popupMoveDown}
                  title={t.popupMoveDown}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Header Row: Live Ring + Title + Unboxed Stats + Quick Sensory & Window Controls */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-9 h-9 rounded-2xl flex items-center justify-center border shrink-0"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                      borderColor: reachedTarget
                        ? 'rgba(var(--accent-gold-rgb), 0.5)'
                        : 'rgba(255, 255, 255, 0.22)',
                    }}
                  >
                    <ModernRingBadgeIcon
                      progressPct={progressPct}
                      reachedTarget={reachedTarget}
                      className="w-6 h-6"
                    />
                  </span>
                  <div className="min-w-0">
                    <div
                      className="text-[13px] font-bold leading-tight whitespace-normal break-words"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {t.floatingTasbihTitle}
                    </div>
                    <div
                      className="flex items-center gap-1.5 text-[11px] font-bold tabular-nums leading-tight mt-0.5"
                      style={{ color: reachedTarget ? 'var(--accent-gold)' : 'var(--accent)' }}
                    >
                      <bdi
                        key={`panel-count-${panelCounterSeq}`}
                        dir="ltr"
                        className={panelCounterSeq > 0 ? 'tasbih-counter-pop' : ''}
                      >
                        {state.count} {hasTarget ? `/ ${state.target}` : '· ∞'}
                      </bdi>
                      {completedRounds > 0 && (
                        <>
                          <span aria-hidden="true" className="opacity-45">·</span>
                          <span style={{ color: 'var(--accent-gold)' }}>
                            {completedRounds} {ui.rounds}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    data-no-popup-drag="true"
                    aria-pressed={soundEnabled}
                    onClick={toggleSound}
                    className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95"
                    style={{
                      backgroundColor: soundEnabled ? 'rgba(var(--accent-rgb), 0.18)' : frostedChipBg,
                      borderColor: soundEnabled ? 'rgba(var(--accent-rgb), 0.55)' : frostedChipBorder,
                      color: soundEnabled ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                    aria-label={soundEnabled ? ui.soundOn : ui.soundOff}
                    title={soundEnabled ? ui.soundOn : ui.soundOff}
                  >
                    {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    data-no-popup-drag="true"
                    aria-pressed={vibrationEnabled}
                    onClick={toggleVibration}
                    className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95"
                    style={{
                      backgroundColor: vibrationEnabled ? 'rgba(var(--accent-gold-rgb), 0.18)' : frostedChipBg,
                      borderColor: vibrationEnabled ? 'rgba(var(--accent-gold-rgb), 0.58)' : frostedChipBorder,
                      color: vibrationEnabled ? 'var(--accent-gold)' : 'var(--text-muted)',
                      boxShadow: vibrationEnabled ? '0 0 12px -4px rgba(var(--accent-gold-rgb), 0.45)' : 'none',
                    }}
                    aria-label={ui.vibrateToggle}
                    title={ui.vibrateToggle}
                  >
                    <Vibrate className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-no-popup-drag="true"
                    onClick={() => setIsPanelOpen(false)}
                    className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95"
                    style={{
                      backgroundColor: frostedChipBg,
                      borderColor: frostedChipBorder,
                      color: 'var(--text-secondary)',
                    }}
                    aria-label={t.orbMinimizeLabel}
                    title={t.orbMinimizeLabel}
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    data-no-popup-drag="true"
                    onClick={() => {
                      setIsPanelOpen(false);
                      onHide();
                    }}
                    className="w-8 h-8 rounded-xl border flex items-center justify-center cursor-pointer transition-all hover:scale-105 active:scale-95"
                    style={{
                      backgroundColor: frostedChipBg,
                      borderColor: frostedChipBorder,
                      color: 'var(--text-muted)',
                    }}
                    aria-label={t.floatingTasbihHideBtn}
                    title={t.floatingTasbihHideBtn}
                  >
                    <EyeOff className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Compact Middle Body */}
            <div className="px-3.5 py-2 space-y-2 overflow-y-auto overscroll-contain min-h-0 touch-pan-y">
              {/* Active Dhikr Interactive Frosted Stage + 1-Tap Prev/Next Cycling + Progress Line */}
              <div
                className="relative rounded-2xl border overflow-hidden transition-colors"
                style={{
                  backgroundColor: frostedChipBg,
                  borderColor: reachedTarget
                    ? 'rgba(var(--accent-gold-rgb), 0.52)'
                    : frostedChipBorder,
                  boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.14)',
                }}
              >
                <div className="flex items-center gap-1 px-1.5 py-1.5">
                  <button
                    type="button"
                    data-no-popup-drag="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      cyclePreset(-1);
                    }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer shrink-0 transition-colors hover:bg-white/10 active:scale-95 z-[2]"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={ui.prevDhikr}
                    title={ui.prevDhikr}
                  >
                    {isRtl ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                  </button>

                  {activePreset.id === 'custom' && isEditingCustomDhikr ? (
                    <div className="min-w-0 flex-1 text-center px-1 py-0.5 flex items-center justify-center gap-1.5">
                      <p
                        dir="auto"
                        className="font-amiri text-[14.5px] font-bold leading-relaxed whitespace-normal break-words"
                        style={{ color: customDhikr.trim() ? 'var(--text-primary)' : 'var(--text-muted)' }}
                      >
                        {customDhikr.trim() || ui.customDhikrPlaceholder}
                      </p>
                      <button
                        type="button"
                        data-no-popup-drag="true"
                        onClick={() => setIsEditingCustomDhikr(false)}
                        className="w-6 h-6 rounded-md flex items-center justify-center cursor-pointer shrink-0 hover:bg-white/10"
                        style={{ color: 'var(--accent-gold)' }}
                        aria-label={ui.confirm}
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <TasbihRippleButton
                      triggerOnPointerDown
                      onInstantTap={handlePanelTap}
                      onClick={handlePanelClickFallback}
                      className="min-w-0 flex-1 text-center space-y-0.5 px-1.5 py-1 rounded-xl cursor-pointer"
                      aria-label={`${t.tapNowLabel} (${state.count})`}
                    >
                      {activePreset.id === 'custom' ? (
                        <div className="flex items-center justify-center gap-1.5">
                          <p
                            dir="auto"
                            className="font-amiri text-[15px] font-bold leading-relaxed whitespace-normal break-words"
                            style={{ color: customDhikr.trim() ? 'var(--text-primary)' : 'var(--text-muted)' }}
                          >
                            {customDhikr.trim() || ui.customDhikrPlaceholder}
                          </p>
                          <span
                            role="button"
                            tabIndex={0}
                            data-no-popup-drag="true"
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={(e) => {
                              e.stopPropagation();
                              setIsEditingCustomDhikr(true);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.stopPropagation();
                                e.preventDefault();
                                setIsEditingCustomDhikr(true);
                              }
                            }}
                            className="w-6 h-6 rounded-md inline-flex items-center justify-center cursor-pointer shrink-0 hover:bg-white/10"
                            style={{ color: 'var(--accent-gold)' }}
                            aria-label={ui.customDhikrPlaceholder}
                          >
                            <PenLine className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      ) : activePreset.arabic ? (
                        <>
                          <p
                            dir="rtl"
                            lang="ar"
                            className="font-amiri text-[15.5px] font-bold leading-relaxed whitespace-normal break-words"
                            style={{ color: 'var(--text-primary)' }}
                          >
                            {activePreset.arabic}
                          </p>
                          {language !== 'ar' && (
                            <p
                              dir={isRtl ? 'rtl' : 'ltr'}
                              className="text-[11px] leading-snug opacity-85 whitespace-normal break-words"
                              style={{ color: 'var(--text-secondary)' }}
                            >
                              {activePreset.meaning[language]}
                            </p>
                          )}
                        </>
                      ) : (
                        <p
                          dir={isRtl ? 'rtl' : 'ltr'}
                          className="text-xs font-medium leading-relaxed"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {language === 'ar'
                            ? t.floatingTasbihFreeMode
                            : activePreset.meaning[language]}
                        </p>
                      )}
                    </TasbihRippleButton>
                  )}

                  <button
                    type="button"
                    data-no-popup-drag="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      cyclePreset(1);
                    }}
                    className="w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer shrink-0 transition-colors hover:bg-white/10 active:scale-95 z-[2]"
                    style={{ color: 'var(--text-muted)' }}
                    aria-label={ui.nextDhikr}
                    title={ui.nextDhikr}
                  >
                    {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                </div>

                {activePreset.id === 'custom' && isEditingCustomDhikr && (
                  <div
                    className="px-2.5 pb-2 pt-1.5 border-t flex items-center gap-1.5"
                    style={{ borderColor: 'rgba(255, 255, 255, 0.10)' }}
                  >
                    <input
                      type="text"
                      data-no-popup-drag="true"
                      dir="auto"
                      value={customDhikr}
                      onChange={(e) => saveCustomDhikr(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          setIsEditingCustomDhikr(false);
                        }
                      }}
                      placeholder={ui.customDhikrPlaceholder}
                      maxLength={140}
                      className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border text-xs focus:outline-none focus:ring-1"
                      style={{
                        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 45%, transparent)',
                        borderColor: 'rgba(var(--accent-rgb), 0.45)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      data-no-popup-drag="true"
                      onClick={() => setIsEditingCustomDhikr(false)}
                      className="h-8 px-2.5 rounded-lg text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0 transition-transform active:scale-95"
                      style={{
                        background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                        color: 'var(--accent-contrast)',
                      }}
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>{ui.confirm}</span>
                    </button>
                  </div>
                )}

                {/* Built-in sleek target progress line */}
                <div className="h-[2.5px] w-full" style={{ backgroundColor: 'rgba(255, 255, 255, 0.08)' }}>
                  <div
                    className="h-full transition-all duration-150 ease-out"
                    style={{
                      width: `${progressPct}%`,
                      background: reachedTarget
                        ? 'var(--accent-gold)'
                        : 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                    }}
                  />
                </div>
              </div>

              {/* Single-Row Scrollable Dhikr Presets Strip */}
              <div>
                <div
                  ref={presetStripRef}
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 touch-pan-x"
                >
                  {FLOATING_DHIKR_PRESETS.map((preset) => {
                    const selected = preset.id === activePreset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        data-no-popup-drag="true"
                        data-active-preset={selected ? 'true' : undefined}
                        onClick={() => {
                          onChangePreset(preset.id);
                          if (preset.id === 'custom' && !customDhikr.trim()) {
                            setIsEditingCustomDhikr(true);
                          } else {
                            setIsEditingCustomDhikr(false);
                          }
                        }}
                        className="shrink-0 whitespace-nowrap select-none px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                        style={{
                          backgroundColor: selected
                            ? 'rgba(var(--accent-rgb), 0.22)'
                            : frostedChipBg,
                          borderColor: selected ? 'var(--accent)' : frostedChipBorder,
                          color: selected ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        {preset.shortLabel[language] ?? preset.shortLabel.ar}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Single-Row Target Strip + Expandable Custom Target with Confirm Button */}
              <div ref={customTargetRowRef} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--accent)' }}>
                    {t.floatingTasbihTargetLabel}
                  </span>
                  <button
                    type="button"
                    data-no-popup-drag="true"
                    onClick={toggleCustomTargetBox}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10.5px] font-semibold cursor-pointer transition-colors"
                    style={{
                      backgroundColor:
                        isCustomTargetOpen || isCustomTargetActive
                          ? 'rgba(var(--accent-gold-rgb), 0.18)'
                          : frostedChipBg,
                      borderColor:
                        isCustomTargetOpen || isCustomTargetActive
                          ? 'rgba(var(--accent-gold-rgb), 0.55)'
                          : frostedChipBorder,
                      color:
                        isCustomTargetOpen || isCustomTargetActive
                          ? 'var(--accent-gold)'
                          : 'var(--text-muted)',
                    }}
                  >
                    <Hash className="w-3 h-3" />
                    <span>
                      {isCustomTargetActive ? `${ui.customTargetBtn}: ${state.target}` : ui.customTargetBtn}
                    </span>
                  </button>
                </div>

                <div
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 touch-pan-x"
                  dir="ltr"
                >
                  {TARGET_PRESETS.map((val) => {
                    const active = state.target === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        data-no-popup-drag="true"
                        onClick={() => {
                          setCustomTargetInput('');
                          setIsCustomTargetOpen(false);
                          onChangeTarget(val);
                        }}
                        className="shrink-0 min-w-[40px] h-7 px-2.5 rounded-xl border text-[11px] font-bold cursor-pointer tabular-nums transition-colors"
                        style={{
                          backgroundColor: active
                            ? 'rgba(var(--accent-rgb), 0.24)'
                            : frostedChipBg,
                          borderColor: active ? 'var(--accent)' : frostedChipBorder,
                          color: active ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        {val === 0 ? '∞' : val}
                      </button>
                    );
                  })}
                </div>

                {isCustomTargetOpen && (
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={customTargetInputRef}
                      type="number"
                      inputMode="numeric"
                      data-no-popup-drag="true"
                      min={1}
                      max={1000000}
                      value={customTargetInput}
                      onChange={(e) => setCustomTargetInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          confirmCustomTarget();
                        }
                      }}
                      placeholder={t.floatingTasbihCustomTargetPlaceholder}
                      className="flex-1 min-w-0 h-8 px-2.5 rounded-xl border text-[11px] font-bold text-center tabular-nums focus:outline-none focus:ring-1"
                      style={{
                        backgroundColor: frostedChipBg,
                        borderColor: isCustomTargetValid
                          ? 'var(--accent-gold)'
                          : 'rgba(var(--accent-rgb), 0.4)',
                        color: 'var(--text-primary)',
                      }}
                    />
                    <button
                      type="button"
                      data-no-popup-drag="true"
                      disabled={!isCustomTargetValid}
                      onClick={confirmCustomTarget}
                      className="h-8 px-3 rounded-xl text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer shrink-0 transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                      style={{
                        background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                        color: 'var(--accent-contrast)',
                        boxShadow: isCustomTargetValid
                          ? '0 4px 12px -4px rgba(var(--accent-rgb), 0.5)'
                          : 'none',
                      }}
                      aria-label={ui.confirm}
                    >
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>{ui.confirm}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Pinned Bottom Action Bar (Always reachable without scrolling) */}
            <div
              className="px-3.5 py-2 border-t flex items-center gap-1.5 shrink-0"
              style={{
                borderColor: frostedChipBorder,
                backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 24%, transparent)',
              }}
            >
              <button
                type="button"
                data-no-popup-drag="true"
                disabled={state.count <= 0}
                onClick={onDecrement}
                className="h-10 px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-35 shrink-0"
                style={{
                  backgroundColor: frostedChipBg,
                  borderColor: frostedChipBorder,
                  color: 'var(--text-secondary)',
                }}
                aria-label={ui.undo}
                title={ui.undo}
              >
                <Undo2 className="w-3.5 h-3.5 shrink-0" />
                <span className="tabular-nums" dir="ltr">-1</span>
              </button>

              <button
                type="button"
                data-no-popup-drag="true"
                disabled={state.count <= 0}
                onClick={onReset}
                className="h-10 px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors disabled:opacity-35 shrink-0"
                style={{
                  backgroundColor: frostedChipBg,
                  borderColor: frostedChipBorder,
                  color: 'var(--text-secondary)',
                }}
                aria-label={t.floatingTasbihReset}
                title={t.floatingTasbihReset}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>{t.floatingTasbihReset}</span>
              </button>

              <TasbihRippleButton
                triggerOnPointerDown
                onInstantTap={handlePanelTap}
                onClick={handlePanelClickFallback}
                className="flex-1 min-h-[42px] py-2 px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                  color: 'var(--accent-contrast)',
                  boxShadow: '0 8px 20px -6px rgba(var(--accent-rgb), 0.5)',
                }}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span className="whitespace-nowrap leading-snug">{t.tapNowLabel}</span>
                <span className="tabular-nums" dir="ltr">
                  ({state.count})
                </span>
              </TasbihRippleButton>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
};
