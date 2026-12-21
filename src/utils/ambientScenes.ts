import type { LanguageCode } from '../types/hisn';

export type BuiltinAmbientSceneId =
  | 'fog'
  | 'rain'
  | 'stars'
  | 'sunset'
  | 'sunrise'
  | 'flowers'
  | 'sea'
  | 'aurora'
  | 'desert'
  | 'forest'
  | 'clouds'
  | 'mosque';

export type AmbientSceneId = BuiltinAmbientSceneId | 'custom';

export interface AmbientScenePreset {
  id: BuiltinAmbientSceneId;
  labels: Record<LanguageCode, string>;
  accentHex: string;
  goldHex: string;
  swatchGradient: string;
}

export interface LiveThemeColors {
  canvas: string;
  accent: string;
  accentRgb: string;
  gold: string;
  goldRgb: string;
}

export const AMBIENT_SCENE_PRESETS: AmbientScenePreset[] = [
  {
    id: 'fog',
    labels: {
      ar: 'ثيم التطبيق',
      en: 'App Theme',
      fr: 'Thème App',
      es: 'Tema App',
      tr: 'Uygulama',
      ur: 'ایپ تھیم',
      id: 'Tema App',
    },
    accentHex: '#34d399',
    goldHex: '#fbbf24',
    swatchGradient: 'linear-gradient(135deg, #0b141e 0%, #102a27 55%, #2a200e 100%)',
  },
  {
    id: 'rain',
    labels: {
      ar: 'المطر',
      en: 'Rain',
      fr: 'Pluie',
      es: 'Lluvia',
      tr: 'Yağmur',
      ur: 'بارش',
      id: 'Hujan',
    },
    accentHex: '#38bdf8',
    goldHex: '#7dd3fc',
    swatchGradient: 'linear-gradient(135deg, #061322 0%, #0f2942 55%, #163b5c 100%)',
  },
  {
    id: 'stars',
    labels: {
      ar: 'النجوم',
      en: 'Stars',
      fr: 'Étoiles',
      es: 'Estrellas',
      tr: 'Yıldızlar',
      ur: 'ستارے',
      id: 'Bintang',
    },
    accentHex: '#a78bfa',
    goldHex: '#fde68a',
    swatchGradient: 'linear-gradient(135deg, #040614 0%, #121536 58%, #1e1846 100%)',
  },
  {
    id: 'mosque',
    labels: {
      ar: 'ليالي المسجد',
      en: 'Mosque Night',
      fr: 'Mosquée',
      es: 'Mezquita',
      tr: 'Cami Gecesi',
      ur: 'مسجد کی رات',
      id: 'Malam Masjid',
    },
    accentHex: '#34d399',
    goldHex: '#fbbf24',
    swatchGradient: 'linear-gradient(180deg, #050d1a 0%, #0e2438 56%, #2a2314 100%)',
  },
  {
    id: 'aurora',
    labels: {
      ar: 'الشفق القطبي',
      en: 'Aurora',
      fr: 'Aurore boréale',
      es: 'Aurora',
      tr: 'Kuzey Işıkları',
      ur: 'قطبی روشنی',
      id: 'Aurora',
    },
    accentHex: '#2dd4bf',
    goldHex: '#a7f3d0',
    swatchGradient: 'linear-gradient(135deg, #030a18 0%, #063b38 50%, #312e81 100%)',
  },
  {
    id: 'sunset',
    labels: {
      ar: 'الغروب',
      en: 'Sunset',
      fr: 'Coucher',
      es: 'Atardecer',
      tr: 'Gün Batımı',
      ur: 'غروب آفتاب',
      id: 'Senja',
    },
    accentHex: '#fb923c',
    goldHex: '#fde047',
    swatchGradient: 'linear-gradient(180deg, #1b0f2e 0%, #6d213c 48%, #d96b27 88%, #fbbf24 100%)',
  },
  {
    id: 'sunrise',
    labels: {
      ar: 'الشروق',
      en: 'Sunrise',
      fr: 'Aurore',
      es: 'Amanecer',
      tr: 'Gün Doğumu',
      ur: 'طلوع آفتاب',
      id: 'Fajar',
    },
    accentHex: '#f59e0b',
    goldHex: '#fef08a',
    swatchGradient: 'linear-gradient(180deg, #102548 0%, #4d4570 42%, #e07a5f 78%, #fde68a 100%)',
  },
  {
    id: 'desert',
    labels: {
      ar: 'ليلة الصحراء',
      en: 'Desert Night',
      fr: 'Désert',
      es: 'Desierto',
      tr: 'Çöl Gecesi',
      ur: 'صحرا کی رات',
      id: 'Malam Gurun',
    },
    accentHex: '#fbbf24',
    goldHex: '#fde68a',
    swatchGradient: 'linear-gradient(180deg, #080c1e 0%, #1d223f 48%, #6b4324 88%, #c07a3b 100%)',
  },
  {
    id: 'flowers',
    labels: {
      ar: 'الأزهار',
      en: 'Blossoms',
      fr: 'Fleurs',
      es: 'Flores',
      tr: 'Çiçekler',
      ur: 'پھول',
      id: 'Bunga',
    },
    accentHex: '#f472b6',
    goldHex: '#fbcfe8',
    swatchGradient: 'linear-gradient(135deg, #0d1d1c 0%, #241932 55%, #471d35 100%)',
  },
  {
    id: 'sea',
    labels: {
      ar: 'البحر والقمر',
      en: 'Moonlit Sea',
      fr: 'Mer lunaire',
      es: 'Mar lunar',
      tr: 'Ay Işığı Deniz',
      ur: 'چاندنی سمندر',
      id: 'Laut Bulan',
    },
    accentHex: '#2dd4bf',
    goldHex: '#fef08a',
    swatchGradient: 'linear-gradient(180deg, #050d1c 0%, #09263a 60%, #0d3b4c 100%)',
  },
  {
    id: 'forest',
    labels: {
      ar: 'غابة هادئة',
      en: 'Calm Forest',
      fr: 'Forêt calme',
      es: 'Bosque',
      tr: 'Sakin Orman',
      ur: 'پُرسکون جنگل',
      id: 'Hutan Tenang',
    },
    accentHex: '#4ade80',
    goldHex: '#fef08a',
    swatchGradient: 'linear-gradient(180deg, #05110f 0%, #0c2c22 58%, #16402c 100%)',
  },
  {
    id: 'clouds',
    labels: {
      ar: 'فوق السحاب',
      en: 'Above Clouds',
      fr: 'Nuages',
      es: 'Nubes',
      tr: 'Bulutlar',
      ur: 'بادلوں کے اوپر',
      id: 'Awan Senja',
    },
    accentHex: '#93c5fd',
    goldHex: '#fde68a',
    swatchGradient: 'linear-gradient(180deg, #101936 0%, #3b3f6b 52%, #b07a8c 100%)',
  },
];

const AMBIENT_SCENE_KEY = 'hisn_cinema_ambient_scene_v1';

export function readLiveThemeColors(): LiveThemeColors {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      canvas: '#0b0f13',
      accent: '#34d399',
      accentRgb: '52, 211, 153',
      gold: '#fbbf24',
      goldRgb: '251, 191, 36',
    };
  }
  const s = getComputedStyle(document.documentElement);
  return {
    canvas: s.getPropertyValue('--bg-canvas').trim() || '#0b0f13',
    accent: s.getPropertyValue('--accent').trim() || '#34d399',
    accentRgb: s.getPropertyValue('--accent-rgb').trim() || '52, 211, 153',
    gold: s.getPropertyValue('--accent-gold').trim() || '#fbbf24',
    goldRgb: s.getPropertyValue('--accent-gold-rgb').trim() || '251, 191, 36',
  };
}

export function getAmbientScenePreset(id: AmbientSceneId): AmbientScenePreset {
  if (id === 'custom') {
    return AMBIENT_SCENE_PRESETS[0];
  }
  return AMBIENT_SCENE_PRESETS.find((s) => s.id === id) ?? AMBIENT_SCENE_PRESETS[0];
}

export function loadAmbientScenePreference(): AmbientSceneId {
  try {
    const val = localStorage.getItem(AMBIENT_SCENE_KEY) as AmbientSceneId | null;
    if (val === 'custom') return 'custom';
    if (val && AMBIENT_SCENE_PRESETS.some((p) => p.id === val)) {
      return val;
    }
  } catch {
    // Ignore storage issues
  }
  return 'fog';
}

export function saveAmbientScenePreference(scene: AmbientSceneId): void {
  try {
    localStorage.setItem(AMBIENT_SCENE_KEY, scene);
  } catch {
    // Ignore storage issues
  }
}

function fract(x: number): number {
  return x - Math.floor(x);
}

function hash(n: number): number {
  return fract(Math.sin(n * 127.1 + 311.7) * 43758.5453123);
}

export function drawMediaCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement,
  width: number,
  height: number,
  blurPx = 0,
  dimAlpha = 0.42
): boolean {
  const srcW =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth || source.width;
  const srcH =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight || source.height;
  if (!srcW || !srcH) return false;

  const scale = Math.max(width / srcW, height / srcH);
  // Slight overscan when blurring so soft edges never reveal dark borders
  const overscan = blurPx > 0 ? 1 + (blurPx * 2.2) / Math.min(width, height) : 1;
  const drawW = srcW * scale * overscan;
  const drawH = srcH * scale * overscan;
  const dx = (width - drawW) / 2;
  const dy = (height - drawH) / 2;

  ctx.save();
  ctx.fillStyle = '#05080d';
  ctx.fillRect(0, 0, width, height);
  if (blurPx > 0 && 'filter' in ctx) {
    const scaledBlur = blurPx * (Math.min(width, height) / 720);
    ctx.filter = `blur(${scaledBlur.toFixed(1)}px) saturate(1.08)`;
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, dx, dy, drawW, drawH);
  ctx.restore();

  if (dimAlpha > 0) {
    ctx.save();
    ctx.fillStyle = `rgba(4, 7, 14, ${Math.max(0, Math.min(0.88, dimAlpha)).toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Subtle vignette for crisp Arabic contrast
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.16,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.8
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0.08)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);
  return true;
}

export function drawAmbientScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sceneId: AmbientSceneId,
  timeSec: number,
  baseOpacity = 1,
  themeOverride?: LiveThemeColors
): void {
  const unit = Math.min(width, height) / 720;

  ctx.save();
  ctx.globalAlpha = baseOpacity;

  if (sceneId === 'rain') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#040b16');
    bg.addColorStop(0.55, '#0b1e33');
    bg.addColorStop(1, '#081421');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Distant city bokeh lights through rain window
    for (let b = 0; b < 12; b++) {
      const bx = hash(b * 8.3 + 2) * width;
      const by = height * (0.45 + hash(b * 4.7) * 0.45);
      const br = (22 + hash(b * 6.1) * 44) * unit;
      const bokeh = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      const warm = b % 3 === 0;
      bokeh.addColorStop(
        0,
        warm ? 'rgba(253, 224, 71, 0.14)' : 'rgba(56, 189, 248, 0.12)'
      );
      bokeh.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = bokeh;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    // Drifting storm mist bands
    for (let i = 0; i < 4; i++) {
      const mx =
        ((hash(i * 7 + 1) + timeSec * (0.015 + i * 0.004)) % 1.4 - 0.2) * width;
      const my = height * (0.14 + i * 0.16);
      const mr = Math.max(width, height) * (0.28 + i * 0.05);
      const mist = ctx.createRadialGradient(mx, my, 0, mx, my, mr);
      mist.addColorStop(0, 'rgba(125, 211, 252, 0.09)');
      mist.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, 0, width, height);
    }

    // Raindrops across 3 depth layers scaled by resolution unit
    const dropCount = 125;
    ctx.lineCap = 'round';
    for (let i = 0; i < dropCount; i++) {
      const depth = i % 3 === 0 ? 1 : i % 2 === 0 ? 0.72 : 0.48;
      const speed = (480 * depth + hash(i + 5) * 180) * unit;
      const startX = hash(i * 3.1) * (width + 240 * unit) - 80 * unit;
      const yOffset = hash(i * 5.7) * height;
      const py = (yOffset + timeSec * speed) % (height + 110 * unit) - 55 * unit;
      const px = startX - (py + 55 * unit) * 0.14;
      const len = (22 + hash(i * 9.3) * 32) * depth * unit;

      ctx.strokeStyle = `rgba(186, 230, 253, ${(0.14 + depth * 0.28).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, depth * 1.9 * unit);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - len * 0.14, py + len);
      ctx.stroke();
    }

    // Rain ripples near bottom
    for (let r = 0; r < 10; r++) {
      const period = 2.2 + hash(r * 13) * 1.6;
      const phase = ((timeSec + hash(r * 17) * period) % period) / period;
      const rx = (0.1 + hash(r * 23) * 0.8) * width;
      const ry = height * (0.76 + hash(r * 29) * 0.2);
      const rad = (5 + phase * 38) * unit;
      ctx.strokeStyle = `rgba(125, 211, 252, ${((1 - phase) * 0.28).toFixed(3)})`;
      ctx.lineWidth = Math.max(1, 1.4 * unit);
      ctx.beginPath();
      ctx.ellipse(rx, ry, rad, rad * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (sceneId === 'stars') {
    const bg = ctx.createLinearGradient(0, 0, width * 0.25, height);
    bg.addColorStop(0, '#030511');
    bg.addColorStop(0.5, '#0b102b');
    bg.addColorStop(1, '#120d2a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Milky Way diagonal nebula
    const neb1 = ctx.createRadialGradient(
      width * 0.72,
      height * 0.24,
      0,
      width * 0.72,
      height * 0.24,
      Math.max(width, height) * 0.56
    );
    neb1.addColorStop(0, 'rgba(139, 92, 246, 0.24)');
    neb1.addColorStop(0.5, 'rgba(56, 189, 248, 0.1)');
    neb1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb1;
    ctx.fillRect(0, 0, width, height);

    const neb2 = ctx.createRadialGradient(
      width * 0.22,
      height * 0.72,
      0,
      width * 0.22,
      height * 0.72,
      Math.max(width, height) * 0.45
    );
    neb2.addColorStop(0, 'rgba(99, 102, 241, 0.18)');
    neb2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb2;
    ctx.fillRect(0, 0, width, height);

    // Crescent Moon
    const moonX = width * 0.78;
    const moonY = height * 0.16;
    const moonR = Math.min(width, height) * 0.048;
    const moonHalo = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 4.8);
    moonHalo.addColorStop(0, 'rgba(254, 240, 138, 0.36)');
    moonHalo.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = moonHalo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 4.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#070b22';
    ctx.beginPath();
    ctx.arc(moonX - moonR * 0.34, moonY - moonR * 0.14, moonR * 0.88, 0, Math.PI * 2);
    ctx.fill();

    // Twinkling stars
    const starCount = 160;
    for (let i = 0; i < starCount; i++) {
      const sx = hash(i * 4.3 + 2) * width;
      const sy = hash(i * 7.9 + 5) * height;
      const baseR = (0.7 + hash(i * 11.1) * 2.1) * unit;
      const twinkle = 0.4 + 0.6 * Math.sin(timeSec * (1.2 + hash(i) * 2.4) + i * 1.7);
      const isWarm = i % 5 === 0;
      ctx.fillStyle = isWarm
        ? `rgba(253, 230, 138, ${(twinkle * 0.92).toFixed(3)})`
        : `rgba(241, 245, 255, ${(twinkle * 0.88).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, baseR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Shooting star
    const shootCycle = timeSec % 6.2;
    if (shootCycle < 1.1) {
      const p = shootCycle / 1.1;
      const sx = width * (0.8 - p * 0.56);
      const sy = height * (0.1 + p * 0.28);
      const tailX = sx + 100 * unit;
      const tailY = sy - 48 * unit;
      const grad = ctx.createLinearGradient(sx, sy, tailX, tailY);
      grad.addColorStop(0, `rgba(255, 255, 255, ${((1 - p) * 0.92).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1.5, 2.4 * unit);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();
    }
  } else if (sceneId === 'mosque') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#040a17');
    bg.addColorStop(0.45, '#0b2236');
    bg.addColorStop(0.78, '#13313d');
    bg.addColorStop(1, '#1e1b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Stars in upper sky
    for (let i = 0; i < 65; i++) {
      const sx = hash(i * 5.3 + 1) * width;
      const sy = hash(i * 9.1 + 4) * height * 0.62;
      const tw = 0.35 + 0.65 * Math.sin(timeSec * (1.1 + hash(i)) + i);
      ctx.fillStyle = `rgba(254, 249, 195, ${(tw * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (0.7 + hash(i) * 1.4) * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm golden ambient glow behind the mosque dome
    const glow = ctx.createRadialGradient(
      width * 0.5,
      height * 0.82,
      10 * unit,
      width * 0.5,
      height * 0.78,
      Math.max(width, height) * 0.48
    );
    glow.addColorStop(0, 'rgba(251, 191, 36, 0.34)');
    glow.addColorStop(0.45, 'rgba(16, 185, 129, 0.14)');
    glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    // Elegant Silhouette Mosque Dome & Minarets at bottom horizon
    const baseY = height * 0.94;
    const domeCx = width * 0.5;
    const domeR = Math.min(width * 0.19, height * 0.11);
    ctx.fillStyle = '#060c14';
    ctx.fillRect(0, baseY, width, height - baseY);

    // Main central dome
    ctx.beginPath();
    ctx.arc(domeCx, baseY, domeR, Math.PI, 0, false);
    ctx.lineTo(domeCx + domeR, baseY + 6 * unit);
    ctx.lineTo(domeCx - domeR, baseY + 6 * unit);
    ctx.closePath();
    ctx.fill();

    // Side smaller domes
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(domeCx + side * domeR * 1.55, baseY, domeR * 0.52, Math.PI, 0, false);
      ctx.fill();
    }

    // Two slender minarets
    const minaretOffset = Math.max(domeR * 2.15, width * 0.34);
    for (const side of [-1, 1]) {
      const mx = domeCx + side * minaretOffset;
      const mw = 14 * unit;
      const mh = Math.min(height * 0.25, 220 * unit);
      ctx.fillRect(mx - mw / 2, baseY - mh, mw, mh + 6 * unit);
      // Balcony
      ctx.fillRect(mx - mw * 0.85, baseY - mh * 0.62, mw * 1.7, 5 * unit);
      // Spire
      ctx.beginPath();
      ctx.moveTo(mx - mw / 2, baseY - mh);
      ctx.lineTo(mx, baseY - mh - 28 * unit);
      ctx.lineTo(mx + mw / 2, baseY - mh);
      ctx.closePath();
      ctx.fill();
      // Subtle glowing crescent finial
      ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.beginPath();
      ctx.arc(mx, baseY - mh - 32 * unit, 3.2 * unit, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#060c14';
    }

    // Dome finial crescent
    ctx.fillStyle = 'rgba(253, 224, 71, 0.9)';
    ctx.fillRect(domeCx - 1.5 * unit, baseY - domeR - 18 * unit, 3 * unit, 18 * unit);
    ctx.beginPath();
    ctx.arc(domeCx, baseY - domeR - 22 * unit, 5 * unit, 0, Math.PI * 2);
    ctx.fill();

    // Floating golden lantern dust motes
    for (let m = 0; m < 32; m++) {
      const mx = (hash(m * 13.7) * width + Math.sin(timeSec * 0.55 + m) * 24 * unit + width) % width;
      const my =
        height - ((hash(m * 19.3) * height + timeSec * (14 + hash(m) * 16) * unit) % height);
      const a = 0.22 + 0.45 * Math.sin(timeSec * 1.9 + m);
      ctx.fillStyle = `rgba(253, 230, 138, ${a.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, (1.4 + hash(m) * 2) * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sceneId === 'aurora') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#020814');
    bg.addColorStop(0.55, '#071b2d');
    bg.addColorStop(1, '#06131c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Stars
    for (let i = 0; i < 85; i++) {
      const sx = hash(i * 4.1) * width;
      const sy = hash(i * 6.7) * height * 0.72;
      const tw = 0.3 + 0.7 * Math.sin(timeSec * 1.6 + i);
      ctx.fillStyle = `rgba(240, 253, 250, ${(tw * 0.78).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (0.7 + hash(i) * 1.4) * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // Flowing Northern Lights ribbons
    for (let r = 0; r < 3; r++) {
      ctx.save();
      const baseColor =
        r === 0 ? '45, 212, 191' : r === 1 ? '52, 211, 153' : '129, 140, 248';
      const yCenter = height * (0.28 + r * 0.1);
      const grad = ctx.createLinearGradient(0, yCenter - 160 * unit, 0, yCenter + 160 * unit);
      grad.addColorStop(0, `rgba(${baseColor}, 0)`);
      grad.addColorStop(0.5, `rgba(${baseColor}, 0.24)`);
      grad.addColorStop(1, `rgba(${baseColor}, 0)`);
      ctx.fillStyle = grad;

      ctx.beginPath();
      const step = Math.max(20, Math.round(width / 26));
      for (let x = 0; x <= width + step; x += step) {
        const y =
          yCenter +
          Math.sin(x * 0.0042 + timeSec * (0.45 + r * 0.12) + r * 2.1) * 58 * unit +
          Math.cos(x * 0.009 - timeSec * 0.35) * 26 * unit;
        if (x === 0) ctx.moveTo(x, y - 115 * unit);
        else ctx.lineTo(x, y - 115 * unit);
      }
      for (let x = width + step; x >= 0; x -= step) {
        const y =
          yCenter +
          Math.sin(x * 0.0042 + timeSec * (0.45 + r * 0.12) + r * 2.1) * 58 * unit +
          Math.cos(x * 0.009 - timeSec * 0.35) * 26 * unit;
        ctx.lineTo(x, y + 115 * unit);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Subtle arctic mountain silhouette
    ctx.fillStyle = 'rgba(4, 9, 14, 0.85)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.88);
    ctx.lineTo(width * 0.22, height * 0.82);
    ctx.lineTo(width * 0.48, height * 0.88);
    ctx.lineTo(width * 0.74, height * 0.81);
    ctx.lineTo(width, height * 0.87);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();
  } else if (sceneId === 'sunset') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#130b24');
    bg.addColorStop(0.38, '#4a1938');
    bg.addColorStop(0.72, '#b94827');
    bg.addColorStop(1, '#f59e0b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const sunX = width * 0.5;
    const sunY = height * (0.74 + Math.sin(timeSec * 0.15) * 0.015);
    const sunR = Math.min(width, height) * 0.14;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 4.2);
    sunGlow.addColorStop(0, 'rgba(254, 240, 138, 0.92)');
    sunGlow.addColorStop(0.32, 'rgba(251, 146, 60, 0.46)');
    sunGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, sunR * 4.2, 0, Math.PI * 2);
    ctx.fill();

    for (let c = 0; c < 6; c++) {
      const cx = (((hash(c * 11) + timeSec * (0.012 + c * 0.002)) % 1.4) - 0.2) * width;
      const cy = height * (0.22 + c * 0.09);
      const cw = width * (0.34 + hash(c * 3) * 0.22);
      const ch = cw * 0.2;
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, cw * 0.55);
      cg.addColorStop(0, 'rgba(30, 14, 38, 0.42)');
      cg.addColorStop(1, 'rgba(30, 14, 38, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw * 0.55, ch, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(15, 8, 22, 0.78)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.83);
    ctx.quadraticCurveTo(width * 0.28, height * 0.77, width * 0.56, height * 0.84);
    ctx.quadraticCurveTo(width * 0.82, height * 0.88, width, height * 0.8);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    for (let m = 0; m < 30; m++) {
      const mx = (hash(m * 13) * width + Math.sin(timeSec * 0.6 + m) * 24 * unit + width) % width;
      const my =
        height - ((hash(m * 19) * height + timeSec * (16 + hash(m) * 18) * unit) % height);
      const alpha = 0.25 + 0.35 * Math.sin(timeSec * 1.8 + m);
      ctx.fillStyle = `rgba(253, 224, 71, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(mx, my, (1.5 + hash(m * 5) * 1.9) * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sceneId === 'sunrise') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#0e1e3f');
    bg.addColorStop(0.42, '#413c6b');
    bg.addColorStop(0.76, '#d97a6c');
    bg.addColorStop(1, '#fde68a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    const sunX = width * 0.5;
    const sunY = height * (0.72 - Math.sin(timeSec * 0.14) * 0.012);
    const sunR = Math.min(width, height) * 0.13;
    const rayGlow = ctx.createRadialGradient(sunX, sunY, sunR * 0.15, sunX, sunY, Math.max(width, height) * 0.65);
    rayGlow.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
    rayGlow.addColorStop(0.22, 'rgba(251, 191, 36, 0.45)');
    rayGlow.addColorStop(0.55, 'rgba(244, 114, 182, 0.16)');
    rayGlow.addColorStop(1, 'rgba(244, 114, 182, 0)');
    ctx.fillStyle = rayGlow;
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(timeSec * 0.04);
    for (let r = 0; r < 10; r++) {
      ctx.rotate((Math.PI * 2) / 10);
      const beam = ctx.createLinearGradient(0, 0, 0, -Math.max(width, height) * 0.55);
      beam.addColorStop(0, 'rgba(254, 240, 138, 0.13)');
      beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(-14 * unit, 0);
      ctx.lineTo(14 * unit, 0);
      ctx.lineTo(56 * unit, -Math.max(width, height) * 0.55);
      ctx.lineTo(-56 * unit, -Math.max(width, height) * 0.55);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const mist = ctx.createLinearGradient(0, height * 0.65, 0, height);
    mist.addColorStop(0, 'rgba(255, 247, 237, 0)');
    mist.addColorStop(1, 'rgba(255, 237, 213, 0.25)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, height * 0.65, width, height * 0.35);

    for (let m = 0; m < 26; m++) {
      const mx = (hash(m * 7) * width + timeSec * 14 * unit) % width;
      const my = height * (0.25 + hash(m * 11) * 0.55) + Math.sin(timeSec + m) * 16 * unit;
      ctx.fillStyle = 'rgba(255, 251, 235, 0.38)';
      ctx.beginPath();
      ctx.arc(mx, my, (1.4 + hash(m * 3) * 1.6) * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sceneId === 'desert') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#070b1a');
    bg.addColorStop(0.5, '#191f3b');
    bg.addColorStop(0.8, '#5f3b22');
    bg.addColorStop(1, '#9c6230');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 95; i++) {
      const sx = hash(i * 3.7 + 1) * width;
      const sy = hash(i * 8.1 + 3) * height * 0.58;
      const tw = 0.4 + 0.6 * Math.sin(timeSec * (1 + hash(i) * 1.8) + i);
      ctx.fillStyle = `rgba(253, 230, 138, ${(tw * 0.85).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (0.7 + hash(i) * 1.5) * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered sand dunes
    ctx.fillStyle = 'rgba(46, 26, 15, 0.68)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.74);
    ctx.quadraticCurveTo(width * 0.32, height * 0.66, width * 0.62, height * 0.75);
    ctx.quadraticCurveTo(width * 0.86, height * 0.81, width, height * 0.72);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(22, 13, 8, 0.88)';
    ctx.beginPath();
    ctx.moveTo(0, height);
    ctx.lineTo(0, height * 0.84);
    ctx.quadraticCurveTo(width * 0.35, height * 0.78, width * 0.7, height * 0.86);
    ctx.quadraticCurveTo(width * 0.9, height * 0.89, width, height * 0.81);
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fill();

    // Warm desert dust sparkles
    for (let m = 0; m < 24; m++) {
      const mx = (hash(m * 11) * width + timeSec * 12 * unit) % width;
      const my = height * (0.45 + hash(m * 17) * 0.45) + Math.sin(timeSec * 0.9 + m) * 12 * unit;
      ctx.fillStyle = 'rgba(253, 224, 71, 0.35)';
      ctx.beginPath();
      ctx.arc(mx, my, (1.2 + hash(m) * 1.6) * unit, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sceneId === 'flowers') {
    const bg = ctx.createLinearGradient(0, 0, width, height);
    bg.addColorStop(0, '#0a1617');
    bg.addColorStop(0.5, '#1e162c');
    bg.addColorStop(1, '#311529');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    for (let b = 0; b < 11; b++) {
      const bx = hash(b * 9 + 1) * width + Math.sin(timeSec * 0.3 + b) * 20 * unit;
      const by = hash(b * 15 + 3) * height + Math.cos(timeSec * 0.25 + b) * 16 * unit;
      const br = Math.min(width, height) * (0.1 + hash(b * 4) * 0.14);
      const grad = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      const pink = b % 2 === 0;
      grad.addColorStop(0, pink ? 'rgba(244, 114, 182, 0.18)' : 'rgba(52, 211, 153, 0.13)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }

    const petalCount = 36;
    for (let p = 0; p < petalCount; p++) {
      const speedY = (28 + hash(p * 3.7) * 34) * unit;
      const driftX = Math.sin(timeSec * 0.8 + p * 1.9) * 42 * unit;
      const py = (hash(p * 11.3) * height + timeSec * speedY) % (height + 60 * unit) - 30 * unit;
      const px =
        ((hash(p * 5.9) * width + timeSec * 16 * unit + driftX) % (width + 70 * unit) +
          (width + 70 * unit)) %
          (width + 70 * unit) -
        35 * unit;
      const angle = timeSec * (0.8 + hash(p * 2.1)) + p;
      const rx = (5.5 + hash(p * 4.9) * 6.5) * unit;
      const ry = rx * 0.56;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      const petalGrad = ctx.createLinearGradient(-rx, -ry, rx, ry);
      if (p % 3 === 0) {
        petalGrad.addColorStop(0, 'rgba(253, 242, 248, 0.86)');
        petalGrad.addColorStop(1, 'rgba(244, 114, 182, 0.58)');
      } else if (p % 3 === 1) {
        petalGrad.addColorStop(0, 'rgba(254, 249, 195, 0.74)');
        petalGrad.addColorStop(1, 'rgba(251, 191, 36, 0.45)');
      } else {
        petalGrad.addColorStop(0, 'rgba(251, 207, 232, 0.82)');
        petalGrad.addColorStop(1, 'rgba(236, 72, 153, 0.52)');
      }
      ctx.fillStyle = petalGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (sceneId === 'sea') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#040a16');
    bg.addColorStop(0.56, '#072236');
    bg.addColorStop(1, '#093446');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 48; i++) {
      const sx = hash(i * 6.1) * width;
      const sy = hash(i * 9.7) * (height * 0.56);
      const tw = 0.35 + 0.55 * Math.sin(timeSec * 1.4 + i);
      ctx.fillStyle = `rgba(224, 242, 254, ${tw.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (0.8 + hash(i) * 1.2) * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    const moonX = width * 0.5;
    const moonY = height * 0.24;
    const moonR = Math.min(width, height) * 0.056;
    const halo = ctx.createRadialGradient(moonX, moonY, moonR * 0.2, moonX, moonY, moonR * 5);
    halo.addColorStop(0, 'rgba(254, 249, 195, 0.86)');
    halo.addColorStop(0.35, 'rgba(45, 212, 191, 0.22)');
    halo.addColorStop(1, 'rgba(45, 212, 191, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR * 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(254, 252, 232, 0.94)';
    ctx.beginPath();
    ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
    ctx.fill();

    const horizonY = height * 0.62;
    for (let w = 0; w < 6; w++) {
      const yBase = horizonY + w * ((height - horizonY) / 6);
      const waveAlpha = 0.14 + w * 0.04;
      ctx.fillStyle = `rgba(10, 42, 60, ${waveAlpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.moveTo(0, height);
      const step = Math.max(18, Math.round(width / 28));
      for (let x = 0; x <= width + step; x += step) {
        const y =
          yBase +
          Math.sin(x * 0.014 / Math.max(0.5, unit) + timeSec * (0.9 + w * 0.2) + w) *
            (5 + w * 1.5) *
            unit;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();
    }

    for (let s = 0; s < 24; s++) {
      const ry = horizonY + 12 * unit + hash(s * 11) * (height - horizonY - 24 * unit);
      const spread = (18 + ((ry - horizonY) / (height - horizonY)) * 74) * unit;
      const rx = moonX + Math.sin(timeSec * 1.6 + s * 2.1) * spread * 0.45;
      const rw = (14 + hash(s * 5) * 32) * unit;
      const alpha = 0.22 + 0.36 * Math.sin(timeSec * 2.4 + s);
      ctx.strokeStyle = `rgba(254, 240, 138, ${alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, 1.8 * unit);
      ctx.beginPath();
      ctx.moveTo(rx - rw / 2, ry);
      ctx.lineTo(rx + rw / 2, ry);
      ctx.stroke();
    }
  } else if (sceneId === 'forest') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#04100d');
    bg.addColorStop(0.5, '#0b261d');
    bg.addColorStop(1, '#091b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Filtered light shafts through trees
    for (let r = 0; r < 5; r++) {
      const rx = width * (0.14 + r * 0.18 + Math.sin(timeSec * 0.15 + r) * 0.03);
      const shaft = ctx.createLinearGradient(rx, 0, rx - 80 * unit, height);
      shaft.addColorStop(0, 'rgba(134, 239, 172, 0.13)');
      shaft.addColorStop(1, 'rgba(134, 239, 172, 0)');
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(rx - 22 * unit, 0);
      ctx.lineTo(rx + 28 * unit, 0);
      ctx.lineTo(rx - 40 * unit, height);
      ctx.lineTo(rx - 130 * unit, height);
      ctx.closePath();
      ctx.fill();
    }

    // Soft tree trunk silhouettes
    ctx.fillStyle = 'rgba(2, 8, 6, 0.56)';
    for (let t = 0; t < 7; t++) {
      const tx = width * (t / 6.2 + 0.02);
      const tw = (22 + hash(t * 9) * 28) * unit;
      ctx.fillRect(tx - tw / 2, 0, tw, height);
    }

    // Glowing fireflies drifting peacefully
    for (let f = 0; f < 34; f++) {
      const fx =
        (hash(f * 5.1) * width + Math.sin(timeSec * (0.55 + hash(f)) + f) * 44 * unit + width) %
        width;
      const fy =
        (hash(f * 9.3) * height + Math.cos(timeSec * (0.45 + hash(f)) + f) * 32 * unit + height) %
        height;
      const pulse = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(timeSec * (1.8 + hash(f) * 2) + f));
      const r = (2.2 + hash(f) * 2.5) * unit;
      const glow = ctx.createRadialGradient(fx, fy, 0, fx, fy, r * 4.5);
      glow.addColorStop(0, `rgba(254, 240, 138, ${(pulse * 0.92).toFixed(3)})`);
      glow.addColorStop(0.35, `rgba(74, 222, 128, ${(pulse * 0.42).toFixed(3)})`);
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(fx, fy, r * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (sceneId === 'clouds') {
    const bg = ctx.createLinearGradient(0, 0, 0, height);
    bg.addColorStop(0, '#0f1733');
    bg.addColorStop(0.46, '#363b69');
    bg.addColorStop(0.78, '#8d6480');
    bg.addColorStop(1, '#d19a7c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);

    // Subtle stars above clouds
    for (let i = 0; i < 42; i++) {
      const sx = hash(i * 7.1) * width;
      const sy = hash(i * 4.9) * height * 0.42;
      const tw = 0.35 + 0.65 * Math.sin(timeSec * 1.2 + i);
      ctx.fillStyle = `rgba(255, 255, 255, ${(tw * 0.75).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, (0.7 + hash(i) * 1.2) * unit, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered drifting golden-lilac clouds
    for (let c = 0; c < 12; c++) {
      const cx =
        (((hash(c * 13.3) + timeSec * (0.012 + hash(c) * 0.012)) % 1.6) - 0.3) * width;
      const cy = height * (0.28 + (c % 5) * 0.14);
      const rx = width * (0.28 + hash(c * 3) * 0.24);
      const ry = rx * 0.28;
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, rx);
      if (c % 2 === 0) {
        cg.addColorStop(0, 'rgba(255, 240, 224, 0.24)');
        cg.addColorStop(0.5, 'rgba(226, 179, 194, 0.12)');
        cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        cg.addColorStop(0, 'rgba(253, 224, 155, 0.2)');
        cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // 'fog' — Live App Theme Obsidian Mesh Mist matching Cinema Focus identically
    const theme = themeOverride ?? readLiveThemeColors();
    ctx.fillStyle = theme.canvas;
    ctx.fillRect(0, 0, width, height);

    const baseDark = ctx.createLinearGradient(0, 0, 0, height);
    baseDark.addColorStop(0, 'rgba(4, 7, 14, 0.42)');
    baseDark.addColorStop(1, 'rgba(4, 7, 14, 0.62)');
    ctx.fillStyle = baseDark;
    ctx.fillRect(0, 0, width, height);

    const g1x = width * (0.26 + Math.sin(timeSec * 0.18) * 0.08);
    const g1y = height * (0.24 + Math.cos(timeSec * 0.14) * 0.06);
    const glow1 = ctx.createRadialGradient(g1x, g1y, 0, g1x, g1y, Math.max(width, height) * 0.58);
    glow1.addColorStop(0, `rgba(${theme.accentRgb}, 0.22)`);
    glow1.addColorStop(1, `rgba(${theme.accentRgb}, 0)`);
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, width, height);

    const g2x = width * (0.76 + Math.cos(timeSec * 0.16) * 0.08);
    const g2y = height * (0.76 + Math.sin(timeSec * 0.15) * 0.06);
    const glow2 = ctx.createRadialGradient(g2x, g2y, 0, g2x, g2y, Math.max(width, height) * 0.55);
    glow2.addColorStop(0, `rgba(${theme.goldRgb}, 0.18)`);
    glow2.addColorStop(1, `rgba(${theme.goldRgb}, 0)`);
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, width, height);
  }

  // Soft legibility vignette matching Cinema Focus
  const vig = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    Math.min(width, height) * 0.18,
    width * 0.5,
    height * 0.5,
    Math.max(width, height) * 0.8
  );
  vig.addColorStop(0, 'rgba(0, 0, 0, 0.1)');
  vig.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}
