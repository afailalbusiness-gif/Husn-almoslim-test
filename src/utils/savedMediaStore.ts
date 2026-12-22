export interface SavedMediaEntry {
  id: string;
  kind: 'image' | 'video';
  mimeType: string;
  fileName: string;
  title: string;
  reciterName: string;
  formatLabel: string;
  createdAt: number;
  sizeBytes: number;
  blob: Blob;
}

export const SAVED_MEDIA_CHANGED_EVENT = 'hisn-saved-media-changed';

const DB_NAME = 'hisn_saved_media_v1';
const STORE_NAME = 'media';
const DB_VERSION = 1;
const MAX_SAVED_ITEMS = 40;
// Multiple of 3 bytes (~256 KB) so each Base64 chunk has zero padding overhead inside a stream
const NATIVE_CHUNK_BYTES = 262143;

interface HisnNativeMediaBridge {
  saveMediaToGallery?: (base64: string, mime: string, name: string) => boolean;
  shareMedia?: (base64: string, mime: string, name: string, title: string) => boolean;
  beginMediaSave?: (mime: string, name: string) => string;
  appendMediaChunk?: (sessionId: string, base64Chunk: string) => boolean;
  cancelMediaSave?: (sessionId: string) => void;
  commitMediaSaveToGallery?: (sessionId: string) => boolean;
  commitMediaShare?: (sessionId: string, title: string) => boolean;
}

function getNativeMediaBridge(): HisnNativeMediaBridge | null {
  if (typeof window === 'undefined') return null;
  const bridge = (window as unknown as { HisnNative?: HisnNativeMediaBridge }).HisnNative;
  return bridge ?? null;
}

function isRunningInsideNativeApk(): boolean {
  if (typeof window === 'undefined') return false;
  if (getNativeMediaBridge()) return true;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  try {
    if (cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform()) {
      return true;
    }
  } catch {
    // Ignore
  }
  return false;
}

export function normalizeMediaMimeType(mimeType: string | undefined, fileName?: string): string {
  const raw = (mimeType || '').trim().toLowerCase();
  const base = raw.split(';')[0]?.trim() || '';
  if (base.includes('/')) {
    return base;
  }
  const lower = (fileName || '').trim().toLowerCase();
  if (lower.endsWith('.mp4')) return 'video/mp4';
  if (lower.endsWith('.webm')) return 'video/webm';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.webp')) return 'image/webp';
  return 'image/png';
}

function emitSavedMediaChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SAVED_MEDIA_CHANGED_EVENT));
  }
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open media store'));
  });
}

export async function countSavedMedia(): Promise<number> {
  try {
    const db = await openDb();
    return await new Promise<number>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).count();
      req.onsuccess = () => resolve(typeof req.result === 'number' ? req.result : 0);
      req.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  }
}

export async function listSavedMedia(): Promise<SavedMediaEntry[]> {
  try {
    const db = await openDb();
    return await new Promise<SavedMediaEntry[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as SavedMediaEntry[]) || [];
        rows.sort((a, b) => b.createdAt - a.createdAt);
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveMediaOffline(
  entry: Omit<SavedMediaEntry, 'id' | 'createdAt' | 'sizeBytes'>
): Promise<SavedMediaEntry | null> {
  try {
    const db = await openDb();
    const cleanMime = normalizeMediaMimeType(entry.mimeType, entry.fileName);
    const record: SavedMediaEntry = {
      ...entry,
      mimeType: cleanMime,
      id: `${entry.kind}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: Date.now(),
      sizeBytes: entry.blob.size,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });

    // Keep store bounded so older unused exports don't exhaust device storage
    const all = await listSavedMedia();
    if (all.length > MAX_SAVED_ITEMS) {
      const toRemove = all.slice(MAX_SAVED_ITEMS);
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        toRemove.forEach((item) => store.delete(item.id));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    }

    emitSavedMediaChanged();
    return record;
  } catch {
    return null;
  }
}

export async function deleteSavedMedia(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    emitSavedMediaChanged();
  } catch {
    // Ignore deletion errors
  }
}

export async function clearAllSavedMedia(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    emitSavedMediaChanged();
  } catch {
    // Ignore clear errors
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  const step = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += step) {
    const sub = bytes.subarray(i, Math.min(i + step, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error('Failed to encode media'));
    reader.readAsDataURL(blob);
  });
}

async function uploadBlobToNativeSession(
  bridge: HisnNativeMediaBridge,
  blob: Blob,
  mimeType: string,
  fileName: string
): Promise<string | null> {
  if (
    typeof bridge.beginMediaSave !== 'function' ||
    typeof bridge.appendMediaChunk !== 'function'
  ) {
    return null;
  }

  let sessionId = '';
  try {
    sessionId = bridge.beginMediaSave(mimeType, fileName);
  } catch {
    return null;
  }
  if (!sessionId) return null;

  try {
    for (let offset = 0; offset < blob.size; offset += NATIVE_CHUNK_BYTES) {
      const slice = blob.slice(offset, Math.min(offset + NATIVE_CHUNK_BYTES, blob.size));
      const buffer = await slice.arrayBuffer();
      const b64 = uint8ToBase64(new Uint8Array(buffer));
      const ok = Boolean(bridge.appendMediaChunk(sessionId, b64));
      if (!ok) {
        bridge.cancelMediaSave?.(sessionId);
        return null;
      }
    }
    return sessionId;
  } catch {
    try {
      bridge.cancelMediaSave?.(sessionId);
    } catch {
      // Ignore
    }
    return null;
  }
}

export function triggerBrowserBlobDownload(blob: Blob, fileName: string): boolean {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      try {
        a.remove();
      } catch {
        // Ignore
      }
      URL.revokeObjectURL(url);
    }, 10000);
    return true;
  } catch {
    return false;
  }
}

export type DeviceDownloadMethod = 'native-gallery' | 'browser' | 'failed';

export async function downloadMediaToDevice(params: {
  blob: Blob;
  mimeType: string;
  fileName: string;
}): Promise<{ ok: boolean; method: DeviceDownloadMethod }> {
  const cleanMime = normalizeMediaMimeType(params.mimeType, params.fileName);
  const { blob, fileName } = params;
  const bridge = getNativeMediaBridge();

  // 1. Native Android APK path: chunked streaming upload -> MediaStore (with Downloads fallback)
  if (bridge) {
    if (typeof bridge.commitMediaSaveToGallery === 'function') {
      const sessionId = await uploadBlobToNativeSession(bridge, blob, cleanMime, fileName);
      if (sessionId) {
        try {
          if (Boolean(bridge.commitMediaSaveToGallery(sessionId))) {
            return { ok: true, method: 'native-gallery' };
          }
        } catch {
          // Fall through to single-call bridge check below
        }
      }
    }

    if (typeof bridge.saveMediaToGallery === 'function') {
      try {
        // Single-shot fallback safe for images & short clips on older APK builds
        if (blob.size <= 12 * 1024 * 1024) {
          const base64 = await blobToBase64(blob);
          if (Boolean(bridge.saveMediaToGallery(base64, cleanMime, fileName))) {
            return { ok: true, method: 'native-gallery' };
          }
        }
      } catch {
        // Do not pretend <a download> worked inside WebView
      }
    }

    return { ok: false, method: 'failed' };
  }

  // If running inside Capacitor APK without our updated HisnNative bridge, report honestly
  if (isRunningInsideNativeApk()) {
    const ok = triggerBrowserBlobDownload(blob, fileName);
    return { ok, method: ok ? 'browser' : 'failed' };
  }

  // 2. Standard web browser download
  const ok = triggerBrowserBlobDownload(blob, fileName);
  return { ok, method: ok ? 'browser' : 'failed' };
}

export type MediaShareOutcome = 'shared' | 'cancelled' | 'unsupported' | 'failed';

export async function shareMediaToOtherApps(params: {
  blob: Blob;
  mimeType: string;
  fileName: string;
  title: string;
}): Promise<MediaShareOutcome> {
  const cleanMime = normalizeMediaMimeType(params.mimeType, params.fileName);
  const { blob, fileName, title } = params;
  const bridge = getNativeMediaBridge();

  // 1. Native Android APK Share chooser via private FileProvider cache (never downloads to phone)
  if (bridge) {
    if (typeof bridge.commitMediaShare === 'function') {
      const sessionId = await uploadBlobToNativeSession(bridge, blob, cleanMime, fileName);
      if (sessionId) {
        try {
          if (Boolean(bridge.commitMediaShare(sessionId, title))) {
            return 'shared';
          }
        } catch {
          // Fall through to legacy shareMedia
        }
      }
    }

    if (typeof bridge.shareMedia === 'function' && blob.size <= 12 * 1024 * 1024) {
      try {
        const base64 = await blobToBase64(blob);
        if (Boolean(bridge.shareMedia(base64, cleanMime, fileName, title))) {
          return 'shared';
        }
      } catch {
        // Fall through
      }
    }

    // Try Web Share API as secondary fallback if supported by WebView (no download fallback)
    try {
      const file = new File([blob], fileName, { type: cleanMime });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title });
        return 'shared';
      }
      return 'unsupported';
    } catch (err) {
      const msg = err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : '';
      if (msg.includes('abort') || msg.includes('cancel')) {
        return 'cancelled';
      }
      return 'failed';
    }
  }

  // 2. Web browsers: Web Share API ONLY — never download to phone when pressing Share
  try {
    const file = new File([blob], fileName, { type: cleanMime });
    if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title });
      return 'shared';
    }
    return 'unsupported';
  } catch (err) {
    const msg = err instanceof Error ? `${err.name} ${err.message}`.toLowerCase() : '';
    if (msg.includes('abort') || msg.includes('cancel')) {
      return 'cancelled';
    }
    return 'failed';
  }
}

export interface SaveToDeviceResult {
  savedToGallery: boolean;
  savedInApp: boolean;
  method: DeviceDownloadMethod;
  savedEntry: SavedMediaEntry | null;
}

/**
 * Saves an exported image/video BOTH inside the app (IndexedDB for offline playback)
 * AND to the device gallery/downloads (chunked native MediaStore on Android APK, browser download on web).
 */
export async function saveExportedMediaToDeviceAndApp(params: {
  blob: Blob;
  kind: 'image' | 'video';
  mimeType: string;
  fileName: string;
  title: string;
  reciterName: string;
  formatLabel: string;
}): Promise<SaveToDeviceResult> {
  const { blob, kind, fileName, title, reciterName, formatLabel } = params;
  const cleanMime = normalizeMediaMimeType(params.mimeType, fileName);

  // 1. Always keep an offline copy inside the app library
  const savedEntry = await saveMediaOffline({
    kind,
    mimeType: cleanMime,
    fileName,
    title,
    reciterName,
    formatLabel,
    blob,
  });

  // 2. Save to device gallery / browser downloads using honest chunked native bridge
  const dl = await downloadMediaToDevice({
    blob,
    mimeType: cleanMime,
    fileName,
  });

  return {
    savedToGallery: dl.ok,
    savedInApp: Boolean(savedEntry),
    method: dl.method,
    savedEntry,
  };
}
