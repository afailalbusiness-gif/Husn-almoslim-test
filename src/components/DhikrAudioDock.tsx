import React, { useState } from 'react';
import {
  AlertCircle,
  ChevronUp,
  Loader2,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type LanguageCode, type UiStyleMode } from '../types/hisn';
import { getAudioUiLabels, getReciterDisplayName } from '../data/audioLabels';
import { dhikrAudioPlayer, useDhikrAudio } from '../services/dhikrAudioPlayer';
import { DhikrAudioExpandedModal } from './DhikrAudioExpandedModal';
import { MarqueeText } from './MarqueeText';

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface DhikrAudioDockProps {
  language: LanguageCode;
  onJumpToTrack?: (chapterId: number, dhikrId: number) => void;
  barsVisible?: boolean;
  uiStyle?: UiStyleMode;
}

export const DhikrAudioDock: React.FC<DhikrAudioDockProps> = ({
  language,
  onJumpToTrack,
  barsVisible = true,
  uiStyle = 'classic',
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const audio = useDhikrAudio();
  const labels = getAudioUiLabels(language);
  const isRtl = isRtlLanguage(language);

  const activeTrack = audio.activeTrack;
  const visible = Boolean(activeTrack || audio.errorMessage);

  const clipStart = activeTrack?.clipStartSec ?? 0;
  const rawClipEnd = activeTrack?.clipEndSec ?? 0;
  const clipEnd =
    rawClipEnd > clipStart
      ? audio.duration > 0
        ? Math.min(rawClipEnd, audio.duration)
        : rawClipEnd
      : audio.duration;
  const isSlicedClip =
    rawClipEnd > 0 &&
    audio.duration > 0 &&
    (clipStart > 0.1 || clipEnd < audio.duration - 0.18);
  const displayDuration = isSlicedClip ? Math.max(0.1, clipEnd - clipStart) : audio.duration;
  const displayCurrentTime = isSlicedClip
    ? Math.max(0, Math.min(displayDuration, audio.currentTime - clipStart))
    : audio.currentTime;

  const progressPct =
    displayDuration > 0
      ? Math.min(100, Math.max(0, (displayCurrentTime / displayDuration) * 100))
      : 0;

  const activeReciterName = getReciterDisplayName(
    labels,
    activeTrack?.reciterId ?? audio.preferences.reciterId
  );

  const isIos = uiStyle === 'ios-glass';
  const isHeritage = uiStyle === 'islamic-heritage';

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            key="dhikr-mini-audio-dock"
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            dir={isRtl ? 'rtl' : 'ltr'}
            className={`fixed z-40 transition-[bottom] duration-300 ease-out will-change-[bottom] ${
              isHeritage
                ? `inset-x-0 max-w-xl mx-auto ${
                    barsVisible
                      ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+52px)]'
                      : 'bottom-0'
                  }`
                : isIos
                ? `left-4 right-4 max-w-[360px] mx-auto sm:bottom-5 ${
                    barsVisible
                      ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+72px)]'
                      : 'bottom-[calc(env(safe-area-inset-bottom,0px)+10px)]'
                  }`
                : `left-3 right-3 max-w-md mx-auto sm:bottom-5 ${
                    barsVisible
                      ? 'bottom-[calc(env(safe-area-inset-bottom,0px)+72px)]'
                      : 'bottom-[calc(env(safe-area-inset-bottom,0px)+10px)]'
                  }`
            }`}
          >
            <div
              className={`relative overflow-hidden transition-all duration-200 ${
                isHeritage
                  ? 'border-t border-x-0 sm:border-x rounded-none sm:rounded-t-md'
                  : isIos
                  ? 'rounded-full backdrop-blur-3xl border'
                  : 'glass-strong rounded-2xl border shadow-2xl'
              }`}
              style={
                isHeritage
                  ? {
                      backgroundColor: 'var(--bg-canvas-2)',
                      borderColor: audio.errorMessage
                        ? 'var(--danger-border)'
                        : 'rgba(var(--accent-gold-rgb), 0.45)',
                      boxShadow: 'inset 0 2px 0 -1px rgba(var(--accent-gold-rgb), 0.18)',
                    }
                  : isIos
                  ? {
                      background:
                        'linear-gradient(180deg, color-mix(in srgb, var(--bg-surface-strong) 86%, rgba(255,255,255,0.18)) 0%, color-mix(in srgb, var(--bg-surface-strong) 76%, transparent) 100%)',
                      borderColor: audio.errorMessage
                        ? 'var(--danger-border)'
                        : 'rgba(255, 255, 255, 0.32)',
                      boxShadow:
                        '0 14px 36px -10px rgba(0, 0, 0, 0.5), inset 0 1.5px 0.5px rgba(255, 255, 255, 0.45)',
                    }
                  : {
                      backgroundColor: 'var(--bg-surface-strong)',
                      borderColor: audio.errorMessage
                        ? 'var(--danger-border)'
                        : 'var(--border-luminous)',
                      boxShadow:
                        '0 12px 32px -8px rgba(0, 0, 0, 0.6), 0 0 16px rgba(var(--accent-rgb), 0.18)',
                    }
              }
            >
              {audio.errorMessage ? (
                <div className="flex items-center justify-between gap-2 px-3 py-2">
                  <div
                    className="flex items-center gap-2 min-w-0 flex-1 text-xs leading-snug"
                    style={{ color: 'var(--danger-text)' }}
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span className="line-clamp-2">{audio.errorMessage}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => dhikrAudioPlayer.clearError()}
                    className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer shrink-0 hover:bg-white/5 transition-colors"
                    style={{ color: 'var(--text-secondary)' }}
                    aria-label={labels.closePlayer}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <>
                  <div className={`flex items-center gap-2 min-h-[50px] ${isIos ? 'px-2.5 py-1.5' : 'px-2.5 py-2'}`}>
                    {/* Play/Pause Button tailored per UI identity */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (audio.status === 'playing' || audio.status === 'paused') {
                          dhikrAudioPlayer.togglePlayPause();
                        } else if (audio.status === 'loading') {
                          dhikrAudioPlayer.stop();
                        }
                      }}
                      className={`w-9 h-9 flex items-center justify-center cursor-pointer transition-transform active:scale-95 shrink-0 ${
                        isHeritage ? 'rounded-md border' : 'rounded-full'
                      }`}
                      style={
                        isHeritage
                          ? {
                              backgroundColor: 'rgba(var(--accent-gold-rgb), 0.18)',
                              borderColor: 'var(--accent-gold)',
                              color: 'var(--accent-gold)',
                            }
                          : isIos
                          ? {
                              background:
                                'linear-gradient(180deg, color-mix(in srgb, var(--accent) 92%, #fff 28%) 0%, var(--accent) 60%, color-mix(in srgb, var(--accent) 78%, #000 28%) 100%)',
                              color: '#FFFFFF',
                              boxShadow:
                                '0 6px 14px -4px rgba(var(--accent-rgb), 0.65), inset 0 1px 1px rgba(255,255,255,0.58)',
                            }
                          : {
                              backgroundColor: 'var(--accent)',
                              color: 'var(--accent-contrast)',
                            }
                      }
                      aria-label={audio.status === 'playing' ? labels.pause : labels.resume}
                    >
                      {audio.status === 'loading' ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : audio.status === 'playing' ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ms-0.5" />
                      )}
                    </button>

                    {/* Expand Trigger + Marquee Info */}
                    <button
                      type="button"
                      onClick={() => setIsExpanded(true)}
                      className="flex-1 min-w-0 flex items-center justify-between gap-2 px-1 py-0.5 rounded-xl text-start cursor-pointer hover:bg-white/5 transition-colors focus-visible:outline-none"
                      title={labels.expandPlayer}
                      aria-label={labels.expandPlayer}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5 overflow-hidden">
                        <div className="w-full min-w-0 overflow-hidden" style={{ color: 'var(--text-primary)' }}>
                          <MarqueeText
                            text={activeTrack?.title || activeReciterName}
                            className={`text-xs font-bold leading-tight ${isHeritage ? 'font-amiri text-sm' : ''}`}
                            isRtl={isRtl}
                          />
                        </div>

                        <div
                          className="flex items-center gap-1.5 text-[10.5px] min-w-0"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {activeTrack?.title && (
                            <span
                              className="font-medium truncate min-w-0 flex-1"
                              style={{ color: 'var(--accent-gold)' }}
                            >
                              {activeReciterName}
                            </span>
                          )}
                          {activeTrack?.total && activeTrack.total > 1 ? (
                            <span className="shrink-0 tabular-nums font-mono opacity-80">
                              <bdi dir="ltr">
                                {activeTrack.index + 1}/{activeTrack.total}
                              </bdi>
                            </span>
                          ) : null}
                          <span aria-hidden="true" className="opacity-50 shrink-0">·</span>
                          <span
                            className="shrink-0 tabular-nums font-mono whitespace-nowrap"
                            dir="ltr"
                            style={{ color: 'var(--text-secondary)' }}
                          >
                            {audio.status === 'loading'
                              ? labels.loading
                              : `${formatSeconds(displayCurrentTime)} / ${formatSeconds(
                                  displayDuration
                                )}`}
                          </span>
                        </div>
                      </div>

                      <div
                        className={`w-7 h-7 flex items-center justify-center shrink-0 ${
                          isHeritage ? 'rounded-md border' : 'rounded-full'
                        }`}
                        style={
                          isHeritage
                            ? {
                                backgroundColor: 'transparent',
                                borderColor: 'rgba(var(--accent-gold-rgb), 0.36)',
                                color: 'var(--accent-gold)',
                              }
                            : {
                                backgroundColor: isIos ? 'rgba(255,255,255,0.14)' : 'rgba(var(--accent-rgb), 0.12)',
                                color: isIos ? 'var(--text-primary)' : 'var(--accent)',
                              }
                        }
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </div>
                    </button>

                    {/* Close / Stop Button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        dhikrAudioPlayer.stop();
                      }}
                      className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer transition-colors shrink-0 hover:bg-white/5"
                      style={{ color: 'var(--text-muted)' }}
                      title={labels.closePlayer}
                      aria-label={labels.closePlayer}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Integrated Bottom Progress Bar */}
                  <div
                    className={`h-[2.5px] overflow-hidden ${isIos ? 'mx-5 mb-[1px] rounded-full' : 'w-full'}`}
                    style={{ backgroundColor: 'var(--track-bg)' }}
                    aria-hidden="true"
                  >
                    <div
                      className="h-full transition-[width] duration-200"
                      style={{
                        width: `${audio.status === 'loading' ? 25 : progressPct}%`,
                        background: isHeritage
                          ? 'var(--accent-gold)'
                          : 'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                        opacity: audio.status === 'loading' ? 0.6 : 1,
                      }}
                    />
                  </div>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <DhikrAudioExpandedModal
        isOpen={isExpanded && visible && !audio.errorMessage}
        onClose={() => setIsExpanded(false)}
        language={language}
        onJumpToTrack={onJumpToTrack}
      />
    </>
  );
};
