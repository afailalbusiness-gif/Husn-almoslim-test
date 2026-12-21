import type { ThemeId } from '../types/hisn';

export interface ThemeColorSpec {
  id: ThemeId;
  isLight: boolean;
  canvasHex: string;
  canvas2Hex: string;
  surfaceHex: string;
  surfaceStrongHex: string;
  textPrimaryHex: string;
  textSecondaryHex: string;
  accentHex: string;
  goldHex: string;
}

export interface NativeThemePalette {
  themeId: ThemeId;
  isLight: boolean;
  canvasHex: string;
  surfaceHex: string;
  surfaceStrongHex: string;
  textPrimaryHex: string;
  textSecondaryHex: string;
  accentHex: string;
  goldHex: string;
  accentContrastHex: string;
}

export const THEME_COLOR_SPECS: Record<ThemeId, ThemeColorSpec> = {
  'royal-emerald': {
    id: 'royal-emerald',
    isLight: false,
    canvasHex: '#05130F',
    canvas2Hex: '#081E18',
    surfaceHex: '#0B221B',
    surfaceStrongHex: '#0D2A21',
    textPrimaryHex: '#F2FAF7',
    textSecondaryHex: '#B4D4C9',
    accentHex: '#10B981',
    goldHex: '#E5B84B',
  },
  'midnight-blue': {
    id: 'midnight-blue',
    isLight: false,
    canvasHex: '#060D1A',
    canvas2Hex: '#0A162B',
    surfaceHex: '#0C1830',
    surfaceStrongHex: '#0F1F3D',
    textPrimaryHex: '#F0F6FF',
    textSecondaryHex: '#ADC3E6',
    accentHex: '#38BDF8',
    goldHex: '#E8C66D',
  },
  'warm-gold': {
    id: 'warm-gold',
    isLight: false,
    canvasHex: '#120E08',
    canvas2Hex: '#1C160D',
    surfaceHex: '#1F180F',
    surfaceStrongHex: '#291F13',
    textPrimaryHex: '#FCF8EE',
    textSecondaryHex: '#DAC7A6',
    accentHex: '#EAB308',
    goldHex: '#F59E0B',
  },
  'pearl-light': {
    id: 'pearl-light',
    isLight: true,
    canvasHex: '#F5F4EF',
    canvas2Hex: '#ECEAE2',
    surfaceHex: '#FFFFFF',
    surfaceStrongHex: '#FFFFFF',
    textPrimaryHex: '#111C18',
    textSecondaryHex: '#3E524B',
    accentHex: '#059669',
    goldHex: '#B45309',
  },
  'cosmic-nebula': {
    id: 'cosmic-nebula',
    isLight: false,
    canvasHex: '#090514',
    canvas2Hex: '#120926',
    surfaceHex: '#140B2A',
    surfaceStrongHex: '#1A0E36',
    textPrimaryHex: '#F5F3FF',
    textSecondaryHex: '#C4B5FD',
    accentHex: '#8B5CF6',
    goldHex: '#06B6D4',
  },
  'frosted-crystal': {
    id: 'frosted-crystal',
    isLight: true,
    canvasHex: '#F0F4F8',
    canvas2Hex: '#E2E8F0',
    surfaceHex: '#FFFFFF',
    surfaceStrongHex: '#FFFFFF',
    textPrimaryHex: '#0F172A',
    textSecondaryHex: '#334155',
    accentHex: '#2563EB',
    goldHex: '#0284C7',
  },
  'digital-aurora': {
    id: 'digital-aurora',
    isLight: false,
    canvasHex: '#09101D',
    canvas2Hex: '#0F172A',
    surfaceHex: '#0F172A',
    surfaceStrongHex: '#121D34',
    textPrimaryHex: '#ECFDF5',
    textSecondaryHex: '#A7F3D0',
    accentHex: '#10B981',
    goldHex: '#38BDF8',
  },
  'obsidian-titanium': {
    id: 'obsidian-titanium',
    isLight: false,
    canvasHex: '#0B0F13',
    canvas2Hex: '#121821',
    surfaceHex: '#121821',
    surfaceStrongHex: '#141B24',
    textPrimaryHex: '#FAFAFA',
    textSecondaryHex: '#D4D4D8',
    accentHex: '#F59E0B',
    goldHex: '#FBBF24',
  },
  'desert-sand': {
    id: 'desert-sand',
    isLight: true,
    canvasHex: '#F7F1E6',
    canvas2Hex: '#EDE3D2',
    surfaceHex: '#FFFDF8',
    surfaceStrongHex: '#FFFDF8',
    textPrimaryHex: '#2B1F14',
    textSecondaryHex: '#624B36',
    accentHex: '#B45309',
    goldHex: '#92400E',
  },
  'lavender-mist': {
    id: 'lavender-mist',
    isLight: true,
    canvasHex: '#F5F2FB',
    canvas2Hex: '#E9E3F5',
    surfaceHex: '#FFFFFF',
    surfaceStrongHex: '#FFFFFF',
    textPrimaryHex: '#1E1B3A',
    textSecondaryHex: '#4C466F',
    accentHex: '#7C3AED',
    goldHex: '#A21CAF',
  },
  'andalus-teal': {
    id: 'andalus-teal',
    isLight: false,
    canvasHex: '#06161B',
    canvas2Hex: '#0B252E',
    surfaceHex: '#0D2932',
    surfaceStrongHex: '#11333E',
    textPrimaryHex: '#EEFBF9',
    textSecondaryHex: '#A7D8D4',
    accentHex: '#2DD4BF',
    goldHex: '#E8A85A',
  },
  'forest-moss': {
    id: 'forest-moss',
    isLight: false,
    canvasHex: '#0A140E',
    canvas2Hex: '#102116',
    surfaceHex: '#13261A',
    surfaceStrongHex: '#183021',
    textPrimaryHex: '#F1FAF2',
    textSecondaryHex: '#B7D4BC',
    accentHex: '#4ADE80',
    goldHex: '#D9B45B',
  },
  'rose-dusk': {
    id: 'rose-dusk',
    isLight: false,
    canvasHex: '#160C14',
    canvas2Hex: '#22121F',
    surfaceHex: '#241422',
    surfaceStrongHex: '#2D182A',
    textPrimaryHex: '#FDF2F8',
    textSecondaryHex: '#E2BFD1',
    accentHex: '#F472B6',
    goldHex: '#F3C88B',
  },
  'night-charcoal': {
    id: 'night-charcoal',
    isLight: false,
    canvasHex: '#050507',
    canvas2Hex: '#0E0E13',
    surfaceHex: '#111117',
    surfaceStrongHex: '#16161E',
    textPrimaryHex: '#F4F4F5',
    textSecondaryHex: '#C4C4CC',
    accentHex: '#E2E8F0',
    goldHex: '#E5C77A',
  },
};

export function normalizeHexColor(rawHex: string | null | undefined, fallback: string): string {
  if (!rawHex) return fallback;
  const cleaned = rawHex.replace('#', '').trim();
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return `#${cleaned
      .split('')
      .map((c) => c + c)
      .join('')}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgbAndContrast(hex: string): { rgb: string; contrast: string } {
  const full = normalizeHexColor(hex, '#F59E0B').slice(1);
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return {
    rgb: `${r}, ${g}, ${b}`,
    contrast: luminance > 0.62 ? '#0A1410' : '#FFFFFF',
  };
}

export function resolveNativeThemePalette(
  themeId: ThemeId,
  customAccent?: string | null
): NativeThemePalette {
  const spec = THEME_COLOR_SPECS[themeId] ?? THEME_COLOR_SPECS['obsidian-titanium'];
  const accentHex = customAccent
    ? normalizeHexColor(customAccent, spec.accentHex)
    : spec.accentHex;
  const { contrast } = hexToRgbAndContrast(accentHex);

  return {
    themeId: spec.id,
    isLight: spec.isLight,
    canvasHex: spec.canvasHex,
    surfaceHex: spec.surfaceHex,
    surfaceStrongHex: spec.surfaceStrongHex,
    textPrimaryHex: spec.textPrimaryHex,
    textSecondaryHex: spec.textSecondaryHex,
    accentHex,
    goldHex: spec.goldHex,
    accentContrastHex: contrast,
  };
}
