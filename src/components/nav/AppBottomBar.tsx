import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useAppLocale } from '../../lib/i18n';
import {
  PRIMARY_BOTTOM_NAV_ITEMS,
  isNavItemActive,
  getPremiumExpiryMeta,
  type NavItemConfig,
} from '../../lib/navConfig';

interface AppBottomBarProps {
  pathname: string;
  search: string;
  hidden?: boolean;
  onSelectItem: (item: NavItemConfig) => void;
}

/**
 * Permanent 4-tab mobile & portrait-tablet bottom bar for `nav_v2`.
 * Strictly: Explore, Surah, Premium, Settings.
 * Opaque surface, 44px+ tap targets, safe-area home-indicator padding.
 */
export function AppBottomBar({
  pathname,
  search,
  hidden = false,
  onSelectItem,
}: AppBottomBarProps) {
  const { user, isPremium } = useAuth();
  const { t } = useAppLocale();

  if (hidden) return null;

  const premiumMeta = getPremiumExpiryMeta(
    isPremium,
    user?.premium_expires_at,
    user?.subscription_plan
  );

  return (
    <nav
      aria-label={t.primaryNavLabel}
      data-testid="nav-v2-bottom-bar"
      className="lg:hidden fixed bottom-0 start-0 end-0 z-40 bg-[var(--bg-primary)] border-t border-[var(--border-color-highlight)] px-2 pb-[env(safe-area-inset-bottom,0px)] transition-colors"
    >
      <div className="grid grid-cols-4 gap-1 max-w-lg mx-auto h-[64px] items-center">
        {PRIMARY_BOTTOM_NAV_ITEMS.map((item) => {
          const active = isNavItemActive(item, pathname, search);
          const Icon = item.icon;
          const isPremiumTab = item.id === 'premium';
          const showExpiringBadge =
            isPremiumTab && premiumMeta.status === 'expiring_soon';
          const label =
            isPremiumTab && isPremium && premiumMeta.status === 'active'
              ? t.items.premium
              : t.items[item.labelKey];

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectItem(item)}
              aria-current={active ? 'page' : undefined}
              data-testid={`nav-v2-tab-${item.id}`}
              className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[48px] px-1 py-1 rounded-xl transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-emerald)] ${
                active
                  ? 'text-[var(--primary-emerald)] bg-[var(--primary-subtle)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="relative inline-flex items-center justify-center">
                <Icon
                  size={20}
                  strokeWidth={active ? 2.2 : 1.7}
                  aria-hidden="true"
                />
                {showExpiringBadge && (
                  <span
                    className="w-2 h-2 rounded-full bg-[var(--status-warning)] absolute -top-0.5 -end-1.5"
                    aria-label={t.premiumExpiringSoon}
                  />
                )}
              </span>
              <span className="text-[11px] font-medium leading-tight text-center truncate max-w-full">
                {label}
              </span>
              {isPremiumTab && isPremium && (
                <span className="sr-only">
                  {premiumMeta.labelDate
                    ? `${t.premiumRenews} ${premiumMeta.labelDate}`
                    : t.premiumActive}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
