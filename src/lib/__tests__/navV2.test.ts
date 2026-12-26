import { describe, it, expect, beforeEach } from 'vitest';
import {
  ADMIN_EMAIL,
  getFeatureFlags,
  isFeatureEnabled,
  resetFeatureFlagOverrides,
  setFeatureFlagOverride,
} from '../featureFlags';
import {
  PRIMARY_BOTTOM_NAV_ITEMS,
  DRAWER_NAV_GROUPS,
  getVisibleDrawerGroups,
  isNavItemActive,
  resolveRouteHeaderMeta,
  shouldHideBottomBar,
  getPremiumExpiryMeta,
} from '../navConfig';
import { NAV_TRANSLATIONS, getLocaleDir, getTranslations } from '../i18n';
import { trackNavEvent, getNavAnalyticsEvents, getNavUsageSummary } from '../navAnalytics';

describe('Navigation v2 feature flag (nav_v2)', () => {
  beforeEach(() => {
    resetFeatureFlagOverrides();
  });

  it('defaults OFF for standard users', () => {
    expect(isFeatureEnabled('navV2', 'listener@example.com', false)).toBe(false);
    expect(getFeatureFlags(null, false).navV2).toBe(false);
  });

  it('auto-enables for ADMIN_EMAIL and admin role', () => {
    expect(isFeatureEnabled('navV2', ADMIN_EMAIL, false)).toBe(true);
    expect(isFeatureEnabled('navV2', 'other@example.com', true)).toBe(true);
  });

  it('respects explicit kill switch override even for admins', () => {
    setFeatureFlagOverride('navV2', false);
    expect(isFeatureEnabled('navV2', ADMIN_EMAIL, true)).toBe(false);
    resetFeatureFlagOverrides();
    expect(isFeatureEnabled('navV2', ADMIN_EMAIL, true)).toBe(true);
  });

  it('allows explicit opt-in override for regular users', () => {
    setFeatureFlagOverride('navV2', true);
    expect(isFeatureEnabled('navV2', 'listener@example.com', false)).toBe(true);
  });
});

describe('Navigation v2 config invariants (zero duplication)', () => {
  it('defines strictly 4 permanent bottom bar tabs in exact order', () => {
    expect(PRIMARY_BOTTOM_NAV_ITEMS).toHaveLength(4);
    expect(PRIMARY_BOTTOM_NAV_ITEMS.map((item) => item.id)).toEqual([
      'home',
      'library',
      'premium',
      'settings',
    ]);
  });

  it('has zero id or path overlap between bottom bar and drawer groups', () => {
    const bottomIds = new Set(PRIMARY_BOTTOM_NAV_ITEMS.map((item) => item.id));
    const bottomPaths = new Set(PRIMARY_BOTTOM_NAV_ITEMS.map((item) => item.path));
    const seenDrawerIds = new Set<string>();
    const seenDrawerPaths = new Set<string>();

    for (const group of DRAWER_NAV_GROUPS) {
      for (const item of group.items) {
        expect(bottomIds.has(item.id)).toBe(false);
        expect(bottomPaths.has(item.path)).toBe(false);
        expect(seenDrawerIds.has(item.id)).toBe(false);
        expect(seenDrawerPaths.has(item.path)).toBe(false);
        seenDrawerIds.add(item.id);
        seenDrawerPaths.add(item.path);
      }
    }
  });
});

describe('getVisibleDrawerGroups role & flag gating', () => {
  it('hides admin group and inactive referrals from standard users', () => {
    const groups = getVisibleDrawerGroups({
      isAdmin: false,
      referralsActive: false,
      isPremium: false,
    });
    const ids = groups.map((g) => g.id);
    expect(ids).not.toContain('admin');
    expect(ids).not.toContain('community');
    expect(ids).toEqual(['listen', 'worship', 'focus', 'library', 'help']);
  });

  it('shows referrals group when referralsActive is true for non-admins', () => {
    const groups = getVisibleDrawerGroups({
      isAdmin: false,
      referralsActive: true,
      isPremium: false,
    });
    const ids = groups.map((g) => g.id);
    expect(ids).toContain('community');
    expect(ids).not.toContain('admin');
  });

  it('gates Read Quran drawer button behind quranReaderEnabled', () => {
    const offGroups = getVisibleDrawerGroups({
      isAdmin: false,
      referralsActive: false,
      isPremium: false,
      quranReaderEnabled: false,
    });
    const offListenIds = offGroups.find((g) => g.id === 'listen')!.items.map((i) => i.id);
    expect(offListenIds).not.toContain('read');

    const onGroups = getVisibleDrawerGroups({
      isAdmin: false,
      referralsActive: false,
      isPremium: false,
      quranReaderEnabled: true,
    });
    const onListenIds = onGroups.find((g) => g.id === 'listen')!.items.map((i) => i.id);
    expect(onListenIds).toContain('read');
  });

  it('shows both admin and community groups for admins even if referrals are off', () => {
    const groups = getVisibleDrawerGroups({
      isAdmin: true,
      referralsActive: false,
      isPremium: true,
    });
    const ids = groups.map((g) => g.id);
    expect(ids).toContain('admin');
    expect(ids).toContain('community');
    const adminGroup = groups.find((g) => g.id === 'admin');
    expect(adminGroup?.items.map((i) => i.id)).toEqual([
      'admin-users',
      'admin-backgrounds',
      'admin-feed',
      'admin-payments',
    ]);
  });
});

describe('isNavItemActive & resolveRouteHeaderMeta', () => {
  it('matches query-parameter routes accurately', () => {
    const adminGroup = DRAWER_NAV_GROUPS.find((g) => g.id === 'admin')!;
    const usersItem = adminGroup.items.find((i) => i.id === 'admin-users')!;
    const paymentsItem = adminGroup.items.find((i) => i.id === 'admin-payments')!;

    expect(isNavItemActive(usersItem, '/admin', '?tab=users')).toBe(true);
    expect(isNavItemActive(usersItem, '/admin', '?tab=payments')).toBe(false);
    expect(isNavItemActive(paymentsItem, '/admin', '?tab=payments')).toBe(true);
  });

  it('marks main screens as non-sub-pages and detail routes as sub-pages', () => {
    expect(resolveRouteHeaderMeta('/dashboard/home')).toMatchObject({
      titleKey: 'explore',
      isSubPage: false,
    });
    expect(resolveRouteHeaderMeta('/dashboard/library')).toMatchObject({
      titleKey: 'surah',
      isSubPage: false,
    });
    expect(resolveRouteHeaderMeta('/dashboard/reciters')).toMatchObject({
      titleKey: 'reciters',
      isSubPage: false,
    });
    expect(resolveRouteHeaderMeta('/dashboard/reciters', '?reciter=alafasy')).toMatchObject({
      titleKey: 'reciters',
      isSubPage: true,
      parentPath: '/dashboard/reciters',
    });
    expect(resolveRouteHeaderMeta('/dashboard/settings', '?section=account')).toMatchObject({
      titleKey: 'settings',
      isSubPage: true,
      parentPath: '/dashboard/settings',
    });
    expect(resolveRouteHeaderMeta('/dashboard/downloads')).toMatchObject({
      titleKey: 'downloads',
      isSubPage: true,
    });
    expect(resolveRouteHeaderMeta('/dashboard/help', '?tab=privacy')).toMatchObject({
      titleKey: 'privacy',
      isSubPage: true,
    });
    expect(resolveRouteHeaderMeta('/dashboard/referrals')).toMatchObject({
      titleKey: 'referrals',
      isSubPage: true,
    });
    expect(resolveRouteHeaderMeta('/dashboard/diag')).toMatchObject({
      titleKey: 'diagnostics',
      isSubPage: true,
    });
  });
});

describe('shouldHideBottomBar', () => {
  it('hides bottom bar on landing, auth, full player, overlay, keyboard, and adhan fullscreen', () => {
    expect(shouldHideBottomBar('/')).toBe(true);
    expect(shouldHideBottomBar('/auth')).toBe(true);
    expect(shouldHideBottomBar('/dashboard/player')).toBe(true);
    expect(shouldHideBottomBar('/dashboard/home', { isNowPlayingOpen: true })).toBe(true);
    expect(shouldHideBottomBar('/dashboard/home', { isKeyboardOpen: true })).toBe(true);
    expect(shouldHideBottomBar('/dashboard/home', { isAdhanFullscreen: true })).toBe(true);
  });

  it('keeps bottom bar visible on standard dashboard screens', () => {
    expect(shouldHideBottomBar('/dashboard/home')).toBe(false);
    expect(shouldHideBottomBar('/dashboard/library')).toBe(false);
    expect(shouldHideBottomBar('/dashboard/premium')).toBe(false);
    expect(shouldHideBottomBar('/dashboard/settings')).toBe(false);
  });
});

describe('getPremiumExpiryMeta', () => {
  it('handles free, lifetime, active, and expiring_soon states', () => {
    expect(getPremiumExpiryMeta(false).status).toBe('free');
    expect(getPremiumExpiryMeta(true, null, 'lifetime').status).toBe('lifetime');

    const inThreeDays = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const soon = getPremiumExpiryMeta(true, inThreeDays, 'monthly');
    expect(soon.status).toBe('expiring_soon');
    expect(soon.daysLeft).toBeLessThanOrEqual(7);
    expect(soon.labelDate).toBeTruthy();

    const inThirtyDays = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const active = getPremiumExpiryMeta(true, inThirtyDays, 'monthly');
    expect(active.status).toBe('active');
    expect(active.daysLeft).toBeGreaterThan(7);
  });
});

describe('i18n parity & RTL direction', () => {
  it('maps English to ltr and Arabic to rtl', () => {
    expect(getLocaleDir('en')).toBe('ltr');
    expect(getLocaleDir('ar')).toBe('rtl');
    expect(getTranslations('ar').brandName).toBeTruthy();
  });

  it('has complete non-empty en and ar translations for every nav item and group', () => {
    for (const item of PRIMARY_BOTTOM_NAV_ITEMS) {
      expect(NAV_TRANSLATIONS.en.items[item.labelKey]).toBeTruthy();
      expect(NAV_TRANSLATIONS.ar.items[item.labelKey]).toBeTruthy();
    }
    for (const group of DRAWER_NAV_GROUPS) {
      expect(NAV_TRANSLATIONS.en.groups[group.labelKey]).toBeTruthy();
      expect(NAV_TRANSLATIONS.ar.groups[group.labelKey]).toBeTruthy();
      for (const item of group.items) {
        expect(NAV_TRANSLATIONS.en.items[item.labelKey]).toBeTruthy();
        expect(NAV_TRANSLATIONS.ar.items[item.labelKey]).toBeTruthy();
      }
    }
  });
});

describe('navAnalytics privacy-safe buffer', () => {
  it('records navigation events without PII fields and summarizes counts', () => {
    trackNavEvent('nav_drawer_open', { source: 'header' });
    trackNavEvent('nav_bottom_tab_tap', { itemId: 'library', source: 'bottom_bar' });

    const events = getNavAnalyticsEvents();
    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events[0]).not.toHaveProperty('email');
    expect(events[0]).not.toHaveProperty('userId');
    expect(events[0]).not.toHaveProperty('name');

    const summary = getNavUsageSummary();
    expect(summary['nav_drawer_open']).toBeGreaterThanOrEqual(1);
    expect(summary['nav_bottom_tab_tap:library']).toBeGreaterThanOrEqual(1);
  });
});
