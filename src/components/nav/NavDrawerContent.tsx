import React from 'react';
import {
  User as UserIcon,
  LogOut,
  Crown,
  Sun,
  Moon,
  Globe,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useAppLocale, SUPPORTED_LOCALES } from '../../lib/i18n';
import { APP_BUILD_VERSION } from '../../lib/featureFlags';
import {
  PRIMARY_BOTTOM_NAV_ITEMS,
  getVisibleDrawerGroups,
  isNavItemActive,
  getPremiumExpiryMeta,
  type NavItemConfig,
} from '../../lib/navConfig';
import { trackNavEvent } from '../../lib/navAnalytics';
import { useQuranReader } from '../../hooks/useQuranReader';

interface NavDrawerContentProps {
  pathname: string;
  search: string;
  referralsActive: boolean;
  colorTheme: 'dark' | 'light';
  onToggleTheme: () => void;
  onNavigateItem: (item: NavItemConfig, source: 'drawer' | 'sidebar') => void;
  onNavigatePath: (path: string, itemId: string, source: 'drawer' | 'sidebar') => void;
  /** Desktop sidebar puts the 4 primary tabs at the top; mobile drawer hides them to prevent duplication. */
  showPrimaryItems?: boolean;
  source: 'drawer' | 'sidebar';
  onClose?: () => void;
}

export function NavDrawerContent({
  pathname,
  search,
  referralsActive,
  colorTheme,
  onToggleTheme,
  onNavigateItem,
  onNavigatePath,
  showPrimaryItems = false,
  source,
}: NavDrawerContentProps) {
  const { user, role, isPremium, logOut } = useAuth();
  const { locale, t, setLocale } = useAppLocale();
  const isAdmin = role === 'admin';
  const quranReaderEnabled = useQuranReader();

  const groups = getVisibleDrawerGroups({
    isAdmin,
    referralsActive,
    isPremium,
    quranReaderEnabled,
  });

  const premiumMeta = getPremiumExpiryMeta(
    isPremium,
    user?.premium_expires_at,
    user?.subscription_plan
  );

  const displayName =
    user?.displayName || user?.email?.split('@')[0] || t.guestListener;

  const statusLine = (() => {
    if (premiumMeta.status === 'free') return t.freePlan;
    if (premiumMeta.status === 'lifetime') return `${t.premiumPlan} · ${t.premiumLifetime}`;
    if (premiumMeta.status === 'expiring_soon' && premiumMeta.labelDate) {
      return `${t.premiumPlan} · ${t.premiumExpiringSoon} (${premiumMeta.labelDate})`;
    }
    if (premiumMeta.labelDate) {
      return `${t.premiumPlan} · ${t.premiumRenews} ${premiumMeta.labelDate}`;
    }
    return `${t.premiumPlan} · ${t.premiumActive}`;
  })();

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)] text-[var(--text-primary)]">
      {/* Brand mark on persistent desktop sidebar */}
      {showPrimaryItems && (
        <button
          type="button"
          onClick={() => onNavigatePath('/dashboard/home', 'brand', source)}
          className="flex items-center gap-3 px-5 pt-5 pb-4 text-start cursor-pointer hover:opacity-90 transition-opacity shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-emerald)]"
        >
          <div className="w-9 h-9 rounded-xl bg-[var(--primary-emerald)] flex items-center justify-center text-white shrink-0">
            <BookOpen size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-base font-serif font-semibold text-[var(--text-primary)] tracking-wide truncate">
              {t.brandName}
            </div>
            <div className="text-[11px] text-[var(--text-muted)] truncate">
              {t.brandSubtitle}
            </div>
          </div>
        </button>
      )}

      {/* Profile Header (links to Settings when signed in, or Auth when guest) */}
      <button
        type="button"
        onClick={() =>
          onNavigatePath(
            user ? '/dashboard/settings' : '/auth',
            user ? 'profile-settings' : 'auth',
            source
          )
        }
        className="w-full flex items-center gap-3 px-4 py-3.5 text-start border-b border-[var(--border-color)] hover:bg-[var(--bg-surface)] transition-colors cursor-pointer shrink-0 min-h-[64px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[var(--primary-emerald)]"
      >
        {user?.photoURL ? (
          <img
            src={user.photoURL}
            alt={displayName}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover border border-[var(--border-color-highlight)] shrink-0"
          />
        ) : (
          <div className="w-10 h-10 rounded-full bg-[var(--primary-subtle)] text-[var(--primary-emerald)] flex items-center justify-center shrink-0">
            <UserIcon size={18} />
          </div>
        )}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
            {displayName}
          </p>
          <p
            className={`text-xs truncate ${
              premiumMeta.status === 'expiring_soon'
                ? 'text-[var(--status-warning)]'
                : isPremium
                ? 'text-[var(--accent-gold-text)]'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {user ? statusLine : t.signInPrompt}
          </p>
        </div>
      </button>

      {/* Scrollable menu body */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-3 space-y-5">
        {/* Compact Premium Upgrade Card (free users only) */}
        {!isPremium && (
          <button
            type="button"
            onClick={() => onNavigatePath('/dashboard/premium', 'upgrade-card', source)}
            className="w-full text-start p-3.5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--accent-gold)]/35 hover:border-[var(--accent-gold)]/70 transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)]"
          >
            <div className="flex items-center gap-2 text-[var(--accent-gold-text)] text-xs font-semibold">
              <Crown size={14} aria-hidden="true" />
              <span>{t.upgradeCardTitle}</span>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
              {t.upgradeCardBody}
            </p>
            <span className="inline-block mt-2 text-xs font-semibold text-[var(--primary-emerald)]">
              {t.upgradeCardCta}
            </span>
          </button>
        )}

        {/* Primary items moved to top of sidebar on desktop (>=1024px) */}
        {showPrimaryItems && (
          <nav aria-label={t.primaryNavLabel} className="space-y-0.5 pb-3 border-b border-[var(--border-color)]">
            {PRIMARY_BOTTOM_NAV_ITEMS.map((item) => {
              const active = isNavItemActive(item, pathname, search);
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => onNavigateItem(item, source)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl text-sm transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-emerald)] ${
                    active
                      ? 'bg-[var(--bg-surface-raised)] text-[var(--primary-emerald)] font-semibold'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] font-medium'
                  }`}
                >
                  <Icon
                    size={18}
                    strokeWidth={active ? 2.2 : 1.7}
                    aria-hidden="true"
                    className={active ? 'text-[var(--primary-emerald)] shrink-0' : 'text-[var(--text-muted)] shrink-0'}
                  />
                  <span className="truncate">{t.items[item.labelKey]}</span>
                  {item.id === 'premium' && isPremium && (
                    <span className="ms-auto text-[11px] font-medium text-[var(--accent-gold-text)] shrink-0">
                      {premiumMeta.status === 'expiring_soon' ? t.premiumExpiringSoon : t.premiumActive}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        )}

        {/* Grouped Menu Items (single source from navConfig) */}
        <nav aria-label={t.drawerNavLabel} className="space-y-4">
          {groups.map((group) => (
            <div key={group.id}>
              <h3 className="px-3 mb-1.5 text-[11px] font-semibold tracking-wider text-[var(--text-muted)]">
                {t.groups[group.labelKey]}
              </h3>
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isNavItemActive(item, pathname, search);
                  const Icon = item.icon;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-current={active ? 'page' : undefined}
                        onClick={() => onNavigateItem(item, source)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 min-h-[44px] rounded-xl text-sm transition-colors cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--primary-emerald)] ${
                          active
                            ? 'bg-[var(--bg-surface-raised)] text-[var(--primary-emerald)] font-semibold'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] font-medium'
                        }`}
                      >
                        <Icon
                          size={18}
                          strokeWidth={active ? 2.2 : 1.7}
                          aria-hidden="true"
                          className={
                            active
                              ? 'text-[var(--primary-emerald)] shrink-0'
                              : item.adminOnly
                              ? 'text-[var(--accent-gold-text)] shrink-0'
                              : 'text-[var(--text-muted)] shrink-0'
                          }
                        />
                        <span className="truncate">{t.items[item.labelKey]}</span>
                        {item.premiumTag && !isPremium && (
                          <span className="ms-auto text-[11px] font-medium text-[var(--accent-gold-text)] shrink-0">
                            {t.premiumRequiredTag}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>
      </div>

      {/* Footer Controls: Theme Toggle, Language Switch, Sign Out, Version */}
      <div className="px-3 py-3 border-t border-[var(--border-color)] space-y-2.5 shrink-0 bg-[var(--bg-primary)]">
        {/* Appearance / Theme */}
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-medium text-[var(--text-muted)]">{t.themeLabel}</span>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)]">
            <button
              type="button"
              onClick={() => {
                if (colorTheme !== 'dark') {
                  onToggleTheme();
                  trackNavEvent('nav_theme_change', { itemId: 'dark', source });
                }
              }}
              aria-pressed={colorTheme === 'dark'}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md text-xs font-medium transition-colors cursor-pointer ${
                colorTheme === 'dark'
                  ? 'bg-[var(--bg-surface-raised)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Moon size={13} aria-hidden="true" />
              <span>{t.themeDark}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (colorTheme !== 'light') {
                  onToggleTheme();
                  trackNavEvent('nav_theme_change', { itemId: 'light', source });
                }
              }}
              aria-pressed={colorTheme === 'light'}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md text-xs font-medium transition-colors cursor-pointer ${
                colorTheme === 'light'
                  ? 'bg-[var(--bg-surface-raised)] text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Sun size={13} aria-hidden="true" />
              <span>{t.themeLight}</span>
            </button>
          </div>
        </div>

        {/* Language Switch (EN LTR / AR RTL) */}
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-xs font-medium text-[var(--text-muted)] flex items-center gap-1.5">
            <Globe size={13} aria-hidden="true" />
            <span>{t.languageLabel}</span>
          </span>
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-surface)] border border-[var(--border-color)]">
            {SUPPORTED_LOCALES.map((loc) => (
              <button
                key={loc.code}
                type="button"
                aria-pressed={locale === loc.code}
                onClick={() => {
                  setLocale(loc.code);
                  trackNavEvent('nav_locale_change', { itemId: loc.code, source });
                }}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  locale === loc.code
                    ? 'bg-[var(--bg-surface-raised)] text-[var(--text-primary)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                {loc.nativeLabel}
              </button>
            ))}
          </div>
        </div>

        {user && (
          <button
            type="button"
            onClick={() => void logOut()}
            className="w-full flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-xl text-xs font-medium text-[var(--status-error)] hover:bg-red-500/10 transition-colors cursor-pointer"
          >
            <LogOut size={16} aria-hidden="true" />
            <span>{t.signOut}</span>
          </button>
        )}

        <div className="px-3 pt-1 flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
          <span>{t.brandName}</span>
          <span>
            {t.versionLabel} {APP_BUILD_VERSION}
          </span>
        </div>
      </div>
    </div>
  );
}
