import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  BellRing,
  BellOff,
  Send,
  Smartphone,
  Share,
  PlusSquare,
  CheckCircle2,
  AlertTriangle,
  Activity,
  RefreshCw,
  ShieldCheck,
  Clock,
  ChevronDown,
  ChevronUp,
  Zap,
  Volume2,
  Play,
  Square,
  Timer,
} from 'lucide-react';
import type { UserLocation } from '../lib/location';
import type { PrayerSettings } from '../lib/prayer';
import {
  subscribeToPrayerPushNotifications,
  unsubscribeFromPrayerPushNotifications,
  sendTestPushNotification,
  fetchPushDiagnostics,
  type PushDiagnosticsReport,
} from '../lib/pushNotifications';
import {
  playAdhan,
  stopAdhanPlayback,
  subscribeToAdhanPlaybackState,
  getAdhanPlaybackState,
  getAdhanDiagnosticLogs,
  type AdhanVoiceRow,
  type AdhanDiagnosticEntry,
} from '../lib/adhanAudio';

interface PushNotificationsPanelProps {
  location: UserLocation;
  settings: PrayerSettings;
  voices?: AdhanVoiceRow[];
  onUpdateSettings?: (patch: Partial<PrayerSettings>) => void;
  isAdminView?: boolean;
}

export function PushNotificationsPanel({
  location,
  settings,
  voices,
  onUpdateSettings,
  isAdminView = false,
}: PushNotificationsPanelProps) {
  const [diag, setDiag] = useState<PushDiagnosticsReport | null>(null);
  const [loadingDiag, setLoadingDiag] = useState(true);
  const [subscribing, setSubscribing] = useState(false);
  const [testingPush, setTestingPush] = useState(false);
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const [dispatchingCron, setDispatchingCron] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);
  const [showDiagnostics, setShowDiagnostics] = useState(true);
  const [adhanState, setAdhanState] = useState(getAdhanPlaybackState());
  const [latestAdhanLog, setLatestAdhanLog] = useState<AdhanDiagnosticEntry | null>(
    () => getAdhanDiagnosticLogs()[0] || null
  );

  const loadDiagnostics = useCallback(async () => {
    setLoadingDiag(true);
    try {
      const report = await fetchPushDiagnostics();
      setDiag(report);
    } catch (e) {
      console.warn('Diagnostics check error:', e);
    } finally {
      setLoadingDiag(false);
    }
  }, []);

  useEffect(() => {
    void loadDiagnostics();
  }, [loadDiagnostics]);

  useEffect(() => {
    const unsub = subscribeToAdhanPlaybackState((st) => {
      setAdhanState(st);
      setLatestAdhanLog(st.lastDiagnostic || getAdhanDiagnosticLogs()[0] || null);
    });
    return unsub;
  }, []);

  useEffect(() => {
    return () => {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
      }
    };
  }, []);

  const [showPermissionIntro, setShowPermissionIntro] = useState(false);

  // Listen for live Service Worker push receipts so Diagnostics updates immediately
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onMessage = (event: MessageEvent) => {
      if (event.data?.type === 'NOORAYA_PUSH_RECEIVED') {
        void loadDiagnostics();
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [loadDiagnostics]);

  // Keep server subscription in sync when user is already subscribed and changes location or settings
  useEffect(() => {
    if (!diag?.pushSubscribed) return;
    const timer = window.setTimeout(() => {
      void subscribeToPrayerPushNotifications(location, settings).then(() => {
        void loadDiagnostics();
      });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [
    diag?.pushSubscribed,
    location.latitude,
    location.longitude,
    location.timezone,
    location.cityName,
    settings.method,
    settings.madhab,
    settings.highLatitudeRule,
    settings.reminderMinutesBefore,
    settings.prayerReminders,
    settings.prayerVoices,
    settings.prayerReminderOffsets,
    settings.prayerVibrate,
    settings.is24Hour,
    loadDiagnostics,
  ]);

  const executeSubscribeFlow = async () => {
    setShowPermissionIntro(false);
    setStatusMessage(null);
    setSubscribing(true);
    try {
      const res = await subscribeToPrayerPushNotifications(location, settings);
      if (res.ok) {
        setStatusMessage({
          text: `Closed-App Push Notifications enabled for ${location.cityName} (${location.timezone})!`,
          type: 'success',
        });
      } else {
        setStatusMessage({
          text: res.error || 'Could not enable background push notifications.',
          type: 'error',
        });
      }
      await loadDiagnostics();
    } finally {
      setSubscribing(false);
    }
  };

  const handleToggleSubscription = async () => {
    setStatusMessage(null);
    if (diag?.pushSubscribed) {
      setSubscribing(true);
      try {
        await unsubscribeFromPrayerPushNotifications();
        setStatusMessage({
          text: 'Background push notifications disabled and your coordinates were deleted from the server.',
          type: 'info',
        });
        await loadDiagnostics();
      } finally {
        setSubscribing(false);
      }
      return;
    }

    // Show clear explanation before triggering browser permission prompt on user tap
    if (diag?.capabilities.permission === 'default' && !diag.capabilities.iosRequiresHomeScreenInstall) {
      setShowPermissionIntro(true);
      return;
    }

    await executeSubscribeFlow();
  };

  const handleSendTest = async () => {
    setStatusMessage(null);
    setTestingPush(true);
    try {
      const res = await sendTestPushNotification(location.cityName, {
        delaySeconds: 0,
        timezone: location.timezone,
        is24Hour: settings.is24Hour,
      });
      setStatusMessage({
        text: res.message,
        type: res.ok ? 'success' : 'error',
      });
      await loadDiagnostics();
    } finally {
      setTestingPush(false);
    }
  };

  const handleSendTestIn10Seconds = () => {
    if (countdownSeconds !== null) {
      if (countdownTimerRef.current !== null) {
        window.clearInterval(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setCountdownSeconds(null);
      return;
    }

    setStatusMessage({
      text: 'Server 10-second push scheduled — lock your screen or close Nooraya right now. The server will push the notification in 10 seconds even while closed.',
      type: 'info',
    });

    // Fire server-delayed push immediately (with keepalive: true) so closing/locking the app does NOT cancel delivery
    setTestingPush(true);
    void sendTestPushNotification(location.cityName, {
      delaySeconds: 10,
      timezone: location.timezone,
      is24Hour: settings.is24Hour,
    })
      .then((res) => {
        setStatusMessage({
          text: res.message,
          type: res.ok ? 'success' : 'error',
        });
        void loadDiagnostics();
      })
      .finally(() => {
        setTestingPush(false);
      });

    let remaining = 10;
    setCountdownSeconds(remaining);

    countdownTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setCountdownSeconds(remaining);
      } else {
        if (countdownTimerRef.current !== null) {
          window.clearInterval(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setCountdownSeconds(null);
      }
    }, 1000);
  };

  const handleTestAdhanNow = async (prayer: 'dhuhr' | 'fajr') => {
    await playAdhan(settings.activeAdhanVoiceId, prayer, {
      mode: 'full',
      trigger: 'test_button',
      voices,
    });
    setLatestAdhanLog(getAdhanDiagnosticLogs()[0] || null);
  };

  const handleRunDispatchNow = async () => {
    setDispatchingCron(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/push/dispatch', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setStatusMessage({
          text: `Scheduler dispatch completed: ${data.checked} active subscriptions checked, ${data.sent} push notifications sent, ${data.expiredDeactivated} expired endpoints cleaned.`,
          type: 'success',
        });
      } else {
        setStatusMessage({
          text: data.error || 'Dispatch check failed.',
          type: 'error',
        });
      }
      await loadDiagnostics();
    } finally {
      setDispatchingCron(false);
    }
  };

  const caps = diag?.capabilities;

  return (
    <div className="bg-gradient-to-br from-[#061812] via-[#04120D] to-[#020A07] border border-emerald-500/30 rounded-3xl p-6 lg:p-7 shadow-xl space-y-5">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-emerald-900/70 pb-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center text-emerald-300 shrink-0">
            <BellRing size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-white tracking-tight">
                Notifications & Diagnostics (Open App + Closed App)
              </h3>
              {diag?.pushSubscribed ? (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                  <CheckCircle2 size={10} /> Subscribed & Active
                </span>
              ) : (
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-800 text-slate-400 border border-slate-700">
                  Off (Device-Only Mode)
                </span>
              )}
            </div>
            <p className="text-xs text-emerald-200/70 mt-1 max-w-2xl leading-relaxed">
              Receive prayer alerts for <strong className="text-white">{location.cityName}</strong> even when Nooraya is closed or your phone screen is locked. Note: Web Push notifications play your device&apos;s standard system alert sound when closed; tapping the notification opens the full-screen <strong className="text-white">&ldquo;It is time for Prayer&rdquo;</strong> screen to play the real Muezzin Adhan.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleToggleSubscription}
            disabled={subscribing}
            className={`px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer shadow-lg ${
              diag?.pushSubscribed
                ? 'bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/40'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-500/20'
            }`}
          >
            {diag?.pushSubscribed ? (
              <>
                <BellOff size={14} />
                <span>{subscribing ? 'Disabling...' : 'Disable Closed-App Push'}</span>
              </>
            ) : (
              <>
                <BellRing size={14} />
                <span>{subscribing ? 'Subscribing...' : 'Enable Closed-App Push'}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSendTest}
            disabled={testingPush}
            className="px-3.5 py-2.5 rounded-2xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Send size={13} />
            <span>{testingPush ? 'Sending...' : 'Send Test Now'}</span>
          </button>

          <button
            type="button"
            onClick={handleSendTestIn10Seconds}
            disabled={testingPush && countdownSeconds === null}
            data-testid="test-push-10s-btn"
            className="px-3.5 py-2.5 rounded-2xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/35 text-teal-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all"
          >
            <Timer size={13} />
            <span>
              {countdownSeconds !== null
                ? `Lock phone now (${countdownSeconds}s)`
                : 'Test Notification in 10s'}
            </span>
          </button>
        </div>
      </div>

      {/* Morning & Evening Azkar Daily Push Reminders */}
      {onUpdateSettings && (
        <div className="bg-[#061812]/80 border border-emerald-500/20 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white">Daily Morning &amp; Evening Azkar Reminders</div>
            <p className="text-[11px] text-emerald-200/70 mt-0.5">
              Receive a gentle phone notification 15 minutes after Fajr (Morning Adhkar) and 15 minutes after Asr (Evening Adhkar).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  azkarReminders: {
                    morning: settings.azkarReminders?.morning === false,
                    evening: settings.azkarReminders?.evening !== false,
                  },
                })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                settings.azkarReminders?.morning !== false
                  ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                  : 'bg-slate-900/70 border-slate-700 text-slate-400'
              }`}
            >
              Morning Azkar {settings.azkarReminders?.morning !== false ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  azkarReminders: {
                    morning: settings.azkarReminders?.morning !== false,
                    evening: settings.azkarReminders?.evening === false,
                  },
                })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                settings.azkarReminders?.evening !== false
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'bg-slate-900/70 border-slate-700 text-slate-400'
              }`}
            >
              Evening Azkar {settings.azkarReminders?.evening !== false ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      )}

      {/* Clear Pre-Permission Explanation Card (User-Gesture Requirement) */}
      {showPermissionIntro && (
        <div
          data-testid="push-permission-explanation"
          className="bg-emerald-950/75 border border-emerald-400/50 rounded-2xl p-4 space-y-3"
        >
          <div className="text-xs font-bold text-white flex items-center gap-2">
            <BellRing size={15} className="text-emerald-400" />
            <span>Allow Closed-App Prayer Notifications for {location.cityName}</span>
          </div>
          <p className="text-xs text-emerald-100/85 leading-relaxed">
            When you tap <strong>Allow Notifications</strong> below, your browser will ask for permission so Nooraya can send timely prayer alerts even when the app is closed or locked (while online). On the web version, closed-app push notifications use your phone&apos;s standard alert sound; tapping the alert opens Nooraya to play the full real Muezzin Adhan. If your phone was offline and a push arrives late, Nooraya shows the true prayer time and will not play the Adhan late.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void executeSubscribeFlow()}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
            >
              Continue &amp; Allow Notifications
            </button>
            <button
              type="button"
              onClick={() => setShowPermissionIntro(false)}
              className="px-3.5 py-2 rounded-xl bg-[#020B07] border border-emerald-800/80 text-emerald-200 text-xs font-semibold cursor-pointer"
            >
              Not Now
            </button>
          </div>
        </div>
      )}

      {/* Device Delivery Path Status Line (Step 2.7 Requirement) */}
      <div className="bg-[#020B07]/90 border border-emerald-900/70 rounded-2xl p-4 space-y-2">
        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-2">
          <Volume2 size={14} className="text-emerald-400" />
          <span>Active Delivery Path on This Device</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="bg-[#04140D] border border-emerald-900/60 rounded-xl p-3">
            <div className="text-[10px] font-bold uppercase text-emerald-400/70">
              1. When App is Open / Foreground
            </div>
            <div className="font-semibold text-white mt-0.5">
              Single HTML5 Audio Engine (Real Muezzin Audio File Only — Zero Synthetic Tone)
            </div>
            <div className="text-[11px] text-emerald-200/70 mt-0.5">
              Ducks Quran &amp; ambient audio, preloads &amp; caches Adhan 15 min before prayer, and restores previous playback when finished.
            </div>
          </div>

          <div className="bg-[#04140D] border border-emerald-900/60 rounded-xl p-3">
            <div className="text-[10px] font-bold uppercase text-amber-400/80">
              2. When App is Closed / Screen Locked
            </div>
            <div className="font-semibold text-white mt-0.5">
              {diag?.pushSubscribed
                ? 'VAPID Web Push Active (OS Default Notification Sound; Tap Plays Full Adhan)'
                : 'Web Push Off (Enable Above to Receive Closed-App Prayer Alerts)'}
            </div>
            <div className="text-[11px] text-emerald-200/70 mt-0.5">
              Web browsers do not support custom MP3/WAV notification sounds when closed; tapping the notification opens the full-screen Adhan player.
            </div>
          </div>
        </div>
      </div>

      {/* Step 2.7: Test Adhan Now + Live Audio Inspector Readout */}
      <div className="bg-[#020B07]/90 border border-emerald-900/70 rounded-2xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <Play size={13} className="text-emerald-400" />
              <span>Test Adhan Audio Engine Now (Real File Verification)</span>
            </div>
            <div className="text-[11px] text-emerald-300/70 mt-0.5">
              Plays the selected voice&apos;s real audio file (never a synthetic oscillator) and reports the exact URL, duration, readyState, and playback result below.
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {adhanState.isPlaying ? (
              <button
                type="button"
                onClick={() => stopAdhanPlayback()}
                className="px-3.5 py-2 rounded-xl bg-red-500 hover:bg-red-400 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Square size={12} className="fill-white" />
                <span>Stop Adhan</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => void handleTestAdhanNow('dhuhr')}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play size={12} className="text-emerald-400 fill-emerald-400" />
                  <span>Test Adhan Now</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleTestAdhanNow('fajr')}
                  className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Play size={12} className="text-amber-400 fill-amber-400" />
                  <span>Test Fajr Adhan Now</span>
                </button>
              </>
            )}
          </div>
        </div>

        {latestAdhanLog && (
          <div className="bg-[#04140D] border border-emerald-950 rounded-xl p-3 text-[11px] font-mono space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2 text-emerald-300">
              <span>
                Voice: <strong className="text-white">{latestAdhanLog.muezzinName || 'Default'}</strong> ({latestAdhanLog.voiceId || '—'}) • Prayer:{' '}
                <strong className="text-amber-300 uppercase">{latestAdhanLog.prayerKey}</strong>
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  latestAdhanLog.playResult === 'playing'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : latestAdhanLog.playResult === 'autoplay_blocked'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'bg-red-500/20 text-red-300'
                }`}
              >
                {latestAdhanLog.playResult}
              </span>
            </div>
            <div className="text-emerald-200/80 break-all">
              URL: <span className="text-white">{latestAdhanLog.urlUsed || 'null (no audio file uploaded yet)'}</span>
            </div>
            <div className="text-emerald-300/70 flex flex-wrap gap-x-4 gap-y-1">
              <span>
                Duration:{' '}
                <strong className="text-white">
                  {latestAdhanLog.durationSeconds ? `${latestAdhanLog.durationSeconds}s` : '—'}
                </strong>
              </span>
              <span>
                readyState: <strong className="text-white">{latestAdhanLog.readyState}</strong>
              </span>
              <span>
                Path: <strong className="text-white">{latestAdhanLog.pathTaken}</strong>
              </span>
            </div>
            {latestAdhanLog.audioError && (
              <div className="text-red-300 pt-0.5">Error: {latestAdhanLog.audioError}</div>
            )}
          </div>
        )}
      </div>

      {/* iOS Safari "Add to Home Screen First" Guide */}
      {caps?.iosRequiresHomeScreenInstall && (
        <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-300 uppercase tracking-wider">
            <Smartphone size={16} className="text-amber-400 shrink-0" />
            <span>Install to Home Screen First to Get Notifications on iPhone</span>
          </div>
          <p className="text-xs text-amber-100/80 leading-relaxed">
            Apple iOS requires web apps to be added to your Home Screen before background push notifications can be enabled:
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="bg-[#020B07]/80 border border-amber-500/25 rounded-xl p-3 flex items-center gap-2.5 text-amber-100">
              <Share size={16} className="text-amber-400 shrink-0" />
              <span>1. Tap <strong>Share</strong> in the Safari toolbar</span>
            </div>
            <div className="bg-[#020B07]/80 border border-amber-500/25 rounded-xl p-3 flex items-center gap-2.5 text-amber-100">
              <PlusSquare size={16} className="text-amber-400 shrink-0" />
              <span>2. Select <strong>Add to Home Screen</strong></span>
            </div>
            <div className="bg-[#020B07]/80 border border-amber-500/25 rounded-xl p-3 flex items-center gap-2.5 text-amber-100">
              <BellRing size={16} className="text-amber-400 shrink-0" />
              <span>3. Open Nooraya from Home Screen & tap <strong>Enable</strong></span>
            </div>
          </div>
        </div>
      )}

      {/* Android Battery Optimization Guidance (Phase 4) */}
      {typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent || '') && (
        <div className="bg-emerald-950/45 border border-emerald-500/35 rounded-2xl p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-emerald-300 uppercase tracking-wider">
            <Smartphone size={15} className="text-emerald-400 shrink-0" />
            <span>Android Battery Optimization Tip (Prevent Delayed Prayer Alerts)</span>
          </div>
          <p className="text-xs text-emerald-100/80 leading-relaxed">
            Some Android phones (Samsung, Xiaomi, Oppo, Pixel Doze) delay push notifications when battery saver restricts Chrome or the installed PWA. Set <strong>Settings → Apps → Nooraya (or Chrome) → Battery → Unrestricted</strong> for instant on-time prayer notifications.
          </p>
        </div>
      )}

      {/* Status Toast Banner */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-2xl border text-xs flex items-center gap-2.5 ${
            statusMessage.type === 'success'
              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
              : statusMessage.type === 'error'
              ? 'bg-red-950/60 border-red-500/40 text-red-200'
              : 'bg-slate-900 border-slate-700 text-slate-300'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
          ) : (
            <AlertTriangle size={15} className="text-amber-400 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Reminder Timing Offset & Privacy Disclosure */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        <div className="md:col-span-5 bg-[#020B07]/90 border border-emerald-900/70 rounded-2xl p-4">
          <label className="text-xs font-bold text-emerald-300 uppercase tracking-wider flex items-center gap-1.5 mb-2">
            <Clock size={13} className="text-emerald-400" />
            <span>Notification Timing</span>
          </label>
          <select
            value={settings.reminderMinutesBefore || 0}
            onChange={(e) => onUpdateSettings?.({ reminderMinutesBefore: Number(e.target.value) })}
            className="w-full bg-[#04140D] border border-emerald-800/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-emerald-400"
          >
            <option value={0}>At Exact Prayer Time (0 min)</option>
            <option value={5}>5 Minutes Before Prayer</option>
            <option value={10}>10 Minutes Before Prayer</option>
            <option value={15}>15 Minutes Before Prayer</option>
          </select>
        </div>

        <div className="md:col-span-7 bg-[#020B07]/90 border border-emerald-900/70 rounded-2xl p-4 flex items-start gap-3">
          <ShieldCheck size={17} className="text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-[11px] text-emerald-200/75 leading-relaxed">
            <strong className="text-white">Privacy Guarantee:</strong> Your location stays on your device by default. Only when you enable Closed-App Push above are your city coordinates ({location.cityName}) stored in `push_subscriptions` so our per-minute scheduler can send timely alerts. Disabling push deletes your server record immediately.
          </div>
        </div>
      </div>

      {/* Expandable Diagnostics Panel (User + Admin) */}
      <div className="pt-2 border-t border-emerald-900/60">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowDiagnostics(!showDiagnostics)}
            className="text-xs font-bold text-emerald-300 hover:text-white flex items-center gap-2 cursor-pointer"
          >
            <Activity size={14} className="text-teal-400" />
            <span>Push &amp; Scheduler Diagnostics (User + Admin)</span>
            {showDiagnostics ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          <div className="flex items-center gap-2">
            {isAdminView && (
              <button
                type="button"
                onClick={handleRunDispatchNow}
                disabled={dispatchingCron}
                className="px-3 py-1.5 rounded-xl bg-teal-500/15 hover:bg-teal-500/25 border border-teal-500/35 text-teal-300 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Zap size={12} />
                <span>{dispatchingCron ? 'Running Dispatch...' : 'Run Per-Minute Dispatch Now'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={loadDiagnostics}
              className="text-[11px] text-emerald-400 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw size={11} className={loadingDiag ? 'animate-spin' : ''} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {showDiagnostics && diag && (
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            <div className="bg-[#020B07] border border-emerald-950 rounded-xl p-3">
              <div className="text-[10px] uppercase text-emerald-400/60 font-bold">Permission</div>
              <div className="font-mono font-bold text-white mt-1 capitalize">
                {diag.capabilities.permission}
              </div>
              <div className="text-[10px] text-emerald-300/60 mt-0.5">
                {diag.capabilities.isStandalonePWA ? 'Standalone PWA' : 'Browser Tab'}
              </div>
            </div>

            <div className="bg-[#020B07] border border-emerald-950 rounded-xl p-3">
              <div className="text-[10px] uppercase text-emerald-400/60 font-bold">Service Worker</div>
              <div className="font-mono font-bold text-white mt-1 capitalize">
                {diag.serviceWorkerState}
              </div>
              <div className="text-[10px] text-emerald-300/60 truncate mt-0.5">
                {diag.swScriptUrl ? diag.swScriptUrl.split('/').pop() : 'push-sw.js'}
              </div>
            </div>

            <div className="bg-[#020B07] border border-emerald-950 rounded-xl p-3">
              <div className="text-[10px] uppercase text-emerald-400/60 font-bold">Push Endpoint</div>
              <div className="font-mono font-bold text-white mt-1">
                {diag.pushSubscribed ? 'Subscribed' : 'Not Subscribed'}
              </div>
              <div className="text-[10px] text-emerald-300/60 truncate mt-0.5">
                {diag.endpointHost || 'No active endpoint'}
              </div>
            </div>

            <div className="bg-[#020B07] border border-emerald-950 rounded-xl p-3">
              <div className="text-[10px] uppercase text-emerald-400/60 font-bold">VAPID & Cron</div>
              <div className="font-mono font-bold text-emerald-300 mt-1">
                {diag.vapidPublicKeyReady ? 'VAPID Ready' : 'Unavailable'}
              </div>
              <div className="text-[10px] text-emerald-300/60 truncate mt-0.5">
                {diag.totalActiveSubscriptions} active device(s)
              </div>
            </div>

            <div className="bg-[#020B07] border border-emerald-950 rounded-xl p-3">
              <div className="text-[10px] uppercase text-emerald-400/60 font-bold">Next Server Push</div>
              <div className="font-mono font-bold text-amber-300 mt-1">
                {diag.nextScheduledPrayer ? diag.nextScheduledPrayer.english : '—'}
              </div>
              <div className="text-[10px] text-emerald-300/60 truncate mt-0.5">
                {diag.nextScheduledPrayer
                  ? new Date(diag.nextScheduledPrayer.timeIso).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Subscribe to schedule'}
              </div>
            </div>

            <div className="bg-[#020B07] border border-emerald-950 rounded-xl p-3">
              <div className="text-[10px] uppercase text-emerald-400/60 font-bold">Last Delivery</div>
              <div className="font-mono font-bold text-white mt-1 truncate">
                {diag.lastClientDelivery
                  ? diag.lastClientDelivery.isLate
                    ? `Late (${diag.lastClientDelivery.prayerNameEn})`
                    : `Received (${diag.lastClientDelivery.prayerNameEn})`
                  : diag.serverSubscription?.lastStatus || 'None yet'}
              </div>
              <div className="text-[10px] text-emerald-300/60 truncate mt-0.5">
                {diag.lastClientDelivery?.receivedAt
                  ? new Date(diag.lastClientDelivery.receivedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })
                  : diag.serverSubscription?.lastSentAt
                  ? new Date(diag.serverSubscription.lastSentAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })
                  : 'Use Test 10s button'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
