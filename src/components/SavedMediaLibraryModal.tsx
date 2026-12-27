import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { FolderCheck, X } from 'lucide-react';
import { isRtlLanguage, type LanguageCode } from '../types/hisn';
import {
  listSavedMedia,
  SAVED_MEDIA_CHANGED_EVENT,
  type SavedMediaEntry,
} from '../utils/savedMediaStore';
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';
import { SavedMediaGalleryView } from './SavedMediaGalleryView';

interface SavedMediaLibraryModalProps {
  isOpen: boolean;
  language: LanguageCode;
  onClose: () => void;
}

export const SavedMediaLibraryModal: React.FC<SavedMediaLibraryModalProps> = ({
  isOpen,
  language,
  onClose,
}) => {
  const isRtl = isRtlLanguage(language);
  const [items, setItems] = useState<SavedMediaEntry[]>([]);

  useBodyScrollLock(isOpen);
  useBackCloseHandler(isOpen, onClose);

  const refresh = useCallback(async () => {
    const list = await listSavedMedia();
    setItems(list);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void refresh();
    const onChanged = () => {
      void refresh();
    };
    window.addEventListener(SAVED_MEDIA_CHANGED_EVENT, onChanged);
    return () => {
      window.removeEventListener(SAVED_MEDIA_CHANGED_EVENT, onChanged);
    };
  }, [isOpen, refresh]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="saved-media-library-modal"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-[72] flex items-center justify-center p-3 sm:p-5 overflow-y-auto overscroll-contain"
          style={{
            backgroundColor: 'rgba(4, 7, 13, 0.92)',
          }}
          role="dialog"
          aria-modal="true"
          dir={isRtl ? 'rtl' : 'ltr'}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-2xl max-h-[88dvh] flex flex-col overflow-hidden rounded-3xl border shadow-2xl"
            style={{
              backgroundColor: 'var(--bg-surface-strong)',
              borderColor: 'var(--border-luminous)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-center justify-between gap-2 px-4 sm:px-6 pt-4 sm:pt-5 pb-3 shrink-0 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-9 h-9 rounded-2xl border flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'rgba(var(--accent-gold-rgb), 0.14)',
                    borderColor: 'rgba(var(--accent-gold-rgb), 0.36)',
                    color: 'var(--accent-gold)',
                  }}
                >
                  <FolderCheck className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold leading-snug whitespace-normal break-words">
                    المقاطع والصور المحفوظة
                  </h2>
                  <p className="text-[11px] leading-snug whitespace-normal break-words tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {items.length > 0
                      ? `${items.length} محفوظ · يعمل بدون إنترنت`
                      : 'جاهز للعمل بدون إنترنت'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl border flex items-center justify-center cursor-pointer shrink-0"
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

            <div className="overflow-y-auto overscroll-contain flex-1 px-4 sm:px-6 pt-4 pb-10 scroll-bottom-mist">
              <SavedMediaGalleryView items={items} active={isOpen} onRefresh={refresh} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
};
