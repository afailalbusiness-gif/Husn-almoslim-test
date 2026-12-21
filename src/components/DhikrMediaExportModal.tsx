import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Download,
  Film,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Play,
  Share2,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type Chapter, type DhikrItem, type LanguageCode } from '../types/hisn';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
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
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';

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
  includeBranding: boolean
): DhikrCanvasLayout {
  const visualTokens = buildVisualTokens(segments);
  const unit = Math.min(width, height) / 720;
  const padX = Math.round(width * 0.085);
  const maxTextW = width - padX * 2;
  const topSafe = Math.round(height * (isStorySafe ? 0.16 : includeBranding ? 0.12 : 0.08));
  const bottomSafe = Math.round(height * (isStorySafe ? 0.16 : includeBranding ? 0.11 : 0.08));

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

  const gapBetweenTextAndRef = Math.round(height * 0.036);
  const availCenterH = Math.max(
    180,
    height - topSafe - bottomSafe - refBoxHeight - gapBetweenTextAndRef
  );

  // Match Cinema Focus's graceful Amiri 400 sizing
  const baseFont = Math.round(Math.min(width * 0.072, height * 0.056));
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
  // Center the unified (Dhikr + Source Bar) composition vertically just like Cinema Focus!
  const groupTotalH = totalTextH + (refBoxHeight > 0 ? gapBetweenTextAndRef + refBoxHeight : 0);
  const groupTopY = topSafe + Math.max(0, (height - topSafe - bottomSafe - groupTotalH) / 2);
  const firstLineY = groupTopY + chosenLineHeight * 0.56;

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
    groupTopY + totalTextH + (refBoxHeight > 0 ? gapBetweenTextAndRef : Math.round(height * 0.03));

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
  layout: DhikrCanvasLayout,
  activeWordIdx: number,
  readThroughIdx: number,
  progressRatio: number | null,
  dropletState: SmoothedDroplet | null,
  isStorySafe: boolean,
  isRtl: boolean,
  includeBranding: boolean,
  liveTheme: LiveThemeColors,
  customMedia: HTMLImageElement | HTMLVideoElement | null,
  customStyle: CustomBackgroundStyle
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

  // Optional Chapter Title Header & Subtle Signature (OFF by default for pure Cinema Focus fidelity)
  if (includeBranding) {
    const topY = Math.round(height * (isStorySafe ? 0.1 : 0.068));
    const titleFs = Math.max(18, Math.round(24 * unit));
    ctx.save();
    ctx.font = `600 ${titleFs}px "Cairo", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.fillStyle = palette.goldHex;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.72)';
    ctx.shadowBlur = 14 * unit;
    ctx.fillText(chapterTitle, width / 2, topY, width * 0.82);

    const divW = Math.min(width * 0.22, 160 * unit);
    const divY = topY + titleFs * 1.1;
    const divGrad = ctx.createLinearGradient(width / 2 - divW / 2, divY, width / 2 + divW / 2, divY);
    divGrad.addColorStop(0, 'rgba(255,255,255,0)');
    divGrad.addColorStop(0.5, palette.goldHex);
    divGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.shadowBlur = 0;
    ctx.strokeStyle = divGrad;
    ctx.lineWidth = Math.max(1.2, 1.8 * unit);
    ctx.beginPath();
    ctx.moveTo(width / 2 - divW / 2, divY);
    ctx.lineTo(width / 2 + divW / 2, divY);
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

  // Optional Subtle Bottom Watermark
  if (includeBranding) {
    const footFs = Math.max(15, Math.round(18 * unit));
    ctx.save();
    ctx.font = `600 ${footFs}px "Cairo", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.6)';
    ctx.shadowBlur = 10 * unit;
    const footY = height - Math.round(height * (isStorySafe ? 0.08 : 0.045));
    ctx.fillText('حِصْنُ الْمُسْلِمِ', width / 2, footY);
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

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  window.setTimeout(() => {
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, 1500);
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
}

export const DhikrMediaExportModal: React.FC<DhikrMediaExportModalProps> = ({
  isOpen,
  onClose,
  chapter,
  item,
  language,
  ambientScene,
  onChangeAmbientScene,
}) => {
  const isRtl = isRtlLanguage(language);
  const audio = useDhikrAudio();
  const [formatId, setFormatId] = useState<MediaFormatPresetId>('reels');
  const [includeBranding, setIncludeBranding] = useState(false);
  const [isExportingImage, setIsExportingImage] = useState(false);
  const [isRecordingVideo, setIsRecordingVideo] = useState(false);
  const [isPreviewPlaying, setIsPreviewPlaying] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const [videoProgressPct, setVideoProgressPct] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [readyVideoResult, setReadyVideoResult] = useState<{
    blob: Blob;
    filename: string;
    mimeType: string;
  } | null>(null);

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
    setIsRecordingVideo(false);
    setVideoProgressPct(0);
  }, []);

  const handleClose = useCallback(() => {
    stopAnyActiveMediaSession();
    onClose();
  }, [stopAnyActiveMediaSession, onClose]);

  useBackCloseHandler(isOpen, handleClose);

  useEffect(() => {
    if (!isOpen) {
      stopAnyActiveMediaSession();
      setReadyVideoResult(null);
      setStatusMessage(null);
      setErrorMessage(null);
    }
  }, [isOpen, stopAnyActiveMediaSession]);

  useEffect(() => {
    return () => {
      stopAnyActiveMediaSession();
    };
  }, [stopAnyActiveMediaSession]);

  const activePreset = useMemo(
    () => FORMAT_PRESETS.find((f) => f.id === formatId) ?? FORMAT_PRESETS[0],
    [formatId]
  );

  const activeReciterId = resolveEffectiveReciterId(
    audio.preferences.reciterId,
    chapter.id,
    item.id
  ).effectiveReciterId;

  const chapterTitle = useMemo(
    () => getTranslatedChapterTitle(chapter.title, language),
    [chapter.title, language]
  );

  const refLabel = language === 'ar' ? 'التخريج والمصدر' : 'Source';

  const { segments } = useMemo(() => {
    const built = buildDhikrWordSegments(item.text, activeReciterId, chapter.id, item.id);
    const analyzed = dhikrAudioPlayer.getAnalyzedWordTimings(
      chapter.id,
      item,
      language,
      activeReciterId
    );
    return {
      segments: applyAnalyzedWordTimings(built.segments, analyzed),
    };
  }, [item, language, activeReciterId, chapter.id, audio.timingsVersion]);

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
      showBranding: boolean,
      segList = segments
    ): DhikrCanvasLayout => {
      const key = `${width}x${height}:${isStorySafe}:${showBranding}:${chapter.id}:${item.id}`;
      if (layoutCacheRef.current && layoutCacheRef.current.key === key) {
        return layoutCacheRef.current.layout;
      }
      const layout = computeDhikrCanvasLayout(
        ctx,
        width,
        height,
        segList,
        item.reference,
        refLabel,
        isStorySafe,
        showBranding
      );
      layoutCacheRef.current = { key, layout };
      return layout;
    },
    [segments, chapter.id, item.id, item.reference, refLabel]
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
        includeBranding
      );
      const pb = playbackStateRef.current;
      previewDropletRef.current = advanceDropletSpring(
        previewDropletRef.current,
        pb.active ? pb.activeWordIdx : -1,
        layout,
        unit
      );

      drawDhikrExportFrame(
        ctx,
        pw,
        ph,
        ambientScene,
        elapsedSec,
        chapterTitle,
        layout,
        pb.active ? pb.activeWordIdx : -1,
        pb.active ? pb.readThroughIdx : -1,
        pb.active ? pb.progressRatio : null,
        previewDropletRef.current,
        Boolean(activePreset.storySafePadding),
        isRtl,
        includeBranding,
        liveThemeRef.current,
        getCustomMediaEl(),
        customBgStyleRef.current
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
    activePreset,
    ambientScene,
    chapterTitle,
    includeBranding,
    getOrComputeLayout,
    getCustomMediaEl,
    isRtl,
  ]);

  // Export crisp Full-Resolution PNG Image
  const handleDownloadImage = useCallback(async () => {
    if (isExportingImage || isRecordingVideo) return;
    setIsExportingImage(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      await ensureCanvasFontsLoaded();
      const offscreen = document.createElement('canvas');
      offscreen.width = activePreset.width;
      offscreen.height = activePreset.height;
      const ctx = offscreen.getContext('2d');
      if (!ctx) throw new Error('تعذر تهيئة لوحة الرسم');

      const layout = computeDhikrCanvasLayout(
        ctx,
        offscreen.width,
        offscreen.height,
        segments,
        item.reference,
        refLabel,
        Boolean(activePreset.storySafePadding),
        includeBranding
      );

      drawDhikrExportFrame(
        ctx,
        offscreen.width,
        offscreen.height,
        ambientScene,
        4.2,
        chapterTitle,
        layout,
        -1,
        -1,
        null,
        null,
        Boolean(activePreset.storySafePadding),
        isRtl,
        includeBranding,
        liveThemeRef.current,
        getCustomMediaEl(),
        customBgStyleRef.current
      );

      const blob = await new Promise<Blob | null>((resolve) =>
        offscreen.toBlob((b) => resolve(b), 'image/png', 1)
      );
      if (!blob) throw new Error('تعذر إنشاء ملف الصورة');

      const filename = `hisn-dhikr-${chapter.id}-${item.id}-${activePreset.id}.png`;
      triggerBlobDownload(blob, filename);
      setStatusMessage('تم تحميل الصورة بدقة عالية (PNG)');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تصدير الصورة حالياً');
    } finally {
      setIsExportingImage(false);
    }
  }, [
    isExportingImage,
    isRecordingVideo,
    activePreset,
    segments,
    item.reference,
    item.id,
    chapter.id,
    refLabel,
    includeBranding,
    ambientScene,
    chapterTitle,
    isRtl,
    getCustomMediaEl,
  ]);

  // Preview audio + synchronized water-droplet word tracking inside preview canvas
  const handleTogglePreviewPlayback = useCallback(async () => {
    if (isRecordingVideo) return;
    if (isPreviewPlaying) {
      stopAnyActiveMediaSession();
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setIsPreviewPlaying(true);

    let cleaned = false;
    let srcNode: AudioBufferSourceNode | null = null;
    let gainNode: GainNode | null = null;
    let tempCtx: AudioContext | null = null;
    let rafId = 0;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      window.cancelAnimationFrame(rafId);
      try {
        srcNode?.stop();
        srcNode?.disconnect();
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

      const prep = await dhikrAudioPlayer.prepareMediaExportAudio(chapter.id, item, language);
      if (cleaned) return;
      if (!prep.buffer) {
        throw new Error('تعذر تحميل الصوت للمعاينة. تأكد من الاتصال بالإنترنت.');
      }

      if (tempCtx.state === 'suspended') {
        await tempCtx.resume();
      }
      if (cleaned) return;

      const built = buildDhikrWordSegments(item.text, prep.reciterId, chapter.id, item.id);
      const syncedSegments = applyAnalyzedWordTimings(built.segments, prep.timings);

      const startSec = Math.max(0, prep.clipStartSec);
      const endSec =
        prep.clipEndSec > startSec
          ? Math.min(prep.buffer.duration, prep.clipEndSec)
          : prep.buffer.duration;
      const rawDur = Math.max(0.5, endSec - startSec);
      const playDur = rawDur / prep.playbackRate;

      srcNode = tempCtx.createBufferSource();
      srcNode.buffer = prep.buffer;
      srcNode.playbackRate.value = prep.playbackRate;

      gainNode = tempCtx.createGain();
      gainNode.gain.value = speakerMuted ? 0 : 1;
      srcNode.connect(gainNode);
      gainNode.connect(tempCtx.destination);

      if (ambientScene === 'custom' && customVideoElRef.current) {
        try {
          customVideoElRef.current.currentTime = 0;
          void customVideoElRef.current.play().catch(() => {});
        } catch {
          // Ignore
        }
      }

      const startedAt = tempCtx.currentTime;
      srcNode.onended = () => cleanup();
      srcNode.start(startedAt, startSec, rawDur + 0.02);
      srcNode.stop(startedAt + playDur + 0.02);

      const tick = () => {
        if (cleaned || !tempCtx) return;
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
    } catch (err) {
      cleanup();
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تشغيل المعاينة الصوتية');
    }
  }, [
    isRecordingVideo,
    isPreviewPlaying,
    stopAnyActiveMediaSession,
    chapter.id,
    item,
    language,
    speakerMuted,
    ambientScene,
  ]);

  // Export crisp Full HD Video with Audio + Smooth Gliding Water-Droplet Tracking
  const handleExportVideo = useCallback(async () => {
    if (isRecordingVideo) {
      stopAnyActiveMediaSession();
      return;
    }

    setErrorMessage(null);
    setStatusMessage(null);
    setReadyVideoResult(null);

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
    setIsRecordingVideo(true);
    setVideoProgressPct(0);

    let cleaned = false;
    let srcNode: AudioBufferSourceNode | null = null;
    let monitorGain: GainNode | null = null;
    let tempCtx: AudioContext | null = null;
    let recorder: MediaRecorder | null = null;
    let combinedStream: MediaStream | null = null;
    let rafId = 0;

    const cleanup = (keepResult = false) => {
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
      try {
        srcNode?.stop();
        srcNode?.disconnect();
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
      if (!keepResult) {
        setIsRecordingVideo(false);
        setVideoProgressPct(0);
      }
    };

    sessionCleanupRef.current = () => cleanup(false);

    try {
      await ensureCanvasFontsLoaded();
      if (cleaned) return;

      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      tempCtx = new AudioCtxCtor();
      if (tempCtx.state === 'suspended') {
        void tempCtx.resume().catch(() => {});
      }

      const prep = await dhikrAudioPlayer.prepareMediaExportAudio(chapter.id, item, language);
      if (cleaned) return;
      if (!prep.buffer) {
        throw new Error(
          'تعذر تحضير الصوت للفيديو. يُرجى التأكد من الاتصال بالإنترنت ثم إعادة المحاولة.'
        );
      }

      if (tempCtx.state === 'suspended') {
        await tempCtx.resume();
      }
      if (cleaned) return;

      dhikrAudioPlayer.pause();

      const built = buildDhikrWordSegments(item.text, prep.reciterId, chapter.id, item.id);
      const syncedSegments = applyAnalyzedWordTimings(built.segments, prep.timings);

      const exportCanvas = document.createElement('canvas');
      exportCanvas.width = activePreset.width;
      exportCanvas.height = activePreset.height;
      const exportCtx = exportCanvas.getContext('2d');
      if (!exportCtx || typeof exportCanvas.captureStream !== 'function') {
        throw new Error('تعذر بدء التقاط الفيديو في هذا المتصفح.');
      }

      const exportLayout = computeDhikrCanvasLayout(
        exportCtx,
        exportCanvas.width,
        exportCanvas.height,
        syncedSegments,
        item.reference,
        refLabel,
        Boolean(activePreset.storySafePadding),
        includeBranding
      );

      if (ambientScene === 'custom' && customVideoElRef.current) {
        try {
          customVideoElRef.current.currentTime = 0;
          await customVideoElRef.current.play().catch(() => {});
        } catch {
          // Ignore
        }
      }

      const unit = Math.min(exportCanvas.width, exportCanvas.height) / 720;
      let exportDroplet: SmoothedDroplet | null = advanceDropletSpring(null, 0, exportLayout, unit);

      drawDhikrExportFrame(
        exportCtx,
        exportCanvas.width,
        exportCanvas.height,
        ambientScene,
        0,
        chapterTitle,
        exportLayout,
        0,
        -1,
        0,
        exportDroplet,
        Boolean(activePreset.storySafePadding),
        isRtl,
        includeBranding,
        liveThemeRef.current,
        getCustomMediaEl(),
        customBgStyleRef.current
      );

      const canvasStream = exportCanvas.captureStream(30);
      const audioDest = tempCtx.createMediaStreamDestination();
      combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioDest.stream.getAudioTracks(),
      ]);

      const chunks: BlobPart[] = [];
      try {
        recorder = mimeType
          ? new MediaRecorder(combinedStream, {
              mimeType,
              videoBitsPerSecond: 8_000_000,
              audioBitsPerSecond: 192_000,
            })
          : new MediaRecorder(combinedStream, {
              videoBitsPerSecond: 8_000_000,
              audioBitsPerSecond: 192_000,
            });
      } catch {
        recorder = new MediaRecorder(combinedStream);
      }

      const actualMime = recorder.mimeType || mimeType || 'video/webm';
      const ext = actualMime.includes('mp4') ? 'mp4' : 'webm';
      const filename = `hisn-dhikr-${chapter.id}-${item.id}-${activePreset.id}.${ext}`;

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

      const startSec = Math.max(0, prep.clipStartSec);
      const endSec =
        prep.clipEndSec > startSec
          ? Math.min(prep.buffer.duration, prep.clipEndSec)
          : prep.buffer.duration;
      const rawDur = Math.max(0.8, endSec - startSec);
      const playDur = rawDur / prep.playbackRate;

      srcNode = tempCtx.createBufferSource();
      srcNode.buffer = prep.buffer;
      srcNode.playbackRate.value = prep.playbackRate;

      monitorGain = tempCtx.createGain();
      monitorGain.gain.value = speakerMuted ? 0 : 0.85;

      srcNode.connect(audioDest);
      srcNode.connect(monitorGain);
      monitorGain.connect(tempCtx.destination);

      recorder.start(250);
      const startedAt = tempCtx.currentTime;
      srcNode.start(startedAt, startSec, rawDur + 0.04);
      srcNode.stop(startedAt + playDur + 0.04);

      const renderFrame = () => {
        if (cleaned || !tempCtx) return;
        const elapsed = Math.max(0, tempCtx.currentTime - startedAt);
        const absCur = Math.min(endSec, startSec + elapsed * prep.playbackRate);
        const sync = findWordSyncState(
          syncedSegments,
          absCur,
          prep.buffer!.duration,
          prep.mainTextRatio
        );
        const ratio = Math.min(1, Math.max(0, elapsed / playDur));

        exportDroplet = advanceDropletSpring(
          exportDroplet,
          sync.activeWordIdx,
          exportLayout,
          unit
        );

        playbackStateRef.current = {
          active: true,
          activeWordIdx: sync.activeWordIdx,
          readThroughIdx: sync.readThroughIdx,
          progressRatio: ratio,
        };
        setVideoProgressPct(Math.round(ratio * 100));

        drawDhikrExportFrame(
          exportCtx,
          exportCanvas.width,
          exportCanvas.height,
          ambientScene,
          elapsed,
          chapterTitle,
          exportLayout,
          sync.activeWordIdx,
          sync.readThroughIdx,
          ratio,
          exportDroplet,
          Boolean(activePreset.storySafePadding),
          isRtl,
          includeBranding,
          liveThemeRef.current,
          getCustomMediaEl(),
          customBgStyleRef.current
        );

        if (elapsed < playDur + 0.18) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      };
      rafId = window.requestAnimationFrame(renderFrame);

      await new Promise<void>((resolve) => {
        if (!srcNode) {
          resolve();
          return;
        }
        srcNode.onended = () => {
          window.setTimeout(resolve, 220);
        };
      });

      if (cleaned) return;
      window.cancelAnimationFrame(rafId);

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }

      const finalBlob = await recordingDone;
      if (cleaned) return;

      if (finalBlob.size < 1000) {
        throw new Error('ملف الفيديو الناتج فارغ. يُرجى المحاولة مرة أخرى.');
      }

      triggerBlobDownload(finalBlob, filename);
      setReadyVideoResult({
        blob: finalBlob,
        filename,
        mimeType: actualMime,
      });
      setStatusMessage('تم تجهيز الفيديو بدقة Full HD وحفظه بنجاح');
      cleanup(true);
      setIsRecordingVideo(false);
      setVideoProgressPct(100);
    } catch (err) {
      cleanup(false);
      setErrorMessage(err instanceof Error ? err.message : 'تعذر تصدير الفيديو حالياً');
    }
  }, [
    isRecordingVideo,
    stopAnyActiveMediaSession,
    chapter.id,
    item,
    language,
    activePreset,
    refLabel,
    includeBranding,
    ambientScene,
    chapterTitle,
    isRtl,
    speakerMuted,
    getCustomMediaEl,
  ]);

  const handleShareReadyVideo = useCallback(async () => {
    if (!readyVideoResult) return;
    try {
      const file = new File([readyVideoResult.blob], readyVideoResult.filename, {
        type: readyVideoResult.mimeType,
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: chapterTitle,
        });
        return;
      }
      triggerBlobDownload(readyVideoResult.blob, readyVideoResult.filename);
    } catch {
      triggerBlobDownload(readyVideoResult.blob, readyVideoResult.filename);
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
          className="fixed inset-0 z-[75] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
          style={{
            backgroundColor: 'rgba(4, 7, 13, 0.84)',
            backdropFilter: 'blur(18px)',
            WebkitBackdropFilter: 'blur(18px)',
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
            className="relative w-full max-w-2xl max-h-[92dvh] overflow-y-auto rounded-3xl border p-4 sm:p-6 space-y-4 shadow-2xl"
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                    borderColor: 'rgba(var(--accent-rgb), 0.38)',
                    color: 'var(--accent)',
                  }}
                >
                  <Film className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold truncate">
                    تصميم وتحميل صورة أو فيديو
                  </h2>
                  <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                    {chapterTitle} · Full HD
                  </p>
                </div>
              </div>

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

            {/* Live WYSIWYG Preview Stage */}
            <div
              className="rounded-2xl border p-3 flex flex-col items-center justify-center gap-3"
              style={{
                backgroundColor: 'rgba(5, 8, 14, 0.7)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div
                className="relative flex items-center justify-center rounded-2xl overflow-hidden shadow-2xl border"
                style={{
                  borderColor: 'rgba(255, 255, 255, 0.16)',
                  height: isPortraitPreview ? 'min(42dvh, 360px)' : 'auto',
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
                      backgroundColor: 'rgba(6, 10, 18, 0.86)',
                      borderColor: 'rgba(var(--accent-gold-rgb), 0.45)',
                    }}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Loader2
                        className="w-4 h-4 animate-spin shrink-0"
                        style={{ color: 'var(--accent-gold)' }}
                      />
                      <span className="text-xs font-semibold truncate">
                        جاري تسجيل الفيديو (Full HD)...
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

              {/* Preview Recitation, Mute & Branding Toggle */}
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isRecordingVideo}
                  onClick={handleTogglePreviewPlayback}
                  className="h-9 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                  style={{
                    backgroundColor: isPreviewPlaying
                      ? 'rgba(var(--accent-rgb), 0.18)'
                      : 'var(--bg-surface)',
                    borderColor: isPreviewPlaying ? 'var(--accent)' : 'var(--border-subtle)',
                    color: isPreviewPlaying ? 'var(--accent)' : 'var(--text-primary)',
                  }}
                >
                  {isPreviewPlaying ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      <span>إيقاف المعاينة</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>معاينة التلاوة</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setSpeakerMuted((v) => !v)}
                  className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: speakerMuted ? 'var(--text-muted)' : 'var(--accent-gold)',
                  }}
                  title={speakerMuted ? 'إلغاء كتم المعاينة' : 'كتم الصوت أثناء المعاينة'}
                  aria-label={speakerMuted ? 'إلغاء كتم المعاينة' : 'كتم الصوت أثناء المعاينة'}
                >
                  {speakerMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  disabled={isRecordingVideo}
                  onClick={() => setIncludeBranding((v) => !v)}
                  className="h-9 px-3 rounded-xl border text-[11px] font-semibold cursor-pointer disabled:opacity-45 transition-colors"
                  style={{
                    backgroundColor: includeBranding
                      ? 'rgba(var(--accent-gold-rgb), 0.16)'
                      : 'var(--bg-surface)',
                    borderColor: includeBranding ? 'var(--accent-gold)' : 'var(--border-subtle)',
                    color: includeBranding ? 'var(--accent-gold)' : 'var(--text-secondary)',
                  }}
                >
                  {includeBranding ? 'العنوان والتوقيع: مفعّل' : 'النمط الصافي (مطابق للتركيز)'}
                </button>
              </div>
            </div>

            {/* Format / Aspect Ratio Selector */}
            <div className="space-y-2">
              <div className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                مقاس العرض والتصدير
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                {FORMAT_PRESETS.map((fmt) => {
                  const selected = fmt.id === formatId;
                  return (
                    <button
                      key={fmt.id}
                      type="button"
                      disabled={isRecordingVideo}
                      onClick={() => setFormatId(fmt.id)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                      style={{
                        backgroundColor: selected
                          ? 'rgba(var(--accent-rgb), 0.18)'
                          : 'var(--bg-surface)',
                        borderColor: selected ? 'var(--accent)' : 'var(--border-subtle)',
                        color: selected ? 'var(--accent)' : 'var(--text-secondary)',
                      }}
                    >
                      <span>{fmt.labels[language] || fmt.labels.ar}</span>
                      <span className="text-[10px] opacity-75 tabular-nums" dir="ltr">
                        {fmt.ratioLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Atmospheric Backgrounds + Custom Photo/Video Upload */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div
                  className="flex items-center gap-1.5 text-xs font-semibold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
                  <span>خلفية الذكر</span>
                </div>
                <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  12 خلفية + خلفية من جهازك
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {/* Upload Custom Photo or Video Button */}
                <button
                  type="button"
                  disabled={isRecordingVideo || isLoadingCustomBg}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[42px] ps-2.5 pe-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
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
                  <span>{customBgInfo ? 'تغيير خلفيتي' : 'من جهازك'}</span>
                </button>

                {/* Active Custom Uploaded Background Chip */}
                {customBgInfo && (
                  <button
                    type="button"
                    disabled={isRecordingVideo}
                    onClick={() => onChangeAmbientScene('custom')}
                    className="min-h-[42px] ps-2 pe-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
                    style={{
                      backgroundColor:
                        ambientScene === 'custom'
                          ? 'rgba(var(--accent-gold-rgb), 0.18)'
                          : 'var(--bg-surface)',
                      borderColor:
                        ambientScene === 'custom' ? 'var(--accent-gold)' : 'var(--border-subtle)',
                      color:
                        ambientScene === 'custom' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <span
                      className="w-6 h-6 rounded-lg border shrink-0 overflow-hidden flex items-center justify-center bg-black"
                      style={{
                        borderColor:
                          ambientScene === 'custom'
                            ? 'var(--accent-gold)'
                            : 'rgba(255,255,255,0.2)',
                      }}
                    >
                      {customBgInfo.kind === 'image' ? (
                        <img src={customBgInfo.url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Film className="w-3.5 h-3.5 text-amber-300" />
                      )}
                    </span>
                    <span>{customBgInfo.kind === 'video' ? 'فيديو مخصص' : 'صورة مخصصة'}</span>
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
                      className="min-h-[42px] ps-2 pe-3 py-1.5 rounded-xl border text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 transition-all"
                      style={{
                        backgroundColor: selected
                          ? 'rgba(var(--accent-gold-rgb), 0.15)'
                          : 'var(--bg-surface)',
                        borderColor: selected ? 'var(--accent-gold)' : 'var(--border-subtle)',
                        color: selected ? 'var(--text-primary)' : 'var(--text-secondary)',
                      }}
                    >
                      <span
                        className="w-6 h-6 rounded-lg border shrink-0 flex items-center justify-center"
                        style={{
                          background: scene.swatchGradient,
                          borderColor: selected ? 'var(--accent-gold)' : 'rgba(255,255,255,0.2)',
                        }}
                      >
                        {selected && <Check className="w-3.5 h-3.5 text-white drop-shadow" />}
                      </span>
                      <span>{scene.labels[language] || scene.labels.ar}</span>
                    </button>
                  );
                })}
              </div>

              {/* Compact Custom Background Dim / Blur Tuning Bar */}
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
                        <span>تعتيم الخلفية</span>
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
                        <span>ضبابية الخلفية</span>
                        <span className="tabular-nums">{customBgStyle.blur}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={22}
                        value={customBgStyle.blur}
                        onChange={(e) => updateCustomStyleField({ blur: Number(e.target.value) })}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </label>
                  </div>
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
                className="rounded-xl px-3.5 py-2.5 border text-xs font-medium flex items-center justify-between gap-2"
                style={{
                  backgroundColor: 'var(--success-bg)',
                  borderColor: 'var(--success-border)',
                  color: 'var(--success-text)',
                }}
              >
                <span>{statusMessage}</span>
                {readyVideoResult && (
                  <button
                    type="button"
                    onClick={handleShareReadyVideo}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor: 'rgba(16, 185, 129, 0.2)',
                      borderColor: 'var(--success-border)',
                    }}
                  >
                    <Share2 className="w-3 h-3" />
                    <span>مشاركة / حفظ</span>
                  </button>
                )}
              </div>
            )}

            {/* Primary Download Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={isExportingImage || isRecordingVideo}
                onClick={handleDownloadImage}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl border text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 transition-transform active:scale-95"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-luminous)',
                  color: 'var(--text-primary)',
                }}
              >
                {isExportingImage ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ImageIcon className="w-4 h-4" style={{ color: 'var(--accent-gold)' }} />
                )}
                <span>تحميل كصورة (PNG)</span>
              </button>

              <button
                type="button"
                disabled={isExportingImage}
                onClick={handleExportVideo}
                className="min-h-[46px] px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-45 transition-transform active:scale-95 shadow-lg"
                style={{
                  backgroundColor: isRecordingVideo ? '#ef4444' : 'var(--accent)',
                  color: isRecordingVideo ? '#ffffff' : 'var(--accent-contrast)',
                }}
              >
                {isRecordingVideo ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    <span>إلغاء التسجيل ({videoProgressPct}%)</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>تحميل فيديو مع التلاوة</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
