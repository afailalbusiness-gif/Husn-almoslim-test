import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';
import { convertArabicSpeechNumbers } from './src/utils/arabicNumbers.ts';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Persistent disk cache directory for generated TTS clips (safe, confined to project root)
const TTS_CACHE_DIR = path.resolve(__dirname, '.tts-cache');
if (!fs.existsSync(TTS_CACHE_DIR)) {
  fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
}

// Check once at startup whether ffmpeg is available for lightweight MP3 compression
let hasFfmpeg = false;
execFileAsync('ffmpeg', ['-version'])
  .then(() => {
    hasFfmpeg = true;
  })
  .catch(() => {
    hasFfmpeg = false;
  });

// Dedicated v1beta client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Shared client for lightweight pre-TTS Quranic & tashkeel proofing (gemini-helium)
const textAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const STRICT_PAUSE_AND_ACCURACY_GUIDE =
  'Deliver with unbroken, seamless, continuous Arabic flow. NEVER pause, hesitate, or stop between words or inside a sentence or Quranic verse. Pause ONLY at Arabic commas (،) with a brief natural breath, and at periods (.) with a calm resting pause. Pronounce every Quranic verse (ayah) with exact authentic Hafs an Asim recitation rules, accurate Arabic diacritics (tashkeel: fatha, kasra, damma, sukun, shadda, tanween), madd elongation, ghunnah, qalqalah, and crisp word endings (irab). Read every hadith source, book title, narrator name, and volume or page number clearly and accurately without skipping or misreading any letter or word.';

const VOICE_PROFILES: Record<string, { voice: string; style: string }> = {
  'warm-calm': {
    voice: 'Charon',
    style: `Soft, gentle, warm, calm, intimate mature Arab male AI voice matching serene reflective Arabic audio prompts (calm low-mid register, soothing close-mic studio presence, unhurried yet flowing, tender and reassuring without harshness or echo). ${STRICT_PAUSE_AND_ACCURACY_GUIDE}`,
  },
  'hushed-reverent': {
    voice: 'Charon',
    style: `Very soft, hushed, serene, tender mature Arab male AI voice reciting quietly with deep stillness and spiritual warmth (intimate studio close-mic, soothing unhurried tone). ${STRICT_PAUSE_AND_ACCURACY_GUIDE}`,
  },
  'clear-measured': {
    voice: 'Fenrir',
    style: `Clear, warm, composed, dignified mature Arab male AI voice reciting authentic Islamic adhkar, Quranic verses, and hadith references with crisp studio clarity and calm steadiness. ${STRICT_PAUSE_AND_ACCURACY_GUIDE}`,
  },
};

const MAX_TTS_TEXT_LENGTH = 4000;
const SAFE_CACHE_KEY_RE = /^[a-zA-Z0-9_-]{8,96}$/;

// In-flight de-duplication map so simultaneous requests for the same dhikr share one API call
const inFlightRequests = new Map<string, Promise<{ buffer: Buffer; mimeType: string; ext: string }>>();

// Simple per-IP sliding window rate limiter for /api/tts
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 60;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const bucket = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (bucket.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ip, bucket);
    return true;
  }
  bucket.push(now);
  rateBuckets.set(ip, bucket);
  return false;
}

function buildSafeCachePath(key: string, ext: string): string | null {
  if (!SAFE_CACHE_KEY_RE.test(key)) return null;
  const resolved = path.resolve(TTS_CACHE_DIR, `${key}.${ext}`);
  if (!resolved.startsWith(TTS_CACHE_DIR + path.sep)) return null;
  return resolved;
}

function computeServerCacheKey(text: string, profileId: string): string {
  return crypto
    .createHash('sha256')
    .update(`v3|${profileId}|${text}`)
    .digest('hex')
    .slice(0, 40);
}

/**
 * Guarantees that ONLY Arabic commas (،) and periods (.) remain as pause punctuation
 * before sending text to Gemini TTS.
 */
function sanitizeSpokenArabicText(raw: string): string {
  const preCleaned = raw
    .replace(/\(\s*[\d٠-٩]{1,2}\s*\)/g, ' ')
    .replace(/(?:\.\s*){2,}\.?|…/g, ' ')
    .replace(/\s*\*\s*/g, '، ')
    .replace(/[۝]/g, '، ')
    .replace(/[۞۩ۖۗۘۙۚۛۜ﴿﴾«»„“”"'`\[\]()]/g, ' ')
    .replace(/[:؛!]/g, ' ')
    .replace(/ﷺ/g, ' صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ ')
    .replace(/\r?\n+/g, ' ')
    .replace(/,/g, '،')
    .replace(/؟/g, '.');

  return convertArabicSpeechNumbers(preCleaned)
    .replace(/\s*[-–—]+\s*/g, ' ')
    .replace(/،\s*،+/g, '،')
    .replace(/\.\s*\.+/g, '.')
    .replace(/،\s*\./g, '.')
    .replace(/\.\s*،/g, '.')
    .replace(/^[،.\s]+/, '')
    .replace(/\s+([،.])/g, '$1')
    .replace(/([،.])([^\s])/g, '$1 $2')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

const QURAN_PROOFREAD_INSTRUCTION = [
  'أنت مدقق لغوي وقرآني متخصص لتجهيز النصوص العربية لمحرك القراءة الصوتية بالذكاء الاصطناعي.',
  'المطلوب بدقة تامة:',
  '1) صحح وأكمل التشكيل الكامل والدقيق (الفتحة، الكسرة، الضمة، السكون، الشدة، التنوين) خصوصاً في الآيات القرآنية برواية حفص عن عاصم مع ضبط أواخر الكلمات والإعراب، وكذلك في أسماء كتب الحديث والصحابة والأعلام والمصادر والتخريج (مثل الْبُخَارِيُّ، مُسْلِمٌ، التِّرْمِذِيُّ، أَبُو دَاوُدَ، ابْنُ مَاجَهْ، النَّسَائِيُّ، أَحْمَدُ، ابْنُ السُّنِّيِّ، ابْنُ حِبَّانَ، الْبَغَوِيُّ، الذَّهَبِيُّ، الْبَيْهَقِيُّ، الْأَلْبَانِيُّ، الْأَرْنَاؤُوطُ، تُحْفَةُ الْأَخْيَارِ، إِرْوَاءُ الْغَلِيلِ، زَادُ الْمَعَادِ، شُعَبُ الْإِيمَانِ).',
  '2) حافظ على جميع الأرقام المكتوبة بالحروف العربية كما هي بقيمتها الدقيقة دون تغيير أو قلب الآحاد والعشرات أبداً (مثال: تِسْعٍ وَثَلَاثِينَ تعني 39 وليس 93، وَمِائَتَيْنِ وَسَبْعٍ وَثَلَاثِينَ تعني 237). لا تُعد تحويل الكلمات العددية إلى أرقام أبداً. وإذا وُجد أي رقم متبقٍ بالخانات فحوّله بدقة إلى كلمات عربية فصيحة مشكّلة.',
  '3) احذف جميع الرموز والأقواس والنجوم وعلامات التنصيص والشرطات والنقطتين الرأسيتين والفاصلة المنقوطة وعلامات الوقف القرآنية الزائدة.',
  '4) لا تستخدم سوى الفاصلة العربية (،) والنقطة (.) كعلامات للوقف فقط. حافظ على الفواصل والنقط الأصلية بين الجمل والآيات ولا تضع أي وقفات أو فواصل غير ضرورية داخل الجملة أو الآية الواحدة.',
  '5) حافظ على جميع الكلمات الأصلية دون حذف أو تلخيص أو إضافة أي شرح أو مقدمات أو تعليقات.',
  'أخرج النص العربي النهائي المشكّل فقط.',
].join('\n');

async function proofreadArabicForTts(inputText: string): Promise<string> {
  const cleaned = sanitizeSpokenArabicText(inputText);
  if (!cleaned) return inputText;

  try {
    const interaction = await Promise.race([
      textAi.interactions.create({
        model: 'gemini-helium',
        input: cleaned,
        system_instruction: QURAN_PROOFREAD_INSTRUCTION,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('PROOFREAD_TIMEOUT')), 18_000)
      ),
    ]);

    const out = sanitizeSpokenArabicText(interaction.output_text || '');
    const origNoWsLen = cleaned.replace(/\s+/g, '').length;
    const outNoWsLen = out.replace(/\s+/g, '').length;

    // Sanity check: avoid corrupted, empty, or overly truncated outputs
    if (out && outNoWsLen >= Math.floor(origNoWsLen * 0.55) && out.length <= MAX_TTS_TEXT_LENGTH * 2) {
      return out.endsWith('.') ? out : `${out}.`;
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn('[TTS Proofread Fallback]', msg);
  }

  return cleaned.endsWith('.') ? cleaned : `${cleaned}.`;
}

async function compressWavToMp3(wavBuffer: Buffer, tempId: string): Promise<Buffer | null> {
  if (!hasFfmpeg) return null;
  const safeId = tempId.replace(/[^a-zA-Z0-9_-]/g, '');
  const tmpWav = path.resolve(TTS_CACHE_DIR, `.tmp-${safeId}.wav`);
  const tmpMp3 = path.resolve(TTS_CACHE_DIR, `.tmp-${safeId}.mp3`);
  if (
    !tmpWav.startsWith(TTS_CACHE_DIR + path.sep) ||
    !tmpMp3.startsWith(TTS_CACHE_DIR + path.sep)
  ) {
    return null;
  }

  try {
    await fs.promises.writeFile(tmpWav, wavBuffer);
    await execFileAsync(
      'ffmpeg',
      [
        '-y',
        '-i',
        tmpWav,
        '-ac',
        '1',
        '-ar',
        '24000',
        '-b:a',
        '48k',
        '-f',
        'mp3',
        tmpMp3,
      ],
      { timeout: 15_000 }
    );
    const mp3Buffer = await fs.promises.readFile(tmpMp3);
    if (mp3Buffer.length > 500) {
      return mp3Buffer;
    }
    return null;
  } catch {
    return null;
  } finally {
    await fs.promises.unlink(tmpWav).catch(() => {});
    await fs.promises.unlink(tmpMp3).catch(() => {});
  }
}

const PRIMARY_TTS_MODEL = 'gemini-3.8-flash-tts';
const FALLBACK_TTS_MODEL = 'gemini-3.8-flash-lite-tts';
const TTS_MODELS = [PRIMARY_TTS_MODEL, FALLBACK_TTS_MODEL];

// Track per-model daily quota reset timestamps so we stop calling exhausted models or wasting proofing calls
const modelDailyQuotaUntil = new Map<string, number>();

function isDailyQuotaError(message: string): boolean {
  return /per\s*day|daily|PerDay|retry\s+in\s+(?:[1-9]\d*h|(?:[1-9]\d+)m)/i.test(message);
}

function parseRetryWaitMs(message: string): number {
  const match = message.match(/retry\s+in\s+([0-9]+h)?([0-9]+m)?([0-9]+(?:\.[0-9]+)?s)?/i);
  if (!match) return 60 * 60 * 1000;
  let totalSec = 0;
  if (match[1]) totalSec += parseInt(match[1], 10) * 3600;
  if (match[2]) totalSec += parseInt(match[2], 10) * 60;
  if (match[3]) totalSec += Math.ceil(parseFloat(match[3]));
  if (totalSec <= 0) return 60 * 60 * 1000;
  return Math.min(24 * 60 * 60 * 1000, Math.max(60 * 1000, totalSec * 1000));
}

function formatDurationArabic(ms: number): string {
  const totalSec = Math.max(1, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours} ساعة`);
  if (minutes > 0) parts.push(`${minutes} دقيقة`);
  if (hours === 0 && minutes === 0) parts.push(`${totalSec} ثانية`);
  return parts.join(' و');
}

function getAvailableTtsModels(): string[] {
  const now = Date.now();
  return TTS_MODELS.filter((model) => {
    const until = modelDailyQuotaUntil.get(model) ?? 0;
    if (until > 0 && now >= until) {
      modelDailyQuotaUntil.delete(model);
      return true;
    }
    return now >= until;
  });
}

function getEarliestDailyQuotaRemainingMs(): number {
  const now = Date.now();
  let earliest = Number.POSITIVE_INFINITY;
  for (const model of TTS_MODELS) {
    const until = modelDailyQuotaUntil.get(model) ?? 0;
    if (until > now && until < earliest) {
      earliest = until;
    }
  }
  return Number.isFinite(earliest) ? Math.max(1000, earliest - now) : 0;
}

function createDailyQuotaError(waitMs: number): Error & { code: string; retryAfterSec: number } {
  const waitAr = formatDurationArabic(waitMs);
  const err = new Error(
    waitAr
      ? `تم بلوغ الحد اليومي المجاني للصوت الذكي مؤقتاً (المقاطع المحفوظة مسبقاً تعمل دون إنترنت، ويمكنك الاستماع فوراً بأحد القراء الآخرين). يُرجى المحاولة بعد ${waitAr}.`
      : 'تم بلوغ الحد اليومي المجاني للصوت الذكي مؤقتاً (المقاطع المحفوظة مسبقاً تعمل دون إنترنت، ويمكنك الاستماع فوراً بأحد القراء الآخرين).'
  ) as Error & { code: string; retryAfterSec: number };
  err.code = 'daily_quota';
  err.retryAfterSec = Math.max(60, Math.ceil(waitMs / 1000));
  return err;
}

async function callGeminiTts(
  model: string,
  text: string,
  voice: string,
  style: string
): Promise<Buffer> {
  const interaction = await audioAi.interactions.create({
    model,
    input: [
      {
        type: 'text',
        text,
        annotations: [
          {
            type: 'speech_metadata',
            style,
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: 'ar-SA',
          voice,
        },
      ],
    },
    store: false,
  });

  const audio = interaction.output_audio;
  if (!audio?.data) {
    throw new Error('لم يُعد النموذج بيانات صوتية صالحة.');
  }

  return Buffer.from(audio.data, 'base64');
}

async function generateSpeechWithRetry(
  text: string,
  voice: string,
  style: string
): Promise<Buffer> {
  const modelsToTry = getAvailableTtsModels();
  if (modelsToTry.length === 0) {
    throw createDailyQuotaError(getEarliestDailyQuotaRemainingMs());
  }

  let lastError: unknown = null;

  for (const model of modelsToTry) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        return await callGeminiTts(model, text, voice, style);
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        // Stop immediately on auth or invalid key errors
        if (/401|403|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
          throw lastError;
        }
        // Record daily quota cooldown so future requests skip this exhausted model immediately
        if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
          if (isDailyQuotaError(msg)) {
            const waitMs = parseRetryWaitMs(msg);
            const alreadyBlocked = (modelDailyQuotaUntil.get(model) ?? 0) > Date.now();
            modelDailyQuotaUntil.set(model, Date.now() + waitMs);
            if (!alreadyBlocked) {
              console.warn(
                `[TTS Quota] ${model} reached daily limit; cooling down for ${formatDurationArabic(waitMs)}.`
              );
            }
          }
          break;
        }
        if (/400|INVALID_ARGUMENT/i.test(msg)) {
          break;
        }
        if (attempt < 2) {
          await new Promise((r) => setTimeout(r, 800 * attempt));
        }
      }
    }
  }

  if (getAvailableTtsModels().length === 0) {
    throw createDailyQuotaError(getEarliestDailyQuotaRemainingMs());
  }

  throw lastError instanceof Error ? lastError : new Error('تعذر توليد الصوت حالياً.');
}

type AudioReciterSlug = 'duraihem' | 'hulaiba' | 'shuwaihi' | 'abbad';

const RECITER_HEADER_NAMES: Record<AudioReciterSlug, string> = {
  duraihem: 'hamad-al-duraihem',
  hulaiba: 'rashid-al-hulaiba',
  shuwaihi: 'sulaiman-al-shuwaihi',
  abbad: 'fares-abbad',
};

const ALLOWED_AUDIO_HOSTS = new Set([
  'cdn.binwahaf.com',
  'www.hisnmuslim.com',
  'd1.islamhouse.com',
]);
const ALLOWED_ABBAD_SOURCE_URL =
  'https://d1.islamhouse.com/data/ar/ih_sounds/chain_01/Hisn_Almuslim/Hisn_Almuslim_Faris/ar_Hisn_Almuslim_Faris_Abbad.mp3';
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const MAX_ABBAD_MASTER_BYTES = 40 * 1024 * 1024;

const ABBAD_CACHE_DIR = path.resolve(__dirname, '.audio-cache', 'abbad');
if (!fs.existsSync(ABBAD_CACHE_DIR)) {
  fs.mkdirSync(ABBAD_CACHE_DIR, { recursive: true });
}

interface AbbadSliceBound {
  s: number;
  e: number;
}

interface VerifiedReciterMaps {
  hulaiba: Record<string, string>;
  shuwaihi: Record<string, string>;
  abbad: Record<string, AbbadSliceBound>;
}

function loadVerifiedReciterAudioMap(): VerifiedReciterMaps {
  const empty: VerifiedReciterMaps = {
    hulaiba: {},
    shuwaihi: {},
    abbad: {},
  };
  try {
    const mapPath = path.resolve(__dirname, 'server_data', 'reciterAudioMap.json');
    const serverDataDir = path.resolve(__dirname, 'server_data');
    if (!mapPath.startsWith(serverDataDir + path.sep) || !fs.existsSync(mapPath)) {
      return empty;
    }
    const raw = JSON.parse(fs.readFileSync(mapPath, 'utf8')) as Record<string, Record<string, unknown>>;
    for (const slug of ['hulaiba', 'shuwaihi'] as const) {
      const bucket = raw?.[slug];
      if (!bucket || typeof bucket !== 'object') continue;
      for (const [k, val] of Object.entries(bucket)) {
        if (!/^\d{1,3}$/.test(k) || typeof val !== 'string') continue;
        const num = Number(k);
        if (!Number.isInteger(num) || num < 1 || num > 267) continue;
        try {
          const parsed = new URL(val);
          if (
            parsed.protocol === 'https:' &&
            parsed.hostname === 'cdn.binwahaf.com' &&
            parsed.pathname.startsWith('/uploads/')
          ) {
            empty[slug][k] = parsed.toString();
          }
        } catch {
          // Skip invalid entries
        }
      }
    }

    const abbadBucket = raw?.abbad;
    if (abbadBucket && typeof abbadBucket === 'object') {
      for (const [k, val] of Object.entries(abbadBucket)) {
        if (!/^\d{1,3}$/.test(k) || !val || typeof val !== 'object') continue;
        const num = Number(k);
        if (!Number.isInteger(num) || num < 1 || num > 267) continue;
        const bound = val as { s?: unknown; e?: unknown };
        if (
          typeof bound.s === 'number' &&
          typeof bound.e === 'number' &&
          Number.isFinite(bound.s) &&
          Number.isFinite(bound.e) &&
          bound.s >= 0 &&
          bound.e > bound.s &&
          bound.e <= 3606
        ) {
          empty.abbad[k] = { s: bound.s, e: bound.e };
        }
      }
    }
  } catch (err) {
    console.error('[AudioMap] Failed to load reciterAudioMap.json:', err);
  }
  return empty;
}

const VERIFIED_RECITER_AUDIO_MAP = loadVerifiedReciterAudioMap();

function resolveAbbadCachePath(filename: string): string | null {
  if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(filename)) return null;
  const resolved = path.resolve(ABBAD_CACHE_DIR, filename);
  if (!resolved.startsWith(ABBAD_CACHE_DIR + path.sep)) return null;
  return resolved;
}

let abbadMasterDownloadPromise: Promise<string> | null = null;
const abbadSliceInFlight = new Map<number, Promise<Buffer>>();

async function ensureAbbadMasterFile(): Promise<string> {
  const masterPath = resolveAbbadCachePath('master.mp3');
  if (!masterPath) {
    throw new Error('مسار التخزين الصوتي غير صالح.');
  }
  if (fs.existsSync(masterPath)) {
    const stat = await fs.promises.stat(masterPath).catch(() => null);
    if (stat && stat.size > 1_000_000) {
      return masterPath;
    }
  }

  if (!abbadMasterDownloadPromise) {
    abbadMasterDownloadPromise = (async () => {
      const parsed = new URL(ALLOWED_ABBAD_SOURCE_URL);
      if (parsed.protocol !== 'https:' || !ALLOWED_AUDIO_HOSTS.has(parsed.hostname)) {
        throw new Error('مصدر الصوت غير مسموح به.');
      }
      const upstream = await fetch(parsed.toString(), {
        headers: { Accept: 'audio/mpeg,*/*' },
        redirect: 'manual',
        signal: AbortSignal.timeout(90_000),
      });
      if (!upstream.ok) {
        throw new Error('تعذر تحميل التسجيل الصوتي للشيخ فارس عباد من المصدر.');
      }
      const contentLengthHeader = Number(upstream.headers.get('content-length') || 0);
      if (contentLengthHeader > MAX_ABBAD_MASTER_BYTES) {
        throw new Error('حجم الملف الصوتي يتجاوز الحد المسموح به.');
      }
      const arrayBuf = await upstream.arrayBuffer();
      if (arrayBuf.byteLength < 1_000_000 || arrayBuf.byteLength > MAX_ABBAD_MASTER_BYTES) {
        throw new Error('ملف الصوت المستلم غير صالح.');
      }
      const tmpPath = resolveAbbadCachePath(`.tmp-master-${Date.now()}.mp3`);
      if (!tmpPath) throw new Error('تعذر تهيئة الملف المؤقت.');
      await fs.promises.writeFile(tmpPath, Buffer.from(arrayBuf));
      await fs.promises.rename(tmpPath, masterPath);
      return masterPath;
    })().finally(() => {
      abbadMasterDownloadPromise = null;
    });
  }

  return abbadMasterDownloadPromise;
}

async function getAbbadSlicedTrackBuffer(bookNumber: number): Promise<Buffer> {
  const bound = VERIFIED_RECITER_AUDIO_MAP.abbad[String(bookNumber)];
  if (!bound) {
    throw new Error('NOT_FOUND');
  }

  const slicePath = resolveAbbadCachePath(`${bookNumber}.mp3`);
  if (!slicePath) {
    throw new Error('مسار المقطع غير صالح.');
  }

  if (fs.existsSync(slicePath)) {
    const cached = await fs.promises.readFile(slicePath).catch(() => null);
    if (cached && cached.length > 500) {
      return cached;
    }
  }

  let task = abbadSliceInFlight.get(bookNumber);
  if (!task) {
    task = (async () => {
      const masterPath = await ensureAbbadMasterFile();
      const tmpOut = resolveAbbadCachePath(`.tmp-slice-${bookNumber}-${Date.now()}.mp3`);
      if (!tmpOut) {
        throw new Error('تعذر إنشاء الملف المؤقت للشريحة الصوتية.');
      }
      const durationSec = Math.max(0.5, bound.e - bound.s);
      try {
        await execFileAsync(
          'ffmpeg',
          [
            '-y',
            '-ss',
            bound.s.toFixed(2),
            '-t',
            durationSec.toFixed(2),
            '-i',
            masterPath,
            '-ac',
            '1',
            '-ar',
            '24000',
            '-b:a',
            '64k',
            '-f',
            'mp3',
            tmpOut,
          ],
          { timeout: 20_000 }
        );
        const buf = await fs.promises.readFile(tmpOut);
        if (buf.length < 500) {
          throw new Error('الشريحة الصوتية المقطوعة غير صالحة.');
        }
        await fs.promises.rename(tmpOut, slicePath).catch(async () => {
          await fs.promises.writeFile(slicePath, buf);
        });
        return buf;
      } finally {
        await fs.promises.unlink(tmpOut).catch(() => {});
      }
    })().finally(() => {
      abbadSliceInFlight.delete(bookNumber);
    });
    abbadSliceInFlight.set(bookNumber, task);
  }

  return task;
}

async function proxyVerifiedAudioUrl(
  upstreamUrl: string,
  headerSlug: string,
  res: Response
): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(upstreamUrl);
  } catch {
    res.status(502).json({ error: 'رابط المقطع الصوتي غير صالح.' });
    return;
  }
  if (parsed.protocol !== 'https:' || !ALLOWED_AUDIO_HOSTS.has(parsed.hostname)) {
    res.status(502).json({ error: 'مصدر الصوت غير مسموح به.' });
    return;
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: { Accept: 'audio/mpeg,*/*' },
      redirect: 'manual',
      signal: AbortSignal.timeout(25_000),
    });
    if (!upstream.ok) {
      res.status(502).json({ error: 'تعذر جلب المقطع الصوتي من المصدر.' });
      return;
    }
    const contentLengthHeader = Number(upstream.headers.get('content-length') || 0);
    if (contentLengthHeader > MAX_AUDIO_BYTES) {
      res.status(502).json({ error: 'حجم المقطع الصوتي يتجاوز الحد المسموح به.' });
      return;
    }
    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength < 500 || arrayBuf.byteLength > MAX_AUDIO_BYTES) {
      res.status(502).json({ error: 'ملف الصوت المستلم غير صالح.' });
      return;
    }
    const buffer = Buffer.from(arrayBuf);
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Content-Length', String(buffer.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Audio-Reciter', headerSlug);
    res.send(buffer);
  } catch {
    res.status(502).json({ error: 'تعذر الاتصال بمصدر الصوت حالياً.' });
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '64kb' }));

  // Allow cross-origin requests from packaged Android APK (Capacitor WebView origin) to /api/*
  app.use('/api', (req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    } else {
      res.setHeader('Access-Control-Allow-Origin', '*');
    }
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept');
    res.setHeader(
      'Access-Control-Expose-Headers',
      'Content-Type, Content-Length, X-TTS-Cache, X-TTS-Format, X-Audio-Reciter, Retry-After'
    );
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/tts/status', (_req: Request, res: Response) => {
    res.json({
      available: true,
      source: 'hisnmuslim-multi-reciter',
      reciters: [
        {
          id: 'duraihem',
          name: 'أ. حمد الدريهم',
          totalTracks: 267,
        },
        {
          id: 'hulaiba',
          name: 'د. راشد الحليبة',
          totalTracks: Object.keys(VERIFIED_RECITER_AUDIO_MAP.hulaiba).length,
        },
        {
          id: 'shuwaihi',
          name: 'أبو عمر سليمان الشويهي',
          totalTracks: Object.keys(VERIFIED_RECITER_AUDIO_MAP.shuwaihi).length,
        },
        {
          id: 'abbad',
          name: 'الشيخ فارس عباد',
          totalTracks: Object.keys(VERIFIED_RECITER_AUDIO_MAP.abbad).length,
        },
        {
          id: 'ai',
          name: 'الصوت الذكي (ذكاء اصطناعي)',
          totalTracks: 267,
        },
      ],
      compression: 'mp3',
    });
  });

  // Strict allowlisted proxy & sliced cache for all 4 authentic Hisn al-Muslim MP3 reciters (1..267)
  app.get('/api/audio/reciter/:reciter/:bookNumber', async (req: Request, res: Response) => {
    const reciterRaw = String(req.params.reciter || '').trim();
    if (
      reciterRaw !== 'duraihem' &&
      reciterRaw !== 'hulaiba' &&
      reciterRaw !== 'shuwaihi' &&
      reciterRaw !== 'abbad'
    ) {
      res.status(400).json({ error: 'القارئ المطلوب غير صالح.' });
      return;
    }

    const rawParam = String(req.params.bookNumber || '').trim();
    if (!/^\d{1,3}$/.test(rawParam)) {
      res.status(400).json({ error: 'رقم الذكر غير صالح.' });
      return;
    }
    const bookNumber = Number(rawParam);
    if (!Number.isInteger(bookNumber) || bookNumber < 1 || bookNumber > 267) {
      res.status(404).json({ error: 'المقطع الصوتي غير موجود.' });
      return;
    }

    if (reciterRaw === 'abbad') {
      try {
        const buffer = await getAbbadSlicedTrackBuffer(bookNumber);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Content-Length', String(buffer.length));
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Audio-Reciter', RECITER_HEADER_NAMES.abbad);
        res.send(buffer);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'NOT_FOUND') {
          res.status(404).json({ error: 'هذا الذكر غير مسجل في نسخة الشيخ فارس عباد.' });
          return;
        }
        res.status(502).json({ error: 'تعذر تجهيز المقطع الصوتي للشيخ فارس عباد حالياً.' });
      }
      return;
    }

    const upstreamUrl =
      reciterRaw === 'duraihem'
        ? `https://www.hisnmuslim.com/audio/ar/${bookNumber}.mp3`
        : VERIFIED_RECITER_AUDIO_MAP[reciterRaw][String(bookNumber)];

    if (!upstreamUrl) {
      res.status(404).json({ error: 'المقطع الصوتي غير موجود.' });
      return;
    }

    await proxyVerifiedAudioUrl(upstreamUrl, RECITER_HEADER_NAMES[reciterRaw], res);
  });

  // Strict allowlisted fallback proxy for authentic Hamad Al-Duraihem Hisn al-Muslim MP3s (1..267)
  app.get('/api/audio/:bookNumber', async (req: Request, res: Response) => {
    const rawParam = String(req.params.bookNumber || '').trim();
    if (!/^\d{1,3}$/.test(rawParam)) {
      res.status(400).json({ error: 'رقم الذكر غير صالح.' });
      return;
    }
    const bookNumber = Number(rawParam);
    if (!Number.isInteger(bookNumber) || bookNumber < 1 || bookNumber > 267) {
      res.status(404).json({ error: 'المقطع الصوتي غير موجود.' });
      return;
    }

    const upstreamUrl = `https://www.hisnmuslim.com/audio/ar/${bookNumber}.mp3`;
    await proxyVerifiedAudioUrl(upstreamUrl, RECITER_HEADER_NAMES.duraihem, res);
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    const body = req.body as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'بيانات الطلب غير صالحة.' });
      return;
    }

    const rawText = typeof body.text === 'string' ? body.text.trim() : '';
    if (!rawText) {
      res.status(400).json({ error: 'نص الذكر فارغ.' });
      return;
    }
    if (rawText.length > MAX_TTS_TEXT_LENGTH) {
      res.status(400).json({ error: 'النص أطول من الحد المسموح به للتوليد الصوتي.' });
      return;
    }

    const requestedProfile =
      typeof body.voiceProfile === 'string' && Object.hasOwn(VOICE_PROFILES, body.voiceProfile)
        ? body.voiceProfile
        : 'warm-calm';
    const profile = VOICE_PROFILES[requestedProfile];

    // Always compute the authoritative server cache key from normalized text + allowlisted profile
    const cacheKey = computeServerCacheKey(rawText, requestedProfile);
    const mp3Path = buildSafeCachePath(cacheKey, 'mp3');
    const wavPath = buildSafeCachePath(cacheKey, 'wav');

    // Serve from server disk cache immediately (does not consume generation rate limit)
    try {
      if (mp3Path && fs.existsSync(mp3Path)) {
        const cached = await fs.promises.readFile(mp3Path);
        res.setHeader('Content-Type', 'audio/mpeg');
        res.setHeader('Content-Length', String(cached.length));
        res.setHeader('X-TTS-Cache', 'hit');
        res.setHeader('X-TTS-Format', 'mp3');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.send(cached);
        return;
      }
      if (wavPath && fs.existsSync(wavPath)) {
        const cached = await fs.promises.readFile(wavPath);
        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Content-Length', String(cached.length));
        res.setHeader('X-TTS-Cache', 'hit');
        res.setHeader('X-TTS-Format', 'wav');
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.send(cached);
        return;
      }
    } catch {
      // Proceed to regenerate if reading cache fails
    }

    const clientIp = req.ip || 'unknown';
    if (isRateLimited(clientIp)) {
      res.setHeader('Retry-After', '15');
      res.status(429).json({
        code: 'rate_limit',
        retryAfterSec: 15,
        error: 'تم تجاوز عدد الطلبات المسموح به مؤقتاً، يُرجى الانتظار قليلاً والمحاولة مجدداً.',
      });
      return;
    }

    if (!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY.trim().length === 0) {
      res.status(503).json({
        error: 'خدمة التوليد الصوتي غير مهيأة حالياً. يُرجى التحقق من مفتاح الخدمة في الإعدادات.',
      });
      return;
    }

    // Short-circuit BEFORE calling gemini-helium proofreading if all TTS models are on daily quota cooldown
    if (getAvailableTtsModels().length === 0) {
      const quotaErr = createDailyQuotaError(getEarliestDailyQuotaRemainingMs());
      res.setHeader('Retry-After', String(quotaErr.retryAfterSec));
      res.status(429).json({
        code: 'daily_quota',
        retryAfterSec: quotaErr.retryAfterSec,
        error: quotaErr.message,
      });
      return;
    }

    let task = inFlightRequests.get(cacheKey);
    if (!task) {
      task = (async () => {
        const shouldProofread = body.proofread !== false;
        const spokenText = shouldProofread
          ? await proofreadArabicForTts(rawText)
          : sanitizeSpokenArabicText(rawText) || rawText;
        const wavBuffer = await generateSpeechWithRetry(spokenText, profile.voice, profile.style);
        const mp3Buffer = await compressWavToMp3(wavBuffer, `${cacheKey}-${Date.now()}`);
        if (mp3Buffer && mp3Path) {
          await fs.promises.writeFile(mp3Path, mp3Buffer).catch(() => {});
          return { buffer: mp3Buffer, mimeType: 'audio/mpeg', ext: 'mp3' };
        }
        if (wavPath) {
          await fs.promises.writeFile(wavPath, wavBuffer).catch(() => {});
        }
        return { buffer: wavBuffer, mimeType: 'audio/wav', ext: 'wav' };
      })();
      inFlightRequests.set(cacheKey, task);
    }

    try {
      const result = await task;
      res.setHeader('Content-Type', result.mimeType);
      res.setHeader('Content-Length', String(result.buffer.length));
      res.setHeader('X-TTS-Cache', 'miss');
      res.setHeader('X-TTS-Format', result.ext);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(result.buffer);
    } catch (err) {
      const typedErr = err as Error & { code?: string; retryAfterSec?: number };
      const msg = typedErr instanceof Error ? typedErr.message : String(err);
      if (typedErr?.code === 'daily_quota' || (/429|RESOURCE_EXHAUSTED/i.test(msg) && isDailyQuotaError(msg))) {
        const retryAfterSec =
          typedErr?.retryAfterSec || Math.max(60, Math.ceil(parseRetryWaitMs(msg) / 1000));
        const waitMs =
          typedErr?.code === 'daily_quota'
            ? retryAfterSec * 1000
            : parseRetryWaitMs(msg);
        const friendlyErr =
          typedErr?.code === 'daily_quota' ? typedErr : createDailyQuotaError(waitMs);
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          code: 'daily_quota',
          retryAfterSec,
          error: friendlyErr.message,
        });
        return;
      }
      if (/429|RESOURCE_EXHAUSTED/i.test(msg)) {
        const retryMatch = msg.match(/retry\s+in\s+([0-9]+(?:\.[0-9]+)?)s/i);
        const retryAfterSec = retryMatch
          ? Math.min(60, Math.max(5, Math.ceil(parseFloat(retryMatch[1]))))
          : 15;
        res.setHeader('Retry-After', String(retryAfterSec));
        res.status(429).json({
          code: 'rate_limit',
          retryAfterSec,
          error: 'وصلت الخدمة لحد الطلبات المؤقت، يُرجى الانتظار بضع لحظات ثم إعادة المحاولة.',
        });
        return;
      }
      console.error('[TTS Error]', msg);
      if (/403|400|API_KEY_INVALID|PERMISSION_DENIED/i.test(msg)) {
        res.status(502).json({
          error: 'تعذر التحقق من صلاحية خدمة الصوت. يُرجى مراجعة إعدادات المفتاح.',
        });
        return;
      }
      res.status(502).json({
        error: 'تعذر توليد الصوت حالياً. يُرجى المحاولة مرة أخرى.',
      });
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html') || filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
        },
      })
    );
    app.get(/^(?!\/api\/).*/, (req: Request, res: Response) => {
      if (
        req.path.startsWith('/assets/') ||
        /\.(js|mjs|css|map|json|webmanifest|woff2?|ttf|png|jpe?g|svg|ico|webp|wav|mp3)$/i.test(
          req.path
        )
      ) {
        res.status(404).type('text/plain').send('Not Found');
        return;
      }
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Hisn al-Muslim server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
