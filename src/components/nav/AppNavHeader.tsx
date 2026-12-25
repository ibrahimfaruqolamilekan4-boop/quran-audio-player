import React from 'react';
import { Menu, ArrowLeft } from 'lucide-react';
import { useAppLocale } from '../../lib/i18n';

interface AppNavHeaderProps {
  title: string;
  isSubPage: boolean;
  isDrawerOpen: boolean;
  onOpenDrawer: () => void;
  onGoBack: () => void;
  menuButtonRef?: React.RefObject<HTMLButtonElement | null>;
}

/**
 * Compact opaque top bar for `nav_v2` (phone & portrait tablet).
 * Shows a Menu (three-line) button at the top-start on main screens,
 * or a Back arrow in the exact same slot on sub-pages.
 */
export function AppNavHeader({
  title,
  isSubPage,
  isDrawerOpen,
  onOpenDrawer,
  onGoBack,
  menuButtonRef,
}: AppNavHeaderProps) {
  const { t } = useAppLocale();

  return (
    <header
      className="lg:hidden fixed top-0 start-0 end-0 z-40 bg-[var(--bg-primary)] border-b border-[var(--border-color-highlight)] pt-[max(0.25rem,env(safe-area-inset-top,0px))] px-2 transition-colors"
    >
      <div className="min-h-[52px] flex items-center gap-2">
        {isSubPage ? (
          <button
            type="button"
            onClick={onGoBack}
            aria-label={t.goBack}
            data-testid="nav-v2-back-btn"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-surface)] active:scale-95 transition-colors shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-emerald)]"
          >
            <ArrowLeft size={22} className="rtl:rotate-180" aria-hidden="true" />
          </button>
        ) : (
          <button
            ref={menuButtonRef}
            type="button"
            onClick={onOpenDrawer}
            aria-label={t.openMenu}
            aria-expanded={isDrawerOpen}
            aria-controls="nooraya-nav-drawer"
            data-testid="nav-v2-menu-btn"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--text-primary)] hover:bg-[var(--bg-surface)] active:scale-95 transition-colors shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-emerald)]"
          >
            <Menu size={22} aria-hidden="true" />
          </button>
        )}

        <h1 className="text-base font-serif font-semibold text-[var(--text-primary)] truncate flex-1 tracking-tight">
          {title}
        </h1>

        {/* Keep layout visually balanced without adding duplicate nav items */}
        <div className="w-[44px] shrink-0" aria-hidden="true" />
      </div>
    </header>
  );
}
