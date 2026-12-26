/**
 * Single Source of Truth for Nooraya Navigation v2 (`nav_v2`)
 *
 * ZERO duplication: every destination lives in either the Bottom Bar OR exactly one
 * Drawer group (never both). On desktop (>=1024px), the sidebar renders the primary
 * bottom items at the top followed by the grouped drawer items.
 */
import type { LucideIcon } from 'lucide-react';
import {
  Sparkles,
  BookOpen,
  Crown,
  Settings,
  Disc3,
  Waves,
  BookText,
  Clock,
  Compass,
  Sun,
  Headphones,
  Download,
  BarChart2,
  Gift,
  Users,
  Video,
  Music,
  CreditCard,
  HelpCircle,
  Info,
  Shield,
  FileText,
} from 'lucide-react';
import type { NAV_TRANSLATIONS } from './i18n';

export type NavItemKey = keyof (typeof NAV_TRANSLATIONS)['en']['items'];
export type NavGroupKey = keyof (typeof NAV_TRANSLATIONS)['en']['groups'];

export interface NavItemConfig {
  id: string;
  labelKey: NavItemKey;
  /** Route navigated to when tapped */
  path: string;
  icon: LucideIcon;
  /** Match helper for highlighting active state */
  matchPrefixes?: string[];
  /** Only show when user.role === 'admin' */
  adminOnly?: boolean;
  /** Show only when referral program is enabled (or admin preview) */
  requiresReferrals?: boolean;
  /** Show only when Quran Reader v1 flag is enabled */
  requiresQuranReader?: boolean;
  /** Optional subtle tag indicating a Premium-gated feature (no dark patterns) */
  premiumTag?: boolean;
  /** Sub-page flag: shows Back arrow instead of Menu button in the header */
  isSubPage?: boolean;
  /** Fallback route if browser history has no prior in-app entry */
  parentPath?: string;
}

export interface NavGroupConfig {
  id: NavGroupKey;
  labelKey: NavGroupKey;
  adminOnly?: boolean;
  items: NavItemConfig[];
}

export interface NavVisibilityContext {
  isAdmin: boolean;
  referralsActive: boolean;
  isPremium: boolean;
  quranReaderEnabled?: boolean;
}

/**
 * Permanent Bottom Bar destinations (strictly 4 items on phone & portrait tablet;
 * placed at the top of the persistent sidebar on desktop >= 1024px).
 */
export const PRIMARY_BOTTOM_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    id: 'home',
    labelKey: 'explore',
    path: '/dashboard/home',
    icon: Sparkles,
    matchPrefixes: ['/dashboard/home'],
  },
  {
    id: 'library',
    labelKey: 'surah',
    path: '/dashboard/library',
    icon: BookOpen,
    matchPrefixes: ['/dashboard/library'],
  },
  {
    id: 'premium',
    labelKey: 'premium',
    path: '/dashboard/premium',
    icon: Crown,
    matchPrefixes: ['/dashboard/premium'],
  },
  {
    id: 'settings',
    labelKey: 'settings',
    path: '/dashboard/settings',
    icon: Settings,
    matchPrefixes: ['/dashboard/settings'],
  },
] as const;

/**
 * Grouped Drawer / Sidebar destinations (zero overlap with PRIMARY_BOTTOM_NAV_ITEMS).
 */
export const DRAWER_NAV_GROUPS: readonly NavGroupConfig[] = [
  {
    id: 'listen',
    labelKey: 'listen',
    items: [
      {
        id: 'read',
        labelKey: 'reader',
        path: '/dashboard/read',
        icon: BookText,
        matchPrefixes: ['/dashboard/read'],
        requiresQuranReader: true,
      },
      {
        id: 'reciters',
        labelKey: 'reciters',
        path: '/dashboard/reciters',
        icon: Disc3,
        matchPrefixes: ['/dashboard/reciters'],
      },
      {
        id: 'ambient',
        labelKey: 'ambient',
        path: '/dashboard/ambient',
        icon: Waves,
        matchPrefixes: ['/dashboard/ambient'],
      },
    ],
  },
  {
    id: 'worship',
    labelKey: 'worship',
    items: [
      {
        id: 'prayer-times',
        labelKey: 'prayerTimes',
        path: '/dashboard/prayer-times',
        icon: Clock,
        matchPrefixes: ['/dashboard/prayer-times'],
      },
      {
        id: 'qibla',
        labelKey: 'qibla',
        path: '/dashboard/qibla',
        icon: Compass,
        matchPrefixes: ['/dashboard/qibla'],
      },
      {
        id: 'azkar',
        labelKey: 'azkar',
        path: '/dashboard/azkar',
        icon: Sun,
        matchPrefixes: ['/dashboard/azkar'],
      },
    ],
  },
  {
    id: 'focus',
    labelKey: 'focus',
    items: [
      {
        id: 'hub',
        labelKey: 'focusSpace',
        path: '/dashboard/hub',
        icon: Headphones,
        matchPrefixes: ['/dashboard/hub'],
      },
    ],
  },
  {
    id: 'library',
    labelKey: 'library',
    items: [
      {
        id: 'downloads',
        labelKey: 'downloads',
        path: '/dashboard/downloads',
        icon: Download,
        matchPrefixes: ['/dashboard/downloads', '/dashboard/offline'],
        premiumTag: true,
        isSubPage: true,
        parentPath: '/dashboard/library',
      },
      {
        id: 'insights',
        labelKey: 'activity',
        path: '/dashboard/insights',
        icon: BarChart2,
        matchPrefixes: ['/dashboard/insights'],
      },
    ],
  },
  {
    id: 'community',
    labelKey: 'community',
    items: [
      {
        id: 'referrals',
        labelKey: 'referrals',
        path: '/dashboard/referrals',
        icon: Gift,
        matchPrefixes: ['/dashboard/referrals', '/dashboard/ambassador'],
        requiresReferrals: true,
        isSubPage: true,
        parentPath: '/dashboard/home',
      },
    ],
  },
  {
    id: 'admin',
    labelKey: 'admin',
    adminOnly: true,
    items: [
      {
        id: 'admin-users',
        labelKey: 'adminUsers',
        path: '/admin?tab=users',
        icon: Users,
        adminOnly: true,
        isSubPage: true,
        parentPath: '/dashboard/home',
      },
      {
        id: 'admin-backgrounds',
        labelKey: 'adminBackgrounds',
        path: '/admin?tab=backgrounds',
        icon: Video,
        adminOnly: true,
        isSubPage: true,
        parentPath: '/dashboard/home',
      },
      {
        id: 'admin-feed',
        labelKey: 'adminFeed',
        path: '/admin?tab=recitations',
        icon: Music,
        adminOnly: true,
        isSubPage: true,
        parentPath: '/dashboard/home',
      },
      {
        id: 'admin-payments',
        labelKey: 'adminPayments',
        path: '/admin?tab=payments',
        icon: CreditCard,
        adminOnly: true,
        isSubPage: true,
        parentPath: '/dashboard/home',
      },
    ],
  },
  {
    id: 'help',
    labelKey: 'help',
    items: [
      {
        id: 'help-faq',
        labelKey: 'helpFaq',
        path: '/dashboard/help?tab=faq',
        icon: HelpCircle,
        isSubPage: true,
        parentPath: '/dashboard/home',
      },
      {
        id: 'help-about',
        labelKey: 'about',
        path: '/dashboard/help?tab=about',
        icon: Info,
        isSubPage: true,
        parentPath: '/dashboard/home',
      },
      {
        id: 'help-privacy',
        labelKey: 'privacy',
        path: '/dashboard/help?tab=privacy',
        icon: Shield,
        isSubPage: true,
        parentPath: '/dashboard/home',
      },
      {
        id: 'help-terms',
        labelKey: 'terms',
        path: '/dashboard/help?tab=terms',
        icon: FileText,
        isSubPage: true,
        parentPath: '/dashboard/home',
      },
    ],
  },
] as const;

/** Routes where the bottom bar is always hidden (full-screen experiences). */
export const FULLSCREEN_HIDE_BOTTOM_BAR_PREFIXES = [
  '/dashboard/player',
  '/auth',
] as const;

export function getVisibleDrawerGroups(ctx: NavVisibilityContext): NavGroupConfig[] {
  const result: NavGroupConfig[] = [];
  for (const group of DRAWER_NAV_GROUPS) {
    if (group.adminOnly && !ctx.isAdmin) continue;
    const visibleItems = group.items.filter((item) => {
      if (item.adminOnly && !ctx.isAdmin) return false;
      if (item.requiresReferrals && !ctx.referralsActive && !ctx.isAdmin) return false;
      if (item.requiresQuranReader && !ctx.quranReaderEnabled) return false;
      return true;
    });
    if (visibleItems.length > 0) {
      result.push({ ...group, items: visibleItems });
    }
  }
  return result;
}

export function isNavItemActive(
  item: NavItemConfig,
  pathname: string,
  search = ''
): boolean {
  const [itemPath, itemQuery] = item.path.split('?');
  if (itemQuery) {
    if (pathname !== itemPath) return false;
    const expected = new URLSearchParams(itemQuery);
    const actual = new URLSearchParams(search);
    for (const [k, v] of expected.entries()) {
      if (actual.get(k) !== v) return false;
    }
    return true;
  }
  const prefixes = item.matchPrefixes && item.matchPrefixes.length > 0 ? item.matchPrefixes : [itemPath];
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export interface RouteHeaderMeta {
  titleKey: NavItemKey;
  isSubPage: boolean;
  parentPath: string;
}

export function resolveRouteHeaderMeta(
  pathname: string,
  search = ''
): RouteHeaderMeta {
  const params = new URLSearchParams(search);

  // Explicit sub-page states via query params (e.g., /dashboard/reciters?reciter=id, /dashboard/settings?section=...)
  if (pathname.startsWith('/dashboard/reciters') && params.has('reciter')) {
    return { titleKey: 'reciters', isSubPage: true, parentPath: '/dashboard/reciters' };
  }
  if (pathname.startsWith('/dashboard/settings') && params.has('section')) {
    return { titleKey: 'settings', isSubPage: true, parentPath: '/dashboard/settings' };
  }
  if (pathname.startsWith('/dashboard/help')) {
    const tab = params.get('tab');
    if (tab === 'about') return { titleKey: 'about', isSubPage: true, parentPath: '/dashboard/home' };
    if (tab === 'privacy') return { titleKey: 'privacy', isSubPage: true, parentPath: '/dashboard/home' };
    if (tab === 'terms') return { titleKey: 'terms', isSubPage: true, parentPath: '/dashboard/home' };
    return { titleKey: 'helpFaq', isSubPage: true, parentPath: '/dashboard/home' };
  }
  if (pathname.startsWith('/dashboard/diag')) {
    return { titleKey: 'diagnostics', isSubPage: true, parentPath: '/dashboard/settings' };
  }
  if (pathname.startsWith('/dashboard/player')) {
    return { titleKey: 'player', isSubPage: true, parentPath: '/dashboard/home' };
  }
  if (pathname === '/dashboard/read' || pathname === '/dashboard/read/') {
    return { titleKey: 'reader', isSubPage: false, parentPath: '/dashboard/home' };
  }
  if (pathname.startsWith('/dashboard/read/')) {
    return { titleKey: 'reader', isSubPage: true, parentPath: '/dashboard/read' };
  }

  for (const item of PRIMARY_BOTTOM_NAV_ITEMS) {
    if (isNavItemActive(item, pathname, search)) {
      return {
        titleKey: item.labelKey,
        isSubPage: Boolean(item.isSubPage),
        parentPath: item.parentPath || '/dashboard/home',
      };
    }
  }

  for (const group of DRAWER_NAV_GROUPS) {
    for (const item of group.items) {
      if (isNavItemActive(item, pathname, search)) {
        return {
          titleKey: item.labelKey,
          isSubPage: Boolean(item.isSubPage),
          parentPath: item.parentPath || '/dashboard/home',
        };
      }
    }
  }

  return { titleKey: 'explore', isSubPage: false, parentPath: '/dashboard/home' };
}

export function shouldHideBottomBar(
  pathname: string,
  options: { isNowPlayingOpen?: boolean; isKeyboardOpen?: boolean; isAdhanFullscreen?: boolean } = {}
): boolean {
  if (options.isNowPlayingOpen || options.isKeyboardOpen || options.isAdhanFullscreen) {
    return true;
  }
  if (pathname === '/') return true;
  return FULLSCREEN_HIDE_BOTTOM_BAR_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

export function getPremiumExpiryMeta(
  isPremium: boolean,
  expiresAt?: string | null,
  plan?: string | null
): {
  status: 'free' | 'active' | 'expiring_soon' | 'lifetime';
  labelDate: string | null;
  daysLeft: number | null;
} {
  if (!isPremium) {
    return { status: 'free', labelDate: null, daysLeft: null };
  }
  if (plan === 'lifetime' || !expiresAt) {
    return { status: 'lifetime', labelDate: null, daysLeft: null };
  }
  const expMs = new Date(expiresAt).getTime();
  if (!Number.isFinite(expMs)) {
    return { status: 'active', labelDate: null, daysLeft: null };
  }
  const daysLeft = Math.ceil((expMs - Date.now()) / (1000 * 60 * 60 * 24));
  const labelDate = new Date(expMs).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  if (daysLeft <= 7) {
    return { status: 'expiring_soon', labelDate, daysLeft: Math.max(0, daysLeft) };
  }
  return { status: 'active', labelDate, daysLeft };
}
