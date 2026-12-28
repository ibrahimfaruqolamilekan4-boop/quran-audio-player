import React, { useEffect, useState } from 'react';
import { BookOpenText, ChevronLeft, ChevronRight, RefreshCw, X } from 'lucide-react';
import { fetchAyahTafsir, type AyahContent } from '../../lib/quranText';

interface TafsirDrawerProps {
  isOpen: boolean;
  surahId: number;
  surahName: string;
  ayah: AyahContent | null;
  hasPrev: boolean;
  hasNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}

export function TafsirDrawer({
  isOpen,
  surahId,
  surahName,
  ayah,
  hasPrev,
  hasNext,
  onPrev,
  onNext,
  onClose,
}: TafsirDrawerProps) {
  const [tafsirText, setTafsirText] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !ayah) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setTafsirText('');

    fetchAyahTafsir(surahId, ayah.numberInSurah)
      .then((text) => {
        if (!cancelled) setTafsirText(text);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load Tafsir right now.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, surahId, ayah?.numberInSurah]);

  if (!isOpen || !ayah) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-2xl max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#071A13] border border-[#D4AF37]/30 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#0A241B]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37] shrink-0">
              <BookOpenText size={17} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-serif font-bold text-[#F6F1E4] truncate">
                Tafsir Ibn Kathir — {surahName} {surahId}:{ayah.numberInSurah}
              </h3>
              <p className="text-[11px] text-[#A8BFB3]">Verse explanation &amp; reflection</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-[#A8BFB3] hover:text-white cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          <div className="p-4 rounded-2xl bg-[#05120D]/80 border border-white/10 space-y-2">
            <p dir="rtl" className="font-quran text-2xl leading-[2.05] text-right text-[#FBF7EC]">
              {ayah.arabic}
            </p>
            {ayah.translation && (
              <p className="text-sm text-[#D8E5DF] leading-relaxed">{ayah.translation}</p>
            )}
          </div>

          {loading ? (
            <div className="py-10 flex items-center justify-center gap-2 text-sm text-[#6EE7B7]">
              <RefreshCw size={16} className="animate-spin" />
              <span>Loading Tafsir explanation...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-sm">
              {error}
            </div>
          ) : (
            <div className="text-sm sm:text-[15px] leading-relaxed text-[#E3ECE8] whitespace-pre-line">
              {tafsirText}
            </div>
          )}
        </div>

        {/* Footer navigation */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/10 bg-[#0A241B]">
          <button
            type="button"
            disabled={!hasPrev}
            onClick={onPrev}
            className="px-3.5 py-2 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-xs font-semibold text-[#F6F1E4] flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft size={14} />
            <span>Previous Ayah</span>
          </button>
          <button
            type="button"
            disabled={!hasNext}
            onClick={onNext}
            className="px-3.5 py-2 rounded-xl bg-[#1F8A6A] hover:bg-[#24A07B] disabled:opacity-40 text-xs font-semibold text-white flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
          >
            <span>Next Ayah</span>
            <ChevronRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
