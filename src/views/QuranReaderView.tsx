import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useParams, useNavigate, useSearchParams, Navigate } from 'react-router-dom';
import {
  BookOpen,
  Play,
  Pause,
  SlidersHorizontal,
  Bookmark,
  Copy,
  Check,
  ChevronLeft,
  ChevronRight,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useQuranReader } from '../hooks/useQuranReader';
import {
  TRANSLATION_OPTIONS,
  fetchSurahForReader,
  shouldShowBismillah,
  shouldSaveLastRead,
  toArabicIndicNumber,
  formatCopyVerseText,
  getReaderPreferences,
  saveReaderPreferences,
  saveLastReadPosition,
  getReaderBookmarks,
  toggleReaderBookmark,
  type ReaderPreferences,
  type ReaderSurahPayload,
  type ReaderVerse,
  type ReaderBookmark,
} from '../lib/quranReader';
import { TafsirSheet } from '../components/reader/TafsirSheet';
import { ReaderSettingsSheet } from '../components/reader/ReaderSettingsSheet';

export function QuranReaderView() {
  const quranReaderEnabled = useQuranReader();
  const { loading: authLoading } = useAuth();
  const { surahId: surahIdParam } = useParams<{ surahId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const surahId = useMemo(() => {
    const n = parseInt(surahIdParam || '1', 10);
    return Number.isFinite(n) && n >= 1 && n <= 114 ? n : 1;
  }, [surahIdParam]);

  const targetAyahParam = useMemo(() => {
    const raw = searchParams.get('ayah');
    if (!raw) return null;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n >= 1 ? n : null;
  }, [searchParams]);

  const {
    chapters,
    currentChapter,
    currentReciter,
    isPlaying,
    playChapter,
    togglePlayPause,
  } = usePlayer();

  const chapter = useMemo(
    () => chapters.find((c) => c.id === surahId) || null,
    [chapters, surahId]
  );
  const surahName = chapter?.name_simple || `Surah ${surahId}`;
  const surahArabic = chapter?.name_arabic || '';

  const [prefs, setPrefs] = useState<ReaderPreferences>(() => getReaderPreferences());
  const [payload, setPayload] = useState<ReaderSurahPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tafsirVerse, setTafsirVerse] = useState<ReaderVerse | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<ReaderBookmark[]>(() => getReaderBookmarks());

  const surahReqIdRef = useRef(0);
  const surahAbortRef = useRef<AbortController | null>(null);

  // Sync user-scoped prefs and bookmarks if account switches or logs out
  useEffect(() => {
    const syncPrefs = () => setPrefs(getReaderPreferences());
    const syncBookmarks = () => setBookmarks(getReaderBookmarks());
    window.addEventListener('nooraya-reader-prefs-changed', syncPrefs);
    window.addEventListener('nooraya-reader-bookmarks-changed', syncBookmarks);
    return () => {
      window.removeEventListener('nooraya-reader-prefs-changed', syncPrefs);
      window.removeEventListener('nooraya-reader-bookmarks-changed', syncBookmarks);
    };
  }, []);

  const loadSurah = useCallback(async () => {
    if (!quranReaderEnabled) return;
    surahAbortRef.current?.abort();
    const requestId = ++surahReqIdRef.current;
    const controller = new AbortController();
    surahAbortRef.current = controller;

    // Clear stale surah payload immediately so effects never pair new surahId with old verses
    setPayload(null);
    setError(null);
    setLoading(true);
    try {
      const data = await fetchSurahForReader(surahId, prefs.translationId, {
        signal: controller.signal,
      });
      if (controller.signal.aborted || requestId !== surahReqIdRef.current) return;
      setPayload(data);
    } catch (err) {
      if (controller.signal.aborted || requestId !== surahReqIdRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setPayload(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load this surah right now. Please check your connection and try again.'
      );
    } finally {
      if (!controller.signal.aborted && requestId === surahReqIdRef.current) {
        setLoading(false);
      }
    }
  }, [quranReaderEnabled, surahId, prefs.translationId]);

  useEffect(() => {
    void loadSurah();
    return () => {
      surahAbortRef.current?.abort();
    };
  }, [loadSurah]);

  // Reset tafsir sheet when switching surah
  useEffect(() => {
    setTafsirVerse(null);
  }, [surahId]);

  // Scroll to ?ayah= target once matching surah verses load
  useEffect(() => {
    if (!shouldSaveLastRead(payload, surahId, prefs.translationId) || !targetAyahParam) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`ayah-${surahId}-${targetAyahParam}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [payload, surahId, prefs.translationId, targetAyahParam]);

  // Record opening surah as last read ONLY when payload matches current surahId & translationId
  useEffect(() => {
    if (!quranReaderEnabled) return;
    if (!shouldSaveLastRead(payload, surahId, prefs.translationId)) return;
    const initialVerse = targetAyahParam
      ? payload.verses.find((v) => v.verseNumber === targetAyahParam) || payload.verses[0]
      : payload.verses[0];
    saveLastReadPosition({
      surahId,
      surahName,
      surahArabic,
      verseNumber: initialVerse.verseNumber,
      verseKey: initialVerse.verseKey,
    });
  }, [quranReaderEnabled, payload, surahId, prefs.translationId, surahName, surahArabic, targetAyahParam]);

  const updatePrefs = useCallback((patch: Partial<ReaderPreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveReaderPreferences(next);
      return next;
    });
  }, []);

  const isThisSurahPlaying = currentChapter?.id === surahId && isPlaying;
  const handleToggleAudio = () => {
    if (currentChapter?.id === surahId) {
      togglePlayPause();
      return;
    }
    if (chapter) {
      playChapter(chapter, currentReciter || undefined);
    }
  };

  const handleOpenTafsir = (verse: ReaderVerse) => {
    setTafsirVerse(verse);
    saveLastReadPosition({
      surahId,
      surahName,
      surahArabic,
      verseNumber: verse.verseNumber,
      verseKey: verse.verseKey,
    });
  };

  const handleToggleBookmark = (verse: ReaderVerse) => {
    const next = toggleReaderBookmark({
      verseKey: verse.verseKey,
      surahId,
      surahName,
      verseNumber: verse.verseNumber,
      snippet: verse.translation || verse.transliteration || verse.textUthmani.slice(0, 70),
    });
    setBookmarks(next);
  };

  const handleRemoveBookmark = (bm: ReaderBookmark) => {
    const next = toggleReaderBookmark({
      verseKey: bm.verseKey,
      surahId: bm.surahId,
      surahName: bm.surahName,
      verseNumber: bm.verseNumber,
      snippet: bm.snippet,
    });
    setBookmarks(next);
  };

  const handleCopyVerse = async (verse: ReaderVerse) => {
    const trAuthor = TRANSLATION_OPTIONS.find((t) => t.id === prefs.translationId)?.name;
    try {
      await navigator.clipboard.writeText(formatCopyVerseText(verse, surahName, trAuthor));
      setCopiedKey(verse.verseKey);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {}
  };

  const bookmarkedKeys = useMemo(() => new Set(bookmarks.map((b) => b.verseKey)), [bookmarks]);
  const verses = payload?.verses || [];
  const activeTafsirIdx = tafsirVerse
    ? verses.findIndex((v) => v.verseKey === tafsirVerse.verseKey)
    : -1;

  const translationMeta = TRANSLATION_OPTIONS.find((o) => o.id === prefs.translationId);

  if (!authLoading && !quranReaderEnabled) {
    return <Navigate to="/dashboard/library" replace />;
  }

  return (
    <div className="max-w-3xl mx-auto pb-16 space-y-6" data-testid="quran-reader-view">
      {/* Surah Header Card */}
      <header className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-color-highlight)] p-5 sm:p-7 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-xs text-[var(--primary-emerald)] font-medium">
              <span>Surah {surahId}</span>
              {chapter?.revelation_place && (
                <>
                  <span>·</span>
                  <span className="capitalize">{chapter.revelation_place}</span>
                </>
              )}
              {chapter?.verses_count && (
                <>
                  <span>·</span>
                  <span>{chapter.verses_count} Verses</span>
                </>
              )}
              {payload?.fromCache && (
                <>
                  <span>·</span>
                  <span>Saved offline</span>
                </>
              )}
            </div>
            <div className="flex items-baseline gap-3 flex-wrap">
              <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[var(--text-primary)] tracking-tight">
                {surahName}
              </h2>
              {surahArabic && (
                <span dir="rtl" className="text-2xl sm:text-3xl font-arabic text-[var(--primary-emerald)]">
                  {surahArabic}
                </span>
              )}
            </div>
            {chapter?.translated_name?.name && (
              <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                {chapter.translated_name.name}
                {translationMeta ? ` · ${translationMeta.name}` : ''}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleAudio}
              data-testid="reader-play-surah-btn"
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#D4AF37] hover:bg-[#E2C04B] text-[#06150F] text-xs sm:text-sm font-semibold transition-colors cursor-pointer shadow-md"
            >
              {isThisSurahPlaying ? (
                <>
                  <Pause size={16} className="fill-current" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play size={16} className="fill-current" />
                  <span>Listen</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="Reading settings and bookmarks"
              data-testid="reader-settings-btn"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-[var(--bg-surface-raised)] border border-[var(--border-color-highlight)] flex items-center justify-center text-[var(--text-primary)] hover:border-[var(--primary-emerald)]/50 transition-colors cursor-pointer"
            >
              <SlidersHorizontal size={18} />
            </button>
          </div>
        </div>

        {/* Quick Layer Toggles */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-color)]">
          {(
            [
              ['showArabic', 'Arabic'],
              ['showTransliteration', 'Transliteration'],
              ['showTranslation', 'Translation'],
            ] as const
          ).map(([key, label]) => {
            const active = prefs[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => updatePrefs({ [key]: !active })}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--primary-subtle)] text-[var(--primary-emerald)] border-[var(--primary-emerald)]/35'
                    : 'bg-transparent text-[var(--text-muted)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() =>
              updatePrefs({ viewMode: prefs.viewMode === 'verse' ? 'mushaf' : 'verse' })
            }
            className="ms-auto min-h-[34px] px-3 rounded-lg text-xs font-medium border border-[var(--border-color-highlight)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {prefs.viewMode === 'verse' ? 'Mushaf view' : 'Verse view'}
          </button>
        </div>
      </header>

      {/* Bismillah Header */}
      {!loading && !error && shouldShowBismillah(surahId) && (
        <div className="text-center py-4">
          <p
            dir="rtl"
            className="font-arabic text-2xl sm:text-3xl text-[var(--primary-emerald)] tracking-wide"
          >
            بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
          </p>
        </div>
      )}

      {/* Body States */}
      {loading ? (
        <div className="space-y-4" aria-live="polite">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-color)] p-6 space-y-4"
            >
              <div className="h-8 w-3/4 ms-auto rounded bg-[var(--bg-surface-raised)] animate-pulse" />
              <div className="h-4 w-2/3 rounded bg-[var(--bg-surface-raised)] animate-pulse" />
              <div className="h-4 w-full rounded bg-[var(--bg-surface-raised)] animate-pulse" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="rounded-3xl bg-[var(--bg-surface)] border border-amber-500/30 p-8 text-center space-y-4">
          <WifiOff size={28} className="text-amber-400 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-lg font-serif font-semibold text-[var(--text-primary)]">
              Couldn&apos;t load Surah {surahId}
            </h3>
            <p className="text-sm text-[var(--text-secondary)] max-w-md mx-auto">{error}</p>
          </div>
          <button
            type="button"
            onClick={() => void loadSurah()}
            className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-[var(--primary-emerald)] text-[#06150F] text-sm font-semibold cursor-pointer hover:opacity-90"
          >
            <RefreshCw size={16} /> Retry
          </button>
        </div>
      ) : prefs.viewMode === 'mushaf' ? (
        /* Pure Flowing Arabic Mushaf View */
        <section className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-color-highlight)] p-6 sm:p-10">
          <p className="text-xs text-[var(--text-muted)] text-center mb-6">
            Tap any verse to read its transliteration, translation, and tafsir.
          </p>
          <p
            dir="rtl"
            className="font-arabic text-justify leading-[2.4] text-[var(--text-primary)]"
            style={{ fontSize: `${prefs.arabicFontSize}px` }}
          >
            {verses.map((verse) => (
              <span
                key={verse.verseKey}
                id={`ayah-${surahId}-${verse.verseNumber}`}
                onClick={() => handleOpenTafsir(verse)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenTafsir(verse);
                  }
                }}
                className="cursor-pointer rounded-lg px-0.5 hover:bg-[var(--primary-subtle)] hover:text-[var(--primary-emerald)] transition-colors"
              >
                {verse.textUthmani}{' '}
                <span className="inline-block text-[#D4AF37] text-[0.75em] mx-1">
                  ﴿{toArabicIndicNumber(verse.verseNumber)}﴾
                </span>{' '}
              </span>
            ))}
          </p>
        </section>
      ) : (
        /* Calm Verse-by-Verse Study View */
        <div className="space-y-4">
          {verses.map((verse) => {
            const isBookmarked = bookmarkedKeys.has(verse.verseKey);
            const isCopied = copiedKey === verse.verseKey;

            return (
              <article
                key={verse.verseKey}
                id={`ayah-${surahId}-${verse.verseNumber}`}
                data-testid={`reader-verse-${verse.verseKey}`}
                className="rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-color)] hover:border-[var(--border-color-highlight)] p-5 sm:p-6 space-y-4 transition-colors"
              >
                {/* Verse number + quick save/copy */}
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center justify-center min-w-[36px] h-8 px-2.5 rounded-lg bg-[var(--primary-subtle)] text-[var(--primary-emerald)] text-xs font-mono font-semibold border border-[var(--primary-emerald)]/25">
                    {verse.verseKey}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleBookmark(verse)}
                      aria-label={isBookmarked ? `Remove bookmark ${verse.verseKey}` : `Bookmark ${verse.verseKey}`}
                      className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                        isBookmarked
                          ? 'text-[#D4AF37] bg-[#D4AF37]/10'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)]'
                      }`}
                    >
                      <Bookmark size={16} className={isBookmarked ? 'fill-current' : ''} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopyVerse(verse)}
                      aria-label={`Copy verse ${verse.verseKey}`}
                      className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-raised)] transition-colors cursor-pointer"
                    >
                      {isCopied ? (
                        <Check size={16} className="text-[var(--primary-emerald)]" />
                      ) : (
                        <Copy size={16} />
                      )}
                    </button>
                  </div>
                </div>

                {/* Arabic Script */}
                {prefs.showArabic && (
                  <p
                    dir="rtl"
                    className="font-arabic text-right text-[var(--text-primary)] leading-[2.15] tracking-normal"
                    style={{ fontSize: `${prefs.arabicFontSize}px` }}
                  >
                    {verse.textUthmani}{' '}
                    <span className="text-[#D4AF37] text-[0.72em] ms-1">
                      ﴿{toArabicIndicNumber(verse.verseNumber)}﴾
                    </span>
                  </p>
                )}

                {/* Transliteration */}
                {prefs.showTransliteration && verse.transliteration && (
                  <p
                    className="italic text-[var(--primary-emerald)]/90 leading-relaxed"
                    style={{ fontSize: `${Math.max(13, prefs.translationFontSize - 1)}px` }}
                  >
                    {verse.transliteration}
                  </p>
                )}

                {/* Translation */}
                {prefs.showTranslation && verse.translation && (
                  <p
                    className="text-[var(--text-secondary)] leading-[1.75]"
                    style={{ fontSize: `${prefs.translationFontSize}px` }}
                  >
                    {verse.translation}
                  </p>
                )}

                {/* Tafsir Explanation CTA */}
                <div className="pt-3 border-t border-[var(--border-color)] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    data-testid={`read-tafsir-btn-${verse.verseKey}`}
                    onClick={() => handleOpenTafsir(verse)}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[var(--bg-surface-raised)] hover:bg-[var(--primary-subtle)] border border-[var(--border-color-highlight)] hover:border-[var(--primary-emerald)]/40 text-xs sm:text-sm font-medium text-[var(--text-primary)] hover:text-[var(--primary-emerald)] transition-colors cursor-pointer"
                  >
                    <BookOpen size={15} aria-hidden="true" />
                    <span>Read Tafsir &amp; Explanation</span>
                  </button>

                  <span className="text-[11px] text-[var(--text-muted)] font-mono hidden sm:inline">
                    Juz {verse.juzNumber} · Page {verse.pageNumber}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Prev / Next Surah Navigation */}
      {!loading && !error && (
        <nav
          aria-label="Surah navigation"
          className="pt-4 flex items-center justify-between gap-3"
        >
          <button
            type="button"
            disabled={surahId <= 1}
            onClick={() => navigate(`/dashboard/read/${surahId - 1}`)}
            className="inline-flex items-center gap-2 min-h-[48px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color-highlight)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--primary-emerald)]/40 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronLeft size={18} className="rtl:rotate-180" />
            <span>Previous Surah</span>
          </button>

          <button
            type="button"
            disabled={surahId >= 114}
            onClick={() => navigate(`/dashboard/read/${surahId + 1}`)}
            className="inline-flex items-center gap-2 min-h-[48px] px-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color-highlight)] text-sm font-medium text-[var(--text-primary)] hover:border-[var(--primary-emerald)]/40 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <span>Next Surah</span>
            <ChevronRight size={18} className="rtl:rotate-180" />
          </button>
        </nav>
      )}

      {/* Scholarly Tafsir Drawer */}
      <TafsirSheet
        verse={tafsirVerse}
        surahName={surahName}
        tafsirId={prefs.tafsirId}
        onChangeTafsirId={(id) => updatePrefs({ tafsirId: id })}
        canPrev={activeTafsirIdx > 0}
        canNext={activeTafsirIdx >= 0 && activeTafsirIdx < verses.length - 1}
        onPrevVerse={() => {
          if (activeTafsirIdx > 0) handleOpenTafsir(verses[activeTafsirIdx - 1]);
        }}
        onNextVerse={() => {
          if (activeTafsirIdx >= 0 && activeTafsirIdx < verses.length - 1) {
            handleOpenTafsir(verses[activeTafsirIdx + 1]);
          }
        }}
        onClose={() => setTafsirVerse(null)}
      />

      {/* Reading Comfort & Bookmarks Sheet */}
      <ReaderSettingsSheet
        isOpen={settingsOpen}
        prefs={prefs}
        bookmarks={bookmarks}
        onUpdate={updatePrefs}
        onJumpToBookmark={(bm) => navigate(`/dashboard/read/${bm.surahId}?ayah=${bm.verseNumber}`)}
        onRemoveBookmark={handleRemoveBookmark}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
