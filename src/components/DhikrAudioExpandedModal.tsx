import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  ExternalLink,
  Headphones,
  ListMusic,
  Loader2,
  Moon,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { isRtlLanguage, type LanguageCode } from '../types/hisn';
import {
  getAudioUiLabels,
  getReciterDisplayName,
  getReciterOfflineHint,
} from '../data/audioLabels';
import {
  dhikrAudioPlayer,
  useDhikrAudio,
  type AudioRepeatMode,
  type SleepTimerOption,
} from '../services/dhikrAudioPlayer';
import type { DhikrReciterId, DhikrVoiceProfile } from '../utils/arabicTtsFormatter';
import { useBodyScrollLock } from '../utils/scrollLock';
import { useBackCloseHandler } from '../utils/backNavigation';

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const total = Math.floor(sec);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface DhikrAudioExpandedModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: LanguageCode;
  onJumpToTrack?: (chapterId: number, dhikrId: number) => void;
}

export const DhikrAudioExpandedModal: React.FC<DhikrAudioExpandedModalProps> = ({
  isOpen,
  onClose,
  language,
  onJumpToTrack,
}) => {
  useBodyScrollLock(isOpen);
  useBackCloseHandler(isOpen, onClose);

  const audio = useDhikrAudio();
  const labels = getAudioUiLabels(language);
  const isRtl = isRtlLanguage(language);

  const [activeTab, setActiveTab] = useState<'controls' | 'playlist'>('controls');
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubRatio, setScrubRatio] = useState(0);

  const scrubberRef = useRef<HTMLDivElement>(null);

  const activeTrack = audio.activeTrack;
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

  const effectiveCurrentTime = isScrubbing
    ? scrubRatio * displayDuration
    : displayCurrentTime;

  const progressPct =
    displayDuration > 0
      ? Math.min(100, Math.max(0, (effectiveCurrentTime / displayDuration) * 100))
      : 0;

  const isFirst = (activeTrack?.index ?? 0) <= 0;
  const isLast = activeTrack ? activeTrack.index >= activeTrack.total - 1 : true;
  const activeReciterId = activeTrack?.reciterId ?? audio.preferences.reciterId;
  const activeReciterName = getReciterDisplayName(labels, activeReciterId);

  const modeLabel = audio.allChaptersMode
    ? labels.playingAllChapters
    : audio.sequentialMode
    ? labels.playingSequence
    : labels.singlePlayback;

  const speedOptions = [0.85, 1, 1.15, 1.25, 1.5];

  const recitersList: Array<{ id: DhikrReciterId; name: string; desc: string; fullWidth?: boolean }> = [
    { id: 'duraihem', name: labels.duraihemName, desc: labels.duraihemDesc },
    { id: 'hulaiba', name: labels.hulaibaName, desc: labels.hulaibaDesc },
    { id: 'shuwaihi', name: labels.shuwaihiName, desc: labels.shuwaihiDesc },
    { id: 'abbad', name: labels.abbadName, desc: labels.abbadDesc },
    { id: 'ai', name: labels.aiName, desc: labels.aiDesc, fullWidth: true },
  ];
  const voiceProfileOptions: DhikrVoiceProfile[] = ['warm-calm', 'hushed-reverent', 'clear-measured'];

  const sleepOptions: Array<{ id: SleepTimerOption; label: string }> = [
    { id: null, label: labels.sleepTimerOff },
    { id: 5, label: labels.sleepTimer5m },
    { id: 10, label: labels.sleepTimer10m },
    { id: 15, label: labels.sleepTimer15m },
    { id: 30, label: labels.sleepTimer30m },
    { id: 'end-of-chapter', label: labels.sleepTimerEndOfChapter },
  ];

  const handleScrubberPointer = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!scrubberRef.current || displayDuration <= 0) return;
    const rect = scrubberRef.current.getBoundingClientRect();
    const clientX = e.clientX;
    const ratio = isRtl
      ? Math.max(0, Math.min(1, (rect.right - clientX) / rect.width))
      : Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));

    setScrubRatio(ratio);
    dhikrAudioPlayer.seek(ratio * displayDuration);
  };

  const handleJump = () => {
    if (activeTrack && onJumpToTrack) {
      onJumpToTrack(activeTrack.chapterId, activeTrack.dhikrId);
      onClose();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm overscroll-contain"
            aria-hidden="true"
          />

          {/* Bottom Sheet Drawer */}
          <motion.div
            initial={{ y: '100%', opacity: 0.8 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.6 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            dir={isRtl ? 'rtl' : 'ltr'}
            className="fixed inset-x-0 bottom-0 z-50 max-w-xl mx-auto max-h-[92dvh] flex flex-col rounded-t-3xl border-t border-x overflow-hidden shadow-2xl glass-strong"
            style={{
              backgroundColor: 'var(--bg-surface-strong)',
              borderColor: 'var(--border-luminous)',
              boxShadow: 'var(--shadow-deep)',
            }}
            role="dialog"
            aria-modal="true"
            aria-label={labels.audioSettings}
          >
            {/* Grab Handle */}
            <div className="pt-3 pb-1 flex justify-center shrink-0">
              <div
                className="w-12 h-1.5 rounded-full opacity-40 cursor-grab"
                style={{ backgroundColor: 'var(--text-muted)' }}
                aria-hidden="true"
              />
            </div>

            {/* Header: Mode badge, tabs, minimize and close */}
            <div
              className="px-3.5 py-2 flex items-center justify-between gap-2 border-b shrink-0"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                title={labels.collapsePlayer}
                aria-label={labels.collapsePlayer}
              >
                <ChevronDown className="w-5 h-5" />
              </button>

              {/* Segmented Tab Bar: Controls vs Playlist */}
              <div
                className="flex items-center gap-1 p-1 rounded-xl border min-w-0"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setActiveTab('controls')}
                  className="h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      activeTab === 'controls'
                        ? 'var(--accent)'
                        : 'transparent',
                    color:
                      activeTab === 'controls'
                        ? 'var(--accent-contrast)'
                        : 'var(--text-secondary)',
                  }}
                >
                  <Headphones className="w-3.5 h-3.5 shrink-0" />
                  <span>{labels.audioTabShort}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('playlist')}
                  className="h-8 px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  style={{
                    backgroundColor:
                      activeTab === 'playlist'
                        ? 'var(--accent)'
                        : 'transparent',
                    color:
                      activeTab === 'playlist'
                        ? 'var(--accent-contrast)'
                        : 'var(--text-secondary)',
                  }}
                >
                  <ListMusic className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {labels.playlistTabShort}
                    {audio.queue.length > 0 && ` (${audio.queue.length})`}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {activeTrack && onJumpToTrack && (
                  <button
                    type="button"
                    onClick={handleJump}
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                    style={{
                      backgroundColor: 'rgba(var(--accent-rgb), 0.12)',
                      color: 'var(--accent)',
                    }}
                    title={labels.jumpToActiveDhikr}
                    aria-label={labels.jumpToActiveDhikr}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    dhikrAudioPlayer.stop();
                    onClose();
                  }}
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-muted)' }}
                  title={labels.closePlayer}
                  aria-label={labels.closePlayer}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable Content Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 sm:px-6 py-3.5 space-y-4">
              {activeTab === 'controls' ? (
                <>
                  {/* Track Title, Mode, and Metadata */}
                  <div className="text-center space-y-1.5 pt-1">
                    <div
                      className="inline-flex items-center gap-2 text-xs font-semibold px-2.5 py-1 rounded-full border"
                      style={{
                        backgroundColor: 'rgba(var(--accent-rgb), 0.08)',
                        borderColor: 'rgba(var(--accent-rgb), 0.22)',
                        color: 'var(--accent)',
                      }}
                    >
                      <span>{modeLabel}</span>
                      {activeTrack?.total && activeTrack.total > 1 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            <bdi dir="ltr">
                              {activeTrack.index + 1} / {activeTrack.total}
                            </bdi>
                          </span>
                        </>
                      ) : null}
                    </div>

                    {activeTrack && onJumpToTrack ? (
                      <button
                        type="button"
                        onClick={handleJump}
                        className="group block w-full max-w-md mx-auto cursor-pointer rounded-xl px-2 py-1 transition-colors hover:bg-white/5 focus-visible:outline-none"
                        title={labels.jumpToActiveDhikr}
                        aria-label={labels.jumpToActiveDhikr}
                      >
                        <h2
                          className="text-base sm:text-lg font-bold leading-relaxed whitespace-normal break-words transition-opacity group-hover:opacity-85 underline decoration-transparent group-hover:decoration-current underline-offset-4"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {activeTrack.title || activeReciterName}
                        </h2>
                      </button>
                    ) : (
                      <h2
                        className="text-base sm:text-lg font-bold leading-relaxed whitespace-normal break-words max-w-md mx-auto"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {activeTrack?.title || activeReciterName}
                      </h2>
                    )}

                    <div
                      className="text-xs font-medium space-x-2 space-x-reverse"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span className="font-semibold" style={{ color: 'var(--accent-gold)' }}>
                        {activeReciterName}
                      </span>
                      {activeTrack?.fallbackFromReciterId === 'abbad' && (
                        <p
                          className="text-[11px] font-normal mt-1 leading-normal"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {labels.abbadFallbackNote}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Interactive Scrubber Timeline */}
                  <div className="space-y-2 pt-2">
                    <div
                      ref={scrubberRef}
                      role="slider"
                      tabIndex={0}
                      aria-label="Timeline"
                      aria-valuemin={0}
                      aria-valuemax={displayDuration}
                      aria-valuenow={effectiveCurrentTime}
                      onPointerDown={(e) => {
                        setIsScrubbing(true);
                        e.currentTarget.setPointerCapture(e.pointerId);
                        handleScrubberPointer(e);
                      }}
                      onPointerMove={(e) => {
                        if (!isScrubbing) return;
                        handleScrubberPointer(e);
                      }}
                      onPointerUp={() => {
                        setIsScrubbing(false);
                      }}
                      onPointerCancel={() => {
                        setIsScrubbing(false);
                      }}
                      className="relative h-6 flex items-center cursor-pointer select-none touch-none group"
                    >
                      {/* Track background */}
                      <div
                        className="h-2 w-full rounded-full overflow-hidden transition-all duration-150 group-hover:h-2.5"
                        style={{ backgroundColor: 'var(--track-bg)' }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${progressPct}%`,
                            background:
                              'linear-gradient(90deg, var(--accent), var(--accent-gold))',
                          }}
                        />
                      </div>

                      {/* Scrubber Knob */}
                      <div
                        className="absolute w-4 h-4 rounded-full border-2 border-white shadow-md pointer-events-none transition-transform group-hover:scale-125"
                        style={{
                          [isRtl ? 'right' : 'left']: `${progressPct}%`,
                          transform: 'translateX(50%)',
                          backgroundColor: 'var(--accent)',
                        }}
                      />
                    </div>

                    {/* Time display: Elapsed and Total */}
                    <div
                      className="flex items-center justify-between text-xs tabular-nums font-mono px-0.5"
                      style={{ color: 'var(--text-muted)' }}
                      dir="ltr"
                    >
                      <span>{formatSeconds(effectiveCurrentTime)}</span>
                      <span>{formatSeconds(displayDuration)}</span>
                    </div>
                  </div>

                  {/* Core Playback Controls (Prev, Rewind 10s, Play/Pause, Forward 10s, Next) */}
                  <div className="flex items-center justify-center gap-3 sm:gap-5 pt-1">
                    {/* Previous Track */}
                    <button
                      type="button"
                      disabled={isFirst || !audio.sequentialMode}
                      onClick={() => dhikrAudioPlayer.prev()}
                      className="min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center cursor-pointer disabled:opacity-30 transition-transform active:scale-95"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                      }}
                      title={labels.prevDhikr}
                      aria-label={labels.prevDhikr}
                    >
                      {isRtl ? <SkipForward className="w-5 h-5" /> : <SkipBack className="w-5 h-5" />}
                    </button>

                    {/* Rewind 10s */}
                    <button
                      type="button"
                      onClick={() => dhikrAudioPlayer.seekBy(-10)}
                      className="min-w-[44px] min-h-[44px] rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-transform active:scale-95"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                      }}
                      title={labels.seekBackward10}
                      aria-label={labels.seekBackward10}
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span className="text-[9px] font-bold font-mono -mt-0.5">10</span>
                    </button>

                    {/* Main Big Play/Pause Button */}
                    <button
                      type="button"
                      onClick={() => {
                        if (audio.status === 'playing' || audio.status === 'paused') {
                          dhikrAudioPlayer.togglePlayPause();
                        } else if (audio.status === 'loading') {
                          dhikrAudioPlayer.stop();
                        }
                      }}
                      className="w-16 h-16 rounded-3xl flex items-center justify-center cursor-pointer shadow-xl transition-transform active:scale-90"
                      style={{
                        background:
                          'linear-gradient(135deg, var(--accent), var(--accent-gold))',
                        color: 'var(--accent-contrast)',
                        boxShadow: '0 0 24px rgba(var(--accent-rgb), 0.35)',
                      }}
                      aria-label={audio.status === 'playing' ? labels.pause : labels.resume}
                    >
                      {audio.status === 'loading' ? (
                        <Loader2 className="w-7 h-7 animate-spin" />
                      ) : audio.status === 'playing' ? (
                        <Pause className="w-7 h-7" strokeWidth={2.6} />
                      ) : (
                        <Play className="w-7 h-7 ms-0.5" strokeWidth={2.6} />
                      )}
                    </button>

                    {/* Forward 10s */}
                    <button
                      type="button"
                      onClick={() => dhikrAudioPlayer.seekBy(10)}
                      className="min-w-[44px] min-h-[44px] rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-transform active:scale-95"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                      }}
                      title={labels.seekForward10}
                      aria-label={labels.seekForward10}
                    >
                      <RotateCw className="w-4 h-4" />
                      <span className="text-[9px] font-bold font-mono -mt-0.5">10</span>
                    </button>

                    {/* Next Track */}
                    <button
                      type="button"
                      disabled={isLast || !audio.sequentialMode}
                      onClick={() => dhikrAudioPlayer.next()}
                      className="min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center cursor-pointer disabled:opacity-30 transition-transform active:scale-95"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        color: 'var(--text-primary)',
                      }}
                      title={labels.nextDhikr}
                      aria-label={labels.nextDhikr}
                    >
                      {isRtl ? <SkipBack className="w-5 h-5" /> : <SkipForward className="w-5 h-5" />}
                    </button>
                  </div>

                  {/* Secondary Quick Controls: Repeat & Sleep Timer */}
                  <div
                    className="pt-3 border-t flex items-center justify-between gap-2"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    {/* Repeat Mode Toggle */}
                    <button
                      type="button"
                      onClick={() => dhikrAudioPlayer.toggleRepeatMode()}
                      className="h-10 px-3 rounded-xl border flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                      style={{
                        backgroundColor:
                          audio.repeatMode !== 'off'
                            ? 'rgba(var(--accent-rgb), 0.16)'
                            : 'var(--bg-surface)',
                        borderColor:
                          audio.repeatMode !== 'off'
                            ? 'var(--accent)'
                            : 'var(--border-subtle)',
                        color:
                          audio.repeatMode !== 'off'
                            ? 'var(--accent)'
                            : 'var(--text-secondary)',
                      }}
                    >
                      {audio.repeatMode === 'single' ? (
                        <>
                          <Repeat1 className="w-4 h-4 shrink-0" />
                          <span>{labels.repeatSingle}</span>
                        </>
                      ) : audio.repeatMode === 'chapter' ? (
                        <>
                          <Repeat className="w-4 h-4 shrink-0" />
                          <span>{labels.repeatChapter}</span>
                        </>
                      ) : (
                        <>
                          <Repeat className="w-4 h-4 shrink-0 opacity-60" />
                          <span>{labels.repeatOff}</span>
                        </>
                      )}
                    </button>

                    {/* Sleep Timer Trigger */}
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setShowSleepMenu((v) => !v)}
                        aria-expanded={showSleepMenu}
                        className="h-10 px-3 rounded-xl border flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                        style={{
                          backgroundColor:
                            audio.sleepTimerOption !== null
                              ? 'rgba(var(--accent-gold-rgb), 0.16)'
                              : 'var(--bg-surface)',
                          borderColor:
                            audio.sleepTimerOption !== null
                              ? 'var(--accent-gold)'
                              : 'var(--border-subtle)',
                          color:
                            audio.sleepTimerOption !== null
                              ? 'var(--accent-gold)'
                              : 'var(--text-secondary)',
                        }}
                      >
                        <Moon className="w-4 h-4 shrink-0" />
                        <span>
                          {audio.sleepTimerRemainingSec !== null
                            ? `${labels.sleepTimerRemaining} ${formatSeconds(
                                audio.sleepTimerRemainingSec
                              )}`
                            : audio.sleepTimerOption === 'end-of-chapter'
                            ? labels.sleepTimerEndOfChapter
                            : labels.sleepTimerTitle}
                        </span>
                      </button>

                      {/* Sleep Timer Menu Popup */}
                      {showSleepMenu && (
                        <div
                          className="absolute end-0 bottom-full mb-2 w-48 rounded-2xl p-1.5 shadow-2xl border glass-strong z-20 space-y-1"
                          style={{
                            backgroundColor: 'var(--bg-surface-strong)',
                            borderColor: 'var(--border-luminous)',
                          }}
                        >
                          <div className="px-2.5 py-1 text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                            {labels.sleepTimerTitle}
                          </div>
                          {sleepOptions.map((opt) => {
                            const isSelected = audio.sleepTimerOption === opt.id;
                            return (
                              <button
                                key={String(opt.id)}
                                type="button"
                                onClick={() => {
                                  dhikrAudioPlayer.setSleepTimer(opt.id);
                                  setShowSleepMenu(false);
                                }}
                                className="w-full min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center justify-between cursor-pointer transition-colors text-start"
                                style={{
                                  backgroundColor: isSelected
                                    ? 'rgba(var(--accent-gold-rgb), 0.16)'
                                    : 'transparent',
                                  color: isSelected
                                    ? 'var(--accent-gold)'
                                    : 'var(--text-primary)',
                                }}
                              >
                                <span>{opt.label}</span>
                                {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Playback Speed selector */}
                  <div
                    className="pt-3 border-t flex items-center justify-between gap-2 flex-wrap"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <span
                      className="text-xs font-semibold"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {labels.speedTitle}:
                    </span>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {speedOptions.map((spd) => {
                        const active =
                          Math.abs(audio.preferences.playbackRate - spd) < 0.02;
                        return (
                          <button
                            key={spd}
                            type="button"
                            onClick={() =>
                              dhikrAudioPlayer.updatePreferences({ playbackRate: spd })
                            }
                            className="min-h-[40px] min-w-[50px] px-2.5 rounded-xl border text-xs font-semibold tabular-nums cursor-pointer transition-colors"
                            dir="ltr"
                            style={{
                              backgroundColor: active
                                ? 'rgba(var(--accent-rgb), 0.16)'
                                : 'var(--bg-surface)',
                              borderColor: active
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                              color: active ? 'var(--accent)' : 'var(--text-secondary)',
                            }}
                          >
                            {spd}x
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Five Reciters Switcher (4 Human + AI Voice) */}
                  <div
                    className="pt-3 border-t space-y-2.5"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <div
                      className="text-xs font-semibold"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      {labels.chooseReciterTitle}
                    </div>

                    <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2">
                      {recitersList.map((r) => {
                        const isSelected = activeReciterId === r.id;
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => dhikrAudioPlayer.setReciter(r.id)}
                            className={`w-full min-h-[50px] rounded-xl border p-2.5 flex items-start gap-2 text-start cursor-pointer transition-colors ${
                              r.fullWidth ? 'min-[380px]:col-span-2' : ''
                            }`}
                            style={{
                              backgroundColor: isSelected
                                ? 'rgba(var(--accent-rgb), 0.14)'
                                : r.id === 'ai'
                                ? 'rgba(var(--accent-gold-rgb), 0.05)'
                                : 'var(--bg-surface)',
                              borderColor: isSelected
                                ? 'var(--accent)'
                                : r.id === 'ai'
                                ? 'rgba(var(--accent-gold-rgb), 0.35)'
                                : 'var(--border-subtle)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <span
                              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                              style={{
                                backgroundColor: isSelected
                                  ? 'rgba(var(--accent-rgb), 0.2)'
                                  : 'rgba(var(--accent-gold-rgb), 0.14)',
                                color: isSelected
                                  ? 'var(--accent)'
                                  : 'var(--accent-gold)',
                              }}
                            >
                              {r.id === 'ai' ? (
                                <Sparkles className="w-3.5 h-3.5" />
                              ) : (
                                <Headphones className="w-3.5 h-3.5" />
                              )}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className="text-xs font-bold leading-snug whitespace-normal break-words"
                                  style={{
                                    color: isSelected
                                      ? 'var(--accent)'
                                      : 'var(--text-primary)',
                                  }}
                                >
                                  {r.name}
                                </span>
                                {isSelected && (
                                  <Check className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                                )}
                              </div>
                              <p
                                className="text-[10px] leading-snug whitespace-normal break-words mt-0.5"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                {r.desc}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <p
                      className="text-[11px] leading-relaxed whitespace-normal break-words"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {getReciterOfflineHint(labels, activeReciterId)}
                    </p>

                    {activeReciterId === 'ai' && (
                      <div
                        className="pt-2.5 border-t space-y-2.5"
                        style={{ borderColor: 'var(--border-subtle)' }}
                      >
                        <div className="space-y-1.5">
                          <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                            {labels.readContentTitle}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {(
                              [
                                { key: 'includeCount', label: labels.includeCount, val: audio.preferences.includeCount },
                                { key: 'includeSource', label: labels.includeSource, val: audio.preferences.includeSource },
                                { key: 'includeMeaning', label: labels.includeMeaning, val: audio.preferences.includeMeaning },
                              ] as const
                            ).map((toggle) => (
                              <button
                                key={toggle.key}
                                type="button"
                                onClick={() =>
                                  dhikrAudioPlayer.updatePreferences({
                                    [toggle.key]: !toggle.val,
                                  })
                                }
                                aria-pressed={toggle.val}
                                className="min-h-[38px] px-3 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                                style={{
                                  backgroundColor: toggle.val
                                    ? 'rgba(var(--accent-rgb), 0.16)'
                                    : 'var(--bg-surface)',
                                  borderColor: toggle.val ? 'var(--accent)' : 'var(--border-subtle)',
                                  color: toggle.val ? 'var(--accent)' : 'var(--text-secondary)',
                                }}
                              >
                                {toggle.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                            {labels.voiceToneTitle}
                          </div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {voiceProfileOptions.map((vp) => {
                              const active = audio.preferences.voiceProfile === vp;
                              return (
                                <button
                                  key={vp}
                                  type="button"
                                  onClick={() =>
                                    dhikrAudioPlayer.updatePreferences({ voiceProfile: vp })
                                  }
                                  aria-pressed={active}
                                  className="min-h-[38px] px-3 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors"
                                  style={{
                                    backgroundColor: active
                                      ? 'rgba(var(--accent-gold-rgb), 0.16)'
                                      : 'var(--bg-surface)',
                                    borderColor: active ? 'var(--accent-gold)' : 'var(--border-subtle)',
                                    color: active ? 'var(--accent-gold)' : 'var(--text-secondary)',
                                  }}
                                >
                                  {labels.voiceProfiles[vp]}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                /* Chapter Dhikr Playlist Drawer */
                <div className="space-y-2">
                  <div
                    className="flex items-center justify-between text-xs font-semibold px-1"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    <span>{labels.chapterPlaylistTitle}</span>
                    <span className="tabular-nums" style={{ color: 'var(--text-muted)' }}>
                      {audio.queue.length} أذكار
                    </span>
                  </div>

                  {audio.queue.length === 0 ? (
                    <div
                      className="rounded-2xl p-6 text-center text-xs"
                      style={{ color: 'var(--text-muted)', backgroundColor: 'var(--bg-surface)' }}
                    >
                      لا توجد أذكار قيد التشغيل حالياً.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {audio.queue.map((qItem, idx) => {
                        const isCurrent = activeTrack?.index === idx;
                        const isCached = audio.cachedKeys.has(
                          `${qItem.reciterId}:${qItem.chapterId}:${qItem.item.id}`
                        );
                        const isPrefetching = audio.prefetchingKeys.has(
                          `${qItem.reciterId}:${qItem.chapterId}:${qItem.item.id}`
                        );

                        return (
                          <button
                            key={`${qItem.chapterId}:${qItem.item.id}:${idx}`}
                            type="button"
                            onClick={() => {
                              dhikrAudioPlayer.jumpToQueueIndex(idx);
                              if (onJumpToTrack) {
                                onJumpToTrack(qItem.chapterId, qItem.item.id);
                              }
                              onClose();
                            }}
                            className="w-full min-h-[52px] rounded-xl border p-2.5 flex items-center justify-between gap-2.5 text-start cursor-pointer transition-colors"
                            style={{
                              backgroundColor: isCurrent
                                ? 'rgba(var(--accent-rgb), 0.16)'
                                : 'var(--bg-surface)',
                              borderColor: isCurrent
                                ? 'var(--accent)'
                                : 'var(--border-subtle)',
                            }}
                          >
                            <span
                              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold font-mono tabular-nums"
                              style={{
                                backgroundColor: isCurrent
                                  ? 'var(--accent)'
                                  : 'var(--bg-canvas)',
                                color: isCurrent
                                  ? 'var(--accent-contrast)'
                                  : 'var(--text-secondary)',
                              }}
                            >
                              {idx + 1}
                            </span>

                            <div className="min-w-0 flex-1 space-y-1">
                              <p
                                className="text-xs font-medium leading-relaxed whitespace-normal break-words"
                                style={{
                                  color: isCurrent
                                    ? 'var(--accent)'
                                    : 'var(--text-primary)',
                                }}
                              >
                                {qItem.item.text}
                              </p>
                              <div
                                className="flex items-center gap-1.5 text-[10px] tabular-nums flex-wrap"
                                style={{ color: 'var(--text-muted)' }}
                              >
                                <span>التكرار: {qItem.item.count}</span>
                                {isCached ? (
                                  <span style={{ color: 'var(--accent)' }}>· {labels.offlineReady}</span>
                                ) : isPrefetching && !isCurrent ? (
                                  <span className="inline-flex items-center gap-1" style={{ color: 'var(--accent-gold)' }}>
                                    · <Loader2 className="w-2.5 h-2.5 animate-spin shrink-0" />
                                    {labels.preparingNextHint}
                                  </span>
                                ) : null}
                              </div>
                            </div>

                            <span
                              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                              style={{
                                color: isCurrent ? 'var(--accent)' : 'var(--text-muted)',
                              }}
                            >
                              {isCurrent && audio.status === 'playing' ? (
                                <Volume2 className="w-4 h-4 animate-pulse" />
                              ) : isCurrent && audio.status === 'loading' ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                              ) : (
                                <Play className="w-3.5 h-3.5" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};
