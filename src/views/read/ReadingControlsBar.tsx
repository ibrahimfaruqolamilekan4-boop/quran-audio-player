import React from 'react';
import { BookOpen, Languages, Type, Video } from 'lucide-react';
import type { Chapter } from '../../types';

export type FontScale = 'S' | 'M' | 'L' | 'XL';
export type BackdropMode = 'subtle' | 'clear' | 'solid';

interface ReadingControlsBarProps {
  chapters: Chapter[];
  selectedSurahId: number;
  onSelectSurah: (id: number) => void;
  showTransliteration: boolean;
  onToggleTransliteration: () => void;
  showTranslation: boolean;
  onToggleTranslation: () => void;
  fontSize: FontScale;
  onChangeFontSize: (size: FontScale) => void;
  backdropMode: BackdropMode;
  onChangeBackdropMode: (mode: BackdropMode) => void;
}

export function ReadingControlsBar({
  chapters,
  selectedSurahId,
  onSelectSurah,
  showTransliteration,
  onToggleTransliteration,
  showTranslation,
  onToggleTranslation,
  fontSize,
  onChangeFontSize,
  backdropMode,
  onChangeBackdropMode,
}: ReadingControlsBarProps) {
  return (
    <div className="bg-[#06150F]/70 backdrop-blur-xl border border-white/10 rounded-3xl p-4 shadow-xl space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Surah Picker */}
        <div className="flex items-center gap-2.5 flex-1 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#1F8A6A]/20 border border-[#1F8A6A]/40 flex items-center justify-center text-[#34C38F] shrink-0">
            <BookOpen size={17} />
          </div>
          <select
            value={selectedSurahId}
            onChange={(e) => onSelectSurah(Number(e.target.value))}
            className="w-full sm:max-w-xs bg-[#0B231A]/90 border border-white/12 rounded-xl px-3 py-2 text-sm text-[#F6F1E4] font-medium focus:outline-none focus:border-[#34C38F] cursor-pointer"
          >
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id} className="bg-[#06150F] text-[#F6F1E4]">
                {ch.id}. {ch.name_simple} ({ch.name_arabic})
              </option>
            ))}
          </select>
        </div>

        {/* Display Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleTransliteration}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
              showTransliteration
                ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#F4D77B]'
                : 'bg-white/5 border-white/10 text-[#A8BFB3] hover:text-white'
            }`}
          >
            <Type size={13} />
            <span>Transliteration</span>
          </button>

          <button
            type="button"
            onClick={onToggleTranslation}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer flex items-center gap-1.5 ${
              showTranslation
                ? 'bg-[#1F8A6A]/25 border-[#34C38F]/50 text-[#6EE7B7]'
                : 'bg-white/5 border-white/10 text-[#A8BFB3] hover:text-white'
            }`}
          >
            <Languages size={13} />
            <span>Translation</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/8">
        {/* Arabic Font Size */}
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A8BFB3] mr-1">
            Text
          </span>
          {(['S', 'M', 'L', 'XL'] as FontScale[]).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => onChangeFontSize(sz)}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                fontSize === sz
                  ? 'bg-[#1F8A6A] border-[#34C38F] text-white'
                  : 'bg-white/5 border-white/10 text-[#A8BFB3] hover:text-white'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>

        {/* Background Video Transparency Mode */}
        <div className="flex items-center gap-1.5">
          <Video size={13} className="text-[#D4AF37]" />
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A8BFB3] mr-1">
            Backdrop
          </span>
          {(
            [
              { id: 'clear', label: 'Clear' },
              { id: 'subtle', label: 'Subtle' },
              { id: 'solid', label: 'Solid' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChangeBackdropMode(m.id)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                backdropMode === m.id
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37]/50 text-[#F4D77B]'
                  : 'bg-white/5 border-white/10 text-[#A8BFB3] hover:text-white'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
