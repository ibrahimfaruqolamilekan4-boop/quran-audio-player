import { useEffect, useRef, type MutableRefObject } from 'react';
import type { Chapter, Reciter } from '../types';
import {
  getQuranAudio,
  markDeliberateUserPause,
  resumeQuranPlaybackSync,
} from '../lib/persistentAudio';
import { isFeatureEnabled } from '../lib/featureFlags';
import { recordDiagEvent } from '../lib/prodDiagnostics';

export interface UseMediaSessionSyncParams {
  currentChapter: Chapter | null;
  currentReciter: Reciter | null;
  currentAyah: { surah: number; ayah: number } | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  playbackRate: number;
  quranAudioRef: MutableRefObject<HTMLAudioElement | null>;
  ambientAudioRef: MutableRefObject<HTMLAudioElement | null>;
  attemptUrlsRef: MutableRefObject<{ urls?: string[] } | null>;
  prevChapterRef: MutableRefObject<() => void>;
  nextChapterRef: MutableRefObject<() => void>;
  seekRef: MutableRefObject<(time: number) => void>;
  setIsPlaying: (playing: boolean) => void;
  setPlaybackError: (err: string | null) => void;
}

/**
 * Synchronizes `navigator.mediaSession` metadata, playbackState, positionState,
 * and lock-screen action handlers (play/pause/seek/next/prev/stop) with the active Quran audio element.
 */
export function useMediaSessionSync({
  currentChapter,
  currentReciter,
  currentAyah,
  isPlaying,
  currentTime,
  duration,
  playbackRate,
  quranAudioRef,
  ambientAudioRef,
  attemptUrlsRef,
  prevChapterRef,
  nextChapterRef,
  seekRef,
  setIsPlaying,
  setPlaybackError,
}: UseMediaSessionSyncParams) {
  // MediaSession Metadata: Only recreate when track/reciter/ayah actually changes
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    if (!currentChapter || !currentReciter) {
      navigator.mediaSession.playbackState = 'none';
      return;
    }

    const ayahText = currentAyah ? ` • Ayah ${currentAyah.ayah}` : '';
    const chapterTitle = `${currentChapter.name_simple} (${currentChapter.name_arabic})${ayahText}`;
    const reciterName = currentReciter.name + (currentReciter.nameArabic ? ` (${currentReciter.nameArabic})` : '');

    const artwork: MediaImage[] = [];
    if (currentReciter.imageUrl) {
      const fullImageUrl = currentReciter.imageUrl.startsWith('http')
        ? currentReciter.imageUrl
        : `${window.location.origin}${currentReciter.imageUrl}`;
      artwork.push(
        { src: fullImageUrl, sizes: '96x96', type: 'image/jpeg' },
        { src: fullImageUrl, sizes: '256x256', type: 'image/jpeg' },
        { src: fullImageUrl, sizes: '512x512', type: 'image/jpeg' }
      );
    }
    artwork.push(
      { src: `${window.location.origin}/pwa-192x192.png`, sizes: '96x96', type: 'image/png' },
      { src: `${window.location.origin}/pwa-192x192.png`, sizes: '256x256', type: 'image/png' },
      { src: `${window.location.origin}/pwa-512x512.png`, sizes: '512x512', type: 'image/png' }
    );

    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: chapterTitle,
        artist: reciterName,
        album: 'The Noble Quran • القرآن الكريم',
        artwork,
      });
    } catch (e) {
      console.warn('Failed to set MediaSession metadata:', e);
    }
  }, [
    currentChapter?.id,
    currentChapter?.name_simple,
    currentChapter?.name_arabic,
    currentReciter?.id,
    currentReciter?.name,
    currentReciter?.nameArabic,
    currentReciter?.imageUrl,
    currentAyah?.surah,
    currentAyah?.ayah,
  ]);

  // Keep MediaSession playbackState synchronized without rebuilding metadata
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (!currentChapter || !currentReciter) {
      try { navigator.mediaSession.playbackState = 'none'; } catch {}
      return;
    }
    try {
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    } catch {}
  }, [isPlaying, currentChapter?.id, currentReciter?.id]);

  // Position state for phone lock screen scrubber (throttled to avoid spamming OS media bridge)
  const lastPosSyncRef = useRef<number>(0);
  useEffect(() => {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    if (!currentChapter || !duration || isNaN(duration) || duration <= 0) return;

    const now = Date.now();
    if (now - lastPosSyncRef.current < 5000 && currentTime > 1) return;
    lastPosSyncRef.current = now;

    try {
      navigator.mediaSession.setPositionState({
        duration: Math.max(0, duration),
        playbackRate: playbackRate || 1.0,
        position: Math.min(Math.max(0, currentTime), duration),
      });
    } catch {
      // Ignore if duration is temporarily out of range during track transitions
    }
  }, [currentTime, duration, playbackRate, currentChapter?.id, isPlaying]);

  // MediaSession action handlers (next, prev, play, pause, seek) — synchronous inside gesture
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;

    const actionHandlers: Array<[MediaSessionAction, MediaSessionActionHandler | null]> = [
      ['play', () => {
        const audio = quranAudioRef.current;
        recordDiagEvent({
          category: 'media_session',
          event: 'MEDIASSESSION_ACTION_PLAY',
          elementId: 'quran',
          readyState: audio?.readyState,
          networkState: audio?.networkState,
          currentTime: audio?.currentTime,
          src: audio?.src,
        });
        if (!audio) return;

        markDeliberateUserPause(false);

        const useResumeEngine =
          isFeatureEnabled('lockScreenResumeEngine') || isFeatureEnabled('newAudioResumeEngine');
        const playPromise = useResumeEngine
          ? resumeQuranPlaybackSync({
              fallbackUrls: attemptUrlsRef.current?.urls,
            })
          : audio.play();

        playPromise
          .then(() => {
            setPlaybackError(null);
            setIsPlaying(true);
            if (
              document.visibilityState === 'visible' &&
              ambientAudioRef.current &&
              ambientAudioRef.current.getAttribute('src')
            ) {
              ambientAudioRef.current.play().catch(() => {});
            }
            try { navigator.mediaSession.playbackState = 'playing'; } catch { /* ignore */ }
          })
          .catch((firstErr) => {
            try { navigator.mediaSession.playbackState = 'paused'; } catch { /* ignore */ }
            setIsPlaying(false);
            setPlaybackError(
              'Playback paused while locked — tap Play to continue from your saved position.'
            );
            recordDiagEvent({
              category: 'error',
              event: 'MEDIASSESSION_PLAY_FINAL_FAILURE',
              elementId: 'quran',
              readyState: audio.readyState,
              networkState: audio.networkState,
              errorCode: audio.error ? audio.error.code : null,
              errorMessage: `${firstErr?.name || 'Error'}: ${firstErr?.message || 'Resume blocked'}`,
              currentTime: audio.currentTime,
              src: audio.src,
            });
          });
      }],
      ['pause', () => {
        const audio = quranAudioRef.current;
        recordDiagEvent({
          category: 'media_session',
          event: 'MEDIASSESSION_ACTION_PAUSE',
          elementId: 'quran',
          readyState: audio?.readyState,
          networkState: audio?.networkState,
          currentTime: audio?.currentTime,
          src: audio?.src,
        });
        markDeliberateUserPause(true);
        if (quranAudioRef.current) quranAudioRef.current.pause();
        if (ambientAudioRef.current) ambientAudioRef.current.pause();
        setIsPlaying(false);
        try { navigator.mediaSession.playbackState = 'paused'; } catch { /* ignore */ }
      }],
      ['previoustrack', () => {
        recordDiagEvent({
          category: 'media_session',
          event: 'MEDIASSESSION_ACTION_PREVIOUSTRACK',
          elementId: 'quran',
        });
        markDeliberateUserPause(false);
        prevChapterRef.current();
      }],
      ['nexttrack', () => {
        recordDiagEvent({
          category: 'media_session',
          event: 'MEDIASSESSION_ACTION_NEXTTRACK',
          elementId: 'quran',
        });
        markDeliberateUserPause(false);
        nextChapterRef.current();
      }],
      ['seekbackward', (details) => {
        const skip = details.seekOffset || 10;
        recordDiagEvent({
          category: 'media_session',
          event: 'MEDIASSESSION_ACTION_SEEKBACKWARD',
          elementId: 'quran',
          details: { skip },
        });
        seekRef.current(Math.max((quranAudioRef.current?.currentTime || 0) - skip, 0));
      }],
      ['seekforward', (details) => {
        const skip = details.seekOffset || 10;
        recordDiagEvent({
          category: 'media_session',
          event: 'MEDIASSESSION_ACTION_SEEKFORWARD',
          elementId: 'quran',
          details: { skip },
        });
        seekRef.current(Math.min((quranAudioRef.current?.currentTime || 0) + skip, quranAudioRef.current?.duration || 0));
      }],
      ['seekto', (details) => {
        if (details.seekTime !== undefined && details.seekTime !== null) {
          recordDiagEvent({
            category: 'media_session',
            event: 'MEDIASSESSION_ACTION_SEEKTO',
            elementId: 'quran',
            details: { seekTime: details.seekTime },
          });
          seekRef.current(details.seekTime);
        }
      }],
      ['stop', () => {
        recordDiagEvent({
          category: 'media_session',
          event: 'MEDIASSESSION_ACTION_STOP',
          elementId: 'quran',
        });
        markDeliberateUserPause(true);
        if (quranAudioRef.current) quranAudioRef.current.pause();
        if (ambientAudioRef.current) ambientAudioRef.current.pause();
        setIsPlaying(false);
        try { navigator.mediaSession.playbackState = 'paused'; } catch { /* ignore */ }
      }],
    ];

    const registerHandlers = () => {
      for (const [action, handler] of actionHandlers) {
        try {
          navigator.mediaSession.setActionHandler(action, handler);
        } catch {
          /* Some actions not supported on all devices */
        }
      }
    };

    registerHandlers();

    const qa = getQuranAudio();
    const onPlayingRebind = () => {
      if (isFeatureEnabled('lockScreenResumeEngine')) {
        registerHandlers();
      }
    };
    qa.addEventListener('playing', onPlayingRebind);
    return () => {
      qa.removeEventListener('playing', onPlayingRebind);
    };
  }, []);
}
