import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Film,
  FolderCheck,
  Image as ImageIcon,
  ImagePlus,
  ListChecks,
  Loader2,
  Maximize2,
  Pause,
  Play,
  Share2,
  Moon,
  Square,
  Trash2,
  Type,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type Chapter, type DhikrItem, type LanguageCode } from '../types/hisn';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
import { getAudioUiLabels, getReciterDisplayName } from '../data/audioLabels';
import { dhikrAudioPlayer, useDhikrAudio } from '../services/dhikrAudioPlayer';
import {
  applyAnalyzedWordTimings,
  buildDhikrWordSegments,
  findWordSyncState,
  resolveEffectiveReciterId,
} from '../utils/arabicWordSync';
import {
  AMBIENT_SCENE_PRESETS,
  drawAmbientScene,
  drawMediaCover,
  getAmbientScenePreset,
  readLiveThemeColors,
  type AmbientSceneId,
  type LiveThemeColors,
} from '../utils/ambientScenes';
import {
  clearCustomBackground,
  loadCustomBackground,
  loadCustomBackgroundStyle,
  saveCustomBackgroundFile,
  saveCustomBackgroundStyle,
  type CustomBackgroundKind,
  type CustomBackgroundStyle,
} from '../utils/customBackgroundStore';
import {
  downloadMediaToDevice,
  listSavedMedia,
  normalizeMediaMimeType,
  saveExportedMediaToDeviceAndApp,
  shareMediaToOtherApps,
  type SavedMediaEntry,
} from '../utils/savedMediaStore';
import { SavedMediaGalleryView } from './SavedMediaGalleryView';
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';

type EditorTabId = 'background' | 'size' | 'text';
type FontScaleOption = 'small' | 'medium' | 'large';

const FONT_SCALE_VALUES: Record<FontScaleOption, number> = {
  small: 0.86,
  medium: 1,
  large: 1.15,
};

export type MediaFormatPresetId = 'reels' | 'story' | 'video' | 'square' | 'portrait';

interface MediaFormatPreset {
  id: MediaFormatPresetId;
  ratioLabel: string;
  labels: Record<LanguageCode, string>;
  width: number;
  height: number;
  storySafePadding?: boolean;
}

const FORMAT_PRESETS: MediaFormatPreset[] = [
  {
    id: 'reels',
    ratioLabel: '9:16',
    labels: {
      ar: 'ريلز',
      en: 'Reels',
      fr: 'Reels',
      es: 'Reels',
      tr: 'Reels',
      ur: 'ریلز',
      id: 'Reels',
    },
    width: 1080,
    height: 1920,
  },
  {
    id: 'story',
    ratioLabel: '9:16',
    labels: {
      ar: 'قصة',
      en: 'Story',
      fr: 'Story',
      es: 'Historia',
      tr: 'Hikâye',
      ur: 'اسٹوری',
      id: 'Story',
    },
    width: 1080,
    height: 1920,
    storySafePadding: true,
  },
  {
    id: 'video',
    ratioLabel: '16:9',
    labels: {
      ar: 'فيديو',
      en: 'Video',
      fr: 'Vidéo',
      es: 'Video',
      tr: 'Video',
      ur: 'ویڈیو',
      id: 'Video',
    },
    width: 1920,
    height: 1080,
  },
  {
    id: 'square',
    ratioLabel: '1:1',
    labels: {
      ar: 'مربع',
      en: 'Square',
      fr: 'Carré',
      es: 'Cuadrado',
      tr: 'Kare',
      ur: 'مربع',
      id: 'Persegi',
    },
    width: 1080,
    height: 1080,
  },
  {
    id: 'portrait',
    ratioLabel: '4:5',
    labels: {
      ar: 'منشور',
      en: 'Post',
      fr: 'Post',
      es: 'Post',
      tr: 'Gönderi',
      ur: 'پوسٹ',
      id: 'Post',
    },
    width: 1080,
    height: 1350,
  },
];

interface RenderableToken {
  text: string;
  wordIndex: number; // -1 for standalone punctuation
  isWord: boolean;
}

interface PositionedCanvasToken {
  wordIndex: number;
  isWord: boolean;
  text: string;
  centerX: number;
  centerY: number;
  width: number;
}

interface DhikrCanvasLayout {
  fontSize: number;
  lineHeight: number;
  tokens: PositionedCanvasToken[];
  refLines: string[];
  refFontSize: number;
  refBoxTop: number;
  refBoxWidth: number;
  refBoxHeight: number;
  refLabel: string;
  titleFontSize: number;
  titleCenterY: number;
  dividerY: number;
  signatureFontSize: number;
  signatureCenterY: number;
}

interface SmoothedDroplet {
  x: number;
  y: number;
  w: number;
  h: number;
  opacity: number;
}

interface ScenePalette {
  accentHex: string;
  accentRgb: string;
  goldHex: string;
  goldRgb: string;
}

function hexToRgbTriplet(hex: string, fallback = '52, 211, 153'): string {
  const clean = hex.trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return `${r}, ${g}, ${b}`;
    }
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return `${r}, ${g}, ${b}`;
    }
  }
  return fallback;
}

function resolveScenePalette(sceneId: AmbientSceneId, liveTheme: LiveThemeColors): ScenePalette {
  if (sceneId === 'fog' || sceneId === 'custom') {
    return {
      accentHex: liveTheme.accent,
      accentRgb: liveTheme.accentRgb,
      goldHex: liveTheme.gold,
      goldRgb: liveTheme.goldRgb,
    };
  }
  const preset = getAmbientScenePreset(sceneId);
  return {
    accentHex: preset.accentHex,
    accentRgb: hexToRgbTriplet(preset.accentHex, liveTheme.accentRgb),
    goldHex: preset.goldHex,
    goldRgb: hexToRgbTriplet(preset.goldHex, liveTheme.goldRgb),
  };
}

/**
 * Group segments into visual RTL tokens while PRESERVING every punctuation mark,
 * Arabic guillemet (« »), comma (،), colon, parentheses, etc. — matching Cinema Focus verbatim.
 */
function buildVisualTokens(
  segments: ReturnType<typeof buildDhikrWordSegments>['segments']
): RenderableToken[] {
  const tokens: RenderableToken[] = [];
  let pendingPrefix = '';

  for (const seg of segments) {
    if (!seg.text) continue;
    if (/^\s+$/.test(seg.text)) {
      continue;
    }

    if (seg.isWord && seg.wordIndex >= 0) {
      tokens.push({
        text: `${pendingPrefix}${seg.text}`,
        wordIndex: seg.wordIndex,
        isWord: true,
      });
      pendingPrefix = '';
    } else {
      const cleaned = seg.text.trim();
      if (!cleaned) continue;
      // Closing punctuation attaches to previous word; opening marks prefix next word
      if (/^[»)،.:؛!?\])}]+/.test(cleaned) && tokens.length > 0) {
        const last = tokens[tokens.length - 1];
        last.text = `${last.text}${cleaned}`;
      } else if (/^[«(\[{]+$/.test(cleaned)) {
        pendingPrefix = `${pendingPrefix}${cleaned}`;
      } else if (tokens.length > 0) {
        const last = tokens[tokens.length - 1];
        last.text = `${last.text} ${cleaned}`;
      } else {
        tokens.push({ text: cleaned, wordIndex: -1, isWord: false });
      }
    }
  }

  if (pendingPrefix && tokens.length > 0) {
    tokens[tokens.length - 1].text = `${tokens[tokens.length - 1].text}${pendingPrefix}`;
  }
  return tokens;
}

function wrapTextGeneric(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function computeDhikrCanvasLayout(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  segments: ReturnType<typeof buildDhikrWordSegments>['segments'],
  reference: string | undefined,
  refLabel: string,
  isStorySafe: boolean,
  showTitle: boolean,
  showSignature: boolean,
  fontScaleMultiplier = 1
): DhikrCanvasLayout {
  const visualTokens = buildVisualTokens(segments);
  const unit = Math.min(width, height) / 720;
  const padX = Math.round(width * 0.085);
  const maxTextW = width - padX * 2;
  const topSafe = Math.round(height * (isStorySafe ? 0.12 : 0.075));
  const bottomSafe = Math.round(height * (isStorySafe ? 0.12 : 0.075));

  const titleFontSize = Math.max(19, Math.round(25 * unit));
  const titleBlockH = showTitle ? Math.round(titleFontSize * 1.95) : 0;
  const gapTitleToText = showTitle ? Math.round(height * 0.032) : 0;

  const signatureFontSize = Math.max(15, Math.round(19 * unit));
  const signatureBlockH = showSignature ? Math.round(signatureFontSize * 2.55) : 0;

  const refFontSize = Math.max(18, Math.round(21.5 * unit));
  ctx.font = `500 ${refFontSize}px "Cairo", system-ui, sans-serif`;
  const refMaxBoxW = Math.min(maxTextW, Math.round(width * 0.86));
  const refPadX = Math.round(28 * unit);
  const refInnerMaxW = Math.max(140, refMaxBoxW - refPadX * 2);

  const combinedRef = reference ? `${refLabel}: ${reference}` : '';
  const rawRefLines = combinedRef ? wrapTextGeneric(ctx, combinedRef, refInnerMaxW) : [];
  const refLines = rawRefLines.slice(0, 3);
  if (rawRefLines.length > 3 && refLines[2]) {
    refLines[2] = `${refLines[2].slice(0, Math.max(6, refLines[2].length - 3))}...`;
  }

  let widestRefLine = 0;
  for (const rl of refLines) {
    widestRefLine = Math.max(widestRefLine, ctx.measureText(rl).width);
  }
  const refBoxWidth =
    refLines.length > 0
      ? Math.min(refMaxBoxW, Math.max(Math.round(refMaxBoxW * 0.56), widestRefLine + refPadX * 2))
      : Math.min(refMaxBoxW, Math.round(width * 0.6));

  const refLineH = Math.round(refFontSize * 1.56);
  const refPadY = Math.round(refFontSize * 0.72);
  const refBoxHeight =
    refLines.length > 0 ? refLines.length * refLineH + refPadY * 2 + Math.round(6 * unit) : 0;

  const gapBetweenTextAndRef = Math.round(height * 0.03);
  const gapToSignature = showSignature ? Math.round(height * 0.028) : 0;
  const availCenterH = Math.max(
    160,
    height -
      topSafe -
      bottomSafe -
      titleBlockH -
      gapTitleToText -
      (refBoxHeight > 0 ? gapBetweenTextAndRef + refBoxHeight : 0) -
      (signatureBlockH > 0 ? gapToSignature + signatureBlockH : 0)
  );

  // Match Cinema Focus's graceful Amiri 400 sizing scaled by user preference
  const baseFont = Math.round(Math.min(width * 0.072, height * 0.056) * fontScaleMultiplier);
  const minFont = Math.max(20, Math.round(Math.min(width, height) * 0.028));

  let chosenFont = minFont;
  let chosenLines: Array<Array<{ wordIndex: number; isWord: boolean; text: string; width: number }>> =
    [];
  let chosenLineHeight = Math.round(chosenFont * 2.02);
  let chosenSpaceW = 10;

  for (let fs = baseFont; fs >= minFont; fs -= 2) {
    ctx.font = `400 ${fs}px "Amiri", "Traditional Arabic", serif`;
    const spaceW = Math.max(6, ctx.measureText(' ').width * 1.25);
    const lines: Array<Array<{ wordIndex: number; isWord: boolean; text: string; width: number }>> =
      [];
    let currentLine: Array<{ wordIndex: number; isWord: boolean; text: string; width: number }> = [];
    let currentW = 0;

    for (const tok of visualTokens) {
      const w = ctx.measureText(tok.text).width;
      const needed = currentLine.length === 0 ? w : currentW + spaceW + w;
      if (currentLine.length > 0 && needed > maxTextW) {
        lines.push(currentLine);
        currentLine = [{ wordIndex: tok.wordIndex, isWord: tok.isWord, text: tok.text, width: w }];
        currentW = w;
      } else {
        currentLine.push({ wordIndex: tok.wordIndex, isWord: tok.isWord, text: tok.text, width: w });
        currentW = needed;
      }
    }
    if (currentLine.length > 0) {
      lines.push(currentLine);
    }

    const lh = Math.round(fs * 2.02);
    const totalH = lines.length * lh;
    if (totalH <= availCenterH || fs === minFont) {
      chosenFont = fs;
      chosenLines = lines;
      chosenLineHeight = lh;
      chosenSpaceW = spaceW;
      break;
    }
  }

  const totalTextH = chosenLines.length * chosenLineHeight;
  // Keep Title + Dhikr + Source + (Hisn al-Muslim · Reciter) tightly grouped around the visual center
  const groupTotalH =
    titleBlockH +
    gapTitleToText +
    totalTextH +
    (refBoxHeight > 0 ? gapBetweenTextAndRef + refBoxHeight : 0) +
    (signatureBlockH > 0 ? gapToSignature + signatureBlockH : 0);

  const groupTopY = topSafe + Math.max(0, (height - topSafe - bottomSafe - groupTotalH) / 2);
  const titleCenterY = groupTopY + titleFontSize * 0.56;
  const dividerY = groupTopY + titleFontSize * 1.48;
  const textTopY = groupTopY + titleBlockH + gapTitleToText;
  const firstLineY = textTopY + chosenLineHeight * 0.54;

  const positioned: PositionedCanvasToken[] = [];
  chosenLines.forEach((line, lineIdx) => {
    const lineTotalW =
      line.reduce((acc, item) => acc + item.width, 0) +
      chosenSpaceW * Math.max(0, line.length - 1);
    const centerX = width / 2;
    let cursorRight = centerX + lineTotalW / 2;
    const rowY = firstLineY + lineIdx * chosenLineHeight;

    for (const item of line) {
      const wLeft = cursorRight - item.width;
      const wCenterX = (wLeft + cursorRight) / 2;
      positioned.push({
        wordIndex: item.wordIndex,
        isWord: item.isWord,
        text: item.text,
        centerX: wCenterX,
        centerY: rowY,
        width: item.width,
      });
      cursorRight = wLeft - chosenSpaceW;
    }
  });

  const refBoxTop =
    textTopY + totalTextH + (refBoxHeight > 0 ? gapBetweenTextAndRef : Math.round(height * 0.026));
  const afterRefY = refBoxHeight > 0 ? refBoxTop + refBoxHeight : textTopY + totalTextH;
  const signatureCenterY = afterRefY + gapToSignature + signatureFontSize * 0.56;

  return {
    fontSize: chosenFont,
    lineHeight: chosenLineHeight,
    tokens: positioned,
    refLines,
    refFontSize,
    refBoxTop,
    refBoxWidth,
    refBoxHeight,
    refLabel,
    titleFontSize,
    titleCenterY,
    dividerY,
    signatureFontSize,
    signatureCenterY,
  };
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Draw the exact crystal liquid water-droplet lens matching `.cinema-water-droplet-lens`
 * in src/index.css: translucent multi-stop glass body, dual meniscus rings, soft aura glow,
 * and curved white top-start specular dew highlight.
 */
function drawLiquidWaterDroplet(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pillW: number,
  pillH: number,
  opacity: number,
  palette: ScenePalette,
  unit: number
): void {
  if (opacity <= 0.01 || pillW <= 4 || pillH <= 4) return;
  const px = cx - pillW / 2;
  const py = cy - pillH / 2;
  const radius = pillH / 2;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, opacity));

  // 1. Outer ambient glow & drop shadow
  ctx.save();
  ctx.shadowColor = `rgba(${palette.accentRgb}, 0.55)`;
  ctx.shadowBlur = 28 * unit;
  ctx.shadowOffsetY = 8 * unit;
  const glassBody = ctx.createRadialGradient(
    cx - pillW * 0.22,
    cy - pillH * 0.26,
    pillH * 0.06,
    cx,
    cy,
    Math.max(pillW, pillH) * 0.72
  );
  glassBody.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  glassBody.addColorStop(0.45, `rgba(${palette.accentRgb}, 0.24)`);
  glassBody.addColorStop(0.85, `rgba(${palette.goldRgb}, 0.16)`);
  glassBody.addColorStop(1, `rgba(${palette.accentRgb}, 0.11)`);
  ctx.fillStyle = glassBody;
  drawRoundedRectPath(ctx, px, py, pillW, pillH, radius);
  ctx.fill();
  ctx.restore();

  // 2. Inner golden-cyan rim highlight
  const innerRim = ctx.createLinearGradient(px, py, px, py + pillH);
  innerRim.addColorStop(0, 'rgba(255, 255, 255, 0.58)');
  innerRim.addColorStop(0.35, 'rgba(255, 255, 255, 0.1)');
  innerRim.addColorStop(1, `rgba(${palette.accentRgb}, 0.34)`);
  ctx.strokeStyle = innerRim;
  ctx.lineWidth = Math.max(1.2, 2.2 * unit);
  drawRoundedRectPath(ctx, px + unit, py + unit, pillW - unit * 2, pillH - unit * 2, radius);
  ctx.stroke();

  // 3. Outer colored meniscus halo ring
  ctx.strokeStyle = `rgba(${palette.accentRgb}, 0.28)`;
  ctx.lineWidth = Math.max(2, 3.8 * unit);
  drawRoundedRectPath(ctx, px - unit * 1.5, py - unit * 1.5, pillW + unit * 3, pillH + unit * 3, radius + unit * 1.5);
  ctx.stroke();

  // 4. Crisp outer white water-surface meniscus
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
  ctx.lineWidth = Math.max(1.2, 1.7 * unit);
  drawRoundedRectPath(ctx, px, py, pillW, pillH, radius);
  ctx.stroke();

  // 5. Specular curved dew highlight droplet (top-start matching ::after)
  const specW = Math.min(pillW * 0.32, pillH * 0.72);
  const specH = pillH * 0.24;
  const specCx = px + pillW * 0.25;
  const specCy = py + pillH * 0.26;
  const specGrad = ctx.createRadialGradient(specCx, specCy, 0, specCx, specCy, Math.max(specW, specH) * 0.7);
  specGrad.addColorStop(0, 'rgba(255, 255, 255, 0.82)');
  specGrad.addColorStop(0.6, 'rgba(255, 255, 255, 0.24)');
  specGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = specGrad;
  ctx.beginPath();
  ctx.ellipse(specCx, specCy, specW / 2, specH / 2, -0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawDhikrExportFrame(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  sceneId: AmbientSceneId,
  timeSec: number,
  chapterTitle: string,
  reciterName: string,
  layout: DhikrCanvasLayout,
  activeWordIdx: number,
  readThroughIdx: number,
  progressRatio: number | null,
  dropletState: SmoothedDroplet | null,
  isRtl: boolean,
  showTitle: boolean,
  showSignature: boolean,
  liveTheme: LiveThemeColors,
  customMedia: HTMLImageElement | HTMLVideoElement | null,
  customStyle: CustomBackgroundStyle,
  contentOpacity = 1
): void {
  const unit = Math.min(width, height) / 720;
  const palette = resolveScenePalette(sceneId, liveTheme);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // 1. Background layer (Custom uploaded Photo/Video OR live-rendered atmospheric scene)
  let drewCustom = false;
  if (sceneId === 'custom' && customMedia) {
    drewCustom = drawMediaCover(
      ctx,
      customMedia,
      width,
      height,
      customStyle.blur,
      customStyle.dim
    );
  }
  if (!drewCustom) {
    drawAmbientScene(
      ctx,
      width,
      height,
      sceneId === 'custom' ? 'fog' : sceneId,
      timeSec,
      1,
      liveTheme
    );
  }

  if (contentOpacity < 0.999) {
    ctx.globalAlpha = Math.max(0, Math.min(1, contentOpacity));
  }

  // Chapter Title positioned close to the center directly above the dhikr text
  if (showTitle && chapterTitle) {
    ctx.save();
    ctx.font = `700 ${layout.titleFontSize}px "Cairo", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.fillStyle = palette.goldHex;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 14 * unit;
    ctx.fillText(chapterTitle, width / 2, layout.titleCenterY, width * 0.82);

    const divW = Math.min(width * 0.24, 170 * unit);
    const divGrad = ctx.createLinearGradient(
      width / 2 - divW / 2,
      layout.dividerY,
      width / 2 + divW / 2,
      layout.dividerY
    );
    divGrad.addColorStop(0, 'rgba(255,255,255,0)');
    divGrad.addColorStop(0.5, palette.goldHex);
    divGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.shadowBlur = 0;
    ctx.strokeStyle = divGrad;
    ctx.lineWidth = Math.max(1.2, 1.8 * unit);
    ctx.beginPath();
    ctx.moveTo(width / 2 - divW / 2, layout.dividerY);
    ctx.lineTo(width / 2 + divW / 2, layout.dividerY);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Smoothly animated Crystal Liquid Water-Droplet Lens behind currently spoken word
  if (dropletState && dropletState.opacity > 0.02) {
    drawLiquidWaterDroplet(
      ctx,
      dropletState.x,
      dropletState.y,
      dropletState.w,
      dropletState.h,
      dropletState.opacity,
      palette,
      unit
    );
  } else if (activeWordIdx >= 0) {
    const activeToken = layout.tokens.find((t) => t.isWord && t.wordIndex === activeWordIdx);
    if (activeToken) {
      drawLiquidWaterDroplet(
        ctx,
        activeToken.centerX,
        activeToken.centerY - layout.fontSize * 0.04,
        activeToken.width + Math.max(16 * unit, layout.fontSize * 0.42),
        layout.fontSize * 1.44,
        1,
        palette,
        unit
      );
    }
  }

  // 3. Arabic Dhikr Text — exact Amiri 400 matching Cinema Focus word-for-word & punctuation-for-punctuation
  ctx.save();
  ctx.font = `400 ${layout.fontSize}px "Amiri", "Traditional Arabic", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.direction = 'rtl';

  for (const tok of layout.tokens) {
    const isCurrent = activeWordIdx >= 0 && tok.isWord && tok.wordIndex === activeWordIdx;
    const isRead = activeWordIdx >= 0 && tok.isWord && tok.wordIndex <= readThroughIdx;

    if (isCurrent) {
      ctx.fillStyle = palette.accentHex;
      ctx.shadowColor = `rgba(${palette.accentRgb}, 0.85)`;
      ctx.shadowBlur = 24 * unit;
      ctx.fillText(tok.text, tok.centerX, tok.centerY);
      // Second soft halo pass to match Cinema Focus CSS double text-shadow
      ctx.shadowBlur = 12 * unit;
      ctx.fillText(tok.text, tok.centerX, tok.centerY);
    } else if (isRead) {
      ctx.fillStyle = `rgba(${palette.accentRgb}, 0.86)`;
      ctx.shadowColor = `rgba(${palette.accentRgb}, 0.25)`;
      ctx.shadowBlur = 10 * unit;
      ctx.fillText(tok.text, tok.centerX, tok.centerY);
    } else {
      ctx.fillStyle = '#FFFFFF';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
      ctx.shadowBlur = 18 * unit;
      ctx.shadowOffsetY = 2 * unit;
      ctx.fillText(tok.text, tok.centerX, tok.centerY);
      ctx.shadowOffsetY = 0;
    }
  }
  ctx.restore();

  // 4. Exact Source & Takhrij Frosted Strip + Slim Bottom Gradient Progress Bar (matches Cinema Focus!)
  if (layout.refLines.length > 0 || progressRatio !== null) {
    const cardW = layout.refBoxWidth;
    const cardX = (width - cardW) / 2;
    const barH = Math.max(4, Math.round(5.5 * unit));
    const boxH =
      layout.refLines.length > 0
        ? layout.refBoxHeight
        : progressRatio !== null
        ? barH + Math.round(2 * unit)
        : 0;
    const boxY = layout.refBoxTop;
    const cornerR = Math.round(20 * unit);

    if (boxH > 0) {
      ctx.save();
      drawRoundedRectPath(ctx, cardX, boxY, cardW, boxH, cornerR);
      if (layout.refLines.length > 0) {
        ctx.fillStyle = 'rgba(8, 12, 20, 0.44)';
        ctx.fill();
        ctx.strokeStyle = `rgba(${palette.goldRgb}, 0.34)`;
        ctx.lineWidth = Math.max(1.1, 1.5 * unit);
        ctx.stroke();
      }
      ctx.clip();

      if (layout.refLines.length > 0) {
        const lineStep = Math.round(layout.refFontSize * 1.56);
        const startY = boxY + Math.round(layout.refFontSize * 1.15);
        ctx.font = `500 ${layout.refFontSize}px "Cairo", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.direction = 'rtl';

        layout.refLines.forEach((line, idx) => {
          const ly = startY + idx * lineStep;
          const prefix = `${layout.refLabel}: `;
          if (idx === 0 && line.startsWith(prefix)) {
            const rest = line.slice(prefix.length);
            ctx.font = `700 ${layout.refFontSize}px "Cairo", system-ui, sans-serif`;
            const prefW = ctx.measureText(prefix).width;
            ctx.font = `500 ${layout.refFontSize}px "Cairo", system-ui, sans-serif`;
            const restW = ctx.measureText(rest).width;
            const totalW = prefW + restW;
            const rightEdge = width / 2 + totalW / 2;

            ctx.textAlign = 'right';
            ctx.fillStyle = palette.goldHex;
            ctx.font = `700 ${layout.refFontSize}px "Cairo", system-ui, sans-serif`;
            ctx.fillText(prefix, rightEdge, ly);

            ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
            ctx.font = `500 ${layout.refFontSize}px "Cairo", system-ui, sans-serif`;
            ctx.fillText(rest, rightEdge - prefW, ly);
            ctx.textAlign = 'center';
          } else {
            ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
            ctx.fillText(line, width / 2, ly);
          }
        });
      }

      // Slim progress bar integrated cleanly at the bottom edge of the Source & Takhrij bar
      if (progressRatio !== null) {
        const barY = boxY + boxH - barH;
        const pct = Math.max(0, Math.min(1, progressRatio));
        ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.fillRect(cardX, barY, cardW, barH);
        const barGrad = ctx.createLinearGradient(cardX, barY, cardX + cardW, barY);
        barGrad.addColorStop(0, palette.accentHex);
        barGrad.addColorStop(1, palette.goldHex);
        ctx.fillStyle = barGrad;
        ctx.fillRect(cardX, barY, cardW * pct, barH);
      }

      ctx.restore();
    }
  }

  // Signature directly beneath the Dhikr / Source block: "الكتاب: حصن المسلم  ·  القارئ: اسم القارئ"
  if (showSignature) {
    const sigFs = layout.signatureFontSize;
    const bookLabel = 'الكتاب: ';
    const brandText = 'حصن المسلم';
    const sepText = '  ·  ';
    const reciterLabel = 'القارئ: ';
    const cleanReciter = (reciterName || '').trim();
    const hasReciter = cleanReciter.length > 0;

    const drawRtlSegments = (
      segs: Array<{ text: string; font: string; color: string; maxW?: number }>,
      centerY: number
    ) => {
      const widths = segs.map((s) => {
        ctx.font = s.font;
        const measured = ctx.measureText(s.text).width;
        return s.maxW ? Math.min(measured, s.maxW) : measured;
      });
      const totalW = widths.reduce((sum, w) => sum + w, 0);
      let cursorRight = width / 2 + totalW / 2;
      ctx.textAlign = 'right';
      ctx.direction = 'rtl';
      segs.forEach((s, idx) => {
        ctx.font = s.font;
        ctx.fillStyle = s.color;
        if (s.maxW) {
          ctx.fillText(s.text, cursorRight, centerY, s.maxW);
        } else {
          ctx.fillText(s.text, cursorRight, centerY);
        }
        cursorRight -= widths[idx];
      });
    };

    const labelFont = `500 ${sigFs}px "Cairo", system-ui, sans-serif`;
    const brandFont = `700 ${sigFs}px "Cairo", system-ui, sans-serif`;
    const sepFont = `600 ${sigFs}px "Cairo", system-ui, sans-serif`;
    const reciterFont = `600 ${sigFs}px "Cairo", system-ui, sans-serif`;
    const labelColor = 'rgba(255, 255, 255, 0.72)';
    const brandColor = `rgba(${palette.goldRgb}, 0.96)`;
    const sepColor = 'rgba(255, 255, 255, 0.45)';
    const reciterColor = 'rgba(255, 255, 255, 0.94)';

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 12 * unit;

    const maxSigW = width * 0.88;

    if (hasReciter) {
      ctx.font = labelFont;
      const bookLabelW = ctx.measureText(bookLabel).width;
      const reciterLabelW = ctx.measureText(reciterLabel).width;
      ctx.font = brandFont;
      const brandW = ctx.measureText(brandText).width;
      ctx.font = sepFont;
      const sepW = ctx.measureText(sepText).width;
      ctx.font = reciterFont;
      const reciterW = ctx.measureText(cleanReciter).width;

      const singleLineW = bookLabelW + brandW + sepW + reciterLabelW + reciterW;

      if (singleLineW <= maxSigW) {
        drawRtlSegments(
          [
            { text: bookLabel, font: labelFont, color: labelColor },
            { text: brandText, font: brandFont, color: brandColor },
            { text: sepText, font: sepFont, color: sepColor },
            { text: reciterLabel, font: labelFont, color: labelColor },
            { text: cleanReciter, font: reciterFont, color: reciterColor },
          ],
          layout.signatureCenterY
        );
      } else {
        const lineGap = Math.round(sigFs * 1.48);
        const topLineY = layout.signatureCenterY - Math.round(lineGap * 0.12);
        const bottomLineY = topLineY + lineGap;
        drawRtlSegments(
          [
            { text: bookLabel, font: labelFont, color: labelColor },
            { text: brandText, font: brandFont, color: brandColor },
          ],
          topLineY
        );
        drawRtlSegments(
          [
            { text: reciterLabel, font: labelFont, color: labelColor },
            {
              text: cleanReciter,
              font: reciterFont,
              color: reciterColor,
              maxW: Math.max(80, maxSigW - reciterLabelW),
            },
          ],
          bottomLineY
        );
      }
    } else {
      drawRtlSegments(
        [
          { text: bookLabel, font: labelFont, color: labelColor },
          { text: brandText, font: brandFont, color: brandColor },
        ],
        layout.signatureCenterY
      );
    }
    ctx.restore();
  }

  ctx.restore();
}

function advanceDropletSpring(
  current: SmoothedDroplet | null,
  targetWordIdx: number,
  layout: DhikrCanvasLayout,
  unit: number
): SmoothedDroplet | null {
  const token =
    targetWordIdx >= 0 ? layout.tokens.find((t) => t.isWord && t.wordIndex === targetWordIdx) : null;
  if (!token) {
    if (!current || current.opacity <= 0.02) return null;
    return { ...current, opacity: current.opacity * 0.78 };
  }

  const targetX = token.centerX;
  const targetY = token.centerY - layout.fontSize * 0.04;
  const targetW = token.width + Math.max(16 * unit, layout.fontSize * 0.42);
  const targetH = layout.fontSize * 1.44;

  if (!current || current.opacity < 0.05) {
    return { x: targetX, y: targetY, w: targetW, h: targetH, opacity: 0.42 };
  }
  const lerp = 0.28;
  return {
    x: current.x + (targetX - current.x) * lerp,
    y: current.y + (targetY - current.y) * lerp,
    w: current.w + (targetW - current.w) * lerp,
    h: current.h + (targetH - current.h) * lerp,
    opacity: current.opacity + (1 - current.opacity) * 0.3,
  };
}

function selectSupportedVideoMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const candidates = [
    'video/mp4;codecs=avc1.640028,mp4a.40.2',
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Ignore
    }
  }
  return '';
}

async function ensureCanvasFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    await Promise.allSettled([
      document.fonts.load('400 56px "Amiri"'),
      document.fonts.load('500 24px "Cairo"'),
      document.fonts.load('700 24px "Cairo"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Ignore font loader issues
  }
}

interface DhikrMediaExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  chapter: Chapter;
  item: DhikrItem;
  language: LanguageCode;
  ambientScene: AmbientSceneId;
  onChangeAmbientScene: (scene: AmbientSceneId) => void;
  initialMultiSelectOpen?: boolean;
}

export const DhikrMediaExportModal: React.FC<DhikrMediaExportModalProps> = ({
  isOpen,
  onClose,
  chapter,
  item,
  language,
  ambientScene,
  onChangeAmbientScene,
  initialMultiSelectOpen = false,
}) => {
  const isRtl = isRtlLanguage(language);
  const audio = useDhikrAudio();
  const hasMultipleDhikrs = chapter.items.length > 1;
  const [previewItemId, setPreviewItemId] = useState<number>(item.id);
  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([item.id]);
  const [isDhikrListOpen, setIsDhikrListOpen] = useState<boolean>(
    Boolean(initialMultiSelectOpen && chapter.items.length > 1)
  );
  const [formatId, setFormatId] = useState<MediaFormatPresetId>('reels');
  const [activeTab, setActiveTab] = useState<EditorTabId>('background');
  const [modalView, setModalView] = useState<'editor' | 'saved'>('editor');
  const [showTitle, setShowTitle] = useState(true);
  const [showSignature, setShowSignature] = useState(true);
  const [fontScaleOption, setFontScaleOption] = useState<FontScaleOption>('medium');
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [isPreviewAutoCycle, setIsPreviewAutoCycle] = useState(true);
  const [previewPlayIndex, setPreviewPlayIndex] = useState<{ current: number; total: number } | null>(null);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [videoProgressPct, setVideoProgressPct] = useState(0);
  const [batchProgress, setBatchProgress] = useState<{
    kind: 'image' | 'video';
    current: number;
    total: number;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<SavedMediaEntry[]>([]);
  const [readyVideoResult, setReadyVideoResult] = useState<{
    blob: Blob;
    filename: string;
    mimeType: string;
    savedToGallery: boolean;
  } | null>(null);
  const [lastBatchSavedCount, setLastBatchSavedCount] = useState(0);

  // User-uploaded custom background state
  const [customBgInfo, setCustomBgInfo] = useState<{
    url: string;
    kind: CustomBackgroundKind;
    name: string;
  } | null>(null);
  const [customBgStyle, setCustomBgStyle] = useState<CustomBackgroundStyle>(() =>
    loadCustomBackgroundStyle()
  );
  const [isLoadingCustomBg, setIsLoadingCustomBg] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const customImageElRef = useRef<HTMLImageElement | null>(null);
  const customVideoElRef = useRef<HTMLVideoElement | null>(null);
  const customBgStyleRef = useRef(customBgStyle);
  customBgStyleRef.current = customBgStyle;
  const liveThemeRef = useRef<LiveThemeColors>(readLiveThemeColors());

  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const layoutCacheRef = useRef<{
    key: string;
    layout: DhikrCanvasLayout;
  } | null>(null);
  const previewDropletRef = useRef<SmoothedDroplet | null>(null);
  const playbackStateRef = useRef<{
    active: boolean;
    activeWordIdx: number;
    readThroughIdx: number;
    progressRatio: number | null;
  }>({
    active: false,
    activeWordIdx: -1,
    readThroughIdx: -1,
    progressRatio: null,
  });
  const sessionCleanupRef = useRef<(() => void) | null>(null);
  const batchAbortRef = useRef(false);
  const previewFadeStartRef = useRef<number>(0);

  useBodyScrollLock(isOpen);

  // Load saved custom background from IndexedDB on open
  useEffect(() => {
    if (!isOpen) return;
    liveThemeRef.current = readLiveThemeColors();
    setCustomBgStyle(loadCustomBackgroundStyle());

    let cancelled = false;
    let activeUrl: string | null = null;

    const hydrate = async () => {
      const rec = await loadCustomBackground();
      if (cancelled) return;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
        activeUrl = null;
      }
      if (!rec) {
        customImageElRef.current = null;
        customVideoElRef.current = null;
        setCustomBgInfo(null);
        return;
      }
      activeUrl = URL.createObjectURL(rec.blob);
      setCustomBgInfo({ url: activeUrl, kind: rec.kind, name: rec.name });
    };

    void hydrate();
    return () => {
      cancelled = true;
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [isOpen]);

  // Instantiate offscreen <img> or looping <video> element for Canvas drawing
  useEffect(() => {
    if (!customBgInfo) {
      customImageElRef.current = null;
      if (customVideoElRef.current) {
        customVideoElRef.current.pause();
        customVideoElRef.current = null;
      }
      return;
    }

    if (customBgInfo.kind === 'image') {
      if (customVideoElRef.current) {
        customVideoElRef.current.pause();
        customVideoElRef.current = null;
      }
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        customImageElRef.current = img;
      };
      img.src = customBgInfo.url;
      return () => {
        customImageElRef.current = null;
      };
    }

    // Video background
    customImageElRef.current = null;
    const vid = document.createElement('video');
    vid.src = customBgInfo.url;
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.preload = 'auto';
    customVideoElRef.current = vid;
    void vid.play().catch(() => {});

    return () => {
      vid.pause();
      vid.src = '';
      if (customVideoElRef.current === vid) {
        customVideoElRef.current = null;
      }
    };
  }, [customBgInfo]);

  const stopAnyActiveMediaSession = useCallback(() => {
    batchAbortRef.current = true;
    if (sessionCleanupRef.current) {
      sessionCleanupRef.current();
      sessionCleanupRef.current = null;
    }
    playbackStateRef.current = {
      active: false,
      activeWordIdx: -1,
      readThroughIdx: -1,
      progressRatio: null,
    };
    previewDropletRef.current = null;
    setIsPreviewPlaying(false);
    setPreviewPlayIndex(null);
    setIsRecordingVideo(false);
    setIsExportingImage(false);
    setBatchProgress(null);
    setVideoProgressPct(0);
  }, []);

  const handleClose = useCallback(() => {
    stopAnyActiveMediaSession();
    onClose();
  }, [stopAnyActiveMediaSession, onClose]);

  useBackCloseHandler(isOpen, handleClose);

  const refreshSavedMedia = useCallback(async () => {
    const list = await listSavedMedia();
    setSavedItems(list);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopAnyActiveMediaSession();
      setReadyVideoResult(null);
      setLastBatchSavedCount(0);
      setStatusMessage(null);
      setErrorMessage(null);
      setModalView('editor');
      return;
    }
    setPreviewItemId(item.id);
    setSelectedItemIds([item.id]);
    setIsPreviewAutoCycle(true);
    setIsDhikrListOpen(Boolean(initialMultiSelectOpen && chapter.items.length > 1));
    void refreshSavedMedia();
  }, [isOpen, item.id, chapter.id, chapter.items.length, initialMultiSelectOpen, stopAnyActiveMediaSession, refreshSavedMedia]);

  useEffect(() => {
    return () => {
      stopAnyActiveMediaSession();
    };
  }, [stopAnyActiveMediaSession]);

  const activePreviewItem = useMemo(
    () => chapter.items.find((d) => d.id === previewItemId) ?? item,
    [chapter.items, previewItemId, item]
  );

  const selectedItems = useMemo(
    () => chapter.items.filter((d) => selectedItemIds.includes(d.id)),
    [chapter.items, selectedItemIds]
  );

  const activeSelectedIndex = useMemo(
    () => selectedItems.findIndex((d) => d.id === activePreviewItem.id),
    [selectedItems, activePreviewItem.id]
  );

  // Keep preview aligned with selected items and smoothly fade on transition
  useEffect(() => {
    if (!isOpen) return;
    if (selectedItems.length > 0 && !selectedItems.some((d) => d.id === previewItemId)) {
      setPreviewItemId(selectedItems[0].id);
      previewFadeStartRef.current = performance.now();
    }
  }, [isOpen, selectedItems, previewItemId]);

  useEffect(() => {
    previewFadeStartRef.current = performance.now();
    previewDropletRef.current = null;
  }, [activePreviewItem.id]);

  // Auto-advance preview sequentially when multiple adhkar are selected and idle
  useEffect(() => {
    if (
      !isOpen ||
      modalView !== 'editor' ||
      selectedItems.length <= 1 ||
      !isPreviewAutoCycle ||
      isPreviewPlaying ||
      isRecordingVideo ||
      isExportingImage
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setPreviewItemId((curId) => {
        const idx = selectedItems.findIndex((d) => d.id === curId);
        const nextIdx = idx >= 0 ? (idx + 1) % selectedItems.length : 0;
        return selectedItems[nextIdx]?.id ?? curId;
      });
    }, 3200);
    return () => window.clearInterval(timer);
  }, [
    isOpen,
    modalView,
    selectedItems,
    isPreviewAutoCycle,
    isPreviewPlaying,
    isRecordingVideo,
    isExportingImage,
  ]);

  const toggleDhikrSelection = useCallback(
    (dhikrId: number) => {
      const next = selectedItemIds.includes(dhikrId)
        ? selectedItemIds.filter((id) => id !== dhikrId)
        : [...selectedItemIds, dhikrId];
      setSelectedItemIds(next);
      if (next.length > 1) {
        setIsPreviewAutoCycle(true);
      }
    },
    [selectedItemIds]
  );

  const selectAllDhikrs = useCallback(() => {
    setSelectedItemIds(chapter.items.map((d) => d.id));
    if (chapter.items.length > 1) {
      setIsPreviewAutoCycle(true);
    }
  }, [chapter.items]);

  const selectOnlyInitialDhikr = useCallback(() => {
    setSelectedItemIds([item.id]);
    setPreviewItemId(item.id);
    setIsPreviewAutoCycle(true);
  }, [item.id]);

  const stepPreviewInSelection = useCallback(
    (delta: -1 | 1) => {
      if (selectedItems.length <= 1 || isRecordingVideo || isExportingImage) return;
      if (isPreviewPlaying) stopAnyActiveMediaSession();
      setIsPreviewAutoCycle(false);
      const curIdx = selectedItems.findIndex((d) => d.id === activePreviewItem.id);
      const baseIdx = curIdx >= 0 ? curIdx : 0;
      const nextIdx = (baseIdx + delta + selectedItems.length) % selectedItems.length;
      setPreviewItemId(selectedItems[nextIdx].id);
    },
    [selectedItems, activePreviewItem.id, isRecordingVideo, isExportingImage, isPreviewPlaying, stopAnyActiveMediaSession]
  );

  const activePreset = useMemo(
    () => FORMAT_PRESETS.find((f) => f.id === formatId) ?? FORMAT_PRESETS[0],
    [formatId]
  );

  const fontScaleValue = FONT_SCALE_VALUES[fontScaleOption];

  const activeReciterId = resolveEffectiveReciterId(
    audio.preferences.reciterId,
    chapter.id,
    activePreviewItem.id
  ).effectiveReciterId;

  const activeReciterName = useMemo(
    () => getReciterDisplayName(getAudioUiLabels(language), activeReciterId),
    [language, activeReciterId]
  );

  const chapterTitle = useMemo(
    () => getTranslatedChapterTitle(chapter.title, language),
    [chapter.title, language]
  );

  const refLabel = language === 'ar' ? 'التخريج والمصدر' : 'Source';

  const { segments } = useMemo(() => {
    const built = buildDhikrWordSegments(
      activePreviewItem.text,
      activeReciterId,
      chapter.id,
      activePreviewItem.id
    );
    const analyzed = dhikrAudioPlayer.getAnalyzedWordTimings(
      chapter.id,
      activePreviewItem,
      language,
      activeReciterId
    );
    return {
      segments: applyAnalyzedWordTimings(built.segments, analyzed),
    };
  }, [activePreviewItem, language, activeReciterId, chapter.id, audio.timingsVersion]);

  const getCustomMediaEl = useCallback((): HTMLImageElement | HTMLVideoElement | null => {
    if (customBgInfo?.kind === 'video') {
      const v = customVideoElRef.current;
      return v && v.readyState >= 2 ? v : null;
    }
    return customImageElRef.current;
  }, [customBgInfo?.kind]);

  const getOrComputeLayout = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      width: number,
      height: number,
      isStorySafe: boolean,
      displayTitle: boolean,
      displaySignature: boolean,
      scaleMul: number,
      segList = segments
    ): DhikrCanvasLayout => {
      const key = `${width}x${height}:${isStorySafe}:${displayTitle}:${displaySignature}:${scaleMul}:${chapter.id}:${activePreviewItem.id}`;
      if (layoutCacheRef.current && layoutCacheRef.current.key === key) {
        return layoutCacheRef.current.layout;
      }
      const layout = computeDhikrCanvasLayout(
        ctx,
        width,
        height,
        segList,
        activePreviewItem.reference,
        refLabel,
        isStorySafe,
        displayTitle,
        displaySignature,
        scaleMul
      );
      layoutCacheRef.current = { key, layout };
      return layout;
    },
    [segments, chapter.id, activePreviewItem.id, activePreviewItem.reference, refLabel]
  );

  const handleUploadCustomBackground = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      setIsLoadingCustomBg(true);
      setErrorMessage(null);
      try {
        const rec = await saveCustomBackgroundFile(file);
        const url = URL.createObjectURL(rec.blob);
        setCustomBgInfo((prev) => {
          if (prev) URL.revokeObjectURL(prev.url);
          return { url, kind: rec.kind, name: rec.name };
        });
        onChangeAmbientScene('custom');
        setStatusMessage(
          rec.kind === 'video' ? 'تم تعيين خلفية الفيديو بنجاح' : 'تم تعيين خلفية الصورة بنجاح'
        );
      } catch (err) {
        setErrorMessage(
          err instanceof Error ? err.message : 'تعذر قراءة ملف الخلفية المختار.'
        );
      } finally {
        setIsLoadingCustomBg(false);
      }
    },
    [onChangeAmbientScene]
  );

  const handleRemoveCustomBackground = useCallback(async () => {
    await clearCustomBackground();
    setCustomBgInfo((prev) => {
      if (prev) URL.revokeObjectURL(prev.url);
      return null;
    });
    if (ambientScene === 'custom') {
      onChangeAmbientScene('fog');
    }
  }, [ambientScene, onChangeAmbientScene]);

  const updateCustomStyleField = useCallback((patch: Partial<CustomBackgroundStyle>) => {
    setCustomBgStyle((prev) => {
      const next = { ...prev, ...patch };
      saveCustomBackgroundStyle(next);
      return next;
    });
  }, []);

  // Crisp Live Preview Loop (identical pixel proportions to Full HD export!)
  useEffect(() => {
    if (!isOpen) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    const startTs = performance.now();

    // Render preview at high internal resolution (66% of Full HD) so Arabic calligraphy looks razor sharp
    const previewScale = activePreset.width > activePreset.height ? 0.45 : 0.62;
    const pw = Math.round(activePreset.width * previewScale);
    const ph = Math.round(activePreset.height * previewScale);
    canvas.width = pw;
    canvas.height = ph;
    layoutCacheRef.current = null;
    previewDropletRef.current = null;

    void ensureCanvasFontsLoaded().then(() => {
      if (!cancelled) {
        layoutCacheRef.current = null;
      }
    });

    const unit = Math.min(pw, ph) / 720;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsedSec = (now - startTs) / 1000;
      const layout = getOrComputeLayout(
        ctx,
        pw,
        ph,
        Boolean(activePreset.storySafePadding),
        showTitle,
        showSignature,
        fontScaleValue
      );
      const pb = playbackStateRef.current;
      previewDropletRef.current = advanceDropletSpring(
        previewDropletRef.current,
        pb.active ? pb.activeWordIdx : -1,
        layout,
        unit
      );
      const fadeElapsed = previewFadeStartRef.current
        ? (now - previewFadeStartRef.current) / 240
        : 1;
      const contentAlpha = Math.max(0.15, Math.min(1, fadeElapsed));

      drawDhikrExportFrame(
        ctx,
        pw,
        ph,
        ambientScene,
        elapsedSec,
        chapterTitle,
        activeReciterName,
        layout,
        pb.active ? pb.activeWordIdx : -1,
        pb.active ? pb.readThroughIdx : -1,
        pb.active ? pb.progressRatio : null,
        previewDropletRef.current,
        isRtl,
        showTitle,
        showSignature,
        liveThemeRef.current,
        getCustomMediaEl(),
        customBgStyleRef.current,
        contentAlpha
      );
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [
    isOpen,
    modalView,
    activePreset,
    ambientScene,
    chapterTitle,
    activeReciterName,
    showTitle,
    showSignature,
    fontScaleValue,
    getOrComputeLayout,
    getCustomMediaEl,
    isRtl,
  ]);

  // Save crisp Image(s) BOTH in phone Gallery/Downloads AND inside the app offline library
  const handleDownloadImage = useCallback(async () => {
    if (isExportingImage || isRecordingVideo) return;
    if (selectedItems.length === 0) {
      setErrorMessage('اختر ذكراً واحداً على الأقل للحفظ');
      return;
    }

    batchAbortRef.current = false;
    setIsExportingImage(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setReadyVideoResult(null);
    setLastBatchSavedCount(0);

    const targets = selectedItems;
    const isBatch = targets.length > 1;
    let galleryCount = 0;
    let inAppCount = 0;
    let lastResult: {
      blob: Blob;
      filename: string;
      mimeType: string;
      savedToGallery: boolean;
    } | null = null;

    try {
      await ensureCanvasFontsLoaded();
      const audioLabels = getAudioUiLabels(language);

      for (let idx = 0; idx < targets.length; idx++) {
        if (batchAbortRef.current) break;
        const targetItem = targets[idx];
        setPreviewItemId(targetItem.id);
        setBatchProgress({ kind: 'image', current: idx + 1, total: targets.length });

        const targetReciterId = resolveEffectiveReciterId(
          audio.preferences.reciterId,
          chapter.id,
          targetItem.id
        ).effectiveReciterId;
        const targetReciterName = getReciterDisplayName(audioLabels, targetReciterId);
        const targetBuilt = buildDhikrWordSegments(
          targetItem.text,
          targetReciterId,
          chapter.id,
          targetItem.id
        );
        const targetAnalyzed = dhikrAudioPlayer.getAnalyzedWordTimings(
          chapter.id,
          targetItem,
          language,
          targetReciterId
        );
        const targetSegments = applyAnalyzedWordTimings(targetBuilt.segments, targetAnalyzed);

        const offscreen = document.createElement('canvas');
        offscreen.width = activePreset.width;
        offscreen.height = activePreset.height;
        const ctx = offscreen.getContext('2d');
        if (!ctx) throw new Error('تعذر تجهيز الصورة');

        const layout = computeDhikrCanvasLayout(
          ctx,
          offscreen.width,
          offscreen.height,
          targetSegments,
          targetItem.reference,
          refLabel,
          Boolean(activePreset.storySafePadding),
          showTitle,
          showSignature,
          fontScaleValue
        );

        drawDhikrExportFrame(
          ctx,
          offscreen.width,
          offscreen.height,
          ambientScene,
          4.2,
          chapterTitle,
          targetReciterName,
          layout,
          -1,
          -1,
          null,
          null,
          isRtl,
          showTitle,
          showSignature,
          liveThemeRef.current,
          getCustomMediaEl(),
          customBgStyleRef.current
        );

        const blob = await new Promise<Blob | null>((resolve) =>
          offscreen.toBlob((b) => resolve(b), 'image/png', 1)
        );
        if (!blob) throw new Error('تعذر إنشاء الصورة');

        const filename = `hisn-dhikr-${chapter.id}-${targetItem.id}-${activePreset.id}-${Date.now().toString(36)}.png`;
        const entryTitle = isBatch ? `${chapterTitle} (${idx + 1}/${targets.length})` : chapterTitle;
        const res = await saveExportedMediaToDeviceAndApp({
          blob,
          kind: 'image',
          mimeType: 'image/png',
          fileName: filename,
          title: entryTitle,
          reciterName: targetReciterName,
          formatLabel: activePreset.labels[language] || activePreset.labels.ar,
        });
        if (res.savedToGallery) galleryCount++;
        if (res.savedInApp) inAppCount++;
        lastResult = {
          blob,
          filename,
          mimeType: 'image/png',
          savedToGallery: res.savedToGallery,
        };
      }

      await refreshSavedMedia();

      if (!isBatch && lastResult) {
        setReadyVideoResult(lastResult);
        if (lastResult.savedToGallery) {
          setStatusMessage('تم حفظ الصورة في معرض الهاتف وداخل المحفوظات');
        } else if (inAppCount > 0) {
          setStatusMessage('حُفظت الصورة داخل المحفوظات. اضغط تنزيل أو مشاركة لحفظها في الهاتف');
        } else {
          setErrorMessage('تعذر حفظ الصورة حالياً');
        }
      } else if (inAppCount > 0 || galleryCount > 0) {
        setLastBatchSavedCount(Math.max(inAppCount, galleryCount));
        if (galleryCount === targets.length) {
          setStatusMessage(`تم حفظ ${targets.length} صور في معرض الهاتف وداخل المحفوظات`);
        } else if (galleryCount > 0) {
          setStatusMessage(
            `حُفظت ${inAppCount} صور في المحفوظات وتم تنزيل ${galleryCount} في المعرض`
          );
        } else {
          setStatusMessage(
            `حُفظت ${inAppCount} صور في المحفوظات. افتح المحفوظات لتنزيلها أو مشاركتها`
          );
        }
      } else {
        setErrorMessage('تعذر حفظ الصور حالياً');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حفظ الصورة حالياً');
    } finally {
      setBatchProgress(null);
      setIsExportingImage(false);
    }
  }, [
    isExportingImage,
    isRecordingVideo,
    selectedItems,
    audio.preferences.reciterId,
    activePreset,
    chapter.id,
    refLabel,
    showTitle,
    showSignature,
    fontScaleValue,
    ambientScene,
    chapterTitle,
    language,
    isRtl,
    getCustomMediaEl,
    refreshSavedMedia,
  ]);

  // Preview audio + synchronized water-droplet word tracking (plays all selected adhkar sequentially!)
  const handleTogglePreviewPlayback = useCallback(async () => {
    if (isRecordingVideo) return;
    if (isPreviewPlaying) {
      stopAnyActiveMediaSession();
      return;
    }

    const playlist = selectedItems.length > 1 ? selectedItems : [activePreviewItem];
    setErrorMessage(null);
    setStatusMessage(null);
    setIsPreviewPlaying(true);
    setPreviewPlayIndex(playlist.length > 1 ? { current: 1, total: playlist.length } : null);

    let cleaned = false;
    let activeSrcNode: AudioBufferSourceNode | null = null;
    let gainNode: GainNode | null = null;
    let tempCtx: AudioContext | null = null;
    let rafId = 0;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.cancelAnimationFrame(rafId);
      try {
        activeSrcNode?.stop();
        activeSrcNode?.disconnect();
        gainNode?.disconnect();
      } catch {
        // Ignore
      }
      if (tempCtx) {
        void tempCtx.close().catch(() => {});
      }
      playbackStateRef.current = {
        active: false,
        activeWordIdx: -1,
        readThroughIdx: -1,
        progressRatio: null,
      };
      setPreviewPlayIndex(null);
      setIsPreviewPlaying(false);
    };
    sessionCleanupRef.current = cleanup;

    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      tempCtx = new AudioCtxCtor();
      if (tempCtx.state === 'suspended') {
        void tempCtx.resume().catch(() => {});
      }

      if (ambientScene === 'custom' && customVideoElRef.current) {
        try {
          customVideoElRef.current.currentTime = 0;
          void customVideoElRef.current.play().catch(() => {});
        } catch {
          // Ignore
        }
      }

      gainNode = tempCtx.createGain();
      gainNode.gain.value = speakerMuted ? 0 : 1;
      gainNode.connect(tempCtx.destination);

      let nextPrepPromise = dhikrAudioPlayer.prepareMediaExportAudio(
        chapter.id,
        playlist[0],
        language
      );

      for (let idx = 0; idx < playlist.length; idx++) {
        if (cleaned) break;
        const previewTarget = playlist[idx];
        setPreviewItemId(previewTarget.id);
        previewDropletRef.current = null;
        if (playlist.length > 1) {
          setPreviewPlayIndex({ current: idx + 1, total: playlist.length });
        }

        const prep = await nextPrepPromise;
        if (cleaned) break;

        // Preload upcoming dhikr while current one plays
        if (idx + 1 < playlist.length) {
          nextPrepPromise = dhikrAudioPlayer.prepareMediaExportAudio(
            chapter.id,
            playlist[idx + 1],
            language
          );
        }

        if (!prep.buffer) {
          throw new Error('تعذر تحميل الصوت للمعاينة. تأكد من الاتصال بالإنترنت.');
        }

        if (tempCtx.state === 'suspended') {
          await tempCtx.resume();
        }
        if (cleaned) break;

        const built = buildDhikrWordSegments(
          previewTarget.text,
          prep.reciterId,
          chapter.id,
          previewTarget.id
        );
        const syncedSegments = applyAnalyzedWordTimings(built.segments, prep.timings);

        const startSec = Math.max(0, prep.clipStartSec);
        const endSec =
          prep.clipEndSec > startSec
            ? Math.min(prep.buffer.duration, prep.clipEndSec)
            : prep.buffer.duration;
        const rawDur = Math.max(0.5, endSec - startSec);
        const playDur = rawDur / prep.playbackRate;

        const srcNode = tempCtx.createBufferSource();
        srcNode.buffer = prep.buffer;
        srcNode.playbackRate.value = prep.playbackRate;
        srcNode.connect(gainNode);
        activeSrcNode = srcNode;

        const startedAt = tempCtx.currentTime;
        const trackEnded = new Promise<void>((resolve) => {
          srcNode.onended = () => resolve();
        });
        srcNode.start(startedAt, startSec, rawDur + 0.02);
        srcNode.stop(startedAt + playDur + 0.02);

        const tick = () => {
          if (cleaned || !tempCtx || activeSrcNode !== srcNode) return;
          const elapsed = Math.max(0, tempCtx.currentTime - startedAt);
          const absCur = Math.min(endSec, startSec + elapsed * prep.playbackRate);
          const sync = findWordSyncState(
            syncedSegments,
            absCur,
            prep.buffer!.duration,
            prep.mainTextRatio
          );
          playbackStateRef.current = {
            active: true,
            activeWordIdx: sync.activeWordIdx,
            readThroughIdx: sync.readThroughIdx,
            progressRatio: Math.min(1, Math.max(0, elapsed / playDur)),
          };
          if (elapsed < playDur) {
            rafId = window.requestAnimationFrame(tick);
          }
        };
        rafId = window.requestAnimationFrame(tick);

        await trackEnded;
        window.cancelAnimationFrame(rafId);
        try {
          srcNode.disconnect();
        } catch {
          // Ignore
        }
        activeSrcNode = null;

        if (!cleaned && idx < playlist.length - 1) {
          playbackStateRef.current = {
            active: false,
            activeWordIdx: -1,
            readThroughIdx: -1,
            progressRatio: 1,
          };
          await new Promise<void>((r) => window.setTimeout(r, 260));
        }
      }

      cleanup();
    } catch (err) {
      cleanup();
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تشغيل المعاينة الصوتية');
    }
  }, [
    isRecordingVideo,
    isPreviewPlaying,
    stopAnyActiveMediaSession,
    selectedItems,
    activePreviewItem,
    chapter.id,
    language,
    speakerMuted,
    ambientScene,
  ]);

  // Records either a single dhikr video or ONE continuous sequential video of all selected adhkar
  const recordDhikrsSequentialVideo = useCallback(
    async (
      targets: DhikrItem[],
      mimeType: string
    ): Promise<{ blob: Blob; filename: string; mimeType: string; reciterLabel: string } | null> => {
      if (targets.length === 0) return null;
      let cleaned = false;
      const activeSrcNodes: AudioBufferSourceNode[] = [];
      let monitorGain: GainNode | null = null;
      let tempCtx: AudioContext | null = null;
      let recorder: MediaRecorder | null = null;
      let combinedStream: MediaStream | null = null;
      let rafId = 0;

      const cleanupSession = () => {
        if (cleaned) return;
        cleaned = true;
        window.cancelAnimationFrame(rafId);
        try {
          if (recorder && recorder.state !== 'inactive') {
            recorder.stop();
          }
        } catch {
          // Ignore
        }
        activeSrcNodes.forEach((node) => {
          try {
            node.stop();
            node.disconnect();
          } catch {
            // Ignore
          }
        });
        try {
          monitorGain?.disconnect();
        } catch {
          // Ignore
        }
        if (combinedStream) {
          combinedStream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {
              // Ignore
            }
          });
        }
        if (tempCtx) {
          void tempCtx.close().catch(() => {});
        }
        playbackStateRef.current = {
          active: false,
          activeWordIdx: -1,
          readThroughIdx: -1,
          progressRatio: null,
        };
      };

      sessionCleanupRef.current = cleanupSession;

      try {
        if (batchAbortRef.current) return null;

        const audioLabels = getAudioUiLabels(language);
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = activePreset.width;
        exportCanvas.height = activePreset.height;
        const exportCtx = exportCanvas.getContext('2d');
        if (!exportCtx || typeof exportCanvas.captureStream !== 'function') {
          throw new Error('تعذر بدء التقاط الفيديو في هذا المتصفح.');
        }

        const preparedEntries: Array<{
          item: DhikrItem;
          reciterDisplayName: string;
          buffer: AudioBuffer;
          playbackRate: number;
          mainTextRatio: number;
          syncedSegments: ReturnType<typeof applyAnalyzedWordTimings>;
          wordCount: number;
          layout: DhikrCanvasLayout;
          startSec: number;
          endSec: number;
          rawDur: number;
          playDur: number;
          timelineStartSec: number;
          timelineAudioEndSec: number;
          timelineEndSec: number;
        }> = [];

        let timelineCursor = 0;
        const betweenGapSec = 0.42;

        for (let idx = 0; idx < targets.length; idx++) {
          if (cleaned || batchAbortRef.current) return null;
          const targetItem = targets[idx];
          setPreviewItemId(targetItem.id);
          setBatchProgress({ kind: 'video', current: idx + 1, total: targets.length });

          const prep = await dhikrAudioPlayer.prepareMediaExportAudio(
            chapter.id,
            targetItem,
            language
          );
          if (cleaned || batchAbortRef.current) return null;
          if (!prep.buffer) {
            throw new Error(
              targets.length > 1
                ? `تعذر تحضير الصوت للذكر ${idx + 1}. يُرجى التأكد من الاتصال بالإنترنت ثم إعادة المحاولة.`
                : 'تعذر تحضير الصوت للفيديو. يُرجى التأكد من الاتصال بالإنترنت ثم إعادة المحاولة.'
            );
          }

          const targetReciterName = getReciterDisplayName(audioLabels, prep.reciterId);
          const built = buildDhikrWordSegments(
            targetItem.text,
            prep.reciterId,
            chapter.id,
            targetItem.id
          );
          const syncedSegments = applyAnalyzedWordTimings(built.segments, prep.timings);
          const wordCount = syncedSegments.filter((s) => s.isWord).length;
          const layout = computeDhikrCanvasLayout(
            exportCtx,
            exportCanvas.width,
            exportCanvas.height,
            syncedSegments,
            targetItem.reference,
            refLabel,
            Boolean(activePreset.storySafePadding),
            showTitle,
            showSignature,
            fontScaleValue
          );

          const startSec = Math.max(0, prep.clipStartSec);
          const endSec =
            prep.clipEndSec > startSec
              ? Math.min(prep.buffer.duration, prep.clipEndSec)
              : prep.buffer.duration;
          const rawDur = Math.max(0.8, endSec - startSec);
          const playDur = rawDur / prep.playbackRate;

          const timelineStartSec = timelineCursor;
          const timelineAudioEndSec = timelineStartSec + playDur;
          const tailPad = idx < targets.length - 1 ? betweenGapSec : 0.24;
          const timelineEndSec = timelineAudioEndSec + tailPad;
          timelineCursor = timelineEndSec;

          preparedEntries.push({
            item: targetItem,
            reciterDisplayName: targetReciterName,
            buffer: prep.buffer,
            playbackRate: prep.playbackRate,
            mainTextRatio: prep.mainTextRatio,
            syncedSegments,
            wordCount,
            layout,
            startSec,
            endSec,
            rawDur,
            playDur,
            timelineStartSec,
            timelineAudioEndSec,
            timelineEndSec,
          });
        }

        if (cleaned || batchAbortRef.current || preparedEntries.length === 0) return null;

        const AudioCtxCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        tempCtx = new AudioCtxCtor();
        if (tempCtx.state === 'suspended') {
          await tempCtx.resume();
        }
        if (cleaned || batchAbortRef.current) return null;

        dhikrAudioPlayer.pause();

        if (ambientScene === 'custom' && customVideoElRef.current) {
          try {
            customVideoElRef.current.currentTime = 0;
            await customVideoElRef.current.play().catch(() => {});
          } catch {
            // Ignore
          }
        }

        const firstEntry = preparedEntries[0];
        setPreviewItemId(firstEntry.item.id);
        setBatchProgress({ kind: 'video', current: 1, total: targets.length });

        const unit = Math.min(exportCanvas.width, exportCanvas.height) / 720;
        let exportDroplet: SmoothedDroplet | null = advanceDropletSpring(
          null,
          0,
          firstEntry.layout,
          unit
        );

        drawDhikrExportFrame(
          exportCtx,
          exportCanvas.width,
          exportCanvas.height,
          ambientScene,
          0,
          chapterTitle,
          firstEntry.reciterDisplayName,
          firstEntry.layout,
          0,
          -1,
          0,
          exportDroplet,
          isRtl,
          showTitle,
          showSignature,
          liveThemeRef.current,
          getCustomMediaEl(),
          customBgStyleRef.current,
          1
        );

        const canvasStream = exportCanvas.captureStream(30);
        const audioDest = tempCtx.createMediaStreamDestination();
        combinedStream = new MediaStream([
          ...canvasStream.getVideoTracks(),
          ...audioDest.stream.getAudioTracks(),
        ]);

        const videoBits = targets.length > 1 ? 5_800_000 : 8_000_000;
        const chunks: BlobPart[] = [];
        try {
          recorder = mimeType
            ? new MediaRecorder(combinedStream, {
                mimeType,
                videoBitsPerSecond: videoBits,
                audioBitsPerSecond: 192_000,
              })
            : new MediaRecorder(combinedStream, {
                videoBitsPerSecond: videoBits,
                audioBitsPerSecond: 192_000,
              });
        } catch {
          recorder = new MediaRecorder(combinedStream);
        }

        const rawRecorderMime = recorder.mimeType || mimeType || 'video/webm';
        const ext = rawRecorderMime.toLowerCase().includes('mp4') ? 'mp4' : 'webm';
        const idTag =
          targets.length > 1 ? `seq-${targets.length}` : String(firstEntry.item.id);
        const filename = `hisn-dhikr-${chapter.id}-${idTag}-${activePreset.id}-${Date.now().toString(36)}.${ext}`;
        const actualMime = normalizeMediaMimeType(rawRecorderMime, filename);

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunks.push(ev.data);
          }
        };

        const recordingDone = new Promise<Blob>((resolve, reject) => {
          if (!recorder) {
            reject(new Error('No recorder'));
            return;
          }
          recorder.onstop = () => {
            resolve(new Blob(chunks, { type: actualMime }));
          };
          recorder.onerror = () => {
            reject(new Error('حدث خطأ أثناء تسجيل الفيديو'));
          };
        });

        monitorGain = tempCtx.createGain();
        monitorGain.gain.value = speakerMuted ? 0 : 0.85;
        monitorGain.connect(tempCtx.destination);

        recorder.start(250);
        const startedAt = tempCtx.currentTime + 0.05;
        const totalTimelineDur = preparedEntries[preparedEntries.length - 1].timelineEndSec;

        let lastSrcNode: AudioBufferSourceNode | null = null;
        for (const entry of preparedEntries) {
          const srcNode = tempCtx.createBufferSource();
          srcNode.buffer = entry.buffer;
          srcNode.playbackRate.value = entry.playbackRate;
          srcNode.connect(audioDest);
          srcNode.connect(monitorGain);
          srcNode.start(startedAt + entry.timelineStartSec, entry.startSec, entry.rawDur + 0.04);
          srcNode.stop(startedAt + entry.timelineAudioEndSec + 0.04);
          activeSrcNodes.push(srcNode);
          lastSrcNode = srcNode;
        }

        let currentUiEntryIdx = 0;

        const renderFrame = () => {
          if (cleaned || !tempCtx) return;
          const elapsed = Math.max(0, tempCtx.currentTime - startedAt);

          let activeIdx = preparedEntries.findIndex((e) => elapsed < e.timelineEndSec);
          if (activeIdx === -1) activeIdx = preparedEntries.length - 1;
          const entry = preparedEntries[activeIdx];

          if (activeIdx !== currentUiEntryIdx) {
            currentUiEntryIdx = activeIdx;
            exportDroplet = null;
            setPreviewItemId(entry.item.id);
            setBatchProgress({ kind: 'video', current: activeIdx + 1, total: targets.length });
          }

          const localElapsed = Math.max(0, elapsed - entry.timelineStartSec);
          const inGap = elapsed > entry.timelineAudioEndSec;
          const absCur = Math.min(
            entry.endSec,
            entry.startSec + Math.min(entry.playDur, localElapsed) * entry.playbackRate
          );
          const sync = inGap
            ? { activeWordIdx: -1, readThroughIdx: entry.wordCount - 1 }
            : findWordSyncState(
                entry.syncedSegments,
                absCur,
                entry.buffer.duration,
                entry.mainTextRatio
              );

          const itemRatio = Math.min(1, Math.max(0, localElapsed / entry.playDur));
          const totalRatio = Math.min(1, Math.max(0, elapsed / totalTimelineDur));

          // Smooth crossfade for sequential transitions
          let contentOpacity = 1;
          if (targets.length > 1) {
            if (activeIdx > 0 && localElapsed < 0.24) {
              contentOpacity = Math.max(0.08, localElapsed / 0.24);
            } else if (activeIdx < targets.length - 1 && elapsed > entry.timelineAudioEndSec + 0.16) {
              const fadeOutElapsed = elapsed - (entry.timelineAudioEndSec + 0.16);
              const fadeOutWindow = Math.max(0.12, entry.timelineEndSec - (entry.timelineAudioEndSec + 0.16));
              contentOpacity = Math.max(0.08, 1 - fadeOutElapsed / fadeOutWindow);
            }
          }

          exportDroplet = advanceDropletSpring(
            exportDroplet,
            sync.activeWordIdx,
            entry.layout,
            unit
          );

          playbackStateRef.current = {
            active: !inGap,
            activeWordIdx: sync.activeWordIdx,
            readThroughIdx: sync.readThroughIdx,
            progressRatio: itemRatio,
          };
          setVideoProgressPct(Math.round(totalRatio * 100));

          drawDhikrExportFrame(
            exportCtx,
            exportCanvas.width,
            exportCanvas.height,
            ambientScene,
            elapsed,
            chapterTitle,
            entry.reciterDisplayName,
            entry.layout,
            sync.activeWordIdx,
            sync.readThroughIdx,
            itemRatio,
            exportDroplet,
            isRtl,
            showTitle,
            showSignature,
            liveThemeRef.current,
            getCustomMediaEl(),
            customBgStyleRef.current,
            contentOpacity
          );

          if (elapsed < totalTimelineDur + 0.16) {
            rafId = window.requestAnimationFrame(renderFrame);
          }
        };
        rafId = window.requestAnimationFrame(renderFrame);

        await new Promise<void>((resolve) => {
          if (!lastSrcNode) {
            resolve();
            return;
          }
          lastSrcNode.onended = () => {
            window.setTimeout(resolve, 260);
          };
        });

        if (cleaned || batchAbortRef.current) return null;
        window.cancelAnimationFrame(rafId);

        if (recorder.state !== 'inactive') {
          recorder.stop();
        }

        const finalBlob = await recordingDone;
        if (cleaned || batchAbortRef.current) return null;

        if (finalBlob.size < 1000) {
          throw new Error('ملف الفيديو الناتج فارغ. يُرجى المحاولة مرة أخرى.');
        }

        return {
          blob: finalBlob,
          filename,
          mimeType: actualMime,
          reciterLabel: firstEntry.reciterDisplayName,
        };
      } finally {
        cleanupSession();
        if (sessionCleanupRef.current === cleanupSession) {
          sessionCleanupRef.current = null;
        }
      }
    },
    [
      chapter.id,
      language,
      activePreset,
      refLabel,
      showTitle,
      showSignature,
      fontScaleValue,
      ambientScene,
      chapterTitle,
      isRtl,
      speakerMuted,
      getCustomMediaEl,
    ]
  );

  // Export single dhikr OR continuous sequential video of all selected adhkar with Audio + Water-Droplet Tracking
  const handleExportVideo = useCallback(async () => {
    if (isRecordingVideo) {
      stopAnyActiveMediaSession();
      return;
    }

    if (selectedItems.length === 0) {
      setErrorMessage('اختر ذكراً واحداً على الأقل لإنشاء الفيديو');
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setReadyVideoResult(null);
    setLastBatchSavedCount(0);

    if (typeof MediaRecorder === 'undefined') {
      setErrorMessage(
        'متصفحك الحالي لا يدعم تسجيل الفيديو مباشرة. يمكنك حفظ الصورة أو تجربة متصفح آخر.'
      );
      return;
    }

    const mimeType = selectSupportedVideoMimeType();
    if (mimeType === null) {
      setErrorMessage('تعذر العثور على صيغة فيديو مدعومة على هذا الجهاز.');
      return;
    }

    stopAnyActiveMediaSession();
    batchAbortRef.current = false;
    setIsRecordingVideo(true);
    setVideoProgressPct(0);

    const targets = selectedItems;
    const isMulti = targets.length > 1;

    try {
      await ensureCanvasFontsLoaded();
      const recorded = await recordDhikrsSequentialVideo(targets, mimeType);
      if (!recorded || batchAbortRef.current) {
        setIsRecordingVideo(false);
        setBatchProgress(null);
        return;
      }

      const entryTitle = isMulti ? `${chapterTitle} · ${targets.length} أذكار` : chapterTitle;
      const res = await saveExportedMediaToDeviceAndApp({
        blob: recorded.blob,
        kind: 'video',
        mimeType: recorded.mimeType,
        fileName: recorded.filename,
        title: entryTitle,
        reciterName: recorded.reciterLabel,
        formatLabel: activePreset.labels[language] || activePreset.labels.ar,
      });
      await refreshSavedMedia();

      setReadyVideoResult({
        blob: recorded.blob,
        filename: recorded.filename,
        mimeType: recorded.mimeType,
        savedToGallery: res.savedToGallery,
      });

      if (res.savedToGallery) {
        setStatusMessage(
          isMulti
            ? `تم حفظ فيديو متتابع (${targets.length} أذكار) في معرض الهاتف وداخل المحفوظات`
            : 'تم حفظ الفيديو في معرض الهاتف وداخل المحفوظات'
        );
      } else if (res.savedInApp) {
        setStatusMessage(
          isMulti
            ? `حُفظ الفيديو المتتابع (${targets.length} أذكار) داخل المحفوظات. اضغط تنزيل أو مشاركة لحفظه في الهاتف`
            : 'حُفظ الفيديو داخل المحفوظات. اضغط تنزيل أو مشاركة لحفظه في الهاتف'
        );
      } else {
        setErrorMessage('تعذر حفظ الفيديو حالياً');
      }

      setIsRecordingVideo(false);
      setBatchProgress(null);
      setVideoProgressPct(100);
    } catch (err) {
      setIsRecordingVideo(false);
      setBatchProgress(null);
      setVideoProgressPct(0);
      setErrorMessage(err instanceof Error ? err.message : 'تعذر حفظ الفيديو حالياً');
    }
  }, [
    isRecordingVideo,
    stopAnyActiveMediaSession,
    selectedItems,
    language,
    recordDhikrsSequentialVideo,
    chapterTitle,
    activePreset,
    refreshSavedMedia,
  ]);

  const handleDownloadReadyMedia = useCallback(async () => {
    if (!readyVideoResult) return;
    setErrorMessage(null);
    const res = await downloadMediaToDevice({
      blob: readyVideoResult.blob,
      mimeType: readyVideoResult.mimeType,
      fileName: readyVideoResult.filename,
    });
    if (res.ok) {
      setReadyVideoResult((prev) => (prev ? { ...prev, savedToGallery: true } : prev));
      setStatusMessage(
        res.method === 'native-gallery'
          ? 'تم تنزيل الملف في معرض الهاتف بنجاح'
          : 'بدأ تنزيل الملف على جهازك'
      );
    } else {
      setErrorMessage('تعذر التنزيل إلى المعرض حالياً، يمكنك استخدام زر مشاركة للحفظ في تطبيق آخر');
    }
  }, [readyVideoResult]);

  const handleShareReadyMedia = useCallback(async () => {
    if (!readyVideoResult) return;
    setErrorMessage(null);
    const outcome = await shareMediaToOtherApps({
      blob: readyVideoResult.blob,
      mimeType: readyVideoResult.mimeType,
      fileName: readyVideoResult.filename,
      title: chapterTitle,
    });
    if (outcome === 'unsupported') {
      setStatusMessage('المشاركة المباشرة غير مدعومة على هذا المتصفح، يمكنك استخدام زر التنزيل على الهاتف');
    } else if (outcome === 'failed') {
      setErrorMessage('تعذر فتح قائمة المشاركة على هذا الجهاز');
    }
  }, [readyVideoResult, chapterTitle]);

  if (typeof document === 'undefined') return null;

  const isPortraitPreview = activePreset.height >= activePreset.width;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="dhikr-media-studio-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
          style={{
            backgroundColor: 'rgba(4, 7, 13, 0.92)',
          }}
          role="dialog"
          aria-modal="true"
          dir={isRtl ? 'rtl' : 'ltr'}
          onClick={(e) => {
            if (e.target === e.currentTarget && !isRecordingVideo) {
              handleClose();
            }
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden rounded-3xl border shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-surface-strong)',
              borderColor: 'var(--border-luminous)',
              color: 'var(--text-primary)',
            }}
          >
            {/* Hidden file input for custom user photo or video */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={handleUploadCustomBackground}
            />

            {/* Header */}
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-2 min-w-0">
                {modalView === 'saved' ? (
                  <button
                    type="button"
                    onClick={() => setModalView('editor')}
                    className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    aria-label="رجوع"
                  >
                    <ArrowRight className={`w-4 h-4 ${isRtl ? '' : 'rotate-180'}`} />
                  </button>
                ) : (
                  <span
                    className="w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                      borderColor: 'rgba(var(--accent-rgb), 0.36)',
                      color: 'var(--accent)',
                    }}
                  >
                    <Film className="w-4 h-4" />
                  </span>
                )}
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold leading-snug whitespace-normal break-words">
                    {modalView === 'saved' ? 'محفوظاتي بدون إنترنت' : 'تجهيز المقطع والصورة'}
                  </h2>
                  <p className="text-[11px] leading-snug whitespace-normal break-words" style={{ color: 'var(--text-muted)' }}>
                    {modalView === 'saved'
                      ? `${savedItems.length} محفوظ محلياً`
                      : `${chapterTitle} · ${activeReciterName}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {modalView === 'editor' && (
                  <button
                    type="button"
                    disabled={isRecordingVideo}
                    onClick={() => setModalView('saved')}
                    className="h-9 px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-40 whitespace-nowrap"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: savedItems.length > 0 ? 'var(--accent-gold)' : 'var(--text-secondary)',
                    }}
                    title="المحفوظات بدون إنترنت"
                  >
                    <FolderCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>المحفوظات{savedItems.length > 0 ? ` (${savedItems.length})` : ''}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={isRecordingVideo}
                  onClick={handleClose}
                  className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-40 shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}
                  aria-label="إغلاق"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto overscroll-contain flex-1 px-4 sm:px-6 pt-4 pb-10 space-y-4 scroll-bottom-mist">
            {modalView === 'saved' ? (
              /* Shared Offline Saved Library */
              <SavedMediaGalleryView
                items={savedItems}
                active={isOpen && modalView === 'saved'}
                onRefresh={refreshSavedMedia}
              />
            ) : (
              /* Simplified Clean Editor View with 3 Bottom Tabs */
              <>
                {/* Live Preview Stage */}
                <div
                  className="rounded-2xl border p-3 flex flex-col items-center justify-center gap-2.5"
                  style={{
                    backgroundColor: 'rgba(5, 8, 14, 0.72)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  <div
                    className="relative flex items-center justify-center rounded-2xl overflow-hidden shadow-2xl border"
                    style={{
                      borderColor: 'rgba(255, 255, 255, 0.16)',
                      height: isPortraitPreview ? 'min(44dvh, 380px)' : 'auto',
                      width: isPortraitPreview ? 'auto' : '100%',
                      maxWidth: '100%',
                      aspectRatio: `${activePreset.width} / ${activePreset.height}`,
                    }}
                  >
                    <canvas
                      ref={previewCanvasRef}
                      className="w-full h-full block object-contain"
                    />

                    {isRecordingVideo && (
                      <div
                        className="absolute bottom-2.5 inset-x-2.5 rounded-xl px-3 py-2 border flex items-center justify-between gap-2"
                        style={{
                          backgroundColor: 'rgba(6, 10, 18, 0.88)',
                          borderColor: 'rgba(var(--accent-gold-rgb), 0.45)',
                        }}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <Loader2
                            className="w-4 h-4 animate-spin shrink-0"
                            style={{ color: 'var(--accent-gold)' }}
                          />
                          <span className="text-xs font-semibold leading-snug whitespace-normal break-words">
                            {batchProgress && batchProgress.total > 1
                              ? `جاري تجهيز فيديو متتابع (${batchProgress.current} من ${batchProgress.total})...`
                              : 'جاري تجهيز وحفظ الفيديو...'}
                          </span>
                        </div>
                        <span
                          className="text-xs font-bold tabular-nums shrink-0"
                          style={{ color: 'var(--accent-gold)' }}
                        >
                          {videoProgressPct}%
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Sequential Multi-Dhikr Preview Stepper & Play Row */}
                  {selectedItems.length > 1 && (
                    <div
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border text-[11px]"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.04)',
                        borderColor: 'rgba(var(--accent-gold-rgb), 0.28)',
                      }}
                    >
                      <button
                        type="button"
                        disabled={isRecordingVideo || isExportingImage}
                        onClick={() => stepPreviewInSelection(-1)}
                        className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-45"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                        aria-label="الذكر السابق"
                      >
                        {isRtl ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                      </button>

                      <div className="flex items-center gap-2 font-semibold tabular-nums">
                        <span style={{ color: 'var(--accent-gold)' }}>
                          عرض بالتوالي · {(activeSelectedIndex >= 0 ? activeSelectedIndex : 0) + 1} / {selectedItems.length}
                        </span>
                        {!isPreviewPlaying && !isRecordingVideo && (
                          <button
                            type="button"
                            onClick={() => setIsPreviewAutoCycle((v) => !v)}
                            className="h-6 px-2 rounded-md border text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            style={{
                              backgroundColor: isPreviewAutoCycle
                                ? 'rgba(var(--accent-rgb), 0.16)'
                                : 'var(--bg-surface)',
                              borderColor: isPreviewAutoCycle
                                ? 'rgba(var(--accent-rgb), 0.4)'
                                : 'var(--border-subtle)',
                              color: isPreviewAutoCycle ? 'var(--accent)' : 'var(--text-muted)',
                            }}
                          >
                            {isPreviewAutoCycle ? (
                              <>
                                <Pause className="w-2.5 h-2.5 fill-current" />
                                <span>تلقائي</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-2.5 h-2.5 fill-current" />
                                <span>متابعة</span>
                              </>
                            )}
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isRecordingVideo || isExportingImage}
                        onClick={() => stepPreviewInSelection(1)}
                        className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer disabled:opacity-45"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-primary)',
                        }}
                        aria-label="الذكر التالي"
                      >
                        {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  )}

                  {/* Simple Preview Play & Mute Row */}
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      disabled={isRecordingVideo || isExportingImage}
                      onClick={handleTogglePreviewPlayback}
                      className="h-9 px-4 rounded-full border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      style={{
                        backgroundColor: isPreviewPlaying
                          ? 'rgba(var(--accent-rgb), 0.2)'
                          : 'var(--bg-surface)',
                        borderColor: isPreviewPlaying ? 'var(--accent)' : 'var(--border-subtle)',
                        color: isPreviewPlaying ? 'var(--accent)' : 'var(--text-primary)',
                      }}
                    >
                      {isPreviewPlaying ? (
                        <>
                          <Square className="w-3.5 h-3.5 fill-current" />
                          <span>
                            {previewPlayIndex && previewPlayIndex.total > 1
                              ? `إيقاف (${previewPlayIndex.current}/${previewPlayIndex.total})`
                              : 'إيقاف'}
                          </span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>
                            {selectedItems.length > 1
                              ? `تجربة الصوت (${selectedItems.length} بالتوالي)`
                              : 'تجربة الصوت'}
                          </span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => setSpeakerMuted((v) => !v)}
                      className="w-9 h-9 rounded-full border flex items-center justify-center cursor-pointer"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: speakerMuted ? 'var(--text-muted)' : 'var(--accent-gold)',
                      }}
                      aria-label={speakerMuted ? 'تشغيل الصوت' : 'كتم الصوت'}
                    >
                      {speakerMuted ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {/* Multi-Dhikr Checklist Selector (shown automatically when chapter has > 1 dhikr) */}
                {hasMultipleDhikrs && (
                  <div
                    className="rounded-2xl border overflow-hidden"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor:
                        selectedItems.length > 1
                          ? 'rgba(var(--accent-gold-rgb), 0.42)'
                          : 'var(--border-subtle)',
                    }}
                  >
                    <div className="px-3 py-2 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={isRecordingVideo || isExportingImage}
                        onClick={() => setIsDhikrListOpen((v) => !v)}
                        className="flex-1 min-w-0 flex items-center gap-2 text-start cursor-pointer disabled:opacity-50"
                      >
                        <span
                          className="w-7 h-7 rounded-xl border flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                            borderColor: 'rgba(var(--accent-gold-rgb), 0.34)',
                            color: 'var(--accent-gold)',
                          }}
                        >
                          <ListChecks className="w-3.5 h-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold leading-snug whitespace-normal break-words">
                            اختيار أكثر من ذكر للتنزيل
                          </div>
                          <div className="text-[10.5px] tabular-nums" style={{ color: 'var(--text-muted)' }}>
                            تم اختيار {selectedItems.length} من {chapter.items.length} في هذا الباب
                          </div>
                        </div>
                        <ChevronDown
                          className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                            isDhikrListOpen ? 'rotate-180' : ''
                          }`}
                          style={{ color: 'var(--text-muted)' }}
                        />
                      </button>

                      {selectedItems.length < chapter.items.length && (
                        <button
                          type="button"
                          disabled={isRecordingVideo || isExportingImage}
                          onClick={selectAllDhikrs}
                          className="h-7 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer disabled:opacity-45 shrink-0 whitespace-nowrap"
                          style={{
                            backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                            borderColor: 'rgba(var(--accent-rgb), 0.36)',
                            color: 'var(--accent)',
                          }}
                        >
                          تحديد الكل
                        </button>
                      )}
                    </div>

                    {isDhikrListOpen && (
                      <div
                        className="px-3 pb-3 pt-2 border-t space-y-2"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isRecordingVideo || isExportingImage}
                              onClick={selectAllDhikrs}
                              className="h-7 px-2.5 rounded-lg border font-semibold cursor-pointer disabled:opacity-45"
                              style={{
                                backgroundColor:
                                  selectedItems.length === chapter.items.length
                                    ? 'rgba(var(--accent-rgb), 0.16)'
                                    : 'transparent',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--accent)',
                              }}
                            >
                              الكل ({chapter.items.length})
                            </button>
                            <button
                              type="button"
                              disabled={isRecordingVideo || isExportingImage}
                              onClick={selectOnlyInitialDhikr}
                              className="h-7 px-2.5 rounded-lg border font-semibold cursor-pointer disabled:opacity-45"
                              style={{
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              الحالي فقط
                            </button>
                          </div>
                          {selectedItems.length === 0 && (
                            <span className="text-amber-400 font-semibold">
                              اختر ذكراً واحداً على الأقل
                            </span>
                          )}
                        </div>

                        <div className="max-h-[185px] overflow-y-auto overscroll-contain space-y-1.5 pe-0.5 pb-8 scroll-bottom-mist">
                          {chapter.items.map((dhikr, idx) => {
                            const checked = selectedItemIds.includes(dhikr.id);
                            const isPreviewed = activePreviewItem.id === dhikr.id;
                            return (
                              <div
                                key={dhikr.id}
                                className="rounded-xl border px-2.5 py-2 flex items-center gap-2 transition-colors"
                                style={{
                                  backgroundColor: checked
                                    ? 'rgba(var(--accent-rgb), 0.1)'
                                    : 'var(--bg-canvas)',
                                  borderColor: checked
                                    ? 'rgba(var(--accent-rgb), 0.42)'
                                    : 'var(--border-subtle)',
                                }}
                              >
                                <button
                                  type="button"
                                  disabled={isRecordingVideo || isExportingImage}
                                  onClick={() => toggleDhikrSelection(dhikr.id)}
                                  className="flex-1 min-w-0 flex items-start gap-2 text-start cursor-pointer disabled:opacity-50"
                                >
                                  <span
                                    className="w-5 h-5 mt-0.5 rounded-md border flex items-center justify-center shrink-0 transition-colors"
                                    style={{
                                      backgroundColor: checked ? 'var(--accent)' : 'transparent',
                                      borderColor: checked
                                        ? 'var(--accent)'
                                        : 'var(--border-luminous)',
                                      color: 'var(--accent-contrast)',
                                    }}
                                  >
                                    {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 text-[10px] tabular-nums mb-0.5">
                                      <span
                                        className="font-bold"
                                        style={{ color: 'var(--accent-gold)' }}
                                      >
                                        الذكر {idx + 1}
                                      </span>
                                      <span style={{ color: 'var(--text-muted)' }}>·</span>
                                      <span style={{ color: 'var(--text-muted)' }}>
                                        {dhikr.count}×
                                      </span>
                                    </div>
                                    <p
                                      className="text-xs leading-relaxed line-clamp-2"
                                      dir="rtl"
                                      style={{ color: 'var(--text-primary)' }}
                                    >
                                      {dhikr.text}
                                    </p>
                                  </div>
                                </button>

                                <button
                                  type="button"
                                  disabled={isRecordingVideo || isExportingImage}
                                  onClick={() => {
                                    if (isPreviewPlaying) stopAnyActiveMediaSession();
                                    setIsPreviewAutoCycle(false);
                                    setPreviewItemId(dhikr.id);
                                  }}
                                  className="h-8 px-2 rounded-lg border text-[10.5px] font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 shrink-0"
                                  style={{
                                    backgroundColor: isPreviewed
                                      ? 'rgba(var(--accent-gold-rgb), 0.16)'
                                      : 'transparent',
                                    borderColor: isPreviewed
                                      ? 'var(--accent-gold)'
                                      : 'var(--border-subtle)',
                                    color: isPreviewed
                                      ? 'var(--accent-gold)'
                                      : 'var(--text-muted)',
                                  }}
                                  title="معاينة هذا الذكر"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">معاينة</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* 3 Simple Bottom Tabs */}
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                  }}
                >
                  {(
                    [
                      { id: 'background', label: 'الخلفية', icon: Moon },
                      { id: 'size', label: 'المقاس', icon: Maximize2 },
                      { id: 'text', label: 'الخط والصوت', icon: Type },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        disabled={isRecordingVideo}
                        onClick={() => setActiveTab(tab.id)}
                        className="min-h-[40px] px-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-all whitespace-nowrap"
                        style={{
                          backgroundColor: active
                            ? 'rgba(var(--accent-rgb), 0.18)'
                            : 'transparent',
                          color: active ? 'var(--accent)' : 'var(--text-secondary)',
                        }}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Active Tab Content (shows ONLY one clean panel at a time) */}
                <div className="min-h-[82px]">
                  {activeTab === 'background' && (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                        <button
                          type="button"
                          disabled={isRecordingVideo || isLoadingCustomBg}
                          onClick={() => fileInputRef.current?.click()}
                          className="min-h-[44px] ps-2.5 pe-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
                          style={{
                            backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
                            borderColor: 'rgba(var(--accent-rgb), 0.42)',
                            color: 'var(--accent)',
                          }}
                        >
                          {isLoadingCustomBg ? (
                            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                          ) : (
                            <ImagePlus className="w-4 h-4 shrink-0" />
                          )}
                          <span>{customBgInfo ? 'تغيير صورتي' : 'من جهازك'}</span>
                        </button>

                        {customBgInfo && (
                          <button
                            type="button"
                            disabled={isRecordingVideo}
                            onClick={() => onChangeAmbientScene('custom')}
                            className="min-h-[44px] ps-2 pe-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                            style={{
                              backgroundColor:
                                ambientScene === 'custom'
                                  ? 'rgba(var(--accent-gold-rgb), 0.18)'
                                  : 'var(--bg-surface)',
                              borderColor:
                                ambientScene === 'custom'
                                  ? 'var(--accent-gold)'
                                  : 'var(--border-subtle)',
                              color:
                                ambientScene === 'custom'
                                  ? 'var(--text-primary)'
                                  : 'var(--text-secondary)',
                            }}
                          >
                            <span className="w-6 h-6 rounded-lg border shrink-0 overflow-hidden flex items-center justify-center bg-black">
                              {customBgInfo.kind === 'image' ? (
                                <img
                                  src={customBgInfo.url}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <Film className="w-3.5 h-3.5 text-amber-300" />
                              )}
                            </span>
                            <span>{customBgInfo.kind === 'video' ? 'فيديو من جهازي' : 'صورة من جهازي'}</span>
                            {ambientScene === 'custom' && (
                              <Check className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
                            )}
                          </button>
                        )}

                        {AMBIENT_SCENE_PRESETS.map((scene) => {
                          const selected = scene.id === ambientScene;
                          return (
                            <button
                              key={scene.id}
                              type="button"
                              disabled={isRecordingVideo}
                              onClick={() => onChangeAmbientScene(scene.id)}
                              className="min-h-[44px] ps-2 pe-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
                              style={{
                                backgroundColor: selected
                                  ? 'rgba(var(--accent-gold-rgb), 0.16)'
                                  : 'var(--bg-surface)',
                                borderColor: selected ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                color: selected ? 'var(--text-primary)' : 'var(--text-secondary)',
                              }}
                            >
                              <span
                                className="w-6 h-6 rounded-lg border shrink-0 flex items-center justify-center"
                                style={{
                                  background: scene.swatchGradient,
                                  borderColor: selected
                                    ? 'var(--accent-gold)'
                                    : 'rgba(255,255,255,0.2)',
                                }}
                              >
                                {selected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                              </span>
                              <span>{scene.labels[language] || scene.labels.ar}</span>
                            </button>
                          );
                        })}
                      </div>

                      {ambientScene === 'custom' && customBgInfo && (
                        <div
                          className="rounded-xl border p-3 space-y-2.5"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate font-medium" style={{ color: 'var(--text-secondary)' }}>
                              {customBgInfo.name}
                            </span>
                            <button
                              type="button"
                              disabled={isRecordingVideo}
                              onClick={handleRemoveCustomBackground}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer px-2 py-1 rounded-lg hover:bg-red-500/10 text-red-400 shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>حذف</span>
                            </button>
                          </div>
                          <div className="grid grid-cols-2 gap-3 text-[11px]">
                            <label className="space-y-1">
                              <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                                <span>تعتيم</span>
                                <span className="tabular-nums">{Math.round(customBgStyle.dim * 100)}%</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={85}
                                value={Math.round(customBgStyle.dim * 100)}
                                onChange={(e) =>
                                  updateCustomStyleField({ dim: Number(e.target.value) / 100 })
                                }
                                className="w-full accent-amber-400 cursor-pointer"
                              />
                            </label>
                            <label className="space-y-1">
                              <div className="flex justify-between" style={{ color: 'var(--text-muted)' }}>
                                <span>ضبابية</span>
                                <span className="tabular-nums">{customBgStyle.blur}px</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={22}
                                value={customBgStyle.blur}
                                onChange={(e) =>
                                  updateCustomStyleField({ blur: Number(e.target.value) })
                                }
                                className="w-full accent-amber-400 cursor-pointer"
                              />
                            </label>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {activeTab === 'size' && (
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {FORMAT_PRESETS.map((fmt) => {
                        const selected = fmt.id === formatId;
                        return (
                          <button
                            key={fmt.id}
                            type="button"
                            disabled={isRecordingVideo}
                            onClick={() => setFormatId(fmt.id)}
                            className="min-h-[52px] px-2 py-2 rounded-xl border text-xs font-bold flex flex-col items-center justify-center gap-0.5 cursor-pointer disabled:opacity-50 transition-colors"
                            style={{
                              backgroundColor: selected
                                ? 'rgba(var(--accent-rgb), 0.18)'
                                : 'var(--bg-surface)',
                              borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                              color: selected ? 'var(--accent)' : 'var(--text-secondary)',
                            }}
                          >
                            <span>{fmt.labels[language] || fmt.labels.ar}</span>
                            <span className="text-[10px] opacity-70 tabular-nums" dir="ltr">
                              {fmt.ratioLabel}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {activeTab === 'text' && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setShowTitle((v) => !v)}
                          className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer"
                          style={{
                            backgroundColor: showTitle
                              ? 'rgba(var(--accent-gold-rgb), 0.14)'
                              : 'var(--bg-surface)',
                            borderColor: showTitle ? 'var(--accent-gold)' : 'var(--border-subtle)',
                            color: showTitle ? 'var(--text-primary)' : 'var(--text-secondary)',
                          }}
                        >
                          <span>إظهار اسم الباب</span>
                          <span style={{ color: showTitle ? 'var(--accent-gold)' : 'var(--text-muted)' }}>
                            {showTitle ? 'ظاهر' : 'مخفي'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShowSignature((v) => !v)}
                          className="min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 cursor-pointer"
                          style={{
                            backgroundColor: showSignature
                              ? 'rgba(var(--accent-gold-rgb), 0.14)'
                              : 'var(--bg-surface)',
                            borderColor: showSignature ? 'var(--accent-gold)' : 'var(--border-subtle)',
                            color: showSignature ? 'var(--text-primary)' : 'var(--text-secondary)',
                          }}
                        >
                          <span className="whitespace-normal break-words text-start leading-snug">اسم الكتاب والقارئ</span>
                          <span
                            className="shrink-0"
                            style={{ color: showSignature ? 'var(--accent-gold)' : 'var(--text-muted)' }}
                          >
                            {showSignature ? 'ظاهر' : 'مخفي'}
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                          حجم الخط
                        </span>
                        <div
                          className="grid grid-cols-3 gap-1 p-1 rounded-xl border"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                          }}
                        >
                          {(
                            [
                              { id: 'small', label: 'صغير' },
                              { id: 'medium', label: 'متوسط' },
                              { id: 'large', label: 'كبير' },
                            ] as const
                          ).map((sz) => {
                            const active = fontScaleOption === sz.id;
                            return (
                              <button
                                key={sz.id}
                                type="button"
                                onClick={() => setFontScaleOption(sz.id)}
                                className="min-w-[60px] h-8 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors"
                                style={{
                                  backgroundColor: active ? 'var(--accent)' : 'transparent',
                                  color: active ? 'var(--accent-contrast)' : 'var(--text-secondary)',
                                }}
                              >
                                {sz.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <p className="text-[11px] leading-snug whitespace-normal break-words" style={{ color: 'var(--text-muted)' }}>
                        القارئ الحالي: <strong style={{ color: 'var(--text-primary)' }}>{activeReciterName}</strong>
                      </p>
                    </div>
                  )}
                </div>

                {/* Feedback Messages */}
                {errorMessage && (
                  <div
                    className="rounded-xl px-3.5 py-2.5 border text-xs leading-relaxed"
                    style={{
                      backgroundColor: 'var(--danger-bg)',
                      borderColor: 'var(--danger-border)',
                      color: 'var(--danger-text)',
                    }}
                  >
                    {errorMessage}
                  </div>
                )}

                {statusMessage && (
                  <div
                    className="rounded-xl px-3.5 py-2.5 border text-xs font-medium space-y-2"
                    style={{
                      backgroundColor: 'var(--success-bg)',
                      borderColor: 'var(--success-border)',
                      color: 'var(--success-text)',
                    }}
                  >
                    <p>{statusMessage}</p>
                    {readyVideoResult ? (
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => void handleDownloadReadyMedia()}
                          className="h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          style={{
                            backgroundColor: 'rgba(var(--accent-rgb), 0.16)',
                            borderColor: 'rgba(var(--accent-rgb), 0.4)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>تنزيل على الهاتف</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleShareReadyMedia()}
                          className="h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          style={{
                            backgroundColor: 'rgba(var(--accent-gold-rgb), 0.18)',
                            borderColor: 'rgba(var(--accent-gold-rgb), 0.42)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          <span>مشاركة</span>
                        </button>
                      </div>
                    ) : lastBatchSavedCount > 0 ? (
                      <div>
                        <button
                          type="button"
                          onClick={() => setModalView('saved')}
                          className="h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                          style={{
                            backgroundColor: 'rgba(var(--accent-gold-rgb), 0.18)',
                            borderColor: 'rgba(var(--accent-gold-rgb), 0.42)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          <FolderCheck className="w-3.5 h-3.5" />
                          <span>عرض المحفوظات ({lastBatchSavedCount})</span>
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}

                {/* Primary One-Tap Offline Save Buttons */}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isExportingImage || isRecordingVideo || selectedItems.length === 0}
                    onClick={handleDownloadImage}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 transition-transform active:scale-95"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-luminous)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {isExportingImage ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          {batchProgress?.kind === 'image' && batchProgress.total > 1
                            ? `جاري الحفظ (${batchProgress.current}/${batchProgress.total})`
                            : 'جاري الحفظ...'}
                        </span>
                      </>
                    ) : (
                      <>
                        <ImageIcon className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                        <span>
                          {selectedItems.length > 1 ? `حفظ ${selectedItems.length} صور` : 'حفظ صورة'}
                        </span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isExportingImage || (!isRecordingVideo && selectedItems.length === 0)}
                    onClick={handleExportVideo}
                    className="min-h-[48px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 transition-transform active:scale-95 shadow-lg"
                    style={{
                      backgroundColor: isRecordingVideo ? '#ef4444' : 'var(--accent)',
                      color: isRecordingVideo ? '#ffffff' : 'var(--accent-contrast)',
                    }}
                  >
                    {isRecordingVideo ? (
                      <>
                        <Square className="w-4 h-4 fill-current" />
                        <span>{`إلغاء (${videoProgressPct}%)`}</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-4 h-4" />
                        <span>
                          {selectedItems.length > 1
                            ? `فيديو متتابع (${selectedItems.length})`
                            : 'حفظ فيديو'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </>
            )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
