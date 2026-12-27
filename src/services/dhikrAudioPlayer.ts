import { useEffect, useState } from 'react';
import type { Chapter, DhikrItem, LanguageCode } from '../types/hisn';
import {
  buildDhikrAudioCacheKey,
  buildDhikrSpeechText,
  DEFAULT_AUDIO_PREFERENCES,
  getDuraihemAudioUrl,
  getReciterCacheKey,
  getReciterProxyUrl,
  isValidDuraihemBookNumber,
  normalizeArabicTextForSpeech,
  resolveApiUrl,
  type DhikrAudioPreferences,
  type DhikrReciterId,
} from '../utils/arabicTtsFormatter';
import {
  clearAudioCache,
  deleteAudioClipFromCache,
  getAllCachedAudioKeys,
  getAudioCacheStats,
  getCachedAudioClip,
  saveAudioClipToCache,
} from './dhikrAudioCache';
import { getDhikrMeaning } from '../data/dhikrMeanings';
import { getTranslatedChapterTitle } from '../data/chapterTranslations';
import { getAudioUiLabels, getReciterDisplayName } from '../data/audioLabels';
import {
  buildDhikrWordSegments,
  getDhikrClipBounds,
  hasCalibratedDhikrTrack,
  resolveEffectiveReciterId,
} from '../utils/arabicWordSync';
import {
  analyzeAudioWordBoundaries,
  type AnalyzedWordTiming,
} from '../utils/audioWordAnalyzer';

const PREFS_STORAGE_KEY = 'hisn_audio_prefs_v1';

export type AudioPlaybackStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';
export type AudioRepeatMode = 'off' | 'single' | 'chapter';
export type SleepTimerOption = null | 5 | 10 | 15 | 30 | 'end-of-chapter';

export interface ActiveAudioTrack {
  chapterId: number;
  dhikrId: number;
  index: number;
  total: number;
  title?: string;
  reciterId?: DhikrReciterId;
  fallbackFromReciterId?: DhikrReciterId;
  clipStartSec?: number;
  clipEndSec?: number;
  mainTextRatio?: number;
}

export interface ChapterDownloadState {
  scope: 'chapter' | 'all';
  chapterId?: number;
  done: number;
  total: number;
  failed: number;
  currentLabel?: string;
  waitingRateLimit?: boolean;
  active: boolean;
}

export interface DhikrQueueItem {
  chapterId: number;
  item: DhikrItem;
  language: LanguageCode;
  label?: string;
  reciterId: DhikrReciterId;
  fallbackFromReciterId?: DhikrReciterId;
}

export interface DhikrAudioSnapshot {
  status: AudioPlaybackStatus;
  activeTrack: ActiveAudioTrack | null;
  sequentialMode: boolean;
  allChaptersMode: boolean;
  errorMessage: string | null;
  currentTime: number;
  duration: number;
  preferences: DhikrAudioPreferences;
  cachedKeys: Set<string>;
  prefetchingKeys: Set<string>;
  downloadState: ChapterDownloadState | null;
  downloadSummary: { failed: number; scope: 'chapter' | 'all' } | null;
  cacheStats: { count: number; totalBytes: number };
  repeatMode: AudioRepeatMode;
  sleepTimerOption: SleepTimerOption;
  sleepTimerRemainingSec: number | null;
  queue: DhikrQueueItem[];
  timingsVersion: number;
}

function loadPreferences(): DhikrAudioPreferences {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_AUDIO_PREFERENCES;
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_AUDIO_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<DhikrAudioPreferences>;
    const validProfiles = ['warm-calm', 'hushed-reverent', 'clear-measured'];
    const voiceProfile =
      parsed.voiceProfile && validProfiles.includes(parsed.voiceProfile)
        ? parsed.voiceProfile
        : DEFAULT_AUDIO_PREFERENCES.voiceProfile;
    const playbackRate =
      typeof parsed.playbackRate === 'number' &&
      parsed.playbackRate >= 0.75 &&
      parsed.playbackRate <= 1.5
        ? parsed.playbackRate
        : 1.0;

    const reciterId: DhikrReciterId =
      parsed.reciterId === 'ai' ||
      parsed.reciterId === 'hulaiba' ||
      parsed.reciterId === 'shuwaihi' ||
      parsed.reciterId === 'abbad' ||
      parsed.reciterId === 'duraihem'
        ? parsed.reciterId
        : DEFAULT_AUDIO_PREFERENCES.reciterId;

    return {
      includeCount:
        typeof parsed.includeCount === 'boolean'
          ? parsed.includeCount
          : DEFAULT_AUDIO_PREFERENCES.includeCount,
      includeSource:
        typeof parsed.includeSource === 'boolean'
          ? parsed.includeSource
          : DEFAULT_AUDIO_PREFERENCES.includeSource,
      includeMeaning:
        typeof parsed.includeMeaning === 'boolean'
          ? parsed.includeMeaning
          : DEFAULT_AUDIO_PREFERENCES.includeMeaning,
      voiceProfile,
      playbackRate,
      reciterId,
    };
  } catch {
    return DEFAULT_AUDIO_PREFERENCES;
  }
}

function savePreferences(prefs: DhikrAudioPreferences): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    }
  } catch {
    // Ignore
  }
}

class DhikrAudioController {
  private audioEl: HTMLAudioElement | null = null;
  private activeObjectUrl: string | null = null;
  private fetchAbort: AbortController | null = null;
  private downloadAbort: AbortController | null = null;
  private queue: Array<{
    chapterId: number;
    item: DhikrItem;
    language: LanguageCode;
    label?: string;
    reciterId: DhikrReciterId;
    fallbackFromReciterId?: DhikrReciterId;
  }> = [];
  private listeners = new Set<() => void>();
  private sleepTimerInterval: number | null = null;
  private sleepTimerTargetEpoch: number | null = null;
  private state: DhikrAudioSnapshot = {
    status: 'idle',
    activeTrack: null,
    sequentialMode: false,
    allChaptersMode: false,
    errorMessage: null,
    currentTime: 0,
    duration: 0,
    preferences: loadPreferences(),
    cachedKeys: new Set<string>(),
    prefetchingKeys: new Set<string>(),
    downloadState: null,
    downloadSummary: null,
    cacheStats: { count: 0, totalBytes: 0 },
    repeatMode: 'off',
    sleepTimerOption: null,
    sleepTimerRemainingSec: null,
    queue: [],
    timingsVersion: 0,
  };
  private playRequestSeq = 0;
  private loadedCacheKey: string | null = null;
  private activeClipStart = 0;
  private activeClipEnd = 0;
  private boundaryHandledSeq = -1;
  private boundaryTimer: number | null = null;
  private inFlightFetches = new Map<string, Promise<Blob>>();
  private lookAheadQueue: DhikrQueueItem[] = [];
  private prefetchGeneration = 0;
  private prefetchAbort: AbortController | null = null;
  private prefetchTimer: number | null = null;
  private prefetchRateLimitUntil = 0;
  private aiDailyQuotaUntil = 0;
  private aiDailyQuotaMessage: string | null = null;
  private readonly LOOK_AHEAD_WINDOW = 2;
  private audioCtx: AudioContext | null = null;
  private decodedBufferCache = new Map<string, AudioBuffer>();
  private inFlightDecodes = new Map<string, Promise<AudioBuffer | null>>();
  private analyzedTimingsCache = new Map<string, AnalyzedWordTiming[]>();
  private wordVoiceSeq = 0;
  private wordVoiceSource: AudioBufferSourceNode | null = null;
  private wordVoiceGain: GainNode | null = null;
  private wordVoiceTimer: number | null = null;
  private wordVoiceRafId: number | null = null;
  private scrubAudioEl: HTMLAudioElement | null = null;
  private scrubObjectUrl: string | null = null;
  private scrubCacheKey: string | null = null;
  private scrubClipStart = 0;
  private scrubClipEnd = 0;
  private scrubMainTextRatio = 1;
  private scrubSeq = 0;
  private scrubAbort: AbortController | null = null;
  private scrubWatcherTimer: number | null = null;
  private scrubSession: {
    usingMainEl: boolean;
    originTime: number;
    activeWordStartSec?: number;
    activeWordEndSec?: number;
    wordStartRatio: number;
    wordEndRatio: number;
    onProgress?: (absTime: number, duration: number, clipStart: number, clipEnd: number) => void;
    buffer?: AudioBuffer;
    duration: number;
    clipStart: number;
    clipEnd: number;
    mainTextRatio: number;
    waSource?: AudioBufferSourceNode;
    waGain?: GainNode;
    waStartCtxTime: number;
    waOffsetSec: number;
    waRate: number;
    waPlaying: boolean;
    waTargetEndSec: number;
    waHoldingEnd: boolean;
    waRafId?: number;
  } | null = null;

  private mediaSessionLastTrackKey: string | null = null;
  private mediaSessionLastPosPushAt = 0;
  private mediaSessionHandlersBound = false;

  constructor() {
    if (typeof window !== 'undefined') {
      void this.refreshCacheStats();
      this.setupMediaSessionHandlers();
    }
  }

  private async detectAudioMimeFromBytes(blob: Blob): Promise<string | null> {
    if (!blob || blob.size < 256) return null;
    try {
      const headerBuf = await blob.slice(0, 16).arrayBuffer();
      const b = new Uint8Array(headerBuf);
      if (b.length < 4) return null;

      // Reject obvious HTML/JSON/text responses accidentally saved or returned
      const asciiStart = String.fromCharCode(...b.slice(0, 12)).trimStart().toLowerCase();
      if (
        asciiStart.startsWith('<!doc') ||
        asciiStart.startsWith('<html') ||
        asciiStart.startsWith('<head') ||
        asciiStart.startsWith('<script') ||
        asciiStart.startsWith('{') ||
        asciiStart.startsWith('[')
      ) {
        return null;
      }

      // WAV: "RIFF"...."WAVE"
      if (
        b.length >= 12 &&
        b[0] === 0x52 &&
        b[1] === 0x49 &&
        b[2] === 0x46 &&
        b[3] === 0x46 &&
        b[8] === 0x57 &&
        b[9] === 0x41 &&
        b[10] === 0x56 &&
        b[11] === 0x45
      ) {
        return 'audio/wav';
      }
      // MP3 with ID3 tag: "ID3"
      if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) {
        return 'audio/mpeg';
      }
      // MP3 raw ADTS/MPEG frame sync (0xFF 0xE0..0xFF)
      if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) {
        return 'audio/mpeg';
      }
      // OGG: "OggS"
      if (b[0] === 0x4f && b[1] === 0x67 && b[2] === 0x67 && b[3] === 0x53) {
        return 'audio/ogg';
      }
      // FLAC: "fLaC"
      if (b[0] === 0x66 && b[1] === 0x4c && b[2] === 0x61 && b[3] === 0x43) {
        return 'audio/flac';
      }
      // MP4/M4A: "ftyp" at offset 4
      if (b.length >= 8 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
        return 'audio/mp4';
      }
      // Fallback only if declared MIME is explicitly audio/*
      if (blob.type && blob.type.toLowerCase().startsWith('audio/')) {
        return blob.type.toLowerCase().split(';')[0];
      }
      return null;
    } catch {
      return blob.type && blob.type.toLowerCase().startsWith('audio/')
        ? blob.type.toLowerCase().split(';')[0]
        : null;
    }
  }

  private getMediaDisplayMeta(): {
    title: string;
    artist: string;
    album: string;
    chapterTitle: string;
    durationSec: number;
    positionSec: number;
    canPrev: boolean;
    canNext: boolean;
  } | null {
    const active = this.state.activeTrack;
    if (!active) return null;
    const entry = this.queue[active.index];
    const lang: LanguageCode = entry?.language ?? 'ar';
    const labels = getAudioUiLabels(lang);
    const reciterId = active.reciterId ?? this.state.preferences.reciterId;
    const artist = getReciterDisplayName(labels, reciterId);
    const chapterTitle = (active.title || entry?.label || 'حِصْنُ الْمُسْلِمِ').trim();
    const rawSnippet = entry?.item?.text ? entry.item.text.replace(/\s+/g, ' ').trim() : '';
    const title = rawSnippet
      ? rawSnippet.length > 72
        ? `${rawSnippet.slice(0, 72)}…`
        : rawSnippet
      : chapterTitle;
    const album = chapterTitle !== title ? `حِصْنُ الْمُسْلِمِ · ${chapterTitle}` : 'حِصْنُ الْمُسْلِمِ';

    const clipStart = active.clipStartSec ?? 0;
    const rawClipEnd = active.clipEndSec ?? 0;
    const rawDur = this.state.duration > 0 ? this.state.duration : 0;
    const clipEnd =
      rawClipEnd > clipStart ? (rawDur > 0 ? Math.min(rawClipEnd, rawDur) : rawClipEnd) : rawDur;
    const isSliced = rawClipEnd > 0 && rawDur > 0 && (clipStart > 0.1 || clipEnd < rawDur - 0.18);
    const durationSec = isSliced ? Math.max(0.1, clipEnd - clipStart) : rawDur;
    const positionSec = isSliced
      ? Math.max(0, Math.min(durationSec, this.state.currentTime - clipStart))
      : Math.max(0, Math.min(durationSec || 0, this.state.currentTime));

    return {
      title,
      artist,
      album,
      chapterTitle,
      durationSec,
      positionSec,
      canPrev: this.state.sequentialMode && active.index > 0,
      canNext: this.state.sequentialMode && active.index < Math.max(0, active.total - 1),
    };
  }

  private setupMediaSessionHandlers(): void {
    if (this.mediaSessionHandlersBound || typeof window === 'undefined') return;
    this.mediaSessionHandlersBound = true;

    const handleNativeAction = (ev: Event) => {
      const detail = (ev as CustomEvent<{ action?: string; positionMs?: number }>).detail;
      const action = detail?.action;
      if (!action) return;
      if (action === 'play') {
        if (this.state.status === 'paused') this.resume();
      } else if (action === 'pause') {
        if (this.state.status === 'playing') this.pause();
      } else if (action === 'stop') {
        this.stop();
      } else if (action === 'prev') {
        this.prev();
      } else if (action === 'next') {
        this.next();
      } else if (action === 'seek') {
        if (typeof detail.positionMs === 'number' && Number.isFinite(detail.positionMs)) {
          this.seek(detail.positionMs / 1000);
        }
      }
    };
    window.addEventListener('hisn-media-action', handleNativeAction);

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      const ms = navigator.mediaSession;
      const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler) => {
        try {
          ms.setActionHandler(action, handler);
        } catch {
          // Action unsupported in this browser version
        }
      };

      safeSet('play', () => {
        if (this.state.status === 'paused') this.resume();
      });
      safeSet('pause', () => {
        if (this.state.status === 'playing') this.pause();
      });
      safeSet('stop', () => {
        this.stop();
      });
      safeSet('previoustrack', () => {
        this.prev();
      });
      safeSet('nexttrack', () => {
        this.next();
      });
      safeSet('seekbackward', (details) => {
        this.seekBy(-(details?.seekOffset || 10));
      });
      safeSet('seekforward', (details) => {
        this.seekBy(details?.seekOffset || 10);
      });
      safeSet('seekto', (details) => {
        if (typeof details?.seekTime === 'number' && Number.isFinite(details.seekTime)) {
          this.seek(details.seekTime);
        }
      });
    }
  }

  private syncMediaSession(forceNative = false): void {
    if (typeof window === 'undefined') return;
    const status = this.state.status;
    const meta = this.getMediaDisplayMeta();
    const isPlaying = status === 'playing';
    const isActive = Boolean(meta && (status === 'playing' || status === 'paused' || status === 'loading'));
    const nativeBridge = (
      window as unknown as {
        HisnNative?: {
          updateMediaSession?: (
            title: string,
            artist: string,
            album: string,
            isPlaying: boolean,
            positionMs: number,
            durationMs: number,
            canPrev: boolean,
            canNext: boolean
          ) => void;
          clearMediaSession?: () => void;
        };
      }
    ).HisnNative;

    if (!isActive || !meta) {
      this.mediaSessionLastTrackKey = null;
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        try {
          navigator.mediaSession.playbackState = 'none';
          navigator.mediaSession.metadata = null;
        } catch {
          // Ignore
        }
      }
      try {
        nativeBridge?.clearMediaSession?.();
      } catch {
        // Ignore
      }
      return;
    }

    const trackKey = `${this.state.activeTrack?.chapterId}:${this.state.activeTrack?.dhikrId}:${meta.artist}:${status}:${meta.canPrev}:${meta.canNext}`;
    const trackChanged = trackKey !== this.mediaSessionLastTrackKey;
    const now = Date.now();
    const shouldPushPosition = forceNative || trackChanged || now - this.mediaSessionLastPosPushAt >= 1200;

    if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
      const ms = navigator.mediaSession;
      try {
        ms.playbackState = isPlaying ? 'playing' : 'paused';
        if (trackChanged && typeof MediaMetadata !== 'undefined') {
          const origin = window.location.origin;
          ms.metadata = new MediaMetadata({
            title: meta.title,
            artist: meta.artist,
            album: meta.album,
            artwork: [
              { src: `${origin}/pwa-192x192.png`, sizes: '192x192', type: 'image/png' },
              { src: `${origin}/pwa-512x512.png`, sizes: '512x512', type: 'image/png' },
            ],
          });
        }
        if (shouldPushPosition && typeof ms.setPositionState === 'function' && meta.durationSec > 0) {
          ms.setPositionState({
            duration: Math.max(0.1, meta.durationSec),
            playbackRate: this.state.preferences.playbackRate || 1,
            position: Math.max(0, Math.min(meta.durationSec, meta.positionSec)),
          });
        }
      } catch {
        // Ignore unsupported MediaSession API fields
      }
    }

    if (shouldPushPosition && nativeBridge?.updateMediaSession) {
      try {
        nativeBridge.updateMediaSession(
          meta.title,
          meta.artist,
          meta.album,
          isPlaying,
          Math.max(0, Math.round(meta.positionSec * 1000)),
          Math.max(0, Math.round(meta.durationSec * 1000)),
          meta.canPrev,
          meta.canNext
        );
      } catch {
        // Ignore
      }
    }

    if (shouldPushPosition) {
      this.mediaSessionLastPosPushAt = now;
    }
    this.mediaSessionLastTrackKey = trackKey;
  }

  public getSnapshot(): DhikrAudioSnapshot {
    return this.state;
  }

  public getPlaybackProgress(): {
    currentTime: number;
    duration: number;
    status: AudioPlaybackStatus;
  } {
    const el = this.audioEl;
    const rawDuration = el && Number.isFinite(el.duration) ? el.duration : this.state.duration;
    const rawTime = el && Number.isFinite(el.currentTime) ? el.currentTime : this.state.currentTime;
    return {
      currentTime: rawTime || 0,
      duration: rawDuration || 0,
      status: this.state.status,
    };
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.listeners.forEach((fn) => fn());
  }

  private setState(patch: Partial<DhikrAudioSnapshot>): void {
    this.state = { ...this.state, ...patch };
    if (
      'status' in patch ||
      'activeTrack' in patch ||
      'currentTime' in patch ||
      'duration' in patch ||
      'sequentialMode' in patch
    ) {
      this.syncMediaSession(
        'status' in patch || 'activeTrack' in patch || 'sequentialMode' in patch
      );
    }
    this.emit();
  }

  private clearBoundaryWatcher(): void {
    if (this.boundaryTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.boundaryTimer);
      this.boundaryTimer = null;
    }
  }

  private startBoundaryWatcher(): void {
    this.clearBoundaryWatcher();
    if (typeof window === 'undefined' || this.activeClipEnd <= 0) return;
    this.boundaryTimer = window.setInterval(() => {
      this.checkClipBoundary();
    }, 55);
  }

  private finishTrackOrAdvance(): void {
    if (this.state.activeTrack) {
      if (this.state.repeatMode === 'single') {
        void this.playQueueIndex(this.state.activeTrack.index);
        return;
      }

      if (this.state.sequentialMode) {
        const nextIdx = this.state.activeTrack.index + 1;
        if (nextIdx < this.queue.length) {
          void this.playQueueIndex(nextIdx);
          return;
        }

        if (this.state.sleepTimerOption === 'end-of-chapter') {
          this.clearSleepTimer();
          this.stop();
          return;
        }

        if (this.state.repeatMode === 'chapter' && this.queue.length > 0) {
          void this.playQueueIndex(0);
          return;
        }
      }
    }

    this.clearBoundaryWatcher();
    if (this.audioEl) {
      this.audioEl.pause();
    }
    this.cleanupObjectUrl();
    this.activeClipStart = 0;
    this.activeClipEnd = 0;
    this.setState({
      status: 'idle',
      activeTrack: null,
      sequentialMode: false,
      allChaptersMode: false,
      currentTime: 0,
      duration: 0,
      queue: [],
    });
  }

  private checkClipBoundary(): void {
    const el = this.audioEl;
    if (!el || this.state.status !== 'playing') return;
    if (this.boundaryHandledSeq === this.playRequestSeq) return;
    const rawDuration = Number.isFinite(el.duration) ? el.duration : 0;
    const clipEnd = this.activeClipEnd;
    if (clipEnd > 0 && rawDuration > 0 && clipEnd < rawDuration - 0.18) {
      if ((el.currentTime || 0) >= clipEnd - 0.03) {
        this.boundaryHandledSeq = this.playRequestSeq;
        this.finishTrackOrAdvance();
      }
    }
  }

  private cleanupObjectUrl(): void {
    if (this.activeObjectUrl) {
      URL.revokeObjectURL(this.activeObjectUrl);
      this.activeObjectUrl = null;
    }
    this.loadedCacheKey = null;
  }

  private ensureAudioEl(): HTMLAudioElement {
    if (!this.audioEl) {
      const el = new Audio();
      el.preload = 'auto';

      el.addEventListener('timeupdate', () => {
        if (this.state.status === 'playing' || this.state.status === 'paused') {
          this.setState({
            currentTime: el.currentTime || 0,
            duration: Number.isFinite(el.duration) ? el.duration : 0,
          });
          this.checkClipBoundary();
        }
      });

      el.addEventListener('loadedmetadata', () => {
        this.setState({
          duration: Number.isFinite(el.duration) ? el.duration : 0,
        });
      });

      el.addEventListener('ended', () => {
        if (this.boundaryHandledSeq === this.playRequestSeq) return;
        this.boundaryHandledSeq = this.playRequestSeq;
        this.finishTrackOrAdvance();
      });

      el.addEventListener('error', () => {
        this.clearBoundaryWatcher();
        if (this.loadedCacheKey) {
          void deleteAudioClipFromCache(this.loadedCacheKey);
        }
        this.setState({
          status: 'error',
          errorMessage: 'تعذر تشغيل المقطع الصوتي. يُرجى المحاولة مجدداً.',
        });
      });

      this.audioEl = el;
    }
    return this.audioEl;
  }

  private makeCardKey(
    chapterId: number,
    itemId: number,
    reciterId: DhikrReciterId = this.state.preferences.reciterId
  ): string {
    return `${reciterId}:${chapterId}:${itemId}`;
  }

  public getItemCacheKey(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    reciterId: DhikrReciterId = this.state.preferences.reciterId
  ): string {
    if (reciterId === 'ai') {
      const meaning = getDhikrMeaning(item.text, language);
      const spokenText = buildDhikrSpeechText(item, this.state.preferences, meaning, language);
      return buildDhikrAudioCacheKey(
        chapterId,
        item.id,
        spokenText,
        this.state.preferences.voiceProfile
      );
    }
    if (isValidDuraihemBookNumber(item.bookNumber)) {
      return getReciterCacheKey(reciterId, item.bookNumber);
    }
    const meaning = getDhikrMeaning(item.text, language);
    const spokenText = buildDhikrSpeechText(item, this.state.preferences, meaning, language);
    return buildDhikrAudioCacheKey(
      chapterId,
      item.id,
      spokenText,
      this.state.preferences.voiceProfile
    );
  }

  public async refreshChapterCacheFlags(chapter: Chapter, language: LanguageCode): Promise<void> {
    const reciterId = this.state.preferences.reciterId;
    const storedKeys = await getAllCachedAudioKeys();
    const next = new Set(this.state.cachedKeys);
    let changed = false;

    for (const item of chapter.items) {
      const cardKey = this.makeCardKey(chapter.id, item.id, reciterId);
      const { effectiveReciterId } = resolveEffectiveReciterId(reciterId, chapter.id, item.id);
      const cacheKey = this.getItemCacheKey(chapter.id, item, language, effectiveReciterId);
      const exists = storedKeys.has(cacheKey);
      if (exists && !next.has(cardKey)) {
        next.add(cardKey);
        changed = true;
      } else if (!exists && next.has(cardKey)) {
        next.delete(cardKey);
        changed = true;
      }
    }

    if (changed) {
      this.setState({ cachedKeys: next });
    }
  }

  public async refreshFavoriteCacheFlags(
    items: Array<{ chapterId: number; item: DhikrItem }>,
    language: LanguageCode
  ): Promise<void> {
    const reciterId = this.state.preferences.reciterId;
    const storedKeys = await getAllCachedAudioKeys();
    const next = new Set(this.state.cachedKeys);
    let changed = false;

    for (const { chapterId, item } of items) {
      const cardKey = this.makeCardKey(chapterId, item.id, reciterId);
      const { effectiveReciterId } = resolveEffectiveReciterId(reciterId, chapterId, item.id);
      const cacheKey = this.getItemCacheKey(chapterId, item, language, effectiveReciterId);
      const exists = storedKeys.has(cacheKey);
      if (exists && !next.has(cardKey)) {
        next.add(cardKey);
        changed = true;
      } else if (!exists && next.has(cardKey)) {
        next.delete(cardKey);
        changed = true;
      }
    }

    if (changed) {
      this.setState({ cachedKeys: next });
    }
  }

  public async countCachedForChapters(
    chapters: Chapter[],
    language: LanguageCode,
    reciterId: DhikrReciterId = this.state.preferences.reciterId
  ): Promise<{ cached: number; total: number }> {
    const storedKeys = await getAllCachedAudioKeys();
    const next = new Set(this.state.cachedKeys);
    let changed = false;
    const seenTrackKeys = new Set<string>();
    let cached = 0;

    for (const chapter of chapters) {
      for (const item of chapter.items) {
        if (reciterId === 'abbad' && !hasCalibratedDhikrTrack('abbad', chapter.id, item.id)) {
          continue;
        }
        const cardKey = this.makeCardKey(chapter.id, item.id, reciterId);
        const cacheKey = this.getItemCacheKey(chapter.id, item, language, reciterId);
        const exists = storedKeys.has(cacheKey);
        if (!seenTrackKeys.has(cacheKey)) {
          seenTrackKeys.add(cacheKey);
          if (exists) cached += 1;
        }
        if (exists && !next.has(cardKey)) {
          next.add(cardKey);
          changed = true;
        } else if (!exists && next.has(cardKey)) {
          next.delete(cardKey);
          changed = true;
        }
      }
    }

    if (changed) {
      this.setState({ cachedKeys: next });
    }
    return { cached, total: seenTrackKeys.size };
  }

  public async refreshCacheStats(): Promise<void> {
    const stats = await getAudioCacheStats();
    this.setState({ cacheStats: stats });
  }

  public async clearAllCachedAudio(): Promise<void> {
    this.cancelPrefetch();
    await clearAudioCache();
    this.setState({
      cachedKeys: new Set<string>(),
      prefetchingKeys: new Set<string>(),
      cacheStats: { count: 0, totalBytes: 0 },
      downloadSummary: null,
    });
  }

  public updatePreferences(patch: Partial<DhikrAudioPreferences>): void {
    const prev = this.state.preferences;
    const nextPrefs = { ...prev, ...patch };
    savePreferences(nextPrefs);
    if (this.audioEl && patch.playbackRate !== undefined) {
      this.audioEl.playbackRate = patch.playbackRate;
    }
    const aiContentChanged =
      nextPrefs.reciterId === 'ai' &&
      (patch.includeCount !== undefined && patch.includeCount !== prev.includeCount ||
        patch.includeSource !== undefined && patch.includeSource !== prev.includeSource ||
        patch.includeMeaning !== undefined && patch.includeMeaning !== prev.includeMeaning ||
        patch.voiceProfile !== undefined && patch.voiceProfile !== prev.voiceProfile);

    this.setState({ preferences: nextPrefs });

    if (aiContentChanged) {
      this.cancelPrefetch();
      this.lookAheadQueue = [];
    }

    if (
      aiContentChanged &&
      this.state.activeTrack &&
      (this.state.status === 'playing' || this.state.status === 'paused' || this.state.status === 'loading') &&
      this.queue.length > 0
    ) {
      void this.playQueueIndex(this.state.activeTrack.index);
    }
  }

  public setReciter(reciterId: DhikrReciterId): void {
    if (reciterId === this.state.preferences.reciterId) return;
    this.endFingerSyncSession(false);
    this.cleanupScrubAudio();
    const nextPrefs = { ...this.state.preferences, reciterId };
    savePreferences(nextPrefs);
    this.cancelPrefetch();
    this.downloadAbort?.abort();
    this.downloadAbort = null;

    const currentTrack = this.state.activeTrack;
    const isPlaying = this.state.status === 'playing' || this.state.status === 'loading';
    const isPaused = this.state.status === 'paused';

    if ((isPlaying || isPaused) && currentTrack && this.queue.length > 0) {
      // Re-map current queue with the new reciter and replay without losing place
      const updatedQueue = this.queue.map((item) => {
        const { effectiveReciterId, isFallback } = resolveEffectiveReciterId(
          reciterId,
          item.chapterId,
          item.item.id
        );
        return {
          ...item,
          reciterId: effectiveReciterId,
          fallbackFromReciterId: isFallback ? reciterId : undefined,
        };
      });
      this.queue = updatedQueue;
      this.lookAheadQueue = this.lookAheadQueue.map((item) => {
        const { effectiveReciterId, isFallback } = resolveEffectiveReciterId(
          reciterId,
          item.chapterId,
          item.item.id
        );
        return {
          ...item,
          reciterId: effectiveReciterId,
          fallbackFromReciterId: isFallback ? reciterId : undefined,
        };
      });
      this.setState({ preferences: nextPrefs, queue: updatedQueue });
      void this.playQueueIndex(currentTrack.index);
    } else {
      this.stop();
      this.setState({
        preferences: nextPrefs,
        downloadState: null,
        downloadSummary: null,
        errorMessage: null,
      });
    }
  }

  private async fetchReciterMp3(
    reciterId: DhikrReciterId,
    bookNumber: number,
    signal?: AbortSignal
  ): Promise<Blob> {
    if (reciterId === 'duraihem') {
      const directUrl = getDuraihemAudioUrl(bookNumber);
      try {
        const res = await fetch(directUrl, { signal });
        if (res.ok) {
          const blob = await res.blob();
          if (blob && blob.size >= 500) {
            return blob.type && blob.type.includes('audio')
              ? blob
              : new Blob([blob], { type: 'audio/mpeg' });
          }
        }
      } catch (err) {
        if (signal?.aborted) throw err;
        // Fall through to local same-origin fallback proxy
      }
    }

    const proxyRes = await fetch(getReciterProxyUrl(reciterId, bookNumber), { signal });
    if (!proxyRes.ok) {
      const reciterArabicName =
        reciterId === 'hulaiba'
          ? 'د. راشد الحليبة'
          : reciterId === 'shuwaihi'
          ? 'أبي عمر سليمان الشويهي'
          : reciterId === 'abbad'
          ? 'الشيخ فارس عباد'
          : 'أ. حمد الدريهم';
      throw new Error(`تعذر تحميل المقطع الصوتي بصوت ${reciterArabicName} حالياً. يُرجى المحاولة مجدداً.`);
    }
    const blob = await proxyRes.blob();
    if (!blob || blob.size < 500) {
      throw new Error('ملف الصوت المستلم غير صالح.');
    }
    return blob.type && blob.type.includes('audio')
      ? blob
      : new Blob([blob], { type: 'audio/mpeg' });
  }

  private async fetchAiTtsAudio(
    item: DhikrItem,
    language: LanguageCode,
    signal?: AbortSignal,
    onCacheStatus?: (cacheHit: boolean) => void
  ): Promise<Blob> {
    const meaning = getDhikrMeaning(item.text, language);
    const spokenText = buildDhikrSpeechText(item, this.state.preferences, meaning, language);
    if (!spokenText) {
      throw new Error('نص الذكر غير صالح للقراءة الصوتية.');
    }

    const requestController = new AbortController();
    const onParentAbort = () => requestController.abort();
    if (signal) {
      if (signal.aborted) {
        requestController.abort();
      } else {
        signal.addEventListener('abort', onParentAbort, { once: true });
      }
    }
    const timeoutId = setTimeout(() => {
      requestController.abort();
    }, 45_000);

    try {
      const res = await fetch(resolveApiUrl('/api/tts'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: spokenText,
          voiceProfile: this.state.preferences.voiceProfile,
          proofread: true,
        }),
        signal: requestController.signal,
      });

      if (!res.ok) {
        let msg = 'تعذر توليد القراءة بالذكاء الاصطناعي حالياً. يُرجى المحاولة مجدداً.';
        let data: {
          error?: string;
          code?: string;
          retryAfterSec?: number;
        } | null = null;
        try {
          data = (await res.json()) as {
            error?: string;
            code?: string;
            retryAfterSec?: number;
          };
          if (data?.error) msg = data.error;
        } catch {
          // Non-JSON error body
        }

        if (res.status === 429 && data?.code === 'daily_quota') {
          const retrySec =
            typeof data.retryAfterSec === 'number' && data.retryAfterSec > 0
              ? data.retryAfterSec
              : 3600;
          this.aiDailyQuotaUntil = Date.now() + retrySec * 1000;
          this.aiDailyQuotaMessage = msg;
          const err = new Error(msg) as Error & { code?: string };
          err.code = 'daily_quota';
          throw err;
        }
        if (res.status === 429) {
          const headerRetry = Number.parseInt(res.headers.get('retry-after') || '', 10);
          const retrySec =
            typeof data?.retryAfterSec === 'number' && data.retryAfterSec > 0
              ? data.retryAfterSec
              : Number.isFinite(headerRetry) && headerRetry > 0
              ? headerRetry
              : 15;
          const err = new Error(msg) as Error & { code?: string; retryAfterMs?: number };
          err.code = 'rate_limit';
          err.retryAfterMs = Math.min(60_000, Math.max(5_000, retrySec * 1000));
          throw err;
        }
        throw new Error(msg);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html') || contentType.includes('application/json')) {
        throw new Error('تعذر الوصول لخدمة الصوت الذكي حالياً. يُرجى التحقق من الاتصال بالإنترنت.');
      }

      const cacheHeader = (res.headers.get('x-tts-cache') || '').toLowerCase();
      onCacheStatus?.(cacheHeader === 'hit');

      this.aiDailyQuotaUntil = 0;
      this.aiDailyQuotaMessage = null;

      const rawBlob = await res.blob();
      const detectedMime = await this.detectAudioMimeFromBytes(rawBlob);
      if (!rawBlob || rawBlob.size < 500 || !detectedMime) {
        throw new Error('تعذر تشغيل الصوت الذكي لأن الملف المستلم غير صالح. يُرجى المحاولة مجدداً.');
      }
      return rawBlob.type === detectedMime ? rawBlob : new Blob([rawBlob], { type: detectedMime });
    } catch (err) {
      if (requestController.signal.aborted && !signal?.aborted) {
        const timeoutErr = new Error('انتهت مهلة الاتصال بخدمة الصوت الذكي. يُرجى إعادة المحاولة.') as Error & {
          code?: string;
        };
        timeoutErr.code = 'timeout';
        throw timeoutErr;
      }
      throw err;
    } finally {
      clearTimeout(timeoutId);
      if (signal) {
        signal.removeEventListener('abort', onParentAbort);
      }
    }
  }

  private setPrefetchingCardKey(cardKey: string, active: boolean): void {
    const has = this.state.prefetchingKeys.has(cardKey);
    if (active === has) return;
    const next = new Set(this.state.prefetchingKeys);
    if (active) {
      next.add(cardKey);
    } else {
      next.delete(cardKey);
    }
    this.setState({ prefetchingKeys: next });
  }

  private cancelPrefetch(): void {
    this.prefetchGeneration += 1;
    if (this.prefetchTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.prefetchTimer);
      this.prefetchTimer = null;
    }
    if (this.prefetchAbort) {
      this.prefetchAbort.abort();
      this.prefetchAbort = null;
    }
    if (this.state.prefetchingKeys.size > 0) {
      this.setState({ prefetchingKeys: new Set<string>() });
    }
  }

  private async fetchAndCacheBlob(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    signal?: AbortSignal,
    skipStatsRefresh = false,
    reciterId: DhikrReciterId = this.state.preferences.reciterId,
    onAiCacheStatus?: (cacheHit: boolean) => void
  ): Promise<Blob> {
    const cacheKey = this.getItemCacheKey(chapterId, item, language, reciterId);
    const cardKey = this.makeCardKey(chapterId, item.id, reciterId);

    // 1. Check permanent IndexedDB offline cache first (and self-heal any corrupted/HTML entry)
    const cached = await getCachedAudioClip(cacheKey);
    if (cached && cached.size > 0) {
      const detectedMime = await this.detectAudioMimeFromBytes(cached);
      if (detectedMime) {
        if (!this.state.cachedKeys.has(cardKey)) {
          const next = new Set(this.state.cachedKeys);
          next.add(cardKey);
          this.setState({ cachedKeys: next });
        }
        return cached.type === detectedMime ? cached : new Blob([cached], { type: detectedMime });
      }
      await deleteAudioClipFromCache(cacheKey);
      if (this.state.cachedKeys.has(cardKey)) {
        const next = new Set(this.state.cachedKeys);
        next.delete(cardKey);
        this.setState({ cachedKeys: next });
      }
    }

    // 2. Reuse any identical in-flight fetch (e.g. already prefetching in the background!)
    const existing = this.inFlightFetches.get(cacheKey);
    if (existing) {
      return existing;
    }

    // 3. If offline and not cached, return clear Arabic error
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new Error(
        'هذا الذكر غير محفوظ على الجهاز بعد. يُرجى الاتصال بالإنترنت مرة واحدة لحفظه والاستماع إليه دائماً دون إنترنت.'
      );
    }

    // 3b. If AI daily quota cooldown is active, skip network request immediately (cached clips still play above!)
    if (reciterId === 'ai' && Date.now() < this.aiDailyQuotaUntil) {
      const err = new Error(
        this.aiDailyQuotaMessage ||
          'تم بلوغ الحد اليومي المجاني للصوت الذكي مؤقتاً. المقاطع المحفوظة مسبقاً تعمل دون إنترنت، ويمكنك الاستماع فوراً بأحد القراء الآخرين.'
      ) as Error & { code?: string };
      err.code = 'daily_quota';
      throw err;
    }

    const work = (async () => {
      // 4. Fetch AI Voice audio from /api/tts OR studio MP3 for human reciters
      let blob: Blob;
      if (reciterId === 'ai') {
        blob = await this.fetchAiTtsAudio(item, language, signal, onAiCacheStatus);
      } else {
        if (!isValidDuraihemBookNumber(item.bookNumber)) {
          throw new Error('لا يتوفر رقم تسجيل صوتي لهذا الذكر.');
        }
        blob = await this.fetchReciterMp3(reciterId, item.bookNumber, signal);
      }

      // 5. Permanently save in IndexedDB for instant offline playback
      await saveAudioClipToCache(cacheKey, blob);
      const next = new Set(this.state.cachedKeys);
      next.add(cardKey);
      this.setState({ cachedKeys: next });
      if (!skipStatsRefresh) {
        void this.refreshCacheStats();
      }
      return blob;
    })();

    this.inFlightFetches.set(cacheKey, work);
    try {
      return await work;
    } finally {
      if (this.inFlightFetches.get(cacheKey) === work) {
        this.inFlightFetches.delete(cacheKey);
      }
    }
  }

  private schedulePrefetchForCurrent(currentIndex: number): void {
    if (this.state.sequentialMode) {
      this.schedulePrefetchFrom(this.queue, currentIndex + 1);
    } else if (this.lookAheadQueue.length > 0) {
      this.schedulePrefetchFrom(this.lookAheadQueue, 0);
    }
  }

  private schedulePrefetchFrom(sourceQueue: DhikrQueueItem[], startIndex: number): void {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (this.state.downloadState?.active) return;
    if (startIndex >= sourceQueue.length) {
      this.cancelPrefetch();
      return;
    }

    // Abort only if switching generation; reuse in-flight promises automatically via inFlightFetches
    this.prefetchGeneration += 1;
    const gen = this.prefetchGeneration;
    if (this.prefetchTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.prefetchTimer);
      this.prefetchTimer = null;
    }
    const controller = new AbortController();
    this.prefetchAbort = controller;

    const run = async () => {
      const waitMs = this.prefetchRateLimitUntil - Date.now();
      if (waitMs > 0) {
        if (typeof window !== 'undefined') {
          this.prefetchTimer = window.setTimeout(() => {
            if (gen === this.prefetchGeneration) {
              void run();
            }
          }, waitMs);
        }
        return;
      }

      let preparedCount = 0;
      for (let i = startIndex; i < sourceQueue.length; i++) {
        if (gen !== this.prefetchGeneration || controller.signal.aborted) return;
        if (this.state.downloadState?.active) return;
        if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
        if (preparedCount >= this.LOOK_AHEAD_WINDOW) break;

        const entry = sourceQueue[i];
        const cacheKey = this.getItemCacheKey(
          entry.chapterId,
          entry.item,
          entry.language,
          entry.reciterId
        );
        const cardKey = this.makeCardKey(entry.chapterId, entry.item.id, entry.reciterId);

        // Skip tracks already permanently saved offline
        const alreadyCached = await getCachedAudioClip(cacheKey);
        if (gen !== this.prefetchGeneration || controller.signal.aborted) return;
        if (alreadyCached && alreadyCached.size > 0) {
          if (!this.state.cachedKeys.has(cardKey)) {
            const next = new Set(this.state.cachedKeys);
            next.add(cardKey);
            this.setState({ cachedKeys: next });
          }
          continue;
        }

        // Sequentially prepare this upcoming dhikr while user listens to the current one
        preparedCount += 1;
        this.setPrefetchingCardKey(cardKey, true);
        try {
          await this.fetchAndCacheBlob(
            entry.chapterId,
            entry.item,
            entry.language,
            controller.signal,
            false,
            entry.reciterId
          );
        } catch (err) {
          if (gen !== this.prefetchGeneration || controller.signal.aborted) return;
          const code = (err as Error & { code?: string })?.code;
          if (code === 'daily_quota') {
            // Stop prefetch loop cleanly when daily quota is exhausted (never disturb active playback)
            return;
          }
          if (code === 'rate_limit') {
            // Back off gently without disturbing playback or flashing an error banner
            this.prefetchRateLimitUntil = Date.now() + 20_000;
            return;
          }
        } finally {
          this.setPrefetchingCardKey(cardKey, false);
        }
      }
    };

    void run();
  }

  private async waitForAudioMetadata(el: HTMLAudioElement, signal: AbortSignal): Promise<void> {
    if (el.readyState >= 1 && Number.isFinite(el.duration) && el.duration > 0) return;
    await new Promise<void>((resolve, reject) => {
      if (signal.aborted) {
        reject(new DOMException('Aborted', 'AbortError'));
        return;
      }
      const onReady = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error('تعذر تحميل بيانات الملف الصوتي.'));
      };
      const onAbort = () => {
        cleanup();
        reject(new DOMException('Aborted', 'AbortError'));
      };
      const cleanup = () => {
        el.removeEventListener('loadedmetadata', onReady);
        el.removeEventListener('canplay', onReady);
        el.removeEventListener('error', onError);
        signal.removeEventListener('abort', onAbort);
      };
      el.addEventListener('loadedmetadata', onReady, { once: true });
      el.addEventListener('canplay', onReady, { once: true });
      el.addEventListener('error', onError, { once: true });
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  private async playQueueIndex(
    index: number,
    initialWordOffset?: { wordIdx: number; startSec?: number; startRatio: number }
  ): Promise<void> {
    const entry = this.queue[index];
    if (!entry) {
      this.stop();
      return;
    }

    const seq = ++this.playRequestSeq;
    this.boundaryHandledSeq = -1;
    this.clearBoundaryWatcher();
    this.fetchAbort?.abort();
    const controller = new AbortController();
    this.fetchAbort = controller;

    const bounds = getDhikrClipBounds(entry.reciterId, entry.chapterId, entry.item.id);
    const clipStartSec = bounds?.clipStartSec ?? 0;
    const clipEndSec = bounds?.clipEndSec ?? 0;
    const targetCacheKey = this.getItemCacheKey(
      entry.chapterId,
      entry.item,
      entry.language,
      entry.reciterId
    );

    const el = this.ensureAudioEl();
    const canReuseLoadedAudio =
      Boolean(this.activeObjectUrl) &&
      this.loadedCacheKey === targetCacheKey &&
      el.readyState >= 1 &&
      Number.isFinite(el.duration) &&
      el.duration > 0;

    if (!canReuseLoadedAudio) {
      el.pause();
      this.cleanupObjectUrl();
    }

    this.activeClipStart = clipStartSec;
    this.activeClipEnd = clipEndSec;

    let mainTextRatio: number | undefined;
    if (entry.reciterId === 'ai') {
      const meaning = getDhikrMeaning(entry.item.text, entry.language);
      const mainNorm = normalizeArabicTextForSpeech(entry.item.text);
      const fullSpoken = buildDhikrSpeechText(
        entry.item,
        this.state.preferences,
        meaning,
        entry.language
      );
      if (mainNorm.length > 0 && fullSpoken.length > mainNorm.length) {
        mainTextRatio = Math.max(0.2, Math.min(1, mainNorm.length / fullSpoken.length));
      } else {
        mainTextRatio = 1;
      }
    }

    this.setState({
      status: canReuseLoadedAudio ? 'playing' : 'loading',
      errorMessage: null,
      currentTime: clipStartSec,
      duration: canReuseLoadedAudio && Number.isFinite(el.duration) ? el.duration : 0,
      activeTrack: {
        chapterId: entry.chapterId,
        dhikrId: entry.item.id,
        index,
        total: this.queue.length,
        title: entry.label,
        reciterId: entry.reciterId,
        fallbackFromReciterId: entry.fallbackFromReciterId,
        clipStartSec,
        clipEndSec,
        mainTextRatio,
      },
    });

    const resolveInitialTargetSec = (dur: number): number => {
      if (!initialWordOffset) return clipStartSec;
      const analyzed = this.getAnalyzedWordTimings(
        entry.chapterId,
        entry.item,
        entry.language,
        entry.reciterId
      );
      const exactStart = analyzed?.[initialWordOffset.wordIdx]?.startSec;
      if (exactStart !== undefined) {
        return Math.max(clipStartSec, Math.min(Math.max(clipStartSec, dur - 0.08), exactStart));
      }
      if (initialWordOffset.startSec !== undefined) {
        return Math.max(clipStartSec, Math.min(Math.max(clipStartSec, dur - 0.08), initialWordOffset.startSec));
      }
      const spanEnd = clipEndSec > clipStartSec ? clipEndSec : dur;
      const span = Math.max(0.1, (spanEnd - clipStartSec) * (mainTextRatio ?? 1));
      return Math.max(
        clipStartSec,
        Math.min(Math.max(clipStartSec, dur - 0.08), clipStartSec + initialWordOffset.startRatio * span)
      );
    };

    try {
      if (canReuseLoadedAudio) {
        const dur = Number.isFinite(el.duration) ? el.duration : 0;
        const targetTime = resolveInitialTargetSec(dur);
        if (initialWordOffset || Math.abs((el.currentTime || 0) - targetTime) > 0.25) {
          el.currentTime = targetTime;
        }
        el.playbackRate = this.state.preferences.playbackRate;
        if (el.paused) {
          await el.play();
        }
        if (seq !== this.playRequestSeq) {
          el.pause();
          return;
        }
        this.setState({
          status: 'playing',
          errorMessage: null,
          currentTime: el.currentTime || targetTime,
          duration: dur,
        });
        this.startBoundaryWatcher();
        void this.ensureAnalyzedTimings(
          entry.chapterId,
          entry.item,
          entry.language,
          entry.reciterId
        );
      } else {
        const blob = await this.fetchAndCacheBlob(
          entry.chapterId,
          entry.item,
          entry.language,
          controller.signal,
          false,
          entry.reciterId
        );
        if (seq !== this.playRequestSeq) return;

        const objUrl = URL.createObjectURL(blob);
        this.activeObjectUrl = objUrl;
        this.loadedCacheKey = targetCacheKey;
        el.src = objUrl;
        el.playbackRate = this.state.preferences.playbackRate;

        let targetTime = clipStartSec;
        if (clipStartSec > 0.05 || initialWordOffset) {
          await this.waitForAudioMetadata(el, controller.signal);
          if (seq !== this.playRequestSeq) return;
          const dur = Number.isFinite(el.duration) ? el.duration : 0;
          targetTime = resolveInitialTargetSec(dur);
          el.currentTime = Math.min(targetTime, Math.max(0, dur - 0.1));
        } else {
          el.currentTime = 0;
        }

        await el.play();
        if (seq !== this.playRequestSeq) {
          el.pause();
          return;
        }

        this.setState({
          status: 'playing',
          errorMessage: null,
          currentTime: el.currentTime || targetTime,
          duration: Number.isFinite(el.duration) ? el.duration : 0,
        });
        this.startBoundaryWatcher();
        void this.ensureAnalyzedTimings(
          entry.chapterId,
          entry.item,
          entry.language,
          entry.reciterId,
          blob
        );
      }

      this.schedulePrefetchForCurrent(index);
    } catch (err) {
      if (controller.signal.aborted || seq !== this.playRequestSeq) return;
      const rawMsg = err instanceof Error ? err.message : '';
      const isUnsupportedSource = /supported source|NotSupportedError|decode|MEDIA_ERR/i.test(rawMsg);
      if (isUnsupportedSource) {
        await deleteAudioClipFromCache(targetCacheKey);
      }
      const msg = isUnsupportedSource
        ? 'تعذر تشغيل ملف الصوت على هذا الجهاز. تم تنظيف النسخة المؤقتة، يُرجى المحاولة مجدداً.'
        : rawMsg || 'تعذر تشغيل الصوت حالياً. يُرجى المحاولة مجدداً.';
      this.clearBoundaryWatcher();
      this.setState({ status: 'error', errorMessage: msg });
    }
  }

  public async playSingle(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    label?: string,
    upcomingItems?: DhikrItem[]
  ): Promise<void> {
    const active = this.state.activeTrack;
    const isSame = active && active.chapterId === chapterId && active.dhikrId === item.id;

    if (isSame) {
      if (this.state.status === 'playing') {
        this.pause();
        return;
      }
      if (this.state.status === 'paused') {
        this.resume();
        return;
      }
      if (this.state.status === 'loading') {
        if (this.state.sequentialMode) return;
        this.stop();
        return;
      }
    }

    const selectedReciter = this.state.preferences.reciterId;
    const { effectiveReciterId, isFallback } = resolveEffectiveReciterId(
      selectedReciter,
      chapterId,
      item.id
    );
    this.queue = [
      {
        chapterId,
        item,
        language,
        label,
        reciterId: effectiveReciterId,
        fallbackFromReciterId: isFallback ? selectedReciter : undefined,
      },
    ];
    this.lookAheadQueue = (upcomingItems || []).map((nextItem) => {
      const resolved = resolveEffectiveReciterId(selectedReciter, chapterId, nextItem.id);
      return {
        chapterId,
        item: nextItem,
        language,
        label,
        reciterId: resolved.effectiveReciterId,
        fallbackFromReciterId: resolved.isFallback ? selectedReciter : undefined,
      };
    });
    this.setState({ sequentialMode: false, allChaptersMode: false, queue: this.queue });
    await this.playQueueIndex(0);
  }

  public async playSingleFromWord(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    wordOffset: { wordIdx: number; startSec?: number; startRatio: number },
    label?: string,
    upcomingItems?: DhikrItem[]
  ): Promise<void> {
    this.stopExactWord();
    this.endFingerSyncSession(false);

    const active = this.state.activeTrack;
    const isSame = active && active.chapterId === chapterId && active.dhikrId === item.id;

    if (isSame && (this.state.status === 'playing' || this.state.status === 'paused')) {
      const el = this.audioEl;
      const dur = el && Number.isFinite(el.duration) ? el.duration : this.state.duration || 0;
      const reciterId = active.reciterId || this.state.preferences.reciterId;
      const analyzed = this.getAnalyzedWordTimings(chapterId, item, language, reciterId);
      const exactStart = analyzed?.[wordOffset.wordIdx]?.startSec ?? wordOffset.startSec;

      if (exactStart !== undefined) {
        this.seek(Math.max(0, exactStart - this.activeClipStart));
      } else if (dur > 0) {
        const displayDur = Math.max(0, dur - this.activeClipStart);
        const span = Math.max(0.15, Math.min(1, active.mainTextRatio ?? 1));
        this.seek(wordOffset.startRatio * displayDur * span);
      }

      if (this.state.status === 'paused') {
        this.resume();
      }
      return;
    }

    const selectedReciter = this.state.preferences.reciterId;
    const { effectiveReciterId, isFallback } = resolveEffectiveReciterId(
      selectedReciter,
      chapterId,
      item.id
    );
    this.queue = [
      {
        chapterId,
        item,
        language,
        label,
        reciterId: effectiveReciterId,
        fallbackFromReciterId: isFallback ? selectedReciter : undefined,
      },
    ];
    this.lookAheadQueue = (upcomingItems || []).map((nextItem) => {
      const resolved = resolveEffectiveReciterId(selectedReciter, chapterId, nextItem.id);
      return {
        chapterId,
        item: nextItem,
        language,
        label,
        reciterId: resolved.effectiveReciterId,
        fallbackFromReciterId: resolved.isFallback ? selectedReciter : undefined,
      };
    });
    this.setState({ sequentialMode: false, allChaptersMode: false, queue: this.queue });
    await this.playQueueIndex(0, wordOffset);
  }

  public async prepareMediaExportAudio(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode
  ): Promise<{
    buffer: AudioBuffer | null;
    timings: AnalyzedWordTiming[] | null;
    clipStartSec: number;
    clipEndSec: number;
    mainTextRatio: number;
    reciterId: DhikrReciterId;
    playbackRate: number;
    blob: Blob | null;
  }> {
    const selectedReciter = this.state.preferences.reciterId;
    const { effectiveReciterId } = resolveEffectiveReciterId(
      selectedReciter,
      chapterId,
      item.id
    );
    let blob: Blob | null = null;
    try {
      blob = await this.fetchAndCacheBlob(
        chapterId,
        item,
        language,
        undefined,
        true,
        effectiveReciterId
      );
    } catch {
      blob = null;
    }
    const analyzed = await this.ensureAnalyzedTimings(
      chapterId,
      item,
      language,
      effectiveReciterId,
      blob ?? undefined
    );
    return {
      buffer: analyzed.buffer,
      timings: analyzed.timings,
      clipStartSec: analyzed.clipStartSec,
      clipEndSec: analyzed.clipEndSec,
      mainTextRatio: analyzed.mainTextRatio,
      reciterId: effectiveReciterId,
      playbackRate: Math.max(0.75, Math.min(1.5, this.state.preferences.playbackRate)),
      blob,
    };
  }

  public async playChapterSequentially(
    chapter: Chapter,
    language: LanguageCode,
    startIndex = 0
  ): Promise<void> {
    if (!chapter.items.length) return;
    const selectedReciter = this.state.preferences.reciterId;
    const chapterTitle = getTranslatedChapterTitle(chapter.title, language);
    const itemsQueue = chapter.items.map((item) => {
      const { effectiveReciterId, isFallback } = resolveEffectiveReciterId(
        selectedReciter,
        chapter.id,
        item.id
      );
      return {
        chapterId: chapter.id,
        item,
        language,
        label: chapterTitle,
        reciterId: effectiveReciterId,
        fallbackFromReciterId: isFallback ? selectedReciter : undefined,
      };
    });

    if (!itemsQueue.length) return;
    const safeStart = Math.max(0, Math.min(startIndex, itemsQueue.length - 1));
    const targetItem = itemsQueue[safeStart];
    if (
      this.state.sequentialMode &&
      !this.state.allChaptersMode &&
      this.state.activeTrack &&
      this.state.activeTrack.chapterId === targetItem.chapterId &&
      this.state.activeTrack.dhikrId === targetItem.item.id
    ) {
      if (this.state.status === 'playing' || this.state.status === 'loading') {
        return;
      }
      if (this.state.status === 'paused') {
        this.resume();
        return;
      }
    }

    this.queue = itemsQueue;
    this.lookAheadQueue = [];
    this.setState({ sequentialMode: true, allChaptersMode: false, queue: this.queue });
    await this.playQueueIndex(safeStart);
  }

  public async playAllChaptersSequentially(
    chapters: Chapter[],
    language: LanguageCode,
    startIndex = 0
  ): Promise<void> {
    const reciterId = this.state.preferences.reciterId;
    const flatQueue: typeof this.queue = [];

    for (const ch of chapters) {
      const chTitle = getTranslatedChapterTitle(ch.title, language);
      for (const item of ch.items) {
        if (reciterId === 'abbad' && !hasCalibratedDhikrTrack('abbad', ch.id, item.id)) {
          continue;
        }
        flatQueue.push({
          chapterId: ch.id,
          item,
          language,
          label: chTitle,
          reciterId,
        });
      }
    }

    if (!flatQueue.length) return;
    const safeStart = Math.max(0, Math.min(startIndex, flatQueue.length - 1));
    const targetItem = flatQueue[safeStart];
    if (
      this.state.allChaptersMode &&
      this.state.activeTrack &&
      this.state.activeTrack.chapterId === targetItem.chapterId &&
      this.state.activeTrack.dhikrId === targetItem.item.id
    ) {
      if (this.state.status === 'playing' || this.state.status === 'loading') {
        return;
      }
      if (this.state.status === 'paused') {
        this.resume();
        return;
      }
    }

    this.queue = flatQueue;
    this.setState({ sequentialMode: true, allChaptersMode: true, queue: this.queue });
    await this.playQueueIndex(safeStart);
  }

  public pause(): void {
    if (this.audioEl && this.state.status === 'playing') {
      this.audioEl.pause();
      this.clearBoundaryWatcher();
      this.setState({ status: 'paused' });
    }
  }

  public resume(): void {
    if (this.audioEl && this.state.status === 'paused') {
      this.audioEl.playbackRate = this.state.preferences.playbackRate;
      void this.audioEl
        .play()
        .then(() => {
          this.setState({ status: 'playing', errorMessage: null });
          this.startBoundaryWatcher();
        })
        .catch(() => {
          this.setState({ status: 'error', errorMessage: 'تعذر استئناف التشغيل.' });
        });
    }
  }

  public togglePlayPause(): void {
    if (this.state.status === 'playing') {
      this.pause();
    } else if (this.state.status === 'paused') {
      this.resume();
    }
  }

  public next(): void {
    if (!this.state.activeTrack || !this.queue.length) return;
    const nextIdx = this.state.activeTrack.index + 1;
    if (nextIdx < this.queue.length) {
      void this.playQueueIndex(nextIdx);
    }
  }

  public prev(): void {
    if (!this.state.activeTrack || !this.queue.length) return;
    const prevIdx = this.state.activeTrack.index - 1;
    if (prevIdx >= 0) {
      void this.playQueueIndex(prevIdx);
    }
  }

  public clearSleepTimer(): void {
    if (this.sleepTimerInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.sleepTimerInterval);
      this.sleepTimerInterval = null;
    }
    this.sleepTimerTargetEpoch = null;
    this.setState({
      sleepTimerOption: null,
      sleepTimerRemainingSec: null,
    });
  }

  public setSleepTimer(option: SleepTimerOption): void {
    this.clearSleepTimer();
    if (!option) return;

    if (option === 'end-of-chapter') {
      this.setState({
        sleepTimerOption: 'end-of-chapter',
        sleepTimerRemainingSec: null,
      });
      return;
    }

    const durationSec = option * 60;
    const targetEpoch = Date.now() + durationSec * 1000;
    this.sleepTimerTargetEpoch = targetEpoch;

    this.setState({
      sleepTimerOption: option,
      sleepTimerRemainingSec: durationSec,
    });

    if (typeof window !== 'undefined') {
      this.sleepTimerInterval = window.setInterval(() => {
        const remainingMs = Math.max(0, targetEpoch - Date.now());
        const remainingSec = Math.ceil(remainingMs / 1000);

        if (remainingSec <= 0) {
          this.clearSleepTimer();
          this.pause();
        } else {
          this.setState({
            sleepTimerRemainingSec: remainingSec,
          });
        }
      }, 1000);
    }
  }

  public setRepeatMode(mode: AudioRepeatMode): void {
    this.setState({ repeatMode: mode });
  }

  public toggleRepeatMode(): AudioRepeatMode {
    const next: AudioRepeatMode =
      this.state.repeatMode === 'off'
        ? 'single'
        : this.state.repeatMode === 'single'
        ? 'chapter'
        : 'off';
    this.setRepeatMode(next);
    return next;
  }

  public seek(displayTimeSec: number): void {
    const el = this.audioEl;
    if (!el || !this.state.activeTrack) return;
    const clipStart = this.activeClipStart > 0 ? this.activeClipStart : 0;
    const clipEnd =
      this.activeClipEnd > 0
        ? this.activeClipEnd
        : Number.isFinite(el.duration)
        ? el.duration
        : 0;
    const maxSpan =
      clipEnd > clipStart ? clipEnd - clipStart : Number.isFinite(el.duration) ? el.duration : 0;
    const clampedDisplay = Math.max(0, Math.min(maxSpan, displayTimeSec));
    const absoluteTarget = clipStart + clampedDisplay;

    try {
      el.currentTime = absoluteTarget;
      this.setState({
        currentTime: absoluteTarget,
      });
    } catch {
      // Ignore
    }
  }

  public seekBy(deltaSec: number): void {
    const el = this.audioEl;
    if (!el || !this.state.activeTrack) return;
    const clipStart = this.activeClipStart > 0 ? this.activeClipStart : 0;
    const currentAbsolute = el.currentTime || this.state.currentTime || clipStart;
    const currentDisplay = Math.max(0, currentAbsolute - clipStart);
    this.seek(currentDisplay + deltaSec);
  }

  public async jumpToQueueIndex(index: number): Promise<void> {
    if (index < 0 || index >= this.queue.length) return;
    const target = this.queue[index];
    if (
      this.state.activeTrack &&
      this.state.activeTrack.index === index &&
      this.state.activeTrack.chapterId === target.chapterId &&
      this.state.activeTrack.dhikrId === target.item.id
    ) {
      if (this.state.status === 'playing' || this.state.status === 'loading') {
        return;
      }
      if (this.state.status === 'paused') {
        this.resume();
        return;
      }
    }
    await this.playQueueIndex(index);
  }

  public stop(): void {
    this.stopExactWord();
    this.endFingerSyncSession(false);
    this.playRequestSeq += 1;
    this.boundaryHandledSeq = -1;
    this.clearBoundaryWatcher();
    this.clearSleepTimer();
    this.activeClipStart = 0;
    this.activeClipEnd = 0;
    this.fetchAbort?.abort();
    this.fetchAbort = null;
    this.cancelPrefetch();
    this.lookAheadQueue = [];
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl.removeAttribute('src');
      this.audioEl.load();
    }
    this.cleanupObjectUrl();
    this.queue = [];
    this.setState({
      status: 'idle',
      activeTrack: null,
      sequentialMode: false,
      allChaptersMode: false,
      errorMessage: null,
      currentTime: 0,
      duration: 0,
      queue: [],
      prefetchingKeys: new Set<string>(),
    });
  }

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      try {
        this.audioCtx = new Ctx();
      } catch {
        return null;
      }
    }
    return this.audioCtx;
  }

  private getAnalysisTimingKey(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    reciterId: DhikrReciterId
  ): {
    timingKey: string;
    cacheKey: string;
    effectiveReciterId: DhikrReciterId;
    clipStartSec: number;
    clipEndSec: number;
    mainTextRatio: number;
  } {
    const { effectiveReciterId } = resolveEffectiveReciterId(reciterId, chapterId, item.id);
    const cacheKey = this.getItemCacheKey(chapterId, item, language, effectiveReciterId);
    const bounds = getDhikrClipBounds(effectiveReciterId, chapterId, item.id);
    const clipStartSec = bounds?.clipStartSec ?? 0;
    const clipEndSec = bounds?.clipEndSec ?? 0;
    let mainTextRatio = 1;
    if (effectiveReciterId === 'ai') {
      const meaning = getDhikrMeaning(item.text, language);
      const mainNorm = normalizeArabicTextForSpeech(item.text);
      const fullSpoken = buildDhikrSpeechText(
        item,
        this.state.preferences,
        meaning,
        language
      );
      if (mainNorm.length > 0 && fullSpoken.length > mainNorm.length) {
        mainTextRatio = Math.max(0.2, Math.min(1, mainNorm.length / fullSpoken.length));
      }
    }
    const timingKey = `${cacheKey}:${effectiveReciterId}:${chapterId}:${item.id}:${mainTextRatio.toFixed(2)}`;
    return {
      timingKey,
      cacheKey,
      effectiveReciterId,
      clipStartSec,
      clipEndSec,
      mainTextRatio,
    };
  }

  private async decodeBlobToAudioBuffer(
    cacheKey: string,
    blob: Blob
  ): Promise<AudioBuffer | null> {
    const cached = this.decodedBufferCache.get(cacheKey);
    if (cached) {
      this.decodedBufferCache.delete(cacheKey);
      this.decodedBufferCache.set(cacheKey, cached);
      return cached;
    }

    const inFlight = this.inFlightDecodes.get(cacheKey);
    if (inFlight) return inFlight;

    const ctx = this.ensureAudioContext();
    if (!ctx) return null;

    const job = (async () => {
      try {
        const arr = await blob.arrayBuffer();
        const buffer = await ctx.decodeAudioData(arr);
        if (this.decodedBufferCache.size >= 6) {
          const oldestKey = this.decodedBufferCache.keys().next().value;
          if (oldestKey) this.decodedBufferCache.delete(oldestKey);
        }
        this.decodedBufferCache.set(cacheKey, buffer);
        return buffer;
      } catch {
        return null;
      }
    })();

    this.inFlightDecodes.set(cacheKey, job);
    try {
      return await job;
    } finally {
      if (this.inFlightDecodes.get(cacheKey) === job) {
        this.inFlightDecodes.delete(cacheKey);
      }
    }
  }

  private async ensureAnalyzedTimings(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    reciterId: DhikrReciterId = this.state.preferences.reciterId,
    preloadedBlob?: Blob,
    signal?: AbortSignal
  ): Promise<{
    buffer: AudioBuffer | null;
    timings: AnalyzedWordTiming[] | null;
    clipStartSec: number;
    clipEndSec: number;
    mainTextRatio: number;
  }> {
    const meta = this.getAnalysisTimingKey(chapterId, item, language, reciterId);
    const existingTimings = this.analyzedTimingsCache.get(meta.timingKey) ?? null;
    const existingBuffer = this.decodedBufferCache.get(meta.cacheKey) ?? null;
    if (existingTimings && existingBuffer) {
      return {
        buffer: existingBuffer,
        timings: existingTimings,
        clipStartSec: meta.clipStartSec,
        clipEndSec: meta.clipEndSec,
        mainTextRatio: meta.mainTextRatio,
      };
    }

    try {
      const blob =
        preloadedBlob ||
        (await this.fetchAndCacheBlob(
          chapterId,
          item,
          language,
          signal,
          true,
          meta.effectiveReciterId
        ));
      if (signal?.aborted) {
        return {
          buffer: null,
          timings: existingTimings,
          clipStartSec: meta.clipStartSec,
          clipEndSec: meta.clipEndSec,
          mainTextRatio: meta.mainTextRatio,
        };
      }

      const buffer = await this.decodeBlobToAudioBuffer(meta.cacheKey, blob);
      if (!buffer) {
        return {
          buffer: null,
          timings: existingTimings,
          clipStartSec: meta.clipStartSec,
          clipEndSec: meta.clipEndSec,
          mainTextRatio: meta.mainTextRatio,
        };
      }

      if (!existingTimings) {
        const { segments } = buildDhikrWordSegments(
          item.text,
          meta.effectiveReciterId,
          chapterId,
          item.id
        );
        const analyzed = analyzeAudioWordBoundaries(
          buffer,
          segments,
          meta.clipStartSec,
          meta.clipEndSec,
          meta.mainTextRatio
        );
        if (analyzed.length > 0) {
          this.analyzedTimingsCache.set(meta.timingKey, analyzed);
          this.setState({ timingsVersion: this.state.timingsVersion + 1 });
        }
        return {
          buffer,
          timings: analyzed,
          clipStartSec: meta.clipStartSec,
          clipEndSec: meta.clipEndSec,
          mainTextRatio: meta.mainTextRatio,
        };
      }

      return {
        buffer,
        timings: existingTimings,
        clipStartSec: meta.clipStartSec,
        clipEndSec: meta.clipEndSec,
        mainTextRatio: meta.mainTextRatio,
      };
    } catch {
      return {
        buffer: null,
        timings: existingTimings,
        clipStartSec: meta.clipStartSec,
        clipEndSec: meta.clipEndSec,
        mainTextRatio: meta.mainTextRatio,
      };
    }
  }

  public getAnalyzedWordTimings(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    reciterId: DhikrReciterId = this.state.preferences.reciterId
  ): AnalyzedWordTiming[] | null {
    const meta = this.getAnalysisTimingKey(chapterId, item, language, reciterId);
    return this.analyzedTimingsCache.get(meta.timingKey) ?? null;
  }

  public stopExactWord(): void {
    this.wordVoiceSeq += 1;
    if (this.wordVoiceRafId !== null && typeof window !== 'undefined') {
      window.cancelAnimationFrame(this.wordVoiceRafId);
      this.wordVoiceRafId = null;
    }
    if (this.wordVoiceTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(this.wordVoiceTimer);
      window.clearInterval(this.wordVoiceTimer);
      this.wordVoiceTimer = null;
    }
    const ctx = this.audioCtx;
    if (this.wordVoiceGain && ctx) {
      try {
        this.wordVoiceGain.gain.cancelScheduledValues(ctx.currentTime);
        this.wordVoiceGain.gain.setTargetAtTime(0, ctx.currentTime, 0.006);
      } catch {
        // Ignore
      }
      this.wordVoiceGain = null;
    }
    if (this.wordVoiceSource) {
      const src = this.wordVoiceSource;
      this.wordVoiceSource = null;
      window.setTimeout(() => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // Ignore
        }
      }, 24);
    }
    if (this.scrubAudioEl && !this.scrubSession && !this.scrubAudioEl.paused) {
      try {
        this.scrubAudioEl.pause();
      } catch {
        // Ignore
      }
    }
  }

  public async playExactWord(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    wordIdx: number,
    fallbackTiming?: { startSec?: number; endSec?: number; startRatio: number; endRatio: number },
    onComplete?: () => void
  ): Promise<void> {
    this.endFingerSyncSession(false);
    this.stopExactWord();
    const seq = ++this.wordVoiceSeq;

    // Pause live continuous playback so the tapped word is heard cleanly in isolation
    if (this.state.status === 'playing') {
      this.pause();
    }

    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const reciterId =
      this.state.activeTrack?.chapterId === chapterId &&
      this.state.activeTrack?.dhikrId === item.id &&
      this.state.activeTrack.reciterId
        ? this.state.activeTrack.reciterId
        : this.state.preferences.reciterId;

    const { buffer, timings, clipStartSec, clipEndSec, mainTextRatio } =
      await this.ensureAnalyzedTimings(chapterId, item, language, reciterId);

    if (seq !== this.wordVoiceSeq || !buffer || !ctx) {
      return;
    }

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (seq !== this.wordVoiceSeq) return;

    const exact = timings?.[wordIdx];
    let startSec = exact?.startSec ?? fallbackTiming?.startSec;
    let endSec = exact?.endSec ?? fallbackTiming?.endSec;

    if (startSec === undefined || endSec === undefined) {
      const spanEnd = clipEndSec > clipStartSec ? clipEndSec : buffer.duration;
      const span = Math.max(0.1, (spanEnd - clipStartSec) * mainTextRatio);
      startSec = clipStartSec + (fallbackTiming?.startRatio ?? 0) * span;
      endSec = clipStartSec + (fallbackTiming?.endRatio ?? 1) * span;
    }

    const safeStart = Math.max(0, Math.min(buffer.duration - 0.05, startSec));
    const safeEnd = Math.max(safeStart + 0.06, Math.min(buffer.duration, endSec));
    const rawDur = safeEnd - safeStart;
    const rate = Math.max(0.75, Math.min(1.5, this.state.preferences.playbackRate));
    const playDur = rawDur / rate;

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    const fadeIn = Math.min(0.008, playDur * 0.15);
    const fadeOut = Math.min(0.014, playDur * 0.25);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + fadeIn);
    gain.gain.setValueAtTime(1, Math.max(now + fadeIn, now + playDur - fadeOut));
    gain.gain.linearRampToValueAtTime(0.0001, now + playDur);

    source.connect(gain);
    gain.connect(ctx.destination);

    this.wordVoiceSource = source;
    this.wordVoiceGain = gain;

    source.onended = () => {
      try {
        source.disconnect();
        gain.disconnect();
      } catch {
        // Ignore
      }
      if (this.wordVoiceSource === source) {
        this.wordVoiceSource = null;
        this.wordVoiceGain = null;
      }
      if (seq === this.wordVoiceSeq) {
        onComplete?.();
      }
    };

    try {
      source.start(now, safeStart, rawDur + 0.015);
      source.stop(now + playDur + 0.012);
    } catch {
      onComplete?.();
    }
  }

  public async playExactRange(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    startWordIdx: number,
    endWordIdx: number,
    fallbackRangeTiming?: {
      startSec?: number;
      endSec?: number;
      startRatio: number;
      endRatio: number;
    },
    onProgress?: (
      absTime: number,
      duration: number,
      clipStart: number,
      clipEnd: number
    ) => void,
    onComplete?: () => void
  ): Promise<void> {
    const fromIdx = Math.max(0, Math.min(startWordIdx, endWordIdx));
    const toIdx = Math.max(fromIdx, Math.max(startWordIdx, endWordIdx));

    this.endFingerSyncSession(false);
    this.stopExactWord();
    const seq = ++this.wordVoiceSeq;

    // Pause live continuous playback so the drawn passage is read cleanly in isolation
    if (this.state.status === 'playing') {
      this.pause();
    }

    const ctx = this.ensureAudioContext();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    const reciterId =
      this.state.activeTrack?.chapterId === chapterId &&
      this.state.activeTrack?.dhikrId === item.id &&
      this.state.activeTrack.reciterId
        ? this.state.activeTrack.reciterId
        : this.state.preferences.reciterId;

    const { buffer, timings, clipStartSec, clipEndSec, mainTextRatio } =
      await this.ensureAnalyzedTimings(chapterId, item, language, reciterId);

    if (seq !== this.wordVoiceSeq) {
      return;
    }

    const startTiming = timings?.[fromIdx];
    const endTiming = timings?.[toIdx];

    if (buffer && ctx) {
      if (ctx.state === 'suspended') {
        try {
          await ctx.resume();
        } catch {
          onComplete?.();
          return;
        }
      }
      if (seq !== this.wordVoiceSeq) return;

      const spanEnd = clipEndSec > clipStartSec ? clipEndSec : buffer.duration;
      const span = Math.max(0.1, (spanEnd - clipStartSec) * mainTextRatio);

      const rawStart =
        startTiming?.startSec ??
        fallbackRangeTiming?.startSec ??
        clipStartSec + (fallbackRangeTiming?.startRatio ?? 0) * span;
      const rawEnd =
        endTiming?.endSec ??
        fallbackRangeTiming?.endSec ??
        clipStartSec + (fallbackRangeTiming?.endRatio ?? 1) * span;

      const safeStart = Math.max(0, Math.min(buffer.duration - 0.05, rawStart));
      const safeEnd = Math.max(safeStart + 0.08, Math.min(buffer.duration, rawEnd));
      const rawDur = safeEnd - safeStart;
      const rate = Math.max(0.75, Math.min(1.5, this.state.preferences.playbackRate));
      const playDur = rawDur / rate;

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;

      const gain = ctx.createGain();
      const now = ctx.currentTime;
      const fadeIn = Math.min(0.01, playDur * 0.12);
      const fadeOut = Math.min(0.02, playDur * 0.2);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(1, now + fadeIn);
      gain.gain.setValueAtTime(1, Math.max(now + fadeIn, now + playDur - fadeOut));
      gain.gain.linearRampToValueAtTime(0.0001, now + playDur);

      source.connect(gain);
      gain.connect(ctx.destination);

      this.wordVoiceSource = source;
      this.wordVoiceGain = gain;

      if (typeof window !== 'undefined') {
        const tick = () => {
          if (seq !== this.wordVoiceSeq || this.wordVoiceSource !== source) {
            this.wordVoiceRafId = null;
            return;
          }
          const elapsed = Math.max(0, ctx.currentTime - now);
          const absCur = Math.min(safeEnd, safeStart + elapsed * rate);
          onProgress?.(absCur, buffer.duration, clipStartSec, clipEndSec);
          if (absCur < safeEnd) {
            this.wordVoiceRafId = window.requestAnimationFrame(tick);
          } else {
            this.wordVoiceRafId = null;
          }
        };
        this.wordVoiceRafId = window.requestAnimationFrame(tick);
      }

      source.onended = () => {
        if (this.wordVoiceRafId !== null && typeof window !== 'undefined') {
          window.cancelAnimationFrame(this.wordVoiceRafId);
          this.wordVoiceRafId = null;
        }
        try {
          source.disconnect();
          gain.disconnect();
        } catch {
          // Ignore
        }
        if (this.wordVoiceSource === source) {
          this.wordVoiceSource = null;
          this.wordVoiceGain = null;
        }
        if (seq === this.wordVoiceSeq) {
          onComplete?.();
        }
      };

      try {
        source.start(now, safeStart, rawDur + 0.018);
        source.stop(now + playDur + 0.015);
        onProgress?.(safeStart, buffer.duration, clipStartSec, clipEndSec);
      } catch {
        onComplete?.();
      }
      return;
    }

    // Fallback via HTMLAudioElement if Web Audio decoding was unavailable
    const el = await this.prepareScrubAudio(chapterId, item, language);
    if (!el || seq !== this.wordVoiceSeq) {
      if (seq === this.wordVoiceSeq) onComplete?.();
      return;
    }

    const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
    const fbClipStart = this.scrubClipStart;
    const fbClipEnd = this.scrubClipEnd;
    const fbSpanEnd = fbClipEnd > fbClipStart ? fbClipEnd : dur;
    const fbSpan = Math.max(0.1, (fbSpanEnd - fbClipStart) * this.scrubMainTextRatio);

    const rawStart =
      startTiming?.startSec ??
      fallbackRangeTiming?.startSec ??
      fbClipStart + (fallbackRangeTiming?.startRatio ?? 0) * fbSpan;
    const rawEnd =
      endTiming?.endSec ??
      fallbackRangeTiming?.endSec ??
      fbClipStart + (fallbackRangeTiming?.endRatio ?? 1) * fbSpan;

    const safeStart = dur > 0 ? Math.max(0, Math.min(dur - 0.05, rawStart)) : 0;
    const safeEnd = dur > 0 ? Math.max(safeStart + 0.08, Math.min(dur, rawEnd)) : 0;

    if (dur > 0) {
      try {
        el.currentTime = safeStart;
      } catch {
        // Ignore seek errors
      }
    }
    el.playbackRate = Math.max(0.75, Math.min(1.5, this.state.preferences.playbackRate));

    try {
      await el.play();
    } catch {
      if (seq === this.wordVoiceSeq) onComplete?.();
      return;
    }

    if (seq !== this.wordVoiceSeq) {
      el.pause();
      return;
    }

    onProgress?.(el.currentTime || safeStart, dur, fbClipStart, fbClipEnd);

    if (typeof window !== 'undefined') {
      this.wordVoiceTimer = window.setInterval(() => {
        if (seq !== this.wordVoiceSeq) {
          if (this.wordVoiceTimer !== null) {
            window.clearInterval(this.wordVoiceTimer);
            this.wordVoiceTimer = null;
          }
          return;
        }
        const cur = el.currentTime || 0;
        onProgress?.(cur, dur, fbClipStart, fbClipEnd);
        if (el.ended || el.paused || (safeEnd > 0 && cur >= safeEnd)) {
          el.pause();
          if (this.wordVoiceTimer !== null) {
            window.clearInterval(this.wordVoiceTimer);
            this.wordVoiceTimer = null;
          }
          if (seq === this.wordVoiceSeq) {
            onComplete?.();
          }
        }
      }, 20);
    }
  }

  private stopWebAudioFingerSource(): void {
    const session = this.scrubSession;
    if (!session) return;
    if (session.waRafId !== undefined && typeof window !== 'undefined') {
      window.cancelAnimationFrame(session.waRafId);
      session.waRafId = undefined;
    }
    const ctx = this.audioCtx;
    if (session.waGain && ctx) {
      try {
        session.waGain.gain.cancelScheduledValues(ctx.currentTime);
        session.waGain.gain.setTargetAtTime(0, ctx.currentTime, 0.006);
      } catch {
        // Ignore
      }
      session.waGain = undefined;
    }
    if (session.waSource) {
      const src = session.waSource;
      session.waSource = undefined;
      window.setTimeout(() => {
        try {
          src.stop();
          src.disconnect();
        } catch {
          // Ignore
        }
      }, 22);
    }
    session.waPlaying = false;
  }

  private startWebAudioFingerWord(
    session: NonNullable<DhikrAudioController['scrubSession']>,
    startSec: number,
    endSec: number
  ): void {
    const ctx = this.ensureAudioContext();
    const buf = session.buffer;
    if (!ctx || !buf) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }

    this.stopWebAudioFingerSource();

    const safeStart = Math.max(0, Math.min(buf.duration - 0.04, startSec));
    const safeEnd = Math.max(safeStart + 0.05, Math.min(buf.duration, endSec));
    const rate = Math.max(0.75, Math.min(1.5, this.state.preferences.playbackRate));

    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.playbackRate.value = rate;

    const gain = ctx.createGain();
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + 0.008);

    source.connect(gain);
    gain.connect(ctx.destination);

    session.waSource = source;
    session.waGain = gain;
    session.waStartCtxTime = now;
    session.waOffsetSec = safeStart;
    session.waRate = rate;
    session.waPlaying = true;
    session.waHoldingEnd = false;
    session.waTargetEndSec = safeEnd;

    try {
      source.start(now, safeStart);
    } catch {
      session.waPlaying = false;
      return;
    }

    const tick = () => {
      if (this.scrubSession !== session || !session.waPlaying) return;
      const curTime = ctx.currentTime;
      const absCur = Math.min(
        session.duration,
        session.waOffsetSec + (curTime - session.waStartCtxTime) * session.waRate
      );

      if (!session.waHoldingEnd && absCur >= session.waTargetEndSec) {
        session.waHoldingEnd = true;
        if (session.waGain) {
          try {
            session.waGain.gain.cancelScheduledValues(curTime);
            session.waGain.gain.setTargetAtTime(0, curTime, 0.007);
          } catch {
            // Ignore
          }
        }
        const src = session.waSource;
        session.waSource = undefined;
        session.waGain = undefined;
        session.waPlaying = false;
        window.setTimeout(() => {
          try {
            src?.stop();
            src?.disconnect();
          } catch {
            // Ignore
          }
        }, 24);
        if (session.usingMainEl) {
          this.setState({ currentTime: session.waTargetEndSec });
        }
        session.onProgress?.(
          session.waTargetEndSec,
          session.duration,
          session.clipStart,
          session.clipEnd
        );
        return;
      }

      if (session.usingMainEl) {
        this.setState({ currentTime: absCur });
      }
      session.onProgress?.(absCur, session.duration, session.clipStart, session.clipEnd);
      session.waRafId = window.requestAnimationFrame(tick);
    };

    session.waRafId = window.requestAnimationFrame(tick);
  }

  private ensureScrubAudioEl(): HTMLAudioElement {
    if (!this.scrubAudioEl) {
      const el = new Audio();
      el.preload = 'auto';
      this.scrubAudioEl = el;
    }
    return this.scrubAudioEl;
  }

  private cleanupScrubAudio(): void {
    if (this.scrubAudioEl) {
      this.scrubAudioEl.pause();
      this.scrubAudioEl.removeAttribute('src');
      this.scrubAudioEl.load();
    }
    if (this.scrubObjectUrl) {
      URL.revokeObjectURL(this.scrubObjectUrl);
      this.scrubObjectUrl = null;
    }
    this.scrubCacheKey = null;
    this.scrubClipStart = 0;
    this.scrubClipEnd = 0;
    this.scrubMainTextRatio = 1;
  }

  private clearScrubWatcher(): void {
    if (this.scrubWatcherTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.scrubWatcherTimer);
      this.scrubWatcherTimer = null;
    }
  }

  private resolveScrubWordBounds(
    elDuration: number,
    session: NonNullable<DhikrAudioController['scrubSession']>
  ): { startSec: number; endSec: number } {
    if (session.activeWordStartSec !== undefined && session.activeWordEndSec !== undefined) {
      return {
        startSec: session.activeWordStartSec,
        endSec: session.activeWordEndSec,
      };
    }
    const dur = Number.isFinite(elDuration) && elDuration > 0 ? elDuration : session.duration;
    const clipStart = session.clipStart;
    const clipEnd = session.clipEnd;
    const spanEnd = clipEnd > clipStart ? clipEnd : dur;
    const mainSpan = Math.max(0.1, (spanEnd - clipStart) * session.mainTextRatio);
    return {
      startSec: clipStart + session.wordStartRatio * mainSpan,
      endSec: clipStart + session.wordEndRatio * mainSpan,
    };
  }

  private startScrubWatcher(el: HTMLAudioElement): void {
    this.clearScrubWatcher();
    if (typeof window === 'undefined') return;
    this.scrubWatcherTimer = window.setInterval(() => {
      const session = this.scrubSession;
      if (!session || session.buffer) {
        this.clearScrubWatcher();
        return;
      }
      const dur = Number.isFinite(el.duration) ? el.duration : 0;
      const cur = el.currentTime || 0;
      const { endSec } = this.resolveScrubWordBounds(dur, session);

      // Hold gently at the end of the traced word until the finger moves onto the next word
      if (!el.paused && endSec > 0 && cur >= endSec + 0.015) {
        el.pause();
      }

      if (session.usingMainEl) {
        this.setState({ currentTime: cur });
      }
      session.onProgress?.(cur, dur, session.clipStart, session.clipEnd);
    }, 18);
  }

  private async prepareScrubAudio(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    signal?: AbortSignal
  ): Promise<HTMLAudioElement | null> {
    const selectedReciter = this.state.preferences.reciterId;
    const { effectiveReciterId } = resolveEffectiveReciterId(
      selectedReciter,
      chapterId,
      item.id
    );
    const targetCacheKey = this.getItemCacheKey(
      chapterId,
      item,
      language,
      effectiveReciterId
    );
    const el = this.ensureScrubAudioEl();

    if (
      this.scrubCacheKey === targetCacheKey &&
      this.scrubObjectUrl &&
      el.readyState >= 1 &&
      Number.isFinite(el.duration) &&
      el.duration > 0
    ) {
      return el;
    }

    const meta = this.getAnalysisTimingKey(chapterId, item, language, selectedReciter);

    try {
      const blob = await this.fetchAndCacheBlob(
        chapterId,
        item,
        language,
        signal,
        true,
        effectiveReciterId
      );
      if (signal?.aborted) return null;

      void this.ensureAnalyzedTimings(chapterId, item, language, selectedReciter, blob, signal);

      this.cleanupScrubAudio();
      const objUrl = URL.createObjectURL(blob);
      this.scrubObjectUrl = objUrl;
      this.scrubCacheKey = targetCacheKey;
      this.scrubClipStart = meta.clipStartSec;
      this.scrubClipEnd = meta.clipEndSec;
      this.scrubMainTextRatio = meta.mainTextRatio;
      el.src = objUrl;
      el.playbackRate = this.state.preferences.playbackRate;
      const ac = new AbortController();
      if (signal) {
        signal.addEventListener('abort', () => ac.abort(), { once: true });
      }
      await this.waitForAudioMetadata(el, ac.signal);
      return el;
    } catch {
      return null;
    }
  }

  public async preloadForFingerSync(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode
  ): Promise<void> {
    const isSame =
      this.state.activeTrack?.chapterId === chapterId &&
      this.state.activeTrack?.dhikrId === item.id;
    const reciterId =
      isSame && this.state.activeTrack?.reciterId
        ? this.state.activeTrack.reciterId
        : this.state.preferences.reciterId;

    await Promise.all([
      this.ensureAnalyzedTimings(chapterId, item, language, reciterId),
      isSame && this.audioEl && this.audioEl.readyState >= 1
        ? Promise.resolve(null)
        : this.prepareScrubAudio(chapterId, item, language),
    ]);
  }

  public beginFingerSyncSession(
    chapterId: number,
    item: DhikrItem,
    language: LanguageCode,
    wordTiming: { startSec?: number; endSec?: number; startRatio: number; endRatio: number },
    onProgress?: (absTime: number, duration: number, clipStart: number, clipEnd: number) => void
  ): 'live-playing' | 'finger-sync' {
    this.stopExactWord();
    const isSameTrack =
      this.state.activeTrack?.chapterId === chapterId &&
      this.state.activeTrack?.dhikrId === item.id;

    if (isSameTrack && this.state.status === 'playing') {
      return 'live-playing';
    }

    this.endFingerSyncSession(false);
    const seq = ++this.scrubSeq;
    const isPausedOnSame =
      isSameTrack && this.state.status === 'paused' && Boolean(this.audioEl);

    const reciterId =
      isSameTrack && this.state.activeTrack?.reciterId
        ? this.state.activeTrack.reciterId
        : this.state.preferences.reciterId;
    const meta = this.getAnalysisTimingKey(chapterId, item, language, reciterId);
    const cachedBuffer = this.decodedBufferCache.get(meta.cacheKey);
    const originTime =
      isPausedOnSame && this.audioEl
        ? this.audioEl.currentTime || this.state.currentTime || this.activeClipStart
        : 0;

    // Fast path: sample-accurate Web Audio PCM buffer already decoded & analyzed
    if (cachedBuffer) {
      const ctx = this.ensureAudioContext();
      if (ctx && ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const session: NonNullable<DhikrAudioController['scrubSession']> = {
        usingMainEl: isPausedOnSame,
        originTime,
        activeWordStartSec: wordTiming.startSec,
        activeWordEndSec: wordTiming.endSec,
        wordStartRatio: wordTiming.startRatio,
        wordEndRatio: wordTiming.endRatio,
        onProgress,
        buffer: cachedBuffer,
        duration: cachedBuffer.duration,
        clipStart: meta.clipStartSec,
        clipEnd: meta.clipEndSec,
        mainTextRatio: meta.mainTextRatio,
        waStartCtxTime: 0,
        waOffsetSec: 0,
        waRate: 1,
        waPlaying: false,
        waTargetEndSec: 0,
        waHoldingEnd: false,
      };
      this.scrubSession = session;
      const { startSec, endSec } = this.resolveScrubWordBounds(cachedBuffer.duration, session);
      this.startWebAudioFingerWord(session, startSec, endSec);
      onProgress?.(startSec, cachedBuffer.duration, meta.clipStartSec, meta.clipEndSec);
      return 'finger-sync';
    }

    // Fallback path if buffer is still fetching/decoding
    if (isPausedOnSame && this.audioEl) {
      const el = this.audioEl;
      const dur = Number.isFinite(el.duration) ? el.duration : 0;
      const session: NonNullable<DhikrAudioController['scrubSession']> = {
        usingMainEl: true,
        originTime,
        activeWordStartSec: wordTiming.startSec,
        activeWordEndSec: wordTiming.endSec,
        wordStartRatio: wordTiming.startRatio,
        wordEndRatio: wordTiming.endRatio,
        onProgress,
        duration: dur,
        clipStart: this.activeClipStart,
        clipEnd: this.activeClipEnd,
        mainTextRatio: this.state.activeTrack?.mainTextRatio ?? 1,
        waStartCtxTime: 0,
        waOffsetSec: 0,
        waRate: 1,
        waPlaying: false,
        waTargetEndSec: 0,
        waHoldingEnd: false,
      };
      this.scrubSession = session;
      const { startSec } = this.resolveScrubWordBounds(dur, session);
      if (dur > 0) {
        try {
          el.currentTime = Math.max(0, Math.min(dur - 0.05, startSec));
        } catch {
          // Ignore seek errors
        }
      }
      el.playbackRate = this.state.preferences.playbackRate;
      void el.play().catch(() => {});
      this.startScrubWatcher(el);
      onProgress?.(el.currentTime || startSec, dur, this.activeClipStart, this.activeClipEnd);
      void this.ensureAnalyzedTimings(chapterId, item, language, reciterId);
      return 'finger-sync';
    }

    const session: NonNullable<DhikrAudioController['scrubSession']> = {
      usingMainEl: false,
      originTime: 0,
      activeWordStartSec: wordTiming.startSec,
      activeWordEndSec: wordTiming.endSec,
      wordStartRatio: wordTiming.startRatio,
      wordEndRatio: wordTiming.endRatio,
      onProgress,
      duration: 0,
      clipStart: meta.clipStartSec,
      clipEnd: meta.clipEndSec,
      mainTextRatio: meta.mainTextRatio,
      waStartCtxTime: 0,
      waOffsetSec: 0,
      waRate: 1,
      waPlaying: false,
      waTargetEndSec: 0,
      waHoldingEnd: false,
    };
    this.scrubSession = session;

    const controller = new AbortController();
    this.scrubAbort = controller;

    void this.ensureAnalyzedTimings(
      chapterId,
      item,
      language,
      reciterId,
      undefined,
      controller.signal
    ).then((res) => {
      if (seq !== this.scrubSeq || this.scrubSession !== session || controller.signal.aborted) {
        return;
      }
      if (res.buffer) {
        session.buffer = res.buffer;
        session.duration = res.buffer.duration;
        const { startSec, endSec } = this.resolveScrubWordBounds(res.buffer.duration, session);
        this.startWebAudioFingerWord(session, startSec, endSec);
        session.onProgress?.(startSec, res.buffer.duration, session.clipStart, session.clipEnd);
        return;
      }
      void this.prepareScrubAudio(chapterId, item, language, controller.signal).then((el) => {
        if (!el || seq !== this.scrubSeq || this.scrubSession !== session || controller.signal.aborted) {
          return;
        }
        const dur = Number.isFinite(el.duration) ? el.duration : 0;
        session.duration = dur;
        session.clipStart = this.scrubClipStart;
        session.clipEnd = this.scrubClipEnd;
        const { startSec } = this.resolveScrubWordBounds(dur, session);
        if (dur > 0) {
          try {
            el.currentTime = Math.max(0, Math.min(dur - 0.05, startSec));
          } catch {
            // Ignore
          }
        }
        el.playbackRate = this.state.preferences.playbackRate;
        void el
          .play()
          .then(() => {
            if (seq !== this.scrubSeq || this.scrubSession !== session) {
              el.pause();
              return;
            }
            this.startScrubWatcher(el);
            session.onProgress?.(
              el.currentTime || startSec,
              dur,
              session.clipStart,
              session.clipEnd
            );
          })
          .catch(() => {});
      });
    });

    return 'finger-sync';
  }

  public updateFingerSyncWord(wordTiming: {
    startSec?: number;
    endSec?: number;
    startRatio: number;
    endRatio: number;
  }): void {
    const session = this.scrubSession;
    if (!session) return;

    session.activeWordStartSec = wordTiming.startSec;
    session.activeWordEndSec = wordTiming.endSec;
    session.wordStartRatio = wordTiming.startRatio;
    session.wordEndRatio = wordTiming.endRatio;

    if (session.buffer && this.audioCtx) {
      const { startSec, endSec } = this.resolveScrubWordBounds(session.buffer.duration, session);
      const ctx = this.audioCtx;
      const curAbs = session.waPlaying
        ? Math.min(
            session.duration,
            session.waOffsetSec + (ctx.currentTime - session.waStartCtxTime) * session.waRate
          )
        : -1;

      if (
        session.waPlaying &&
        !session.waHoldingEnd &&
        curAbs >= startSec - 0.14 &&
        curAbs <= endSec + 0.03
      ) {
        // Finger moved seamlessly forward onto adjacent word: extend boundary without clicking
        session.waTargetEndSec = endSec;
      } else {
        this.startWebAudioFingerWord(session, startSec, endSec);
      }
      return;
    }

    const el = session.usingMainEl ? this.audioEl : this.scrubAudioEl;
    if (!el || el.readyState < 1 || !Number.isFinite(el.duration) || el.duration <= 0) {
      return;
    }

    const { startSec, endSec } = this.resolveScrubWordBounds(el.duration, session);
    const cur = el.currentTime || 0;

    // Seek cleanly whenever the finger moves out of the current spoken window
    if (cur < startSec - 0.12 || cur > endSec + 0.08) {
      try {
        el.currentTime = Math.max(0, Math.min(el.duration - 0.05, startSec));
      } catch {
        // Ignore
      }
    }

    if (el.paused) {
      el.playbackRate = this.state.preferences.playbackRate;
      void el.play().catch(() => {});
    }

    if (session.usingMainEl) {
      this.setState({ currentTime: el.currentTime || 0 });
    }
    session.onProgress?.(el.currentTime || 0, el.duration, session.clipStart, session.clipEnd);
  }

  public endFingerSyncSession(restoreOrigin = true): void {
    this.scrubSeq += 1;
    this.scrubAbort?.abort();
    this.scrubAbort = null;
    this.clearScrubWatcher();
    this.stopWebAudioFingerSource();

    const session = this.scrubSession;
    this.scrubSession = null;
    if (!session) return;

    if (session.usingMainEl && this.audioEl) {
      this.audioEl.pause();
      if (restoreOrigin) {
        try {
          this.audioEl.currentTime = session.originTime;
        } catch {
          // Ignore
        }
        this.setState({ status: 'paused', currentTime: session.originTime });
      }
    } else if (this.scrubAudioEl) {
      this.scrubAudioEl.pause();
      if (restoreOrigin) {
        try {
          this.scrubAudioEl.currentTime = this.scrubClipStart;
        } catch {
          // Ignore
        }
      }
    }
  }

  public clearError(): void {
    this.setState({ errorMessage: null, status: 'idle', downloadSummary: null });
  }

  public async downloadChapterOffline(chapter: Chapter, language: LanguageCode): Promise<void> {
    if (this.state.downloadState?.active) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setState({
        errorMessage: 'يُرجى الاتصال بالإنترنت لتنزيل مقاطع الباب وحفظها على الجهاز.',
      });
      return;
    }

    const targetReciter = this.state.preferences.reciterId;

    // Deduplicate by unique audio key within chapter (only recorded tracks for Fares Abbad)
    const seenKeys = new Set<string>();
    const uniqueItems: DhikrItem[] = [];
    for (const item of chapter.items) {
      if (targetReciter === 'abbad' && !hasCalibratedDhikrTrack('abbad', chapter.id, item.id)) {
        continue;
      }
      const k = this.getItemCacheKey(chapter.id, item, language, targetReciter);
      if (seenKeys.has(k)) continue;
      seenKeys.add(k);
      uniqueItems.push(item);
    }

    const total = uniqueItems.length;
    if (total === 0) return;

    this.cancelPrefetch();
    this.downloadAbort?.abort();
    const controller = new AbortController();
    this.downloadAbort = controller;

    const chapterTitle = getTranslatedChapterTitle(chapter.title, language);
    this.setState({
      errorMessage: null,
      downloadSummary: null,
      downloadState: {
        scope: 'chapter',
        chapterId: chapter.id,
        done: 0,
        total,
        failed: 0,
        currentLabel: chapterTitle,
        active: true,
      },
    });

    const waitAbortable = (ms: number, signal: AbortSignal): Promise<void> =>
      new Promise((resolve) => {
        if (signal.aborted) {
          resolve();
          return;
        }
        const timer = setTimeout(() => {
          signal.removeEventListener('abort', onAbort);
          resolve();
        }, ms);
        const onAbort = () => {
          clearTimeout(timer);
          resolve();
        };
        signal.addEventListener('abort', onAbort, { once: true });
      });

    let done = 0;
    let failed = 0;
    let lastErrMsg: string | null = null;
    let dailyQuotaHitMessage: string | null = null;

    try {
      for (let i = 0; i < total; i++) {
        if (controller.signal.aborted || dailyQuotaHitMessage) break;
        const item = uniqueItems[i];
        let saved = false;
        let lastWasServerMiss = false;

        for (let attempt = 0; attempt < 3; attempt++) {
          if (controller.signal.aborted || dailyQuotaHitMessage) break;
          try {
            await this.fetchAndCacheBlob(
              chapter.id,
              item,
              language,
              controller.signal,
              true,
              targetReciter,
              (hit) => {
                lastWasServerMiss = !hit;
              }
            );
            saved = true;
            break;
          } catch (err) {
            if (controller.signal.aborted) break;
            const typed = err as Error & { code?: string; retryAfterMs?: number };
            if (typed?.code === 'daily_quota') {
              dailyQuotaHitMessage =
                typed.message ||
                'تم بلوغ الحد اليومي المجاني للصوت الذكي مؤقتاً. يمكنك الاستماع فوراً بأحد القراء الآخرين.';
              controller.abort();
              break;
            }
            lastErrMsg =
              typed instanceof Error
                ? typed.message
                : 'تعذر حفظ بعض مقاطع الباب حالياً.';
            if (attempt < 2) {
              const waitMs =
                typed?.code === 'rate_limit'
                  ? typed.retryAfterMs || 15_000
                  : 2000 * (attempt + 1);
              if (typed?.code === 'rate_limit') {
                this.setState({
                  downloadState: {
                    scope: 'chapter',
                    chapterId: chapter.id,
                    done,
                    total,
                    failed,
                    currentLabel: chapterTitle,
                    waitingRateLimit: true,
                    active: true,
                  },
                });
              }
              await waitAbortable(waitMs, controller.signal);
            }
          }
        }

        if (controller.signal.aborted || dailyQuotaHitMessage) break;
        if (saved) done += 1;
        else failed += 1;

        this.setState({
          downloadState: {
            scope: 'chapter',
            chapterId: chapter.id,
            done,
            total,
            failed,
            currentLabel: chapterTitle,
            active: true,
          },
        });

        if (targetReciter === 'ai' && lastWasServerMiss && i + 1 < total) {
          await waitAbortable(1000, controller.signal);
        }
      }

      if (!controller.signal.aborted) {
        await this.refreshChapterCacheFlags(chapter, language);
      }

      if (dailyQuotaHitMessage) {
        this.setState({
          downloadState: null,
          downloadSummary: { failed: Math.max(0, total - done), scope: 'chapter' },
          errorMessage: dailyQuotaHitMessage,
        });
      } else if (!controller.signal.aborted) {
        this.setState({
          downloadState: null,
          downloadSummary: failed > 0 ? { failed, scope: 'chapter' } : null,
          errorMessage: done === 0 && failed > 0 ? lastErrMsg : null,
        });
      } else {
        this.setState({ downloadState: null });
      }
    } finally {
      this.downloadAbort = null;
      void this.refreshCacheStats();
    }
  }

  public async downloadAllAudioOffline(
    chapters: Chapter[],
    language: LanguageCode
  ): Promise<void> {
    if (this.state.downloadState?.active) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.setState({
        errorMessage: 'يُرجى الاتصال بالإنترنت لتنزيل جميع المقاطع الصوتية وحفظها على الجهاز.',
      });
      return;
    }

    const targetReciter = this.state.preferences.reciterId;
    // Deduplicate all items to the unique studio MP3 tracks for the selected reciter
    const seenTrackKeys = new Set<string>();
    const entries: Array<{
      chapterId: number;
      chapterTitle: string;
      item: DhikrItem;
      cacheKey: string;
    }> = [];
    for (const ch of chapters) {
      const chapterTitle = getTranslatedChapterTitle(ch.title, language);
      for (const item of ch.items) {
        if (targetReciter === 'abbad' && !hasCalibratedDhikrTrack('abbad', ch.id, item.id)) {
          continue;
        }
        const cacheKey = this.getItemCacheKey(ch.id, item, language, targetReciter);
        if (seenTrackKeys.has(cacheKey)) continue;
        seenTrackKeys.add(cacheKey);
        entries.push({ chapterId: ch.id, chapterTitle, item, cacheKey });
      }
    }
    const total = entries.length;
    if (total === 0) return;

    this.cancelPrefetch();
    this.downloadAbort?.abort();
    const controller = new AbortController();
    this.downloadAbort = controller;

    let done = 0;
    let failed = 0;
    const pending: typeof entries = [];

    this.setState({
      errorMessage: null,
      downloadSummary: null,
      downloadState: {
        scope: 'all',
        done: 0,
        total,
        failed: 0,
        currentLabel: entries[0].chapterTitle,
        active: true,
      },
    });

    // Skip already-cached clips immediately using a single IndexedDB key scan
    const storedKeys = await getAllCachedAudioKeys();
    for (const entry of entries) {
      if (storedKeys.has(entry.cacheKey)) {
        done += 1;
      } else {
        pending.push(entry);
      }
    }

    if (controller.signal.aborted || pending.length === 0) {
      this.setState({ downloadState: null, downloadSummary: { failed: 0, scope: 'all' } });
      this.downloadAbort = null;
      return;
    }

    this.setState({
      downloadState: {
        scope: 'all',
        done,
        total,
        failed: 0,
        currentLabel: pending[0].chapterTitle,
        active: true,
      },
    });

    // Gentle concurrency: 1 for AI TTS generation (respects API limits), 3 for studio MP3s
    const CONCURRENCY = targetReciter === 'ai' ? 1 : 3;
    let cursor = 0;

    let dailyQuotaHitMessage: string | null = null;
    let lastErrorMessage: string | null = null;
    let newlySaved = 0;

    const waitAbortable = (ms: number, signal: AbortSignal): Promise<void> =>
      new Promise((resolve) => {
        if (signal.aborted) {
          resolve();
          return;
        }
        const timer = setTimeout(() => {
          signal.removeEventListener('abort', onAbort);
          resolve();
        }, ms);
        const onAbort = () => {
          clearTimeout(timer);
          resolve();
        };
        signal.addEventListener('abort', onAbort, { once: true });
      });

    const worker = async () => {
      while (!controller.signal.aborted && !dailyQuotaHitMessage) {
        const idx = cursor++;
        if (idx >= pending.length) break;
        const entry = pending[idx];

        let saved = false;
        let lastWasServerMiss = false;
        for (let attempt = 0; attempt < 3; attempt++) {
          if (controller.signal.aborted || dailyQuotaHitMessage) break;
          try {
            await this.fetchAndCacheBlob(
              entry.chapterId,
              entry.item,
              language,
              controller.signal,
              true,
              targetReciter,
              (hit) => {
                lastWasServerMiss = !hit;
              }
            );
            saved = true;
            break;
          } catch (err) {
            if (controller.signal.aborted) break;
            const typed = err as Error & { code?: string; retryAfterMs?: number };
            if (typed?.code === 'daily_quota') {
              dailyQuotaHitMessage =
                typed instanceof Error
                  ? typed.message
                  : 'تم بلوغ الحد اليومي المجاني للصوت الذكي مؤقتاً. يمكنك الاستماع فوراً بأحد القراء الآخرين.';
              controller.abort();
              break;
            }
            lastErrorMessage =
              typed instanceof Error
                ? typed.message
                : 'تعذر تحميل بعض المقاطع الصوتية حالياً.';
            if (attempt < 2) {
              if (typed?.code === 'rate_limit') {
                this.setState({
                  downloadState: {
                    scope: 'all',
                    done,
                    total,
                    failed,
                    currentLabel: entry.chapterTitle,
                    waitingRateLimit: true,
                    active: true,
                  },
                });
                await waitAbortable(typed.retryAfterMs || 15_000, controller.signal);
              } else {
                await waitAbortable(2000 * (attempt + 1), controller.signal);
              }
            }
          }
        }

        if (controller.signal.aborted || dailyQuotaHitMessage) break;
        if (saved) {
          done += 1;
          newlySaved += 1;
        } else {
          failed += 1;
        }

        this.setState({
          downloadState: {
            scope: 'all',
            done,
            total,
            failed,
            currentLabel: entry.chapterTitle,
            active: true,
          },
        });

        // Gentle pacing after uncached AI generations to avoid triggering per-minute limits
        if (targetReciter === 'ai' && lastWasServerMiss && cursor < pending.length) {
          await waitAbortable(1000, controller.signal);
        }
      }
    };

    try {
      await Promise.all(
        Array.from({ length: Math.min(CONCURRENCY, pending.length) }, () => worker())
      );

      if (dailyQuotaHitMessage) {
        this.setState({
          downloadState: null,
          downloadSummary: { failed: Math.max(0, total - done), scope: 'all' },
          errorMessage: dailyQuotaHitMessage,
        });
      } else if (!controller.signal.aborted) {
        this.setState({
          downloadState: null,
          downloadSummary: { failed, scope: 'all' },
          errorMessage: newlySaved === 0 && failed > 0 ? lastErrorMessage : null,
        });
      } else {
        this.setState({ downloadState: null });
      }
    } finally {
      this.downloadAbort = null;
      void this.refreshCacheStats();
    }
  }

  public cancelChapterDownload(): void {
    this.downloadAbort?.abort();
    this.downloadAbort = null;
    this.setState({ downloadState: null });
  }
}

export const dhikrAudioPlayer = new DhikrAudioController();

export function useDhikrAudio(): DhikrAudioSnapshot {
  const [snapshot, setSnapshot] = useState<DhikrAudioSnapshot>(() =>
    dhikrAudioPlayer.getSnapshot()
  );

  useEffect(() => {
    setSnapshot(dhikrAudioPlayer.getSnapshot());
    return dhikrAudioPlayer.subscribe(() => {
      setSnapshot(dhikrAudioPlayer.getSnapshot());
    });
  }, []);

  return snapshot;
}
