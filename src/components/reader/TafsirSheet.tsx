import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  X,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import {
  TAFSIR_OPTIONS,
  fetchVerseTafsir,
  formatCopyVerseText,
  type ReaderVerse,
  type ReaderTafsirPayload,
} from '../../lib/quranReader';

interface TafsirSheetProps {
  verse: ReaderVerse | null;
  surahName: string;
  tafsirId: number;
  onChangeTafsirId: (id: number) => void;
  canPrev: boolean;
  canNext: boolean;
  onPrevVerse: () => void;
  onNextVerse: () => void;
  onClose: () => void;
}

/**
 * Opaque scholarly Tafsir drawer:
 * - Bottom sheet on phone & portrait tablet (<1024px)
 * - Side panel on desktop (>=1024px)
 * Renders sanitized plain-text paragraphs only (zero raw HTML injection).
 * Never pauses or covers mini-player audio controls.
 */
export function TafsirSheet({
  verse,
  surahName,
  tafsirId,
  onChangeTafsirId,
  canPrev,
  canNext,
  onPrevVerse,
  onNextVerse,
  onClose,
}: TafsirSheetProps) {
  const [data, setData] = useState<ReaderTafsirPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const requestIdRef = useRef(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  const selectedBook = TAFSIR_OPTIONS.find((opt) => opt.id === tafsirId) ?? TAFSIR_OPTIONS[0];
  const activeVerseKey = verse?.verseKey ?? null;

  const loadTafsir = useCallback(async () => {
    abortControllerRef.current?.abort();

    if (!activeVerseKey) {
      setData(null);
      setError(null);
      setLoading(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Clear stale explanation immediately so old verse/book never flashes under new header
    setData(null);
    setError(null);
    setLoading(true);

    try {
      const payload = await fetchVerseTafsir(activeVerseKey, tafsirId, {
        signal: controller.signal,
      });
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      setData(payload);
    } catch (err) {
      if (controller.signal.aborted || requestId !== requestIdRef.current) return;
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setData(null);
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load tafsir explanation right now. Check your connection and try again.'
      );
    } finally {
      if (!controller.signal.aborted && requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [activeVerseKey, tafsirId]);

  useEffect(() => {
    void loadTafsir();
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [loadTafsir]);

  // Body scroll lock & Escape close
  useEffect(() => {
    if (!verse) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [verse, onClose]);

  if (!verse) return null;

  const handleCopy = async () => {
    const base = formatCopyVerseText(verse, surahName);
    const body = data?.paragraphs?.join('\n\n') || '';
    const full = body ? `${base}\n\n[${data?.resourceName || selectedBook.name}]\n${body}` : base;
    try {
      await navigator.clipboard.writeText(full);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end lg:items-stretch lg:justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={`Tafsir for ${surahName} ${verse.verseKey}`}
      data-testid="tafsir-sheet"
    >
      {/* Dimmed backdrop */}
      <div
        className="absolute inset-0 bg-black/65 transition-opacity"
        onClick={onClose}
      />

      {/* Opaque panel */}
      <div className="relative w-full lg:w-[460px] xl:w-[520px] max-h-[86vh] lg:max-h-full lg:h-full bg-[var(--bg-primary)] border-t lg:border-t-0 lg:border-s border-[var(--border-color-highlight)] rounded-t-3xl lg:rounded-none shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[var(--border-color)] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[var(--primary-subtle)] border border-[var(--primary-emerald)]/30 flex items-center justify-center text-[var(--primary-emerald)] shrink-0">
              <BookOpen size={17} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-serif font-semibold text-[var(--text-primary)] truncate">
                {surahName} · Ayah {verse.verseNumber}
              </h3>
              <p className="text-[11px] text-[var(--text-muted)] truncate">
                {data?.resourceName || selectedBook.name}
                {data?.fromCache ? ' · Saved offline' : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy verse and tafsir"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer transition-colors"
            >
              {copied ? (
                <Check size={18} className="text-[var(--primary-emerald)]" />
              ) : (
                <Copy size={18} />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close tafsir"
              data-testid="tafsir-sheet-close"
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer transition-colors"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Scholarly Tafsir Book Selector */}
        <div className="px-5 py-3 border-b border-[var(--border-color)] flex items-center gap-2 overflow-x-auto shrink-0">
          {TAFSIR_OPTIONS.map((opt) => {
            const active = opt.id === tafsirId;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeTafsirId(opt.id)}
                className={`px-3 py-1.5 min-h-[36px] rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                  active
                    ? 'bg-[var(--primary-subtle)] text-[var(--primary-emerald)] border-[var(--primary-emerald)]/40'
                    : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-color)] hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.name}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {/* Pinned Verse Card */}
          <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color-highlight)] p-4 space-y-3">
            <p
              dir="rtl"
              className="font-arabic text-2xl leading-[2.0] text-[var(--text-primary)] text-right"
            >
              {verse.textUthmani}
            </p>
            {verse.transliteration && (
              <p className="text-xs italic text-[var(--primary-emerald)] leading-relaxed">
                {verse.transliteration}
              </p>
            )}
            {verse.translation && (
              <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                {verse.translation}
              </p>
            )}
          </div>

          {/* Explanation Body */}
          {loading ? (
            <div className="space-y-3 py-4" aria-live="polite">
              <div className="h-4 w-2/3 rounded bg-[var(--bg-surface-raised)] animate-pulse" />
              <div className="h-4 w-full rounded bg-[var(--bg-surface-raised)] animate-pulse" />
              <div className="h-4 w-5/6 rounded bg-[var(--bg-surface-raised)] animate-pulse" />
              <div className="h-4 w-4/5 rounded bg-[var(--bg-surface-raised)] animate-pulse" />
            </div>
          ) : error ? (
            <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 p-5 text-center space-y-3">
              <WifiOff size={22} className="text-amber-400 mx-auto" />
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">{error}</p>
              <button
                type="button"
                onClick={() => void loadTafsir()}
                className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[var(--primary-emerald)] text-[#06150F] text-xs font-semibold cursor-pointer hover:opacity-90"
              >
                <RefreshCw size={14} /> Try again
              </button>
            </div>
          ) : (
            <article
              dir={selectedBook.dir}
              className={`space-y-3.5 text-sm sm:text-[15px] leading-[1.85] text-[var(--text-primary)] ${
                selectedBook.dir === 'rtl' ? 'text-right font-arabic text-base sm:text-lg leading-[2.0]' : 'text-left'
              }`}
            >
              {data?.paragraphs.map((para, idx) => (
                <p key={idx} className="text-[var(--text-secondary)]">
                  {para}
                </p>
              ))}
              <p className="pt-3 text-[11px] text-[var(--text-muted)] border-t border-[var(--border-color)]">
                Source: {data?.resourceName || selectedBook.name} · {selectedBook.author} (via Quran.com API v4)
              </p>
            </article>
          )}
        </div>

        {/* Bottom Prev / Next Verse Bar */}
        <div className="px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] border-t border-[var(--border-color)] bg-[var(--bg-primary)] flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            disabled={!canPrev}
            onClick={onPrevVerse}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-[var(--border-color-highlight)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <ChevronLeft size={16} className="rtl:rotate-180" />
            <span>Previous verse</span>
          </button>

          <span className="text-xs font-mono text-[var(--text-muted)]">{verse.verseKey}</span>

          <button
            type="button"
            disabled={!canNext}
            onClick={onNextVerse}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-4 rounded-xl border border-[var(--border-color-highlight)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <span>Next verse</span>
            <ChevronRight size={16} className="rtl:rotate-180" />
          </button>
        </div>
      </div>
    </div>
  );
}
