import React, { useState } from 'react';
import { BookOpenText, Bookmark, Check, Copy, Play } from 'lucide-react';
import type { AyahContent } from '../../lib/quranText';
import type { FontScale, BackdropMode } from './ReadingControlsBar';

const ARABIC_SIZE_MAP: Record<FontScale, string> = {
  S: 'text-2xl leading-[2.1]',
  M: 'text-3xl leading-[2.15]',
  L: 'text-4xl leading-[2.2]',
  XL: 'text-5xl leading-[2.2]',
};

interface AyahCardProps {
  surahId: number;
  surahName: string;
  ayah: AyahContent;
  showTransliteration: boolean;
  showTranslation: boolean;
  fontSize: FontScale;
  backdropMode: BackdropMode;
  isPlayingThis: boolean;
  isBookmarked: boolean;
  onPlayAyah: (ayahNumber: number) => void;
  onOpenTafsir: (ayah: AyahContent) => void;
  onToggleBookmark: (ayah: AyahContent) => void;
}

export function AyahCard({
  surahId,
  surahName,
  ayah,
  showTransliteration,
  showTranslation,
  fontSize,
  backdropMode,
  isPlayingThis,
  isBookmarked,
  onPlayAyah,
  onOpenTafsir,
  onToggleBookmark,
}: AyahCardProps) {
  const [copied, setCopied] = useState(false);

  const cardSurface =
    backdropMode === 'clear'
      ? 'bg-[#06150F]/45 backdrop-blur-md border-white/15'
      : backdropMode === 'solid'
      ? 'bg-[#092017] border-white/10'
      : 'bg-[#06150F]/70 backdrop-blur-lg border-white/10';

  const handleCopy = async () => {
    const text = [
      `${surahName} (${surahId}:${ayah.numberInSurah})`,
      ayah.arabic,
      showTransliteration ? ayah.transliteration : '',
      showTranslation ? ayah.translation : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  return (
    <article
      id={`ayah-${surahId}-${ayah.numberInSurah}`}
      className={`rounded-3xl border p-5 sm:p-6 transition-all shadow-lg ${cardSurface} ${
        isPlayingThis ? 'ring-2 ring-[#D4AF37]/70 border-[#D4AF37]/50' : ''
      }`}
    >
      {/* Header badge */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/12 border border-[#D4AF37]/30 text-[#F4D77B] text-xs font-bold">
          {surahId}:{ayah.numberInSurah}
        </span>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onPlayAyah(ayah.numberInSurah)}
            title="Play this verse"
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all cursor-pointer ${
              isPlayingThis
                ? 'bg-[#D4AF37] border-[#D4AF37] text-[#06150F]'
                : 'bg-white/5 hover:bg-[#1F8A6A]/25 border-white/10 text-[#F6F1E4]'
            }`}
          >
            <Play size={12} className={isPlayingThis ? 'fill-current' : ''} />
            <span>{isPlayingThis ? 'Playing' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(ayah)}
            title={isBookmarked ? 'Remove bookmark' : 'Bookmark verse'}
            className={`p-2 rounded-xl border transition-all cursor-pointer ${
              isBookmarked
                ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#F4D77B]'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-[#A8BFB3]'
            }`}
          >
            <Bookmark size={14} className={isBookmarked ? 'fill-current' : ''} />
          </button>

          <button
            type="button"
            onClick={() => void handleCopy()}
            title="Copy verse"
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#A8BFB3] hover:text-white transition-all cursor-pointer"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          </button>
        </div>
      </div>

      {/* Arabic Uthmani Text */}
      <p
        dir="rtl"
        className={`font-quran text-right text-[#FBF7EC] drop-shadow-sm ${ARABIC_SIZE_MAP[fontSize]}`}
      >
        {ayah.arabic}
      </p>

      {/* Transliteration */}
      {showTransliteration && ayah.transliteration && (
        <p className="mt-4 text-sm sm:text-[15px] leading-relaxed text-[#E7CF86] italic">
          {ayah.transliteration}
        </p>
      )}

      {/* Translation */}
      {showTranslation && ayah.translation && (
        <p className="mt-2.5 text-sm sm:text-base leading-relaxed text-[#D8E5DF]">
          {ayah.translation}
        </p>
      )}

      {/* Read Tafsir Action */}
      <div className="mt-4 pt-3 border-t border-white/8 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onOpenTafsir(ayah)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#1F8A6A]/18 hover:bg-[#1F8A6A]/30 border border-[#34C38F]/35 text-[#6EE7B7] text-xs font-semibold transition-all cursor-pointer"
        >
          <BookOpenText size={14} />
          <span>Read Tafsir Explanation</span>
        </button>
        <span className="text-[11px] text-[#A8BFB3]/70">Ibn Kathir (English)</span>
      </div>
    </article>
  );
}
