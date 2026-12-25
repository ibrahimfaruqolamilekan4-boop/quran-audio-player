/**
 * Privacy-safe Navigation Analytics Ring Buffer
 *
 * Tracks drawer opens, close methods, and nav item taps without storing
 * any personal data (no emails, user IDs, names, or query strings).
 */
import { recordDiagEvent } from './prodDiagnostics';

export type NavAnalyticsEventName =
  | 'nav_drawer_open'
  | 'nav_drawer_close'
  | 'nav_item_tap'
  | 'nav_bottom_tab_tap'
  | 'nav_back_tap'
  | 'nav_scroll_top_tap'
  | 'nav_locale_change'
  | 'nav_theme_change';

export interface NavAnalyticsEvent {
  event: NavAnalyticsEventName;
  itemId?: string;
  source?: 'drawer' | 'sidebar' | 'bottom_bar' | 'header' | 'chip' | 'backdrop' | 'escape' | 'back_button' | 'swipe' | 'item_select';
  viewport: 'phone' | 'tablet' | 'desktop';
  ts: number;
}

const STORAGE_KEY = 'nooraya_nav_analytics_v1';
const MAX_EVENTS = 150;

function detectViewportClass(): 'phone' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'phone';
  const w = window.innerWidth;
  if (w >= 1024) return 'desktop';
  if (w >= 768) return 'tablet';
  return 'phone';
}

const memoryBuffer: NavAnalyticsEvent[] = [];

export function trackNavEvent(
  event: NavAnalyticsEventName,
  meta: { itemId?: string; source?: NavAnalyticsEvent['source'] } = {}
): void {
  const entry: NavAnalyticsEvent = {
    event,
    itemId: meta.itemId,
    source: meta.source,
    viewport: detectViewportClass(),
    ts: Date.now(),
  };

  memoryBuffer.unshift(entry);
  if (memoryBuffer.length > MAX_EVENTS) {
    memoryBuffer.length = MAX_EVENTS;
  }

  try {
    if (typeof window !== 'undefined') {
      const existing = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      const next = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, MAX_EVENTS);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('nooraya-nav-analytics', { detail: entry }));
    }
  } catch {}

  try {
    recordDiagEvent({
      category: 'lifecycle',
      event: `NAV_${event.toUpperCase()}`,
      elementId: 'system',
      details: {
        itemId: entry.itemId,
        source: entry.source,
        viewport: entry.viewport,
      },
    });
  } catch {}
}

export function getNavAnalyticsEvents(): NavAnalyticsEvent[] {
  if (memoryBuffer.length > 0) return [...memoryBuffer];
  try {
    if (typeof window !== 'undefined') {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (Array.isArray(raw)) return raw;
    }
  } catch {}
  return [];
}

export function getNavUsageSummary(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const e of getNavAnalyticsEvents()) {
    const key = e.itemId ? `${e.event}:${e.itemId}` : e.event;
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}
