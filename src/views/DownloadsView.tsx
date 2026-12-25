import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Crown, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { DownloadManager } from '../components/DownloadManager';

export function DownloadsView() {
  const { isPremium } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-20">
      <header className="space-y-2">
        <h2 className="text-2xl sm:text-3xl font-serif font-semibold text-[var(--text-primary)] tracking-tight">
          Offline Downloads
        </h2>
        <p className="text-sm text-[var(--text-muted)]">
          Manage Surahs stored on this device for offline listening without mobile data.
        </p>
      </header>

      {!isPremium && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent-gold)]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--accent-gold-text)]">
              <Crown size={16} aria-hidden="true" />
              <span>Premium required for new offline downloads</span>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Upgrade to download Surahs from any reciter and listen anywhere offline.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/dashboard/premium')}
            className="medina-btn-primary text-xs shrink-0 cursor-pointer"
          >
            <span>View Premium</span>
            <ArrowRight size={14} className="rtl:rotate-180" aria-hidden="true" />
          </button>
        </div>
      )}

      <DownloadManager />
    </div>
  );
}
