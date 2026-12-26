import React, { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, BookOpen, Bookmark, ArrowRight, AlignLeft } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { ALL_SURAHS } from '../lib/surahs';
import {
  getLastReadPosition,
  getReaderBookmarks,
  type LastReadPosition,
  type ReaderBookmark,
} from '../lib/quranReader';

import type { Chapter } from '../types';

type ChapterWithMeta = Chapter & { revelation_place?: string };
type ReadFilter = 'all' | 'makkah' | 'madinah' | 'bookmarks';

/**
 * Dedicated Read Quran Index (`/dashboard/read`)
 * Lists all 114 surahs so the user can tap any surah to begin reading with
 * Arabic, transliteration, translation, and scholarly tafsir.
 */
export function QuranReadIndexView() {
  const { chapters } = usePlayer();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ReadFilter>('all');
  const [lastRead, setLastRead] = useState<LastReadPosition | null>(() => getLastReadPosition());
  const [bookmarks, setBookmarks] = useState<ReaderBookmark[]>(() => getReaderBookmarks());

  useEffect(() => {
    const syncLastRead = () => setLastRead(getLastReadPosition());
    const syncBookmarks = () => setBookmarks(getReaderBookmarks());
    window.addEventListener('nooraya-reader-last-read-changed', syncLastRead);
    window.addEventListener('nooraya-reader-bookmarks-changed', syncBookmarks);
    return () => {
      window.removeEventListener('nooraya-reader-last-read-changed', syncLastRead);
      window.removeEventListener('nooraya-reader-bookmarks-changed', syncBookmarks);
    };
  }, []);

  // Always show all 114 surahs instantly (API chapters when loaded, bundled ALL_SURAHS fallback)
  const allSurahs: ChapterWithMeta[] = chapters.length >= 114 ? chapters : ALL_SURAHS;
  const hasRevelationMeta = useMemo(
    () => allSurahs.some((ch) => ch.revelation_place === 'makkah' || ch.revelation_place === 'madinah'),
    [allSurahs]
  );
  const effectiveFilter: ReadFilter =
    !hasRevelationMeta && (filter === 'makkah' || filter === 'madinah') ? 'all' : filter;

  const bookmarkedSurahIds = useMemo(
    () => new Set(bookmarks.map((bm) => bm.surahId)),
    [bookmarks]
  );

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allSurahs.filter((ch) => {
      if (effectiveFilter === 'makkah' && ch.revelation_place !== 'makkah') return false;
      if (effectiveFilter === 'madinah' && ch.revelation_place !== 'madinah') return false;
      if (effectiveFilter === 'bookmarks' && !bookmarkedSurahIds.has(ch.id)) return false;

      if (!q) return true;
      return (
        ch.name_simple.toLowerCase().includes(q) ||
        ch.translated_name.name.toLowerCase().includes(q) ||
        ch.name_arabic.includes(q) ||
        String(ch.id) === q
      );
    });
  }, [allSurahs, search, effectiveFilter, bookmarkedSurahIds]);

  return (
    <div className="max-w-5xl mx-auto pb-16 space-y-6" data-testid="quran-read-index-view">
      {/* Header */}
      <header className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-3xl sm:text-4xl font-serif font-bold text-[var(--text-primary)] tracking-tight">
            Read Quran
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] max-w-2xl">
            Pick any of the 114 surahs to read in Arabic with transliteration, English translation, and scholarly tafsir.
          </p>
        </div>

        {/* Continue Reading Banner */}
        {lastRead && (
          <button
            type="button"
            data-testid="read-index-continue-btn"
            onClick={() => navigate(`/dashboard/read/${lastRead.surahId}?ayah=${lastRead.verseNumber}`)}
            className="w-full text-start rounded-2xl bg-[var(--bg-surface)] hover:bg-[var(--primary-subtle)] border border-[var(--primary-emerald)]/35 p-4 sm:p-5 flex items-center justify-between gap-4 transition-colors cursor-pointer group"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-[var(--primary-subtle)] border border-[var(--primary-emerald)]/30 flex items-center justify-center text-[var(--primary-emerald)] shrink-0">
                <BookOpen size={20} aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--primary-emerald)]">
                  Continue Reading
                </div>
                <div className="text-base sm:text-lg font-serif font-semibold text-[var(--text-primary)] truncate">
                  {lastRead.surahName} · Ayah {lastRead.verseNumber}
                  {lastRead.surahArabic ? (
                    <span dir="rtl" className="font-arabic text-[#D4AF37] ms-2 font-normal">
                      {lastRead.surahArabic}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>
            <ArrowRight size={18} className="text-[var(--primary-emerald)] rtl:rotate-180 shrink-0" aria-hidden="true" />
          </button>
        )}

        {/* Search + Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 max-w-xl">
            <Search
              size={18}
              className="absolute start-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search surah name, meaning, or number (1-114)..."
              aria-label="Search surahs to read"
              className="w-full min-h-[46px] bg-[var(--bg-surface)] border border-[var(--border-color-highlight)] rounded-2xl py-3 ps-11 pe-4 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--primary-emerald)]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                ['all', `All (${allSurahs.length})`],
                ...(hasRevelationMeta
                  ? ([
                      ['makkah', 'Meccan'],
                      ['madinah', 'Medinan'],
                    ] as Array<[ReadFilter, string]>)
                  : []),
                ['bookmarks', `Saved (${bookmarks.length})`],
              ] as Array<[ReadFilter, string]>
            ).map(([id, label]) => {
              const active = effectiveFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--primary-subtle)] text-[var(--primary-emerald)] border-[var(--primary-emerald)]/40'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Saved Bookmarks Quick List when Saved filter is selected */}
      {effectiveFilter === 'bookmarks' && bookmarks.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] flex items-center gap-1.5 px-1">
            <Bookmark size={13} className="text-[#D4AF37]" /> Saved Verses
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {bookmarks.map((bm) => (
              <button
                key={bm.verseKey}
                type="button"
                onClick={() => navigate(`/dashboard/read/${bm.surahId}?ayah=${bm.verseNumber}`)}
                className="text-start rounded-2xl bg-[var(--bg-surface)] hover:bg-[var(--primary-subtle)] border border-[var(--border-color)] hover:border-[var(--primary-emerald)]/40 p-4 space-y-1 transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-[#D4AF37]">
                  {bm.surahName} · Ayah {bm.verseNumber} ({bm.verseKey})
                </div>
                <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{bm.snippet}</p>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Full 114 Surah List */}
      <section
        className="bg-[var(--bg-surface)] rounded-3xl border border-[var(--border-color)] overflow-hidden shadow-xl"
        aria-label="All 114 Surahs"
      >
        {filteredSurahs.map((chapter, index) => {
          const isLastRead = lastRead?.surahId === chapter.id;
          const hasBookmark = bookmarkedSurahIds.has(chapter.id);

          return (
            <button
              key={chapter.id}
              type="button"
              data-testid={`read-surah-row-${chapter.id}`}
              onClick={() => navigate(`/dashboard/read/${chapter.id}`)}
              className={`w-full text-start flex items-center gap-4 sm:gap-5 p-4 sm:p-5 transition-colors cursor-pointer ${
                index !== filteredSurahs.length - 1 ? 'border-b border-[var(--border-color)]' : ''
              } ${
                isLastRead
                  ? 'bg-[var(--primary-subtle)]/70 hover:bg-[var(--primary-subtle)]'
                  : 'hover:bg-[var(--bg-surface-raised)]/60'
              }`}
            >
              {/* Number Badge */}
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 text-sm font-semibold ${
                  isLastRead
                    ? 'bg-[var(--primary-emerald)] text-[#06150F]'
                    : 'bg-[var(--bg-surface-raised)] text-[var(--text-secondary)]'
                }`}
              >
                {chapter.id}
              </div>

              {/* Name & Metadata */}
              <div className="flex-1 min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`text-base sm:text-lg font-serif truncate ${
                      isLastRead
                        ? 'text-[var(--primary-emerald)] font-semibold'
                        : 'text-[var(--text-primary)]'
                    }`}
                  >
                    {chapter.name_simple}
                  </span>
                  {hasBookmark && (
                    <Bookmark
                      size={13}
                      className="text-[#D4AF37] fill-current shrink-0"
                      aria-label="Has saved bookmark"
                    />
                  )}
                </div>
                <div className="flex items-center gap-2.5 text-xs text-[var(--text-muted)] truncate">
                  <span className="truncate">{chapter.translated_name.name}</span>
                  {chapter.revelation_place && (
                    <>
                      <span>·</span>
                      <span className="capitalize shrink-0">{chapter.revelation_place}</span>
                    </>
                  )}
                  <span>·</span>
                  <span className="inline-flex items-center gap-1 shrink-0">
                    <AlignLeft size={12} aria-hidden="true" />
                    {chapter.verses_count} verses
                  </span>
                </div>
              </div>

              {/* Arabic Title */}
              <div className="shrink-0 ps-2 text-end">
                <span
                  dir="rtl"
                  className="text-2xl sm:text-3xl font-arabic text-[var(--primary-emerald)] leading-relaxed"
                >
                  {chapter.name_arabic}
                </span>
              </div>
            </button>
          );
        })}

        {filteredSurahs.length === 0 && (
          <div className="text-center py-20 px-4 space-y-2">
            <Search size={28} className="mx-auto text-[var(--text-muted)]" />
            <h3 className="text-base font-serif font-semibold text-[var(--text-primary)]">
              No surahs match your search
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {effectiveFilter === 'bookmarks'
                ? 'Bookmark any verse inside the reader and it will appear here.'
                : 'Try searching by surah name, meaning, or number from 1 to 114.'}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
