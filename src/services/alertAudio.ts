export type AlertSoundId =
  | 'silent'
  | 'waterdrop'
  | 'double-dew'
  | 'wood-tap'
  | 'bamboo-knock'
  | 'soft-pulse'
  | 'crisp-signal'
  | 'clear-ping'
  | 'breeze'
  | 'rain-stream'
  | 'custom';

export interface AlertSoundConfig {
  enabled: boolean;
  soundId: AlertSoundId;
  customFileName: string | null;
  customMimeType: string | null;
}

export const BUILT_IN_ALERT_SOUNDS: readonly Exclude<AlertSoundId, 'custom'>[] = [
  'waterdrop',
  'double-dew',
  'wood-tap',
  'bamboo-knock',
  'soft-pulse',
  'crisp-signal',
  'clear-ping',
  'breeze',
  'rain-stream',
  'silent',
];

const CONFIG_STORAGE_KEY = 'hisn_alert_sound_config_v1';
const DB_NAME = 'hisn_alert_audio_db';
const DB_STORE = 'sounds';
const CUSTOM_SOUND_KEY = 'custom_alert';
const MAX_CUSTOM_AUDIO_BYTES = 8 * 1024 * 1024; // 8 MB

let sharedAudioCtx: AudioContext | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeStopTimer: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    void sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function loadAlertSoundConfig(): AlertSoundConfig {
  try {
    const raw = localStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AlertSoundConfig>;
      const validIds: AlertSoundId[] = [
        'silent',
        'waterdrop',
        'double-dew',
        'wood-tap',
        'bamboo-knock',
        'soft-pulse',
        'crisp-signal',
        'clear-ping',
        'breeze',
        'rain-stream',
        'custom',
      ];
      const soundId = validIds.includes(parsed.soundId as AlertSoundId)
        ? (parsed.soundId as AlertSoundId)
        : 'waterdrop';
      const customFileName =
        typeof parsed.customFileName === 'string' && parsed.customFileName.trim()
          ? parsed.customFileName.trim()
          : null;
      return {
        enabled: parsed.enabled !== false,
        soundId: soundId === 'custom' && !customFileName ? 'waterdrop' : soundId,
        customFileName,
        customMimeType:
          typeof parsed.customMimeType === 'string' ? parsed.customMimeType : null,
      };
    }
  } catch {
    // Fallback to clean non-musical default
  }
  return {
    enabled: true,
    soundId: 'waterdrop',
    customFileName: null,
    customMimeType: null,
  };
}

export function saveAlertSoundConfig(
  config: AlertSoundConfig,
  customBase64Action: '__KEEP__' | '__CLEAR__' | string = '__KEEP__'
): void {
  try {
    localStorage.setItem(CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage error
  }
  if (typeof window !== 'undefined' && (window as any).HisnNative?.setAlertSoundConfig) {
    try {
      (window as any).HisnNative.setAlertSoundConfig(
        Boolean(config.enabled),
        config.soundId,
        customBase64Action,
        config.customFileName || ''
      );
    } catch {
      // Ignore bridge error
    }
  }
}

function openAudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) {
        db.createObjectStore(DB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

async function saveCustomAudioBlob(blob: Blob): Promise<void> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(blob, CUSTOM_SOUND_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('IndexedDB write failed'));
    };
  });
}

async function loadCustomAudioBlob(): Promise<Blob | null> {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(CUSTOM_SOUND_KEY);
      req.onsuccess = () => {
        const res = req.result;
        db.close();
        resolve(res instanceof Blob ? res : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function clearCustomAudioFile(): Promise<AlertSoundConfig> {
  try {
    const db = await openAudioDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(CUSTOM_SOUND_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore IDB clear failure
  }

  const prev = loadAlertSoundConfig();
  const next: AlertSoundConfig = {
    ...prev,
    soundId: prev.soundId === 'custom' ? 'waterdrop' : prev.soundId,
    customFileName: null,
    customMimeType: null,
  };
  saveAlertSoundConfig(next, '__CLEAR__');
  return next;
}

function fileToBase64Payload(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('File read error'));
    reader.readAsDataURL(file);
  });
}

export async function uploadCustomAlertAudio(
  file: File
): Promise<{ ok: true; config: AlertSoundConfig } | { ok: false; reason: 'invalid' | 'too_large' | 'failed' }> {
  const isAudioMime = file.type.startsWith('audio/');
  const hasAudioExt = /\.(mp3|wav|ogg|m4a|aac|opus|flac|webm|3gp|amr)$/i.test(file.name);
  if (!isAudioMime && !hasAudioExt) {
    return { ok: false, reason: 'invalid' };
  }
  if (file.size <= 0 || file.size > MAX_CUSTOM_AUDIO_BYTES) {
    return { ok: false, reason: 'too_large' };
  }

  try {
    await saveCustomAudioBlob(file);
    let nativeBase64 = '__KEEP__';
    if (typeof window !== 'undefined' && (window as any).HisnNative?.setAlertSoundConfig) {
      nativeBase64 = await fileToBase64Payload(file);
    }

    const prev = loadAlertSoundConfig();
    const next: AlertSoundConfig = {
      ...prev,
      enabled: true,
      soundId: 'custom',
      customFileName: file.name,
      customMimeType: file.type || 'audio/mpeg',
    };
    saveAlertSoundConfig(next, nativeBase64);
    return { ok: true, config: next };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

export function stopAlertSoundPlayback(): void {
  if (activeStopTimer !== null) {
    window.clearTimeout(activeStopTimer);
    activeStopTimer = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore pause errors
    }
    activeHtmlAudio = null;
  }
  if (activeObjectUrl) {
    try {
      URL.revokeObjectURL(activeObjectUrl);
    } catch {
      // Ignore revoke error
    }
    activeObjectUrl = null;
  }
  if (typeof window !== 'undefined' && (window as any).HisnNative?.stopAlertSoundPreview) {
    try {
      (window as any).HisnNative.stopAlertSoundPreview();
    } catch {
      // Ignore bridge error
    }
  }
}

/**
 * Pure non-musical Web Audio synthesis (zero piano, zero instruments, zero musical melodies).
 */
function playSynthesizedPreset(soundId: Exclude<AlertSoundId, 'custom' | 'silent'>): boolean {
  const ctx = getAudioContext();
  if (!ctx) return false;
  const now = ctx.currentTime + 0.015;

  if (soundId === 'waterdrop') {
    // Audible natural water droplet pitch-up pop with clean resonance
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1280, now + 0.065);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.42, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.145);
    return true;
  }

  if (soundId === 'double-dew') {
    // Two distinct, clearly audible water droplet resonances
    [
      { offset: 0, startFreq: 520, endFreq: 1220, peak: 0.38 },
      { offset: 0.115, startFreq: 660, endFreq: 1480, peak: 0.44 },
    ].forEach(({ offset, startFreq, endFreq, peak }) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + 0.06);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.125);
    });
    return true;
  }

  if (soundId === 'wood-tap') {
    // Crisp, dry non-musical wooden tap with clear presence
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(270, now + 0.05);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1150, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
    return true;
  }

  if (soundId === 'bamboo-knock') {
    // Two hollow bamboo wood percussion knocks (zero melody)
    [
      { offset: 0, fStart: 560, fEnd: 350, peak: 0.4 },
      { offset: 0.095, fStart: 640, fEnd: 410, peak: 0.44 },
    ].forEach(({ offset, fStart, fEnd, peak }) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(fStart, t0);
      osc.frequency.exponentialRampToValueAtTime(fEnd, t0 + 0.045);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(720, t0);
      filter.Q.setValueAtTime(1.4, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    });
    return true;
  }

  if (soundId === 'soft-pulse') {
    // Audible gentle double tactile pulse (non-musical)
    [0, 0.13].forEach((offset, idx) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 410 : 450, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.38, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.095);
    });
    return true;
  }

  if (soundId === 'crisp-signal') {
    // Clean audible single notification signal (non-musical)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.34, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.175);
    return true;
  }

  if (soundId === 'clear-ping') {
    // Crisp, high-clarity double digital watch alert beep (non-musical)
    [0, 0.125].forEach((offset) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(920, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.34, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.095);
    });
    return true;
  }

  if (soundId === 'breeze') {
    // Audible calm natural air/wind whisper (filtered noise with gentle presence)
    const dur = 0.32;
    const sampleCount = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < sampleCount; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.08 * white) / 1.08;
      data[i] = lastOut * 2.8;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(860, now);
    bandpass.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.48, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(bandpass);
    bandpass.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
    return true;
  }

  if (soundId === 'rain-stream') {
    // Crisp audible natural raindrop patter bursts (3 gentle water micro-pops)
    [
      { offset: 0, startFreq: 680, endFreq: 1320, peak: 0.28 },
      { offset: 0.085, startFreq: 820, endFreq: 1580, peak: 0.34 },
      { offset: 0.175, startFreq: 610, endFreq: 1240, peak: 0.38 },
    ].forEach(({ offset, startFreq, endFreq, peak }) => {
      const t0 = now + offset;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + 0.045);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(peak, t0 + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.09);
    });
    return true;
  }

  return false;
}

export async function playAlertSoundById(
  soundId: AlertSoundId,
  onEnded?: () => void
): Promise<void> {
  stopAlertSoundPlayback();
  if (soundId === 'silent') {
    onEnded?.();
    return;
  }

  if (soundId === 'custom') {
    const blob = await loadCustomAudioBlob();
    if (blob) {
      try {
        const url = URL.createObjectURL(blob);
        activeObjectUrl = url;
        const audio = new Audio(url);
        activeHtmlAudio = audio;
        audio.volume = 0.9;
        const cleanup = () => {
          if (activeHtmlAudio === audio) {
            stopAlertSoundPlayback();
          }
          onEnded?.();
        };
        audio.onended = cleanup;
        audio.onerror = cleanup;
        await audio.play();
        // Safety cap for very long songs/recordings when used as alert preview
        activeStopTimer = window.setTimeout(() => {
          if (activeHtmlAudio === audio) {
            stopAlertSoundPlayback();
            onEnded?.();
          }
        }, 12000);
        return;
      } catch {
        stopAlertSoundPlayback();
      }
    }
    // Native fallback if stored natively
    if (typeof window !== 'undefined' && (window as any).HisnNative?.previewAlertSound) {
      try {
        (window as any).HisnNative.previewAlertSound('custom');
        activeStopTimer = window.setTimeout(() => onEnded?.(), 3000);
        return;
      } catch {
        // Fallback below
      }
    }
    playSynthesizedPreset('waterdrop');
    activeStopTimer = window.setTimeout(() => onEnded?.(), 260);
    return;
  }

  const played = playSynthesizedPreset(soundId);
  if (!played && typeof window !== 'undefined' && (window as any).HisnNative?.previewAlertSound) {
    try {
      (window as any).HisnNative.previewAlertSound(soundId);
    } catch {
      // Ignore
    }
  }
  const durationMs =
    soundId === 'rain-stream'
      ? 360
      : soundId === 'breeze'
      ? 350
      : soundId === 'double-dew' || soundId === 'clear-ping'
      ? 290
      : soundId === 'bamboo-knock' || soundId === 'soft-pulse'
      ? 250
      : 190;
  activeStopTimer = window.setTimeout(() => onEnded?.(), durationMs);
}

export async function playConfiguredAlertSound(): Promise<void> {
  const cfg = loadAlertSoundConfig();
  if (!cfg.enabled || cfg.soundId === 'silent') return;
  await playAlertSoundById(cfg.soundId);
}
