import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useAppLocale } from '../../lib/i18n';
import { NavDrawerContent } from './NavDrawerContent';
import type { NavItemConfig } from '../../lib/navConfig';
import { trackNavEvent } from '../../lib/navAnalytics';

interface AppNavDrawerProps {
  isOpen: boolean;
  onClose: (reason: 'backdrop' | 'escape' | 'back_button' | 'swipe' | 'item_select') => void;
  returnFocusRef: React.RefObject<HTMLButtonElement | null>;
  pathname: string;
  search: string;
  referralsActive: boolean;
  colorTheme: 'dark' | 'light';
  onToggleTheme: () => void;
  onNavigateItem: (item: NavItemConfig, source: 'drawer' | 'sidebar') => void;
  onNavigatePath: (path: string, itemId: string, source: 'drawer' | 'sidebar') => void;
  /** Offset from bottom so the drawer never covers the mini-player + bottom bar */
  bottomOffsetCss: string;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function AppNavDrawer({
  isOpen,
  onClose,
  returnFocusRef,
  pathname,
  search,
  referralsActive,
  colorTheme,
  onToggleTheme,
  onNavigateItem,
  onNavigatePath,
  bottomOffsetCss,
}: AppNavDrawerProps) {
  const { isRtl, t } = useAppLocale();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const pushedHistoryRef = useRef(false);
  const closingViaPopstateRef = useRef(false);

  // Lazy-mount inner content after first open so closed drawer has zero initial DOM weight
  const [hasOpenedOnce, setHasOpenedOnce] = useState(isOpen);
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (isOpen) setHasOpenedOnce(true);
  }, [isOpen]);

  // Body scroll lock while open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen]);

  // Push history entry so Android / browser Back closes drawer instead of leaving the page
  useEffect(() => {
    if (!isOpen) {
      if (pushedHistoryRef.current && !closingViaPopstateRef.current) {
        pushedHistoryRef.current = false;
        if (window.history.state?.noorayaDrawerOpen) {
          window.history.back();
        }
      }
      closingViaPopstateRef.current = false;
      return;
    }

    if (!window.history.state?.noorayaDrawerOpen) {
      window.history.pushState(
        { ...(window.history.state || {}), noorayaDrawerOpen: true },
        ''
      );
      pushedHistoryRef.current = true;
    }

    const onPopState = () => {
      if (pushedHistoryRef.current) {
        pushedHistoryRef.current = false;
        closingViaPopstateRef.current = true;
        onClose('back_button');
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
    };
  }, [isOpen, onClose]);

  // Escape key & focus trap + return focus to menu trigger on close
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 30);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose('escape');
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const focusables: HTMLElement[] = Array.from(
        dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)
      ).filter((el): el is HTMLElement => el instanceof HTMLElement && el.offsetParent !== null);
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      returnFocusRef.current?.focus();
    };
  }, [isOpen, onClose, returnFocusRef]);

  // Swipe toward closing edge (left in LTR, right in RTL)
  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    setDragOffsetX(0);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 10) {
      touchStartRef.current = null;
      setDragOffsetX(0);
      return;
    }
    const clamped = isRtl ? Math.max(0, dx) : Math.min(0, dx);
    setDragOffsetX(clamped);
  };

  const handleTouchEnd = () => {
    const shouldClose = isRtl ? dragOffsetX > 56 : dragOffsetX < -56;
    touchStartRef.current = null;
    setDragOffsetX(0);
    if (shouldClose) {
      onClose('swipe');
    }
  };

  const closedTransform = isRtl ? 'translateX(100%)' : 'translateX(-100%)';
  const openTransform = dragOffsetX !== 0 ? `translateX(${dragOffsetX}px)` : 'translateX(0)';

  return (
    <div
      className={`lg:hidden fixed inset-x-0 top-0 z-50 ${
        isOpen ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
      style={{ bottom: bottomOffsetCss }}
      aria-hidden={!isOpen}
    >
      {/* Dimmed Backdrop */}
      <div
        onClick={() => {
          trackNavEvent('nav_drawer_close', { source: 'backdrop' });
          onClose('backdrop');
        }}
        className={`absolute inset-0 bg-black/60 transition-opacity duration-[220ms] ease-out motion-reduce:duration-0 ${
          isOpen ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Opaque Slide-Over Drawer Panel */}
      <div
        ref={dialogRef}
        id="nooraya-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label={t.drawerNavLabel}
        data-testid="nav-v2-drawer"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="absolute top-0 bottom-0 start-0 w-[80vw] max-w-[320px] bg-[var(--bg-primary)] border-e border-[var(--border-color-highlight)] shadow-2xl flex flex-col pt-[env(safe-area-inset-top,0px)] will-change-transform transition-transform duration-[220ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:duration-0"
        style={{
          transform: isOpen ? openTransform : closedTransform,
          transitionDuration: dragOffsetX !== 0 ? '0ms' : undefined,
        }}
      >
        {/* Top Close Strip */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-color)] shrink-0">
          <span className="text-sm font-serif font-semibold text-[var(--text-primary)] tracking-wide">
            {t.brandName}
          </span>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => onClose('backdrop')}
            aria-label={t.closeMenu}
            data-testid="nav-v2-drawer-close"
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-emerald)]"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Lazy-loaded shared drawer body */}
        <div className="flex-1 min-h-0">
          {hasOpenedOnce && (
            <NavDrawerContent
              pathname={pathname}
              search={search}
              referralsActive={referralsActive}
              colorTheme={colorTheme}
              onToggleTheme={onToggleTheme}
              source="drawer"
              onNavigateItem={(item, src) => {
                onNavigateItem(item, src);
                onClose('item_select');
              }}
              onNavigatePath={(path, itemId, src) => {
                onNavigatePath(path, itemId, src);
                onClose('item_select');
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
