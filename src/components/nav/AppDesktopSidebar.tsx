import React from 'react';
import { useAppLocale } from '../../lib/i18n';
import { NavDrawerContent } from './NavDrawerContent';
import type { NavItemConfig } from '../../lib/navConfig';

interface AppDesktopSidebarProps {
  pathname: string;
  search: string;
  referralsActive: boolean;
  colorTheme: 'dark' | 'light';
  onToggleTheme: () => void;
  onNavigateItem: (item: NavItemConfig, source: 'drawer' | 'sidebar') => void;
  onNavigatePath: (path: string, itemId: string, source: 'drawer' | 'sidebar') => void;
}

/**
 * Persistent opaque sidebar for large screens (>= 1024px) under `nav_v2`.
 * Mirrors automatically to the right side in RTL locales (`start-0`, `border-e`).
 */
export function AppDesktopSidebar({
  pathname,
  search,
  referralsActive,
  colorTheme,
  onToggleTheme,
  onNavigateItem,
  onNavigatePath,
}: AppDesktopSidebarProps) {
  const { t } = useAppLocale();

  return (
    <aside
      aria-label={t.sidebarNavLabel}
      data-testid="nav-v2-sidebar"
      className="hidden lg:flex flex-col fixed top-0 bottom-0 start-0 w-72 bg-[var(--bg-primary)] border-e border-[var(--border-color-highlight)] z-40 transition-colors"
    >
      <NavDrawerContent
        pathname={pathname}
        search={search}
        referralsActive={referralsActive}
        colorTheme={colorTheme}
        onToggleTheme={onToggleTheme}
        onNavigateItem={onNavigateItem}
        onNavigatePath={onNavigatePath}
        showPrimaryItems
        source="sidebar"
      />
    </aside>
  );
}
