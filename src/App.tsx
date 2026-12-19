import React, { useState, useEffect, useRef } from 'react';
import { PlayerProvider, usePlayer } from './context/PlayerContext';
import { AuthProvider } from './context/AuthContext';
import { BottomPlayer } from './components/BottomPlayer';
import { FullPlayerPage } from './components/FullPlayerPage';
import { NowPlayingOverlay } from './components/NowPlayingOverlay';
import { Sidebar } from './components/Sidebar';
import { TopNav } from './components/TopNav';
import { QuranicPremiumBackground, THEME_LIBRARY } from './components/QuranicPremiumBackground';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { HomeView } from './views/HomeView';
import { LandingView } from './views/LandingView';
import { AuthView } from './views/AuthView';
import { AdminView } from './views/AdminView';
import { useAuth } from './context/AuthContext';
import { HubView } from './views/HubView';
import { SurahLibraryView } from './views/SurahLibraryView';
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
import { Palette } from 'lucide-react';
import { PWAInstallHeader } from './components/PWAInstallHeader';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AdhanSchedulerOverlay } from './components/AdhanSchedulerOverlay';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { Sun, Moon } from 'lucide-react';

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

function DashboardLayout() {
  const location = useLocation();
  const currentTab = location.pathname.split('/').pop() || 'home';
  const navigate = useNavigate();
  const setCurrentTab = (tab: string) => navigate(`/dashboard/${tab}`);
  const [currentTheme, setCurrentTheme] = useState('midnight-scholar');
  const [showThemeSwitcher, setShowThemeSwitcher] = useState(false);
  
  const { 
    setChapters, 
    setReciter, 
    currentReciter, 
    allReciters, 
    ambientVolume,
    isPlaying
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

  return (
    <div className="min-h-screen flex bg-transparent text-[var(--text-primary)] font-sans selection:bg-teal-500/30">
      <Sidebar currentTab={currentTab} setCurrentTab={setCurrentTab} />
      <TopNav currentTab={currentTab} setCurrentTab={setCurrentTab} />
      
      <main className="flex-1 md:ml-72 pt-[calc(60px+env(safe-area-inset-top,0px))] md:pt-16 pb-[calc(160px+env(safe-area-inset-bottom,0px))] md:pb-40 overflow-y-auto h-screen relative z-10 transition-all">
        <div className="p-4 md:p-10 md:max-w-7xl mx-auto h-full">
          <Routes>
            <Route path="/" element={<Navigate to="home" />} />
            <Route path="home" element={<HomeView />} />
            <Route path="azkar" element={<AzkarView />} />
            <Route path="prayer-times" element={<PrayerTimesView />} />
            <Route path="qibla" element={<QiblaView />} />
            <Route path="hub" element={<HubView />} />
            <Route path="library" element={<SurahLibraryView />} />
            <Route path="offline" element={<Navigate to="library" replace />} />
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
      <NowPlayingOverlay />

      {/* Theme Switcher Toggle */}
      <div className="fixed top-[calc(66px+env(safe-area-inset-top,0px))] right-3 md:top-3 md:right-4 z-30 flex flex-col items-end gap-2">
        <button 
          onClick={() => setShowThemeSwitcher(!showThemeSwitcher)}
          className="w-10 h-10 md:w-11 md:h-11 bg-[#0F172A]/80 hover:bg-[#1E293B] backdrop-blur-xl border border-teal-900/30 rounded-full flex items-center justify-center text-teal-400 shadow-lg transition-all cursor-pointer"
        >
          <Palette size={18} />
        </button>

        {showThemeSwitcher && (
          <div className="bg-[#0F172A]/90 backdrop-blur-xl p-4 rounded-2xl border border-teal-900/30 shadow-2xl animate-in fade-in slide-in-from-top-4">
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Premium Themes</h3>
            <div className="flex flex-col gap-2 min-w-[200px]">
              {themes.map((themeName) => (
                <button
                  key={themeName}
                  onClick={() => {
                    setCurrentTheme(themeName);
                    setShowThemeSwitcher(false);
                  }}
                  className={`px-4 py-3 text-xs font-medium rounded-xl transition-all text-left flex items-center justify-between ${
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

  return (
    <AppErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <ReferralCaptureBridge />
          <PlayerProvider>
            <div className="flex flex-col min-h-screen relative selection:bg-teal-500/30 selection:text-teal-200">
              <QuranicPremiumBackground />
              <PWAInstallHeader />
              <AdhanSchedulerOverlay />
              <button
                type="button"
                aria-label={`Switch to ${colorTheme === 'dark' ? 'light' : 'dark'} theme`}
                data-testid="theme-mode-toggle"
                onClick={() => setColorTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
                className={`fixed bottom-[calc(146px+env(safe-area-inset-bottom,0px))] right-3 md:bottom-32 md:right-4 z-30 w-9 h-9 rounded-full border flex items-center justify-center shadow-lg hover:scale-105 transition-transform cursor-pointer ${
                  colorTheme === 'light'
                    ? 'bg-[#FFFDF9] border-[#12261F]/20 text-[#7A5810]'
                    : 'bg-[#06150F] border-white/15 text-[#D4AF37]'
                }`}
                title={`Theme: ${colorTheme === 'dark' ? 'Dark Medina Emerald' : 'Light Warm Parchment'}`}
              >
                {colorTheme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
              </button>
              <div className="flex-1 flex flex-col relative">
                <Routes>
                  <Route path="/" element={<LandingView />} />
                  <Route path="/auth" element={<AuthView />} />
                  <Route path="/diag" element={<DiagnosticsView />} />
                  <Route path="/referrals/terms" element={<ReferralInfoView tab="terms" />} />
                  <Route path="/referrals/faq" element={<ReferralInfoView tab="faq" />} />
                  <Route path="/referrals/privacy" element={<ReferralInfoView tab="privacy" />} />
                  <Route path="/dashboard/*" element={<DashboardLayout />} />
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

