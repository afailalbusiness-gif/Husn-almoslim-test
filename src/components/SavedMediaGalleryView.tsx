import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  FolderCheck,
  Image as ImageIcon,
  Loader2,
  Maximize2,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import {
  clearAllSavedMedia,
  deleteSavedMedia,
  downloadMediaToDevice,
  shareMediaToOtherApps,
  type SavedMediaEntry,
} from '../utils/savedMediaStore';

type MediaFilter = 'all' | 'video' | 'image';

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function formatSavedDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat('ar', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

interface SavedMediaGalleryViewProps {
  items: SavedMediaEntry[];
  active: boolean;
  onRefresh: () => Promise<void>;
}

export const SavedMediaGalleryView: React.FC<SavedMediaGalleryViewProps> = ({
  items,
  active,
  onRefresh,
}) => {
  const [filter, setFilter] = useState<MediaFilter>('all');
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({});
  const [busyState, setBusyState] = useState<{ id: string; action: 'download' | 'share' | 'delete' } | null>(null);
  const [notice, setNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [lightboxEntryId, setLightboxEntryId] = useState<string | null>(null);

  useEffect(() => {
    if (!active) {
      setPreviewUrls({});
      setConfirmClearAll(false);
      setLightboxEntryId(null);
      return;
    }
    const urls: Record<string, string> = {};
    for (const entry of items) {
      urls[entry.id] = URL.createObjectURL(entry.blob);
    }
    setPreviewUrls(urls);
    return () => {
      Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [active, items]);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 3600);
    return () => window.clearTimeout(t);
  }, [notice]);

  const videoCount = useMemo(() => items.filter((i) => i.kind === 'video').length, [items]);
  const imageCount = useMemo(() => items.filter((i) => i.kind === 'image').length, [items]);

  const filteredItems = useMemo(() => {
    if (filter === 'all') return items;
    return items.filter((i) => i.kind === filter);
  }, [items, filter]);

  const lightboxEntry = useMemo(
    () => (lightboxEntryId ? items.find((i) => i.id === lightboxEntryId) || null : null),
    [items, lightboxEntryId]
  );

  const handleDownload = async (entry: SavedMediaEntry) => {
    setBusyState({ id: entry.id, action: 'download' });
    setNotice(null);
    try {
      const res = await downloadMediaToDevice({
        blob: entry.blob,
        mimeType: entry.mimeType,
        fileName: entry.fileName,
      });
      if (res.ok) {
        setNotice({
          kind: 'success',
          text:
            res.method === 'native-gallery'
              ? 'تم تنزيل الملف في معرض الهاتف بنجاح'
              : 'بدأ تنزيل الملف على جهازك',
        });
      } else {
        setNotice({
          kind: 'error',
          text: 'تعذر التنزيل إلى المعرض حالياً، جرّب زر المشاركة للحفظ عبر تطبيق آخر',
        });
      }
    } finally {
      setBusyState(null);
    }
  };

  const handleShare = async (entry: SavedMediaEntry) => {
    setBusyState({ id: entry.id, action: 'share' });
    setNotice(null);
    try {
      const outcome = await shareMediaToOtherApps({
        blob: entry.blob,
        mimeType: entry.mimeType,
        fileName: entry.fileName,
        title: entry.title,
      });
      if (outcome === 'unsupported') {
        setNotice({
          kind: 'error',
          text: 'المشاركة المباشرة غير مدعومة على هذا المتصفح، يمكنك استخدام زر التنزيل',
        });
      } else if (outcome === 'failed') {
        setNotice({
          kind: 'error',
          text: 'تعذر فتح قائمة المشاركة على هذا الجهاز',
        });
      }
    } finally {
      setBusyState(null);
    }
  };

  const handleDelete = async (entry: SavedMediaEntry) => {
    setBusyState({ id: entry.id, action: 'delete' });
    try {
      await deleteSavedMedia(entry.id);
      await onRefresh();
      if (lightboxEntryId === entry.id) {
        setLightboxEntryId(null);
      }
    } finally {
      setBusyState(null);
    }
  };

  const handleClearAll = async () => {
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      return;
    }
    setConfirmClearAll(false);
    await clearAllSavedMedia();
    await onRefresh();
    setNotice({ kind: 'success', text: 'تم مسح جميع المحفوظات من التطبيق' });
  };

  if (items.length === 0) {
    return (
      <div
        className="rounded-2xl border p-8 sm:p-10 text-center space-y-2.5 min-h-[240px] flex flex-col items-center justify-center"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <FolderCheck
          className="w-10 h-10 opacity-55"
          style={{ color: 'var(--accent-gold)' }}
        />
        <p className="text-sm font-bold">لا توجد محفوظات بعد</p>
        <p className="text-xs max-w-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          أي فيديو أو صورة تُنشئها من صفحة الذكر ستُحفظ هنا تلقائياً لتشغيلها وتنزيلها ومشاركتها في أي وقت بدون إنترنت.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Compact filter + clear all row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl border"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {(
            [
              { id: 'all', label: `الكل (${items.length})` },
              { id: 'video', label: `فيديو (${videoCount})` },
              { id: 'image', label: `صور (${imageCount})` },
            ] as const
          ).map((opt) => {
            const selected = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className="h-8 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                style={{
                  backgroundColor: selected ? 'rgba(var(--accent-rgb), 0.18)' : 'transparent',
                  color: selected ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleClearAll}
          onBlur={() => setConfirmClearAll(false)}
          className="h-8 px-2.5 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          style={{
            backgroundColor: confirmClearAll ? 'rgba(239, 68, 68, 0.16)' : 'transparent',
            borderColor: confirmClearAll ? 'rgba(239, 68, 68, 0.45)' : 'var(--border-subtle)',
            color: confirmClearAll ? '#f87171' : 'var(--text-muted)',
          }}
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>{confirmClearAll ? 'تأكيد حذف الكل؟' : 'حذف الكل'}</span>
        </button>
      </div>

      {/* Feedback strip */}
      {notice && (
        <div
          className="rounded-xl px-3.5 py-2 border text-xs font-medium flex items-center gap-2"
          style={{
            backgroundColor: notice.kind === 'success' ? 'var(--success-bg)' : 'var(--danger-bg)',
            borderColor: notice.kind === 'success' ? 'var(--success-border)' : 'var(--danger-border)',
            color: notice.kind === 'success' ? 'var(--success-text)' : 'var(--danger-text)',
          }}
        >
          {notice.kind === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Cards Grid */}
      {filteredItems.length === 0 ? (
        <div
          className="rounded-2xl border p-6 text-center text-xs"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-muted)',
          }}
        >
          لا توجد عناصر في هذا القسم.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filteredItems.map((entry) => {
            const url = previewUrls[entry.id];
            const isDownloading = busyState?.id === entry.id && busyState.action === 'download';
            const isSharing = busyState?.id === entry.id && busyState.action === 'share';
            const isDeleting = busyState?.id === entry.id && busyState.action === 'delete';
            const dateText = formatSavedDate(entry.createdAt);

            return (
              <div
                key={entry.id}
                className="rounded-2xl border overflow-hidden flex flex-col"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="relative bg-black aspect-[4/3] flex items-center justify-center overflow-hidden group">
                  {url && entry.kind === 'image' ? (
                    <>
                      <img
                        src={url}
                        alt={entry.title}
                        onClick={() => setLightboxEntryId(entry.id)}
                        className="w-full h-full object-contain cursor-zoom-in"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxEntryId(entry.id)}
                        className="absolute bottom-2 start-2 w-8 h-8 rounded-full bg-black/80 text-white border border-white/20 flex items-center justify-center cursor-pointer"
                        aria-label="تكبير الصورة"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : url && entry.kind === 'video' ? (
                    <video
                      src={url}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-contain"
                    />
                  ) : null}

                  <span
                    className="absolute top-2 end-2 px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 border border-white/15"
                    style={{
                      backgroundColor: 'rgba(8, 12, 20, 0.88)',
                      color: entry.kind === 'video' ? 'var(--accent)' : 'var(--accent-gold)',
                    }}
                  >
                    {entry.kind === 'video' ? (
                      <Film className="w-3 h-3" />
                    ) : (
                      <ImageIcon className="w-3 h-3" />
                    )}
                    <span>{entry.kind === 'video' ? 'فيديو' : 'صورة'}</span>
                  </span>
                </div>

                <div className="p-3 space-y-2.5 flex-1 flex flex-col">
                  <div className="min-w-0">
                    <p className="text-xs font-bold leading-snug whitespace-normal break-words" style={{ color: 'var(--text-primary)' }}>
                      {entry.title}
                    </p>
                    <p
                      className="text-[10.5px] leading-snug whitespace-normal break-words tabular-nums mt-0.5"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {entry.reciterName} · {entry.formatLabel} · {formatFileSize(entry.sizeBytes)}
                      {dateText ? ` · ${dateText}` : ''}
                    </p>
                  </div>

                  {/* Separate Download, Share, and Delete controls */}
                  <div className="flex items-center gap-1.5 mt-auto">
                    <button
                      type="button"
                      disabled={Boolean(busyState)}
                      onClick={() => void handleDownload(entry)}
                      className="flex-1 min-h-[38px] px-2 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 transition-transform active:scale-95 whitespace-nowrap"
                      style={{
                        backgroundColor: 'rgba(var(--accent-rgb), 0.14)',
                        borderColor: 'rgba(var(--accent-rgb), 0.36)',
                        color: 'var(--accent)',
                      }}
                    >
                      {isDownloading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <Download className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>تنزيل</span>
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(busyState)}
                      onClick={() => void handleShare(entry)}
                      className="flex-1 min-h-[38px] px-2 rounded-xl border text-[11px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 transition-transform active:scale-95 whitespace-nowrap"
                      style={{
                        backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                        borderColor: 'rgba(var(--accent-gold-rgb), 0.36)',
                        color: 'var(--accent-gold)',
                      }}
                    >
                      {isSharing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      ) : (
                        <Share2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>مشاركة</span>
                    </button>

                    <button
                      type="button"
                      disabled={Boolean(busyState)}
                      onClick={() => void handleDelete(entry)}
                      className="w-10 min-h-[38px] rounded-xl border flex items-center justify-center cursor-pointer disabled:opacity-45 text-red-400 hover:bg-red-500/10 shrink-0"
                      style={{ borderColor: 'var(--border-subtle)' }}
                      aria-label="حذف"
                      title="حذف"
                    >
                      {isDeleting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightweight Fullscreen Image Lightbox */}
      {lightboxEntry && previewUrls[lightboxEntry.id] && (
        <div
          className="fixed inset-0 z-[90] bg-black/95 flex items-center justify-center p-4"
          onClick={() => setLightboxEntryId(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxEntryId(null)}
            className="absolute top-4 end-4 w-10 h-10 rounded-full bg-white/10 border border-white/25 text-white flex items-center justify-center cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={previewUrls[lightboxEntry.id]}
            alt={lightboxEntry.title}
            className="max-w-full max-h-[88dvh] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
};
