export type CustomBackgroundKind = 'image' | 'video';

export interface CustomBackgroundMeta {
  kind: CustomBackgroundKind;
  name: string;
  mimeType: string;
  size: number;
  updatedAt: number;
}

export interface CustomBackgroundRecord extends CustomBackgroundMeta {
  blob: Blob;
}

export interface CustomBackgroundStyle {
  dim: number; // 0.0 to 0.85
  blur: number; // 0 to 24 px
}

const DB_NAME = 'hisn_custom_backgrounds_db';
const DB_VERSION = 1;
const STORE_NAME = 'backgrounds';
const ACTIVE_KEY = 'active_custom_bg';
const STYLE_KEY = 'hisn_custom_bg_style_v1';

const DEFAULT_STYLE: CustomBackgroundStyle = {
  dim: 0.42,
  blur: 0,
};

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
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open DB'));
  });
}

export async function saveCustomBackgroundFile(file: File): Promise<CustomBackgroundRecord> {
  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');
  if (!isVideo && !isImage) {
    throw new Error('يرجى اختيار ملف صورة أو فيديو صالح.');
  }
  const maxBytes = isVideo ? 60 * 1024 * 1024 : 20 * 1024 * 1024;
  if (file.size > maxBytes) {
    throw new Error(
      isVideo
        ? 'حجم الفيديو كبير جداً (الحد الأقصى 60 ميجابايت).'
        : 'حجم الصورة كبير جداً (الحد الأقصى 20 ميجابايت).'
    );
  }

  const record: CustomBackgroundRecord = {
    kind: isVideo ? 'video' : 'image',
    name: file.name || (isVideo ? 'background.mp4' : 'background.jpg'),
    mimeType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
    size: file.size,
    updatedAt: Date.now(),
    blob: file,
  };

  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record, ACTIVE_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Failed to save background'));
  });
  db.close();
  notifyCustomBgChange();
  return record;
}

export async function loadCustomBackground(): Promise<CustomBackgroundRecord | null> {
  try {
    const db = await openDb();
    const record = await new Promise<CustomBackgroundRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(ACTIVE_KEY);
      req.onsuccess = () => resolve((req.result as CustomBackgroundRecord) || null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (record && record.blob instanceof Blob && record.blob.size > 0) {
      return record;
    }
    return null;
  } catch {
    return null;
  }
}

export async function clearCustomBackground(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(ACTIVE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    notifyCustomBgChange();
  } catch {
    // Ignore cleanup errors
  }
}

export function loadCustomBackgroundStyle(): CustomBackgroundStyle {
  try {
    const raw = localStorage.getItem(STYLE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CustomBackgroundStyle>;
      return {
        dim:
          typeof parsed.dim === 'number' && Number.isFinite(parsed.dim)
            ? Math.max(0, Math.min(0.85, parsed.dim))
            : DEFAULT_STYLE.dim,
        blur:
          typeof parsed.blur === 'number' && Number.isFinite(parsed.blur)
            ? Math.max(0, Math.min(24, parsed.blur))
            : DEFAULT_STYLE.blur,
      };
    }
  } catch {
    // Ignore
  }
  return { ...DEFAULT_STYLE };
}

export function saveCustomBackgroundStyle(style: CustomBackgroundStyle): void {
  try {
    localStorage.setItem(STYLE_KEY, JSON.stringify(style));
    notifyCustomBgChange();
  } catch {
    // Ignore
  }
}

const listeners = new Set<() => void>();

export function subscribeCustomBackgroundChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function notifyCustomBgChange(): void {
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Ignore
    }
  }
}
