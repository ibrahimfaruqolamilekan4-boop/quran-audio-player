import React, { useEffect } from 'react';
import { X, Minus, Plus, Bookmark, Trash2 } from 'lucide-react';
import {
  TRANSLATION_OPTIONS,
  TAFSIR_OPTIONS,
  type ReaderPreferences,
  type ReaderBookmark,
} from '../../lib/quranReader';

interface ReaderSettingsSheetProps {
  isOpen: boolean;
  prefs: ReaderPreferences;
  bookmarks: ReaderBookmark[];
  onUpdate: (patch: Partial<ReaderPreferences>) => void;
  onJumpToBookmark: (bookmark: ReaderBookmark) => void;
  onRemoveBookmark: (bookmark: ReaderBookmark) => void;
  onClose: () => void;
}

export function ReaderSettingsSheet({
  isOpen,
  prefs,
  bookmarks,
  onUpdate,
  onJumpToBookmark,
  onRemoveBookmark,
  onClose,
}: ReaderSettingsSheetProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end lg:items-center lg:justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Reader display settings"
      data-testid="reader-settings-sheet"
    >
      <div className="absolute inset-0 bg-black/65" onClick={onClose} />

      <div className="relative w-full lg:max-w-md max-h-[85vh] bg-[var(--bg-primary)] border-t lg:border border-[var(--border-color-highlight)] rounded-t-3xl lg:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-color)] shrink-0">
          <h3 className="text-base font-serif font-semibold text-[var(--text-primary)]">
            Reading Comfort
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reader settings"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))]">
          {/* Reading Mode */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Layout
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['verse', 'Verse by Verse'],
                  ['mushaf', 'Arabic Mushaf'],
                ] as const
              ).map(([mode, label]) => {
                const active = prefs.viewMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdate({ viewMode: mode })}
                    className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--primary-subtle)] text-[var(--primary-emerald)] border-[var(--primary-emerald)]/40'
                        : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-color)]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Visible Text Layers */}
          <div className="space-y-2.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Show in Verse View
            </label>
            <div className="space-y-2">
              {(
                [
                  ['showArabic', 'Arabic Script (Uthmani)'],
                  ['showTransliteration', 'Transliteration (Pronunciation)'],
                  ['showTranslation', 'English Translation'],
                ] as const
              ).map(([key, label]) => {
                const checked = prefs[key];
                return (
                  <button
                    key={key}
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => onUpdate({ [key]: !checked })}
                    className="w-full min-h-[46px] px-4 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] flex items-center justify-between text-sm text-[var(--text-primary)] cursor-pointer"
                  >
                    <span>{label}</span>
                    <span
                      className={`w-10 h-6 rounded-full p-0.5 transition-colors flex items-center ${
                        checked ? 'bg-[var(--primary-emerald)] justify-end' : 'bg-[var(--bg-surface-raised)] justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Sizes */}
          <div className="space-y-3">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Text Size
            </label>
            <div className="flex items-center justify-between bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl px-4 py-2">
              <span className="text-sm text-[var(--text-primary)]">Arabic</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease Arabic font size"
                  onClick={() => onUpdate({ arabicFontSize: Math.max(20, prefs.arabicFontSize - 2) })}
                  className="w-9 h-9 rounded-lg bg-[var(--bg-surface-raised)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <Minus size={15} />
                </button>
                <span className="w-9 text-center text-xs font-mono text-[var(--text-secondary)]">
                  {prefs.arabicFontSize}
                </span>
                <button
                  type="button"
                  aria-label="Increase Arabic font size"
                  onClick={() => onUpdate({ arabicFontSize: Math.min(44, prefs.arabicFontSize + 2) })}
                  className="w-9 h-9 rounded-lg bg-[var(--bg-surface-raised)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between bg-[var(--bg-surface)] border border-[var(--border-color)] rounded-xl px-4 py-2">
              <span className="text-sm text-[var(--text-primary)]">Translation &amp; Transliteration</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Decrease translation font size"
                  onClick={() =>
                    onUpdate({ translationFontSize: Math.max(13, prefs.translationFontSize - 1) })
                  }
                  className="w-9 h-9 rounded-lg bg-[var(--bg-surface-raised)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <Minus size={15} />
                </button>
                <span className="w-9 text-center text-xs font-mono text-[var(--text-secondary)]">
                  {prefs.translationFontSize}
                </span>
                <button
                  type="button"
                  aria-label="Increase translation font size"
                  onClick={() =>
                    onUpdate({ translationFontSize: Math.min(22, prefs.translationFontSize + 1) })
                  }
                  className="w-9 h-9 rounded-lg bg-[var(--bg-surface-raised)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                >
                  <Plus size={15} />
                </button>
              </div>
            </div>
          </div>

          {/* Translation Source */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Translation
            </label>
            <div className="grid grid-cols-1 gap-2">
              {TRANSLATION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ translationId: opt.id })}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border text-start transition-colors cursor-pointer ${
                    prefs.translationId === opt.id
                      ? 'bg-[var(--primary-subtle)] border-[var(--primary-emerald)]/40 text-[var(--primary-emerald)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="text-sm font-medium">{opt.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">{opt.author}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Default Tafsir */}
          <div className="space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Default Tafsir
            </label>
            <div className="grid grid-cols-1 gap-2">
              {TAFSIR_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdate({ tafsirId: opt.id })}
                  className={`min-h-[44px] px-4 py-2 rounded-xl border text-start transition-colors cursor-pointer ${
                    prefs.tafsirId === opt.id
                      ? 'bg-[var(--primary-subtle)] border-[var(--primary-emerald)]/40 text-[var(--primary-emerald)]'
                      : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-primary)]'
                  }`}
                >
                  <div className="text-sm font-medium">{opt.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)]">{opt.author}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Saved Bookmarks */}
          <div className="space-y-2.5 pt-2 border-t border-[var(--border-color)]">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <Bookmark size={13} /> Saved Bookmarks ({bookmarks.length})
            </div>
            {bookmarks.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-2">
                Tap Bookmark on any verse to save it here.
              </p>
            ) : (
              <div className="space-y-2">
                {bookmarks.slice(0, 12).map((bm) => (
                  <div
                    key={bm.verseKey}
                    className="flex items-center gap-2 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-color)] px-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToBookmark(bm);
                        onClose();
                      }}
                      className="flex-1 text-start min-w-0 cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-[var(--primary-emerald)]">
                        {bm.surahName} · {bm.verseKey}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] truncate">
                        {bm.snippet}
                      </div>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove bookmark ${bm.verseKey}`}
                      onClick={() => onRemoveBookmark(bm)}
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
