import React, { useState, useEffect, useRef, useCallback } from 'react';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { AuthProvider } from './context/AuthContext';
import { BottomPlayer } from './components/BottomPlayer';
import { FullPlayerPage } from './components/FullPlayerPage';
import { NowPlayingOverlay } from './components/NowPlayingOverlay';
import { Sidebar } from './components/Sidebar';
import { TopNav } from './components/TopNav';
import { AppNavHeader } from './components/nav/AppNavHeader';
import { AppNavDrawer } from './components/nav/AppNavDrawer';
import { AppBottomBar } from './components/nav/AppBottomBar';
import { AppDesktopSidebar } from './components/nav/AppDesktopSidebar';
import { QuranicPremiumBackground, THEME_LIBRARY } from './components/QuranicPremiumBackground';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { HomeView } from './views/HomeView';
import { LandingView } from './views/LandingView';
import { AuthView } from './views/AuthView';
import { AdminView } from './views/AdminView';
import { useAuth } from './context/AuthContext';
import { HubView } from './views/HubView';
import { SurahLibraryView } from './views/SurahLibraryView';
import { QuranReaderView } from './views/read/QuranReaderView';
import { RecitersHubView } from './views/RecitersHubView';
import { InsightsView } from './views/InsightsView';
import { SettingsView } from './views/SettingsView';
import { PremiumView } from './views/PremiumView';
import { PrayerTimesView } from './views/PrayerTimesView';
import { QiblaView } from './views/QiblaView';
import { AzkarView } from './views/AzkarView';
import { DiagnosticsView } from './views/DiagnosticsView';
import { AmbassadorView } from './views/AmbassadorView';
import { ReferralInfoView } from './views/ReferralInfoView';
import { DownloadsView } from './views/DownloadsView';
import { AmbientStudioView } from './views/AmbientStudioView';
import { HelpView } from './views/HelpView';
import { QuranReadIndexView } from './views/QuranReadIndexView';
import { QuranReaderView } from './views/QuranReaderView';
import { getChapters } from './lib/api';
import {
  captureReferralCodeFromUrl,
  getPendingReferralCode,
  getPendingReferralSource,
  clearPendingReferralCode,
  isTerminalReferralAttributionError,
  attributeReferralCode,
  fetchPublicReferralConfig,
} from './lib/referrals';
import { DEFAULT_RECITER_ID } from './lib/constants';
import { Palette, Sun, Moon } from 'lucide-react';
import { PWAInstallHeader } from './components/PWAInstallHeader';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AdhanSchedulerOverlay } from './components/AdhanSchedulerOverlay';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { useNavV2 } from './hooks/useNavV2';
import { useQuranReader } from './hooks/useQuranReader';
import { useKeyboardOpen } from './hooks/useKeyboardOpen';
import { useAppLocale } from './lib/i18n';
import { setActiveReaderUserScope } from './lib/quranReader';
import {
  resolveRouteHeaderMeta,
  shouldHideBottomBar,
  isNavItemActive,
  type NavItemConfig,
} from './lib/navConfig';
import { trackNavEvent } from './lib/navAnalytics';

/** Keeps reader localStorage scope synced to the authenticated user (or guest when signed out). */
function QuranReaderScopeBridge() {
  const { user, loading } = useAuth();
  useEffect(() => {
    if (loading) return;
    setActiveReaderUserScope(user?.uid ?? null);
  }, [user?.uid, loading]);
  return null;
}

/** Enforces the quran_reader_v1 feature flag / kill switch on direct URL navigation. */
function QuranReaderRouteGuard({ children }: { children: React.ReactNode }) {
  const { loading } = useAuth();
  const quranReaderEnabled = useQuranReader();
  if (loading) {
    return <div className="py-24 flex items-center justify-center text-teal-500">Loading...</div>;
  }
  if (!quranReaderEnabled) {
    return <Navigate to="/dashboard/library" replace />;
  }
  return <>{children}</>;
}

/** Captures ?ref=CODE across any landing route and attributes/retries pending codes after sign-in. */
function ReferralCaptureBridge() {
  const { user, role } = useAuth();
  const location = useLocation();
  const attemptedRef = useRef<string>('');

  useEffect(() => {
    captureReferralCodeFromUrl();
  }, [location.search]);

  useEffect(() => {
    if (!user?.uid) return;
    const pending = getPendingReferralCode();
    if (!pending) return;
    const attemptKey = `${user.uid}:${pending}`;
    if (attemptedRef.current === attemptKey) return;
    attemptedRef.current = attemptKey;

    let cancelled = false;
    const source = getPendingReferralSource();

    const runWithRetry = async () => {
      const delays = [0, 1500, 3500];
      for (let i = 0; i < delays.length; i++) {
        if (cancelled) return;
        if (delays[i] > 0) {
          await new Promise((r) => setTimeout(r, delays[i]));
          if (cancelled) return;
        }
        try {
          const cfg = await fetchPublicReferralConfig();
          if (cancelled) return;
          if (cfg && !cfg.config?.referrals_enabled && role !== 'admin') {
            return;
          }
          await attributeReferralCode(pending, source);
          clearPendingReferralCode();
          return;
        } catch (err: any) {
          if (isTerminalReferralAttributionError(err?.message)) {
            clearPendingReferralCode();
            return;
          }
          // Transient error or config still unavailable: continue to next retry
        }
      }
      // Allow a subsequent navigation/session update to re-attempt if still pending
      if (!cancelled) {
        attemptedRef.current = '';
      }
    };

    void runWithRetry();

    return () => {
      cancelled = true;
    };
  }, [user?.uid, role]);

  return null;
}

function ProtectedRoute({ children, adminOnly = false }: { children: React.ReactNode, adminOnly?: boolean }) {
  const { user, role, loading } = useAuth();
  if (loading) return <div className="h-screen flex items-center justify-center text-teal-500">Loading...</div>;
  if (!user) return <Navigate to="/auth" />;
  if (adminOnly && role !== 'admin') return <Navigate to="/dashboard" />;
  return <>{children}</>;
}

function FloatingThemeToggle({
  colorTheme,
  onToggleTheme,
}: {
  colorTheme: 'dark' | 'light';
  onToggleTheme: () => void;
}) {
  const navV2 = useNavV2();
  if (navV2) return null;
  return (
    <button
      type="button"
      aria-label={`Switch to ${colorTheme === 'dark' ? 'light' : 'dark'} theme`}
      data-testid="theme-mode-toggle"
      onClick={onToggleTheme}
      className={`fixed bottom-[calc(146px+env(safe-area-inset-bottom,0px))] right-3 md:bottom-32 md:right-4 z-30 w-9 h-9 rounded-full border flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer ${
        colorTheme === 'light'
          ? 'bg-[#FFFDF9] border-[#12261F]/20 text-[#7A5810]'
          : 'bg-[#06150F] border-white/15 text-[#D4AF37]'
      }`}
      title={`Theme: ${colorTheme === 'dark' ? 'Dark Medina Emerald' : 'Light Warm Parchment'}`}
    >
      {colorTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
    </button>
  );
}

function DashboardLayout({
  colorTheme,
  onToggleTheme,
}: {
  colorTheme: 'dark' | 'light';
  onToggleTheme: () => void;
}) {
  const location = useLocation();
  const currentTab = location.pathname.split('/').pop() || 'home';
  const navigate = useNavigate();
  const setCurrentTab = (tab: string) => navigate(`/dashboard/${tab}`);
  const [currentTheme, setCurrentTheme] = useState('midnight-scholar');
  const [showThemeSwitcher, setShowThemeSwitcher] = useState(false);

  const navV2 = useNavV2();
  const isKeyboardOpen = useKeyboardOpen();
  const { isRtl, t } = useAppLocale();
  const { role } = useAuth();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [referralsActive, setReferralsActive] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const scrollPositionsRef = useRef<Map<string, number>>(new Map());

  const {
    setChapters,
    setReciter,
    currentReciter,
    allReciters,
    currentChapter,
    isNowPlayingOpen,
  } = usePlayer();

  const themes = Object.keys(THEME_LIBRARY);

  const hasInitRef = useRef(false);
  useEffect(() => {
    if (hasInitRef.current) return;
    let cancelled = false;

    async function initApp() {
      try {
        const chaptersData = await getChapters();
        if (cancelled) return;
        hasInitRef.current = true;
        setChapters(chaptersData);

        if (!currentReciter) {
          const defaultReciter = allReciters.find(r => r.id === DEFAULT_RECITER_ID) || allReciters[0];
          if (defaultReciter) setReciter(defaultReciter);
        }
      } catch (error) {
        console.error('Error initializing app:', error);
      }
    }

    initApp();
    return () => { cancelled = true; };
  }, [allReciters, currentReciter, setChapters, setReciter]);

  // Fetch referral program availability for drawer Community section
  useEffect(() => {
    let cancelled = false;
    fetchPublicReferralConfig()
      .then((res) => {
        if (cancelled) return;
        setReferralsActive(Boolean(res?.config?.referrals_enabled || res?.is_admin_preview || role === 'admin'));
      })
      .catch(() => {
        if (!cancelled) setReferralsActive(role === 'admin');
      });
    return () => {
      cancelled = true;
    };
  }, [role]);

  // Restore saved scroll position when switching routes
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const saved = scrollPositionsRef.current.get(location.pathname) ?? 0;
    const raf = window.requestAnimationFrame(() => {
      if (mainRef.current) {
        mainRef.current.scrollTop = saved;
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [location.pathname]);

  const handleMainScroll = useCallback(() => {
    if (mainRef.current) {
      scrollPositionsRef.current.set(location.pathname, mainRef.current.scrollTop);
    }
  }, [location.pathname]);

  const openDrawer = useCallback(() => {
    trackNavEvent('nav_drawer_open', { source: 'header' });
    setIsDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(
    (reason: 'backdrop' | 'escape' | 'back_button' | 'swipe' | 'item_select') => {
      setIsDrawerOpen((prev) => {
        if (prev) {
          trackNavEvent('nav_drawer_close', { source: reason });
        }
        return false;
      });
    },
    []
  );

  // Close drawer if viewport grows into desktop sidebar breakpoint
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth >= 1024) {
        setIsDrawerOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Optional edge swipe-to-open on phone/portrait tablet under nav_v2
  useEffect(() => {
    if (!navV2 || isDrawerOpen) return;
    let startX = 0;
    let startY = 0;
    let tracking = false;

    const onTouchStart = (e: TouchEvent) => {
      if (window.innerWidth >= 1024) return;
      const touch = e.touches[0];
      if (!touch) return;
      const target = e.target as HTMLElement | null;
      if (target && target.closest('input, textarea, select, [role="slider"], [data-no-edge-swipe]')) {
        return;
      }
      const distFromStart = isRtl ? window.innerWidth - touch.clientX : touch.clientX;
      if (distFromStart <= 28) {
        tracking = true;
        startX = touch.clientX;
        startY = touch.clientY;
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!tracking) return;
      const touch = e.touches[0];
      if (!touch) return;
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;
      const forward = isRtl ? -dx : dx;
      if (Math.abs(dy) > Math.abs(dx) * 1.2 && Math.abs(dy) > 12) {
        tracking = false;
        return;
      }
      if (forward > 52 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        tracking = false;
        trackNavEvent('nav_drawer_open', { source: 'swipe' });
        setIsDrawerOpen(true);
      }
    };

    const onTouchEnd = () => {
      tracking = false;
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
    };
  }, [navV2, isDrawerOpen, isRtl]);

  const headerMeta = resolveRouteHeaderMeta(location.pathname, location.search);
  const bottomBarHidden = shouldHideBottomBar(location.pathname, {
    isNowPlayingOpen,
    isKeyboardOpen,
  });
  const miniPlayerVisible =
    Boolean(currentChapter) && !location.pathname.startsWith('/dashboard/player');
  const drawerBottomOffsetCss = `calc(${bottomBarHidden ? '0px' : '64px'} + ${
    miniPlayerVisible ? '80px' : '0px'
  } + env(safe-area-inset-bottom, 0px))`;

  const scrollMainToTop = useCallback(() => {
    if (mainRef.current) {
      mainRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      scrollPositionsRef.current.set(location.pathname, 0);
    }
  }, [location.pathname]);

  const handleSelectBottomTab = useCallback(
    (item: NavItemConfig) => {
      if (isNavItemActive(item, location.pathname, location.search)) {
        trackNavEvent('nav_scroll_top_tap', { itemId: item.id, source: 'bottom_bar' });
        scrollMainToTop();
        return;
      }
      trackNavEvent('nav_bottom_tab_tap', { itemId: item.id, source: 'bottom_bar' });
      navigate(item.path);
    },
    [location.pathname, location.search, navigate, scrollMainToTop]
  );

  const handleNavigateItem = useCallback(
    (item: NavItemConfig, source: 'drawer' | 'sidebar') => {
      if (isNavItemActive(item, location.pathname, location.search)) {
        trackNavEvent('nav_scroll_top_tap', { itemId: item.id, source });
        scrollMainToTop();
        return;
      }
      trackNavEvent('nav_item_tap', { itemId: item.id, source });
      navigate(item.path);
    },
    [location.pathname, location.search, navigate, scrollMainToTop]
  );

  const handleNavigatePath = useCallback(
    (path: string, itemId: string, source: 'drawer' | 'sidebar') => {
      trackNavEvent('nav_item_tap', { itemId, source });
      navigate(path);
    },
    [navigate]
  );

  const handleGoBack = useCallback(() => {
    trackNavEvent('nav_back_tap', { source: 'header' });
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(headerMeta.parentPath);
    }
  }, [navigate, headerMeta.parentPath]);

  const handleToggleThemeWithAnalytics = useCallback(() => {
    trackNavEvent('nav_theme_change', { source: 'drawer' });
    onToggleTheme();
  }, [onToggleTheme]);

  return (
    <div className="min-h-screen flex bg-transparent text-[var(--text-primary)] font-sans selection:bg-teal-500/30">
      {navV2 && (
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-[120] focus:px-4 focus:py-2 focus:rounded-xl focus:bg-[var(--bg-primary)] focus:text-[var(--primary-emerald)] focus:border focus:border-[var(--primary-emerald)] focus:shadow-xl"
        >
          {t.skipToContent}
        </a>
      )}

      {navV2 ? (
        <>
          <AppDesktopSidebar
            pathname={location.pathname}
            search={location.search}
            referralsActive={referralsActive}
            colorTheme={colorTheme}
            onToggleTheme={handleToggleThemeWithAnalytics}
            onNavigateItem={handleNavigateItem}
            onNavigatePath={handleNavigatePath}
          />
          <AppNavHeader
            title={t.items[headerMeta.titleKey]}
            isSubPage={headerMeta.isSubPage}
            isDrawerOpen={isDrawerOpen}
            onOpenDrawer={openDrawer}
            onGoBack={handleGoBack}
            menuButtonRef={menuButtonRef}
          />
          <AppNavDrawer
            isOpen={isDrawerOpen}
            onClose={closeDrawer}
            returnFocusRef={menuButtonRef}
            pathname={location.pathname}
            search={location.search}
            referralsActive={referralsActive}
            colorTheme={colorTheme}
            onToggleTheme={handleToggleThemeWithAnalytics}
            onNavigateItem={handleNavigateItem}
            onNavigatePath={handleNavigatePath}
            bottomOffsetCss={drawerBottomOffsetCss}
          />
        </>
      ) : (
        <>
          <Sidebar currentTab={currentTab} setCurrentTab={setCurrentTab} />
          <TopNav currentTab={currentTab} setCurrentTab={setCurrentTab} />
        </>
      )}

      <main
        id="main-content"
        ref={mainRef}
        onScroll={handleMainScroll}
        className={`flex-1 ${
          navV2
            ? 'lg:ms-72 pt-[calc(58px+env(safe-area-inset-top,0px))] lg:pt-8 pb-[calc(168px+env(safe-area-inset-bottom,0px))] lg:pb-36'
            : 'md:ml-72 pt-[calc(60px+env(safe-area-inset-top,0px))] md:pt-16 pb-[calc(160px+env(safe-area-inset-bottom,0px))] md:pb-40'
        } overflow-y-auto h-screen relative z-10 transition-all`}
      >
        <div className="p-4 md:p-10 md:max-w-7xl mx-auto h-full">
          <Routes>
            <Route path="/" element={<Navigate to="home" />} />
            <Route path="home" element={<HomeView />} />
            <Route path="azkar" element={<AzkarView />} />
            <Route path="prayer-times" element={<PrayerTimesView />} />
            <Route path="qibla" element={<QiblaView />} />
            <Route path="hub" element={<HubView />} />
            <Route path="read" element={<QuranReaderView />} />
            <Route path="library" element={<SurahLibraryView />} />
            <Route
              path="read"
              element={
                <QuranReaderRouteGuard>
                  <QuranReadIndexView />
                </QuranReaderRouteGuard>
              }
            />
            <Route
              path="read/:surahId"
              element={
                <QuranReaderRouteGuard>
                  <QuranReaderView />
                </QuranReaderRouteGuard>
              }
            />
            <Route path="downloads" element={<DownloadsView />} />
            <Route path="offline" element={<Navigate to="/dashboard/downloads" replace />} />
            <Route path="ambient" element={<AmbientStudioView />} />
            <Route path="help" element={<HelpView />} />
            <Route path="reciters" element={<RecitersHubView />} />
            <Route path="insights" element={<InsightsView />} />
            <Route path="settings" element={<SettingsView />} />
            <Route path="referrals" element={<AmbassadorView />} />
            <Route path="ambassador" element={<AmbassadorView />} />
            <Route path="premium" element={<PremiumView />} />
            <Route path="player" element={<FullPlayerPage />} />
            <Route path="diag" element={<DiagnosticsView />} />
          </Routes>
        </div>
      </main>

      <BottomPlayer />
      {navV2 && (
        <AppBottomBar
          pathname={location.pathname}
          search={location.search}
          hidden={bottomBarHidden}
          onSelectItem={handleSelectBottomTab}
        />
      )}
      <NowPlayingOverlay />

      {/* Backdrop Color Theme Switcher (kept out of header slot) */}
      <div
        className={`fixed ${
          navV2
            ? 'top-[calc(64px+env(safe-area-inset-top,0px))] end-3 lg:top-3 lg:end-4'
            : 'top-[calc(66px+env(safe-area-inset-top,0px))] right-3 md:top-3 md:right-4'
        } z-30 flex flex-col items-end gap-2`}
      >
        <button
          onClick={() => setShowThemeSwitcher(!showThemeSwitcher)}
          aria-label="Choose backdrop palette"
          className="w-10 h-10 md:w-11 md:h-11 bg-[#0F172A]/80 hover:bg-[#1E293B] backdrop-blur-xl border border-teal-900/30 rounded-full flex items-center justify-center text-teal-400 shadow-lg transition-all cursor-pointer"
        >
          <Palette size={18} />
        </button>

        {showThemeSwitcher && (
          <div className="bg-[#0F172A]/95 p-4 rounded-2xl border border-teal-900/30 shadow-2xl animate-in fade-in slide-in-from-top-4">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Premium Themes</h3>
            <div className="flex flex-col gap-2 min-w-[200px]">
              {themes.map((themeName) => (
                <button
                  key={themeName}
                  onClick={() => {
                    setCurrentTheme(themeName);
                    setShowThemeSwitcher(false);
                  }}
                  className={`px-4 py-3 text-xs font-medium rounded-xl transition-all text-start flex items-center justify-between ${
                    currentTheme === themeName
                      ? 'bg-teal-500/20 text-teal-300 border border-teal-500/30'
                      : 'hover:bg-slate-800 text-slate-300 border border-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span
                      className="w-3 h-3 rounded-full shadow-sm"
                      style={{ backgroundColor: THEME_LIBRARY[themeName].colors.primary }}
                    />
                    {THEME_LIBRARY[themeName].name}
                  </span>
                  {currentTheme === themeName && (
                    <div className="w-1.5 h-1.5 rounded-full bg-teal-400 shadow-[0_0_8px_rgba(45,212,191,0.8)]" />
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  // Sync <html lang dir data-locale> immediately on app boot
  useAppLocale();

  const [colorTheme, setColorTheme] = useState<'dark' | 'light'>(() => {
    try {
      return localStorage.getItem('nooraya_color_theme') === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', colorTheme);
    document.documentElement.classList.toggle('light', colorTheme === 'light');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', colorTheme === 'light' ? '#F4EFE6' : '#06150F');
    }
    try {
      localStorage.setItem('nooraya_color_theme', colorTheme);
    } catch {}
    window.dispatchEvent(new CustomEvent('nooraya-theme-changed', { detail: colorTheme }));
  }, [colorTheme]);

  useEffect(() => {
    const syncExternalTheme = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if ((detail === 'light' || detail === 'dark') && detail !== colorTheme) {
        setColorTheme(detail);
      }
    };
    window.addEventListener('nooraya-theme-changed', syncExternalTheme);
    return () => window.removeEventListener('nooraya-theme-changed', syncExternalTheme);
  }, [colorTheme]);

  const toggleColorTheme = useCallback(() => {
    setColorTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <QuranReaderScopeBridge />
          <ReferralCaptureBridge />
          <PlayerProvider>
            <div className="flex flex-col min-h-screen relative selection:bg-teal-500/30 selection:text-teal-200">
              <QuranicPremiumBackground />
              <PWAInstallHeader />
              <AdhanSchedulerOverlay />
              <FloatingThemeToggle colorTheme={colorTheme} onToggleTheme={toggleColorTheme} />
              <div className="flex-1 flex flex-col relative">
                <Routes>
                  <Route path="/" element={<LandingView />} />
                  <Route path="/auth" element={<AuthView />} />
                  <Route path="/diag" element={<DiagnosticsView />} />
                  <Route path="/referrals/terms" element={<ReferralInfoView tab="terms" />} />
                  <Route path="/referrals/faq" element={<ReferralInfoView tab="faq" />} />
                  <Route path="/referrals/privacy" element={<ReferralInfoView tab="privacy" />} />
                  <Route
                    path="/dashboard/*"
                    element={<DashboardLayout colorTheme={colorTheme} onToggleTheme={toggleColorTheme} />}
                  />
                  <Route path="/admin" element={<ProtectedRoute adminOnly><AdminView /></ProtectedRoute>} />
                  <Route path="/premium" element={<Navigate to="/dashboard/premium" replace />} />
                  <Route path="*" element={<Navigate to="/" />} />
                </Routes>
              </div>
              <OfflineIndicator />
            </div>
          </PlayerProvider>
        </AuthProvider>
      </BrowserRouter>
    </AppErrorBoundary>
  );
}

