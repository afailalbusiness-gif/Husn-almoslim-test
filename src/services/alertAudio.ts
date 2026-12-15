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
  | 'special'
  | 'special2'
  | 'special3'
  | 'special-silent'
  | 'special-custom'
  | 'last-third-1'
  | 'last-third-2'
  | 'last-third-3'
  | 'last-third-4'
  | 'last-third-silent'
  | 'last-third-custom'
  | 'friday-hour-1'
  | 'friday-hour-2'
  | 'friday-hour-3'
  | 'friday-hour-4'
  | 'friday-hour-silent'
  | 'friday-hour-custom'
  | 'witr-1'
  | 'witr-2'
  | 'witr-silent'
  | 'witr-custom'
  | 'duha-1'
  | 'duha-2'
  | 'duha-silent'
  | 'duha-custom'
  | 'rawatib-1'
  | 'rawatib-2'
  | 'rawatib-3'
  | 'rawatib-4'
  | 'rawatib-silent'
  | 'rawatib-custom'
  | 'custom';

export type LastThirdSoundId =
  | 'last-third-1'
  | 'last-third-2'
  | 'last-third-3'
  | 'last-third-4'
  | 'last-third-silent'
  | 'last-third-custom';

export interface LastThirdSoundConfig {
  soundId: LastThirdSoundId;
  customFileName: string | null;
}

export type FridayHourSoundId =
  | 'friday-hour-1'
  | 'friday-hour-2'
  | 'friday-hour-3'
  | 'friday-hour-4'
  | 'friday-hour-silent'
  | 'friday-hour-custom';

export interface FridayHourSoundConfig {
  soundId: FridayHourSoundId;
  customFileName: string | null;
}

export type WitrSoundId =
  | 'witr-1'
  | 'witr-2'
  | 'witr-silent'
  | 'witr-custom';

export interface WitrSoundConfig {
  soundId: WitrSoundId;
  customFileName: string | null;
}

export type DuhaSoundId =
  | 'duha-1'
  | 'duha-2'
  | 'duha-silent'
  | 'duha-custom';

export interface DuhaSoundConfig {
  soundId: DuhaSoundId;
  customFileName: string | null;
}

export type RawatibSoundId =
  | 'rawatib-1'
  | 'rawatib-2'
  | 'rawatib-3'
  | 'rawatib-4'
  | 'rawatib-silent'
  | 'rawatib-custom';

export interface RawatibSoundConfig {
  soundId: RawatibSoundId;
  customFileName: string | null;
}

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
const SPECIAL_CUSTOM_SOUND_KEY = 'special_custom_alert';
const LAST_THIRD_CUSTOM_SOUND_KEY = 'last_third_custom_alert';
const LAST_THIRD_CONFIG_KEY = 'hisn_last_third_sound_v1';
const FRIDAY_CUSTOM_SOUND_KEY = 'friday_hour_custom_alert';
const FRIDAY_CONFIG_KEY = 'hisn_friday_hour_sound_v1';
const WITR_CUSTOM_SOUND_KEY = 'witr_custom_alert';
const WITR_CONFIG_KEY = 'hisn_witr_sound_v1';
const DUHA_CUSTOM_SOUND_KEY = 'duha_custom_alert';
const DUHA_CONFIG_KEY = 'hisn_duha_sound_v1';
const RAWATIB_CUSTOM_SOUND_KEY = 'rawatib_custom_alert';
const RAWATIB_CONFIG_KEY = 'hisn_rawatib_sound_v1';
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

async function saveCustomAudioBlob(blob: Blob, key: string = CUSTOM_SOUND_KEY): Promise<void> {
  const db = await openAudioDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, 'readwrite');
    tx.objectStore(DB_STORE).put(blob, key);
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

async function loadCustomAudioBlob(key: string = CUSTOM_SOUND_KEY): Promise<Blob | null> {
  try {
    const db = await openAudioDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(key);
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

function dispatchSunnahSoundUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hisn-sunnah-sound-updated'));
  }
}

async function syncCategoryCustomAudioToNative(categoryKey: string, file: Blob): Promise<void> {
  if (
    typeof window !== 'undefined' &&
    typeof (window as any).HisnNative?.setCategoryCustomAudio === 'function'
  ) {
    try {
      const base64 = await fileToBase64Payload(file);
      (window as any).HisnNative.setCategoryCustomAudio(categoryKey, base64);
    } catch {
      // Ignore native bridge sync error
    }
  }
}

export async function syncAllCustomAudioToNative(): Promise<void> {
  if (typeof window === 'undefined') return;
  const bridge = (window as any).HisnNative;
  if (!bridge) return;

  const hasNativeFile = (keyOrSoundId: string): boolean => {
    if (typeof bridge.hasCustomAudio === 'function') {
      try {
        return Boolean(bridge.hasCustomAudio(keyOrSoundId));
      } catch {
        return false;
      }
    }
    return false;
  };

  try {
    const defaultCfg = loadAlertSoundConfig();
    if (defaultCfg.soundId === 'custom' || defaultCfg.customFileName) {
      if (!hasNativeFile('custom')) {
        const blob = await loadCustomAudioBlob(CUSTOM_SOUND_KEY);
        if (blob && typeof bridge.setAlertSoundConfig === 'function') {
          const base64 = await fileToBase64Payload(blob);
          bridge.setAlertSoundConfig(
            Boolean(defaultCfg.enabled),
            defaultCfg.soundId,
            base64,
            defaultCfg.customFileName || ''
          );
        }
      }
    }
  } catch {
    // Ignore default sync error
  }

  const categoryEntries: Array<{ soundId: string; idbKey: string }> = [
    { soundId: 'special-custom', idbKey: SPECIAL_CUSTOM_SOUND_KEY },
    { soundId: 'last-third-custom', idbKey: LAST_THIRD_CUSTOM_SOUND_KEY },
    { soundId: 'friday-hour-custom', idbKey: FRIDAY_CUSTOM_SOUND_KEY },
    { soundId: 'witr-custom', idbKey: WITR_CUSTOM_SOUND_KEY },
    { soundId: 'duha-custom', idbKey: DUHA_CUSTOM_SOUND_KEY },
    { soundId: 'rawatib-custom', idbKey: RAWATIB_CUSTOM_SOUND_KEY },
  ];

  for (const entry of categoryEntries) {
    try {
      if (!hasNativeFile(entry.soundId)) {
        const blob = await loadCustomAudioBlob(entry.idbKey);
        if (blob) {
          await syncCategoryCustomAudioToNative(entry.soundId, blob);
        }
      }
    } catch {
      // Ignore individual category sync error
    }
  }
}

export async function uploadSpecialCustomAudio(
  file: File
): Promise<{ ok: true; fileName: string } | { ok: false; reason: 'invalid' | 'too_large' | 'failed' }> {
  const isAudioMime = file.type.startsWith('audio/');
  const hasAudioExt = /\.(mp3|wav|ogg|m4a|aac|opus|flac|webm|3gp|amr)$/i.test(file.name);
  if (!isAudioMime && !hasAudioExt) {
    return { ok: false, reason: 'invalid' };
  }
  if (file.size <= 0 || file.size > MAX_CUSTOM_AUDIO_BYTES) {
    return { ok: false, reason: 'too_large' };
  }

  try {
    await saveCustomAudioBlob(file, SPECIAL_CUSTOM_SOUND_KEY);
    await syncCategoryCustomAudioToNative('special-custom', file);
    return { ok: true, fileName: file.name };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

const VALID_LAST_THIRD_SOUND_IDS: readonly LastThirdSoundId[] = [
  'last-third-1',
  'last-third-2',
  'last-third-3',
  'last-third-4',
  'last-third-silent',
  'last-third-custom',
];

export function loadLastThirdSoundConfig(): LastThirdSoundConfig {
  try {
    const raw = localStorage.getItem(LAST_THIRD_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LastThirdSoundConfig>;
      const soundId = VALID_LAST_THIRD_SOUND_IDS.includes(parsed.soundId as LastThirdSoundId)
        ? (parsed.soundId as LastThirdSoundId)
        : 'last-third-1';
      const customFileName =
        typeof parsed.customFileName === 'string' && parsed.customFileName.trim()
          ? parsed.customFileName.trim()
          : null;
      return {
        soundId: soundId === 'last-third-custom' && !customFileName ? 'last-third-1' : soundId,
        customFileName,
      };
    }
  } catch {
    // Fallback to default
  }
  return {
    soundId: 'last-third-1',
    customFileName: null,
  };
}

export function saveLastThirdSoundConfig(config: LastThirdSoundConfig): void {
  try {
    localStorage.setItem(LAST_THIRD_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage error
  }
  dispatchSunnahSoundUpdated();
}

export async function uploadLastThirdCustomAudio(
  file: File
): Promise<{ ok: true; fileName: string } | { ok: false; reason: 'invalid' | 'too_large' | 'failed' }> {
  const isAudioMime = file.type.startsWith('audio/');
  const hasAudioExt = /\.(mp3|wav|ogg|m4a|aac|opus|flac|webm|3gp|amr)$/i.test(file.name);
  if (!isAudioMime && !hasAudioExt) {
    return { ok: false, reason: 'invalid' };
  }
  if (file.size <= 0 || file.size > MAX_CUSTOM_AUDIO_BYTES) {
    return { ok: false, reason: 'too_large' };
  }

  try {
    await saveCustomAudioBlob(file, LAST_THIRD_CUSTOM_SOUND_KEY);
    await syncCategoryCustomAudioToNative('last-third-custom', file);
    return { ok: true, fileName: file.name };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

const VALID_FRIDAY_SOUND_IDS: readonly FridayHourSoundId[] = [
  'friday-hour-1',
  'friday-hour-2',
  'friday-hour-3',
  'friday-hour-4',
  'friday-hour-silent',
  'friday-hour-custom',
];

export function loadFridayHourSoundConfig(): FridayHourSoundConfig {
  try {
    const raw = localStorage.getItem(FRIDAY_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FridayHourSoundConfig>;
      const soundId = VALID_FRIDAY_SOUND_IDS.includes(parsed.soundId as FridayHourSoundId)
        ? (parsed.soundId as FridayHourSoundId)
        : 'friday-hour-1';
      const customFileName =
        typeof parsed.customFileName === 'string' && parsed.customFileName.trim()
          ? parsed.customFileName.trim()
          : null;
      return {
        soundId: soundId === 'friday-hour-custom' && !customFileName ? 'friday-hour-1' : soundId,
        customFileName,
      };
    }
  } catch {
    // Fallback to default
  }
  return {
    soundId: 'friday-hour-1',
    customFileName: null,
  };
}

export function saveFridayHourSoundConfig(config: FridayHourSoundConfig): void {
  try {
    localStorage.setItem(FRIDAY_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage error
  }
  dispatchSunnahSoundUpdated();
}

export async function uploadFridayCustomAudio(
  file: File
): Promise<{ ok: true; fileName: string } | { ok: false; reason: 'invalid' | 'too_large' | 'failed' }> {
  const isAudioMime = file.type.startsWith('audio/');
  const hasAudioExt = /\.(mp3|wav|ogg|m4a|aac|opus|flac|webm|3gp|amr)$/i.test(file.name);
  if (!isAudioMime && !hasAudioExt) {
    return { ok: false, reason: 'invalid' };
  }
  if (file.size <= 0 || file.size > MAX_CUSTOM_AUDIO_BYTES) {
    return { ok: false, reason: 'too_large' };
  }

  try {
    await saveCustomAudioBlob(file, FRIDAY_CUSTOM_SOUND_KEY);
    await syncCategoryCustomAudioToNative('friday-hour-custom', file);
    return { ok: true, fileName: file.name };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

const VALID_WITR_SOUND_IDS: readonly WitrSoundId[] = [
  'witr-1',
  'witr-2',
  'witr-silent',
  'witr-custom',
];

export function loadWitrSoundConfig(): WitrSoundConfig {
  try {
    const raw = localStorage.getItem(WITR_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<WitrSoundConfig>;
      const soundId = VALID_WITR_SOUND_IDS.includes(parsed.soundId as WitrSoundId)
        ? (parsed.soundId as WitrSoundId)
        : 'witr-1';
      const customFileName =
        typeof parsed.customFileName === 'string' && parsed.customFileName.trim()
          ? parsed.customFileName.trim()
          : null;
      return {
        soundId: soundId === 'witr-custom' && !customFileName ? 'witr-1' : soundId,
        customFileName,
      };
    }
  } catch {
    // Fallback to default
  }
  return {
    soundId: 'witr-1',
    customFileName: null,
  };
}

export function saveWitrSoundConfig(config: WitrSoundConfig): void {
  try {
    localStorage.setItem(WITR_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage error
  }
  dispatchSunnahSoundUpdated();
}

export async function uploadWitrCustomAudio(
  file: File
): Promise<{ ok: true; fileName: string } | { ok: false; reason: 'invalid' | 'too_large' | 'failed' }> {
  const isAudioMime = file.type.startsWith('audio/');
  const hasAudioExt = /\.(mp3|wav|ogg|m4a|aac|opus|flac|webm|3gp|amr)$/i.test(file.name);
  if (!isAudioMime && !hasAudioExt) {
    return { ok: false, reason: 'invalid' };
  }
  if (file.size <= 0 || file.size > MAX_CUSTOM_AUDIO_BYTES) {
    return { ok: false, reason: 'too_large' };
  }

  try {
    await saveCustomAudioBlob(file, WITR_CUSTOM_SOUND_KEY);
    await syncCategoryCustomAudioToNative('witr-custom', file);
    return { ok: true, fileName: file.name };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

const VALID_DUHA_SOUND_IDS: readonly DuhaSoundId[] = [
  'duha-1',
  'duha-2',
  'duha-silent',
  'duha-custom',
];

export function loadDuhaSoundConfig(): DuhaSoundConfig {
  try {
    const raw = localStorage.getItem(DUHA_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DuhaSoundConfig>;
      const soundId = VALID_DUHA_SOUND_IDS.includes(parsed.soundId as DuhaSoundId)
        ? (parsed.soundId as DuhaSoundId)
        : 'duha-1';
      const customFileName =
        typeof parsed.customFileName === 'string' && parsed.customFileName.trim()
          ? parsed.customFileName.trim()
          : null;
      return {
        soundId: soundId === 'duha-custom' && !customFileName ? 'duha-1' : soundId,
        customFileName,
      };
    }
  } catch {
    // Fallback to default
  }
  return {
    soundId: 'duha-1',
    customFileName: null,
  };
}

export function saveDuhaSoundConfig(config: DuhaSoundConfig): void {
  try {
    localStorage.setItem(DUHA_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage error
  }
  dispatchSunnahSoundUpdated();
}

export async function uploadDuhaCustomAudio(
  file: File
): Promise<{ ok: true; fileName: string } | { ok: false; reason: 'invalid' | 'too_large' | 'failed' }> {
  const isAudioMime = file.type.startsWith('audio/');
  const hasAudioExt = /\.(mp3|wav|ogg|m4a|aac|opus|flac|webm|3gp|amr)$/i.test(file.name);
  if (!isAudioMime && !hasAudioExt) {
    return { ok: false, reason: 'invalid' };
  }
  if (file.size <= 0 || file.size > MAX_CUSTOM_AUDIO_BYTES) {
    return { ok: false, reason: 'too_large' };
  }

  try {
    await saveCustomAudioBlob(file, DUHA_CUSTOM_SOUND_KEY);
    await syncCategoryCustomAudioToNative('duha-custom', file);
    return { ok: true, fileName: file.name };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

const VALID_RAWATIB_SOUND_IDS: readonly RawatibSoundId[] = [
  'rawatib-1',
  'rawatib-2',
  'rawatib-3',
  'rawatib-4',
  'rawatib-silent',
  'rawatib-custom',
];

export function loadRawatibSoundConfig(): RawatibSoundConfig {
  try {
    const raw = localStorage.getItem(RAWATIB_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RawatibSoundConfig>;
      const soundId = VALID_RAWATIB_SOUND_IDS.includes(parsed.soundId as RawatibSoundId)
        ? (parsed.soundId as RawatibSoundId)
        : 'rawatib-1';
      const customFileName =
        typeof parsed.customFileName === 'string' && parsed.customFileName.trim()
          ? parsed.customFileName.trim()
          : null;
      return {
        soundId: soundId === 'rawatib-custom' && !customFileName ? 'rawatib-1' : soundId,
        customFileName,
      };
    }
  } catch {
    // Fallback to default
  }
  return {
    soundId: 'rawatib-1',
    customFileName: null,
  };
}

export function saveRawatibSoundConfig(config: RawatibSoundConfig): void {
  try {
    localStorage.setItem(RAWATIB_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage error
  }
  dispatchSunnahSoundUpdated();
}

export async function uploadRawatibCustomAudio(
  file: File
): Promise<{ ok: true; fileName: string } | { ok: false; reason: 'invalid' | 'too_large' | 'failed' }> {
  const isAudioMime = file.type.startsWith('audio/');
  const hasAudioExt = /\.(mp3|wav|ogg|m4a|aac|opus|flac|webm|3gp|amr)$/i.test(file.name);
  if (!isAudioMime && !hasAudioExt) {
    return { ok: false, reason: 'invalid' };
  }
  if (file.size <= 0 || file.size > MAX_CUSTOM_AUDIO_BYTES) {
    return { ok: false, reason: 'too_large' };
  }

  try {
    await saveCustomAudioBlob(file, RAWATIB_CUSTOM_SOUND_KEY);
    await syncCategoryCustomAudioToNative('rawatib-custom', file);
    return { ok: true, fileName: file.name };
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
function playSynthesizedPreset(soundId: AlertSoundId): boolean {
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

  if (soundId === 'special-silent') {
    onEnded?.();
    return;
  }

  if (soundId === 'special' || soundId === 'special2' || soundId === 'special3') {
    try {
      const src =
        soundId === 'special3'
          ? '/sounds/special_reminder_3.wav'
          : soundId === 'special2'
          ? '/sounds/special_reminder_2.wav'
          : '/sounds/special_reminder.wav';
      const audio = new Audio(src);
      activeHtmlAudio = audio;
      audio.volume = 0.95;
      const cleanup = () => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
        }
        onEnded?.();
      };
      audio.onended = cleanup;
      audio.onerror = cleanup;
      await audio.play();
      activeStopTimer = window.setTimeout(() => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
          onEnded?.();
        }
      }, 10000);
      return;
    } catch {
      stopAlertSoundPlayback();
    }
  }

  if (soundId === 'special-custom') {
    const blob = await loadCustomAudioBlob(SPECIAL_CUSTOM_SOUND_KEY);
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
    await playAlertSoundById('special', onEnded);
    return;
  }

  if (soundId === 'last-third-silent') {
    onEnded?.();
    return;
  }

  if (
    soundId === 'last-third-1' ||
    soundId === 'last-third-2' ||
    soundId === 'last-third-3' ||
    soundId === 'last-third-4'
  ) {
    try {
      const src =
        soundId === 'last-third-4'
          ? '/sounds/last_third_4.wav'
          : soundId === 'last-third-3'
          ? '/sounds/last_third_3.wav'
          : soundId === 'last-third-2'
          ? '/sounds/last_third_2.wav'
          : '/sounds/last_third_1.wav';
      const audio = new Audio(src);
      activeHtmlAudio = audio;
      audio.volume = 0.95;
      const cleanup = () => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
        }
        onEnded?.();
      };
      audio.onended = cleanup;
      audio.onerror = cleanup;
      await audio.play();
      activeStopTimer = window.setTimeout(() => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
          onEnded?.();
        }
      }, 10000);
      return;
    } catch {
      stopAlertSoundPlayback();
    }
  }

  if (soundId === 'last-third-custom') {
    const blob = await loadCustomAudioBlob(LAST_THIRD_CUSTOM_SOUND_KEY);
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
    await playAlertSoundById('last-third-1', onEnded);
    return;
  }

  if (soundId === 'friday-hour-silent') {
    onEnded?.();
    return;
  }

  if (
    soundId === 'friday-hour-1' ||
    soundId === 'friday-hour-2' ||
    soundId === 'friday-hour-3' ||
    soundId === 'friday-hour-4'
  ) {
    try {
      const src =
        soundId === 'friday-hour-4'
          ? '/sounds/friday_hour_4.wav'
          : soundId === 'friday-hour-3'
          ? '/sounds/friday_hour_3.wav'
          : soundId === 'friday-hour-2'
          ? '/sounds/friday_hour_2.wav'
          : '/sounds/friday_hour_1.wav';
      const audio = new Audio(src);
      activeHtmlAudio = audio;
      audio.volume = 0.95;
      const cleanup = () => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
        }
        onEnded?.();
      };
      audio.onended = cleanup;
      audio.onerror = cleanup;
      await audio.play();
      activeStopTimer = window.setTimeout(() => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
          onEnded?.();
        }
      }, 10000);
      return;
    } catch {
      stopAlertSoundPlayback();
    }
  }

  if (soundId === 'friday-hour-custom') {
    const blob = await loadCustomAudioBlob(FRIDAY_CUSTOM_SOUND_KEY);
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
    await playAlertSoundById('friday-hour-1', onEnded);
    return;
  }

  if (soundId === 'witr-silent') {
    onEnded?.();
    return;
  }

  if (soundId === 'witr-1' || soundId === 'witr-2') {
    try {
      const src = soundId === 'witr-2' ? '/sounds/witr_2.wav' : '/sounds/witr_1.wav';
      const audio = new Audio(src);
      activeHtmlAudio = audio;
      audio.volume = 0.95;
      const cleanup = () => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
        }
        onEnded?.();
      };
      audio.onended = cleanup;
      audio.onerror = cleanup;
      await audio.play();
      activeStopTimer = window.setTimeout(() => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
          onEnded?.();
        }
      }, 10000);
      return;
    } catch {
      stopAlertSoundPlayback();
    }
  }

  if (soundId === 'witr-custom') {
    const blob = await loadCustomAudioBlob(WITR_CUSTOM_SOUND_KEY);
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
    await playAlertSoundById('witr-1', onEnded);
    return;
  }

  if (soundId === 'duha-silent') {
    onEnded?.();
    return;
  }

  if (soundId === 'duha-1' || soundId === 'duha-2') {
    try {
      const src = soundId === 'duha-2' ? '/sounds/duha_2.wav' : '/sounds/duha_1.wav';
      const audio = new Audio(src);
      activeHtmlAudio = audio;
      audio.volume = 0.95;
      const cleanup = () => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
        }
        onEnded?.();
      };
      audio.onended = cleanup;
      audio.onerror = cleanup;
      await audio.play();
      activeStopTimer = window.setTimeout(() => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
          onEnded?.();
        }
      }, 10000);
      return;
    } catch {
      stopAlertSoundPlayback();
    }
  }

  if (soundId === 'duha-custom') {
    const blob = await loadCustomAudioBlob(DUHA_CUSTOM_SOUND_KEY);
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
    await playAlertSoundById('duha-1', onEnded);
    return;
  }

  if (soundId === 'rawatib-silent') {
    onEnded?.();
    return;
  }

  if (
    soundId === 'rawatib-1' ||
    soundId === 'rawatib-2' ||
    soundId === 'rawatib-3' ||
    soundId === 'rawatib-4'
  ) {
    try {
      const src =
        soundId === 'rawatib-4'
          ? '/sounds/rawatib_4.wav'
          : soundId === 'rawatib-3'
          ? '/sounds/rawatib_3.wav'
          : soundId === 'rawatib-2'
          ? '/sounds/rawatib_2.wav'
          : '/sounds/rawatib_1.wav';
      const audio = new Audio(src);
      activeHtmlAudio = audio;
      audio.volume = 0.95;
      const cleanup = () => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
        }
        onEnded?.();
      };
      audio.onended = cleanup;
      audio.onerror = cleanup;
      await audio.play();
      activeStopTimer = window.setTimeout(() => {
        if (activeHtmlAudio === audio) {
          stopAlertSoundPlayback();
          onEnded?.();
        }
      }, 10000);
      return;
    } catch {
      stopAlertSoundPlayback();
    }
  }

  if (soundId === 'rawatib-custom') {
    const blob = await loadCustomAudioBlob(RAWATIB_CUSTOM_SOUND_KEY);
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
    await playAlertSoundById('rawatib-1', onEnded);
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
  let playedNatively = false;
  if (!played && typeof window !== 'undefined' && (window as any).HisnNative?.previewAlertSound) {
    try {
      (window as any).HisnNative.previewAlertSound(soundId);
      playedNatively = true;
    } catch {
      // Ignore
    }
  }
  const durationMs = playedNatively
    ? 4000
    : soundId === 'rain-stream'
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
