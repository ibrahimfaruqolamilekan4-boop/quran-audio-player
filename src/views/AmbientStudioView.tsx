import React from 'react';
import { Volume2, Film, Check, X } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { AMBIENT_TRACKS } from '../lib/constants';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export function AmbientStudioView() {
  const {
    currentAmbient,
    setAmbientTrack,
    ambientVolume,
    setAmbientVolume,
    customVideos,
    activeBackgroundVideoId,
    setActiveBackgroundVideoId,
  } = usePlayer();
  const { isPremium } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-20">
      <header className="space-y-2">
        <h2 className="text-2xl sm:text-3xl font-serif font-semibold text-[var(--text-primary)] tracking-tight">
          Ambient Studio
        </h2>
        <p className="text-sm text-[var(--text-muted)] max-w-2xl">
          Layer calming natural soundscapes and live visual scenes behind your Quran recitation.
        </p>
      </header>

      {/* Ambient soundscapes */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-lg font-serif font-semibold text-[var(--text-primary)]">
            Soundscapes
          </h3>
          <div className="flex items-center gap-3 min-w-[200px]">
            <Volume2 size={16} className="text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={ambientVolume}
              onChange={(e) => setAmbientVolume(parseFloat(e.target.value))}
              aria-label="Ambient soundscape volume"
              className="w-full"
            />
            <span className="text-xs font-mono tabular-nums text-[var(--text-muted)] w-9 text-end">
              {Math.round(ambientVolume * 100)}%
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setAmbientTrack(null)}
            className={`min-h-[88px] p-4 rounded-2xl border flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
              !currentAmbient
                ? 'bg-[var(--bg-surface-raised)] border-[var(--primary-emerald)] text-[var(--primary-emerald)] font-semibold'
                : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <X size={20} aria-hidden="true" />
            <span className="text-xs">Off</span>
          </button>

          {AMBIENT_TRACKS.map((track) => {
            const active = currentAmbient?.id === track.id;
            const Icon = track.icon;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => setAmbientTrack(active ? null : track)}
                aria-pressed={active}
                className={`min-h-[88px] p-4 rounded-2xl border flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--bg-surface-raised)] border-[var(--primary-emerald)] text-[var(--primary-emerald)] font-semibold'
                    : 'bg-[var(--bg-surface)] border-[var(--border-color)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-color-highlight)]'
                }`}
              >
                <Icon size={22} strokeWidth={active ? 2 : 1.6} aria-hidden="true" />
                <span className="text-xs">{track.name}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Atmospheric visual backgrounds */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-serif font-semibold text-[var(--text-primary)]">
            Visual Backgrounds
          </h3>
          {!isPremium && (
            <button
              type="button"
              onClick={() => navigate('/dashboard/premium')}
              className="text-xs font-semibold text-[var(--accent-gold-text)] hover:underline cursor-pointer"
            >
              Unlock all HD scenes
            </button>
          )}
        </div>

        {customVideos.length === 0 ? (
          <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-color)] text-sm text-[var(--text-muted)]">
            No custom background scenes available yet. Default Medina Emerald backdrop is active.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {customVideos.map((vid) => {
              const selected = activeBackgroundVideoId === vid.id || activeBackgroundVideoId === vid.videoUrl;
              const poster = vid.posterUrl || vid.poster_url;
              return (
                <button
                  key={vid.id}
                  type="button"
                  onClick={() => setActiveBackgroundVideoId(selected ? null : vid.id)}
                  className={`text-start rounded-2xl overflow-hidden border transition-colors cursor-pointer bg-[var(--bg-surface)] ${
                    selected
                      ? 'border-[var(--primary-emerald)]'
                      : 'border-[var(--border-color)] hover:border-[var(--border-color-highlight)]'
                  }`}
                >
                  <div className="aspect-video w-full bg-[var(--bg-surface-raised)] relative overflow-hidden">
                    {poster ? (
                      <img
                        src={poster}
                        alt={vid.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                        <Film size={24} aria-hidden="true" />
                      </div>
                    )}
                    {selected && (
                      <span className="absolute top-2 end-2 w-7 h-7 rounded-full bg-[var(--primary-emerald)] text-white flex items-center justify-center">
                        <Check size={14} aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <div className="p-3.5">
                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {vid.name}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
