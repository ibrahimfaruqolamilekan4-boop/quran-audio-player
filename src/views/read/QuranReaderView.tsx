import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Bookmark, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react';
import { usePlayer } from '../../context/PlayerContext';
import { ALL_SURAHS } from '../../lib/surahs';
import {
  fetchSurahText,
  getBookmarks,
  getLastRead,
  saveLastRead,
  toggleBookmark,
  type AyahContent,
  type QuranBookmark,
  type SurahTextBundle,
} from '../../lib/quranText';
import {
  ReadingControlsBar,
  type BackdropMode,
  type FontScale,
} from './ReadingControlsBar';
import { AyahCard } from './AyahCard';
import { TafsirDrawer } from './TafsirDrawer';

export function QuranReaderView() {
  const {
    chapters,
    currentChapter,
    currentAyah,
    currentReciter,
    isPlaying,
    playChapter,
  } = usePlayer();

  const surahsList = useMemo(
    () => (chapters && chapters.length === 114 ? chapters : ALL_SURAHS),
    [chapters]
  );

  const [selectedSurahId, setSelectedSurahId] = useState<number>(() => {
    const saved = getLastRead();
    return saved?.surahId || currentChapter?.id || 1;
  });

  const [bundle, setBundle] = useState<SurahTextBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showTransliteration, setShowTransliteration] = useState(true);
  const [showTranslation, setShowTranslation] = useState(true);
  const [fontSize, setFontSize] = useState<FontScale>(() => {
    try {
      const saved = localStorage.getItem('nooraya_quran_size');
      if (saved === 'S' || saved === 'M' || saved === 'L' || saved === 'XL') return saved;
    } catch {}
    return 'M';
  });
  const [backdropMode, setBackdropMode] = useState<BackdropMode>(() => {
    try {
      const saved = localStorage.getItem('nooraya_read_backdrop');
      if (saved === 'clear' || saved === 'subtle' || saved === 'solid') return saved;
    } catch {}
    return 'subtle';
  });

  const [bookmarks, setBookmarks] = useState<QuranBookmark[]>(() => getBookmarks());
  const [tafsirAyah, setTafsirAyah] = useState<AyahContent | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchSurahText(selectedSurahId)
      .then((data) => {
        if (!cancelled) {
          setBundle(data);
          saveLastRead(selectedSurahId, 1);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load Surah text.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSurahId]);

  const handleChangeFontSize = (sz: FontScale) => {
    setFontSize(sz);
    try {
      document.documentElement.setAttribute('data-quran-size', sz);
      localStorage.setItem('nooraya_quran_size', sz);
    } catch {}
  };

  const handleChangeBackdropMode = (mode: BackdropMode) => {
    setBackdropMode(mode);
    try {
      localStorage.setItem('nooraya_read_backdrop', mode);
    } catch {}
  };

  const activeSurahMeta = useMemo(
    () => surahsList.find((c) => c.id === selectedSurahId) || surahsList[0],
    [surahsList, selectedSurahId]
  );

  const handlePlayAyah = (ayahNumber: number) => {
    saveLastRead(selectedSurahId, ayahNumber);
    if (activeSurahMeta) {
      playChapter(activeSurahMeta, currentReciter || undefined);
    }
  };

  const handleToggleBookmark = (ayah: AyahContent) => {
    const next = toggleBookmark({
      surahId: selectedSurahId,
      ayah: ayah.numberInSurah,
      surahName: activeSurahMeta?.name_simple || `Surah ${selectedSurahId}`,
      arabicPreview: ayah.arabic.slice(0, 60),
    });
    setBookmarks(next);
  };

  const tafsirIndex = useMemo(() => {
    if (!bundle || !tafsirAyah) return -1;
    return bundle.ayahs.findIndex((a) => a.numberInSurah === tafsirAyah.numberInSurah);
  }, [bundle, tafsirAyah]);

  return (
    <div className="space-y-6 pb-32 max-w-4xl mx-auto">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1F8A6A]/20 border border-[#34C38F]/35 text-[#6EE7B7] text-[11px] font-bold uppercase tracking-wider mb-2">
            <BookOpen size={13} />
            <span>Read &amp; Reflect</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-serif font-bold text-[#F6F1E4] tracking-tight drop-shadow">
            {activeSurahMeta?.name_simple || 'The Noble Quran'}
          </h1>
          <p className="text-sm text-[#C8DAD1] mt-1">
            Arabic Uthmani, transliteration, translation &amp; Tafsir Ibn Kathir — with your live ambient background behind.
          </p>
        </div>

        {activeSurahMeta?.name_arabic && (
          <div dir="rtl" className="text-3xl sm:text-4xl font-quran text-[#D4AF37] drop-shadow">
            {activeSurahMeta.name_arabic}
          </div>
        )}
      </header>

      {/* Controls Bar */}
      <ReadingControlsBar
        chapters={surahsList}
        selectedSurahId={selectedSurahId}
        onSelectSurah={(id) => {
          setSelectedSurahId(id);
          setTafsirAyah(null);
        }}
        showTransliteration={showTransliteration}
        onToggleTransliteration={() => setShowTransliteration((v) => !v)}
        showTranslation={showTranslation}
        onToggleTranslation={() => setShowTranslation((v) => !v)}
        fontSize={fontSize}
        onChangeFontSize={handleChangeFontSize}
        backdropMode={backdropMode}
        onChangeBackdropMode={handleChangeBackdropMode}
      />

      {/* Saved Bookmarks Strip */}
      {bookmarks.length > 0 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-[#D4AF37] shrink-0 mr-1">
            <Bookmark size={12} className="fill-current" />
            Saved:
          </span>
          {bookmarks.slice(0, 6).map((b) => (
            <button
              key={`${b.surahId}:${b.ayah}`}
              type="button"
              onClick={() => setSelectedSurahId(b.surahId)}
              className="px-3 py-1 rounded-full bg-[#06150F]/65 hover:bg-[#1F8A6A]/25 border border-white/10 text-xs text-[#F6F1E4] shrink-0 cursor-pointer"
            >
              {b.surahName} {b.surahId}:{b.ayah}
            </button>
          ))}
        </div>
      )}

      {/* Bismillah Header (all surahs except At-Tawbah 9 and Al-Fatihah 1 which already contains it) */}
      {selectedSurahId !== 1 && selectedSurahId !== 9 && !loading && !error && (
        <div className="text-center py-4 px-4 rounded-2xl bg-[#06150F]/55 backdrop-blur-md border border-[#D4AF37]/20">
          <p dir="rtl" className="font-quran text-2xl sm:text-3xl text-[#F4D77B]">
            بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
          </p>
        </div>
      )}

      {/* Ayah List */}
      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3 text-[#6EE7B7]">
          <RefreshCw size={24} className="animate-spin" />
          <span className="text-sm">Loading Surah {selectedSurahId}...</span>
        </div>
      ) : error ? (
        <div className="p-6 rounded-3xl bg-amber-950/60 border border-amber-500/35 text-amber-200 text-sm text-center space-y-3">
          <p>{error}</p>
          <button
            type="button"
            onClick={() => {
              setSelectedSurahId((s) => s);
              setLoading(true);
              setError(null);
              fetchSurahText(selectedSurahId)
                .then(setBundle)
                .catch((e) => setError(e instanceof Error ? e.message : 'Failed to reload.'))
                .finally(() => setLoading(false));
            }}
            className="px-4 py-2 rounded-xl bg-amber-500 text-[#06150F] font-bold text-xs cursor-pointer"
          >
            Try Again
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {bundle?.ayahs.map((ayah) => {
            const isPlayingThis =
              isPlaying &&
              currentChapter?.id === selectedSurahId &&
              currentAyah?.ayah === ayah.numberInSurah;
            const isBookmarked = bookmarks.some(
              (b) => b.surahId === selectedSurahId && b.ayah === ayah.numberInSurah
            );
            return (
              <AyahCard
                key={ayah.numberInSurah}
                surahId={selectedSurahId}
                surahName={activeSurahMeta?.name_simple || `Surah ${selectedSurahId}`}
                ayah={ayah}
                showTransliteration={showTransliteration}
                showTranslation={showTranslation}
                fontSize={fontSize}
                backdropMode={backdropMode}
                isPlayingThis={isPlayingThis}
                isBookmarked={isBookmarked}
                onPlayAyah={handlePlayAyah}
                onOpenTafsir={(a) => setTafsirAyah(a)}
                onToggleBookmark={handleToggleBookmark}
              />
            );
          })}

          {/* Prev / Next Surah Footer */}
          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              disabled={selectedSurahId <= 1}
              onClick={() => {
                setSelectedSurahId((id) => Math.max(1, id - 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2.5 rounded-2xl bg-[#06150F]/70 backdrop-blur-md border border-white/10 text-xs font-semibold text-[#F6F1E4] flex items-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft size={15} />
              <span>Previous Surah</span>
            </button>
            <button
              type="button"
              disabled={selectedSurahId >= 114}
              onClick={() => {
                setSelectedSurahId((id) => Math.min(114, id + 1));
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="px-4 py-2.5 rounded-2xl bg-[#1F8A6A] hover:bg-[#24A07B] text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              <span>Next Surah</span>
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Slide-up Tafsir Explanation Sheet */}
      <TafsirDrawer
        isOpen={Boolean(tafsirAyah)}
        surahId={selectedSurahId}
        surahName={activeSurahMeta?.name_simple || `Surah ${selectedSurahId}`}
        ayah={tafsirAyah}
        hasPrev={tafsirIndex > 0}
        hasNext={Boolean(bundle && tafsirIndex >= 0 && tafsirIndex < bundle.ayahs.length - 1)}
        onPrev={() => {
          if (bundle && tafsirIndex > 0) setTafsirAyah(bundle.ayahs[tafsirIndex - 1]);
        }}
        onNext={() => {
          if (bundle && tafsirIndex >= 0 && tafsirIndex < bundle.ayahs.length - 1) {
            setTafsirAyah(bundle.ayahs[tafsirIndex + 1]);
          }
        }}
        onClose={() => setTafsirAyah(null)}
      />
    </div>
  );
}
