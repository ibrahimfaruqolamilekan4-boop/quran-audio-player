/**
 * Quran Reader Data Engine (Arabic Uthmani + Transliteration + Translation + Scholarly Tafsir)
 *
 * Fetches verified authentic text from `api.quran.com/api/v4` (never AI-invented),
 * sanitizes all HTML into safe plain text/paragraphs (zero dangerouslySetInnerHTML),
 * and caches verses & tafsir in IndexedDB (localforage) for instant repeat loads & offline use.
 */
import localforage from 'localforage';

export const QURAN_API_BASE = 'https://api.quran.com/api/v4';
export const TRANSLITERATION_RESOURCE_ID = 57;

export interface TranslationOption {
  id: number;
  name: string;
  author: string;
  language: 'en';
}

export interface TafsirOption {
  id: number;
  name: string;
  author: string;
  language: 'en' | 'ar';
  dir: 'ltr' | 'rtl';
}

export const TRANSLATION_OPTIONS: readonly TranslationOption[] = [
  { id: 20, name: 'Sahih International', author: 'Saheeh International', language: 'en' },
  { id: 85, name: 'Abdel Haleem', author: 'M.A.S. Abdel Haleem', language: 'en' },
] as const;

export const TAFSIR_OPTIONS: readonly TafsirOption[] = [
  { id: 169, name: 'Ibn Kathir (Abridged)', author: 'Hafiz Ibn Kathir', language: 'en', dir: 'ltr' },
  { id: 168, name: "Ma'arif al-Qur'an", author: 'Mufti Muhammad Shafi', language: 'en', dir: 'ltr' },
  { id: 93, name: 'Al-Tafsir Al-Waseet', author: 'Muhammad Sayyid Tantawi', language: 'ar', dir: 'rtl' },
] as const;

export interface ReaderVerse {
  id: number;
  verseNumber: number;
  verseKey: string;
  textUthmani: string;
  transliteration: string;
  translation: string;
  juzNumber: number;
  pageNumber: number;
}

export interface ReaderSurahPayload {
  surahId: number;
  translationId: number;
  verses: ReaderVerse[];
  fetchedAt: number;
  fromCache?: boolean;
}

export interface ReaderTafsirPayload {
  verseKey: string;
  tafsirId: number;
  resourceName: string;
  paragraphs: string[];
  fetchedAt: number;
  fromCache?: boolean;
}

export type ReaderViewMode = 'verse' | 'mushaf';

export interface ReaderPreferences {
  showArabic: boolean;
  showTransliteration: boolean;
  showTranslation: boolean;
  viewMode: ReaderViewMode;
  arabicFontSize: number;
  translationFontSize: number;
  translationId: number;
  tafsirId: number;
}

export interface LastReadPosition {
  surahId: number;
  surahName: string;
  surahArabic: string;
  verseNumber: number;
  verseKey: string;
  updatedAt: number;
}

export interface ReaderBookmark {
  verseKey: string;
  surahId: number;
  surahName: string;
  verseNumber: number;
  snippet: string;
  savedAt: number;
}

export const DEFAULT_READER_PREFERENCES: ReaderPreferences = {
  showArabic: true,
  showTransliteration: true,
  showTranslation: true,
  viewMode: 'verse',
  arabicFontSize: 28,
  translationFontSize: 15,
  translationId: 20,
  tafsirId: 169,
};

const PREFS_KEY = 'nooraya_reader_prefs_v1';
const LAST_READ_KEY = 'nooraya_reader_last_read_v1';
const BOOKMARKS_KEY = 'nooraya_reader_bookmarks_v1';
const DEFAULT_USER_SCOPE = 'guest';

let activeUserScope = DEFAULT_USER_SCOPE;

function normalizeUserScope(userId?: string | null): string {
  const raw = (userId || '').trim().toLowerCase();
  if (!raw) return DEFAULT_USER_SCOPE;
  const sanitized = raw.replace(/[^a-z0-9_-]/g, '_').slice(0, 96);
  return sanitized || DEFAULT_USER_SCOPE;
}

export function getScopedReaderKey(baseKey: string, userScope?: string | null): string {
  const scope = userScope !== undefined ? normalizeUserScope(userScope) : activeUserScope;
  return `${baseKey}:${scope}`;
}

export function getActiveReaderUserScope(): string {
  return activeUserScope;
}

function dispatchReaderStateRefresh(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('nooraya-reader-prefs-changed', { detail: getReaderPreferences() }));
  window.dispatchEvent(new CustomEvent('nooraya-reader-last-read-changed', { detail: getLastReadPosition() }));
  window.dispatchEvent(new CustomEvent('nooraya-reader-bookmarks-changed', { detail: getReaderBookmarks() }));
}

export function setActiveReaderUserScope(userId?: string | null): string {
  const nextScope = normalizeUserScope(userId);
  if (nextScope !== activeUserScope) {
    activeUserScope = nextScope;
    dispatchReaderStateRefresh();
  }
  return activeUserScope;
}

export function clearReaderUserData(userId?: string | null): void {
  if (typeof window === 'undefined') return;
  const scope = userId !== undefined ? normalizeUserScope(userId) : activeUserScope;
  try {
    // Also remove any legacy unscoped keys so shared devices never leak older data
    localStorage.removeItem(PREFS_KEY);
    localStorage.removeItem(LAST_READ_KEY);
    localStorage.removeItem(BOOKMARKS_KEY);
    localStorage.removeItem(getScopedReaderKey(PREFS_KEY, scope));
    localStorage.removeItem(getScopedReaderKey(LAST_READ_KEY, scope));
    localStorage.removeItem(getScopedReaderKey(BOOKMARKS_KEY, scope));
  } catch {}
  dispatchReaderStateRefresh();
}

export function shouldSaveLastRead(
  payload: ReaderSurahPayload | null,
  surahId: number,
  translationId: number
): payload is ReaderSurahPayload {
  return Boolean(
    payload &&
      payload.verses.length > 0 &&
      payload.surahId === surahId &&
      payload.translationId === translationId
  );
}

const readerStore = localforage.createInstance({
  name: 'nooraya_quran_reader',
  storeName: 'v1',
});

function createCombinedAbortSignal(
  externalSignal?: AbortSignal,
  timeoutMs = 15000
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => {
    controller.abort(new DOMException('Request timed out', 'TimeoutError'));
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason ?? new DOMException('Aborted', 'AbortError'));
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      onExternalAbort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      globalThis.clearTimeout(timeoutId);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    },
  };
}

// ---------------- Safe HTML Sanitization ----------------

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
  '&ldquo;': '\u201C',
  '&rdquo;': '\u201D',
  '&lsquo;': '\u2018',
  '&rsquo;': '\u2019',
  '&mdash;': '\u2014',
  '&ndash;': '\u2013',
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|ldquo|rdquo|lsquo|rsquo|mdash|ndash|#39);/gi, (m) => {
      return HTML_ENTITIES[m.toLowerCase()] ?? m;
    })
    .replace(/&#(\d+);/g, (_, code) => {
      const n = parseInt(code, 10);
      return Number.isFinite(n) && n > 0 && n < 0x10ffff ? String.fromCodePoint(n) : '';
    });
}

/** Strips footnote markers and all HTML tags safely for inline verse translation/transliteration. */
export function stripHtmlInline(raw?: string | null): string {
  if (!raw) return '';
  const withoutFootnotes = raw
    .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const withoutTags = withoutFootnotes.replace(/<[^>]+>/g, '');
  return decodeHtmlEntities(withoutTags)
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
}

/** Converts scholarly tafsir HTML into safe, readable plain-text paragraphs (no raw HTML injection). */
export function stripHtmlToParagraphs(raw?: string | null): string[] {
  if (!raw) return [];
  const cleaned = raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, '')
    .replace(/<\/(p|h1|h2|h3|h4|h5|h6|div|li|blockquote)>/gi, '\n\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<li\b[^>]*>/gi, '• ')
    .replace(/<[^>]+>/g, '');

  return decodeHtmlEntities(cleaned)
    .split(/\n{2,}/)
    .map((p) => p.replace(/[ \t]+/g, ' ').replace(/\n+/g, ' ').trim())
    .filter(Boolean);
}

// ---------------- Domain Helpers ----------------

/** Surah 1 has Bismillah as Ayah 1; Surah 9 (At-Tawbah) has no Bismillah header. */
export function shouldShowBismillah(surahId: number): boolean {
  return surahId !== 1 && surahId !== 9 && surahId >= 1 && surahId <= 114;
}

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toArabicIndicNumber(n: number): string {
  return String(Math.max(0, Math.floor(n)))
    .split('')
    .map((ch) => ARABIC_INDIC_DIGITS[parseInt(ch, 10)] ?? ch)
    .join('');
}

export function formatCopyVerseText(verse: ReaderVerse, surahName: string, translationAuthor?: string): string {
  const parts: string[] = [];
  if (verse.textUthmani) parts.push(verse.textUthmani);
  if (verse.transliteration) parts.push(verse.transliteration);
  if (verse.translation) parts.push(`"${verse.translation}"`);
  const ref = translationAuthor
    ? `— Quran ${verse.verseKey} (${surahName} · ${translationAuthor})`
    : `— Quran ${verse.verseKey} (${surahName})`;
  parts.push(ref);
  return parts.join('\n\n');
}

export function buildSurahVersesUrl(surahId: number, translationId: number, page = 1): string {
  const params = new URLSearchParams({
    language: 'en',
    fields: 'text_uthmani',
    translations: `${translationId},${TRANSLITERATION_RESOURCE_ID}`,
    per_page: '50',
    page: String(page),
  });
  return `${QURAN_API_BASE}/verses/by_chapter/${surahId}?${params.toString()}`;
}

export function buildTafsirUrl(tafsirId: number, verseKey: string): string {
  return `${QURAN_API_BASE}/tafsirs/${tafsirId}/by_ayah/${encodeURIComponent(verseKey)}`;
}

// ---------------- Network + IndexedDB Caching ----------------

export async function fetchSurahForReader(
  surahId: number,
  translationId: number = DEFAULT_READER_PREFERENCES.translationId,
  options: { signal?: AbortSignal } = {}
): Promise<ReaderSurahPayload> {
  if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
    throw new Error('Invalid surah number.');
  }
  const cacheKey = `surah_${surahId}_tr_${translationId}`;

  // Return cached copy immediately if available
  try {
    const cached = await readerStore.getItem<ReaderSurahPayload>(cacheKey);
    if (options.signal?.aborted) {
      throw options.signal.reason ?? new DOMException('Aborted', 'AbortError');
    }
    if (cached && Array.isArray(cached.verses) && cached.verses.length > 0) {
      return { ...cached, fromCache: true };
    }
  } catch (err) {
    if (options.signal?.aborted) throw err;
  }

  const allVerses: ReaderVerse[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const { signal, cleanup } = createCombinedAbortSignal(options.signal, 15000);
    let data: any;
    try {
      const res = await fetch(buildSurahVersesUrl(surahId, translationId, page), { signal });
      if (!res.ok) {
        throw new Error(`Unable to load Surah ${surahId} (${res.status}).`);
      }
      data = await res.json();
    } finally {
      cleanup();
    }
    const rawVerses: any[] = Array.isArray(data?.verses) ? data.verses : [];

    for (const v of rawVerses) {
      const trs: any[] = Array.isArray(v.translations) ? v.translations : [];
      const trMatch = trs.find((item) => item.resource_id === translationId);
      const tlMatch = trs.find((item) => item.resource_id === TRANSLITERATION_RESOURCE_ID);

      allVerses.push({
        id: Number(v.id),
        verseNumber: Number(v.verse_number),
        verseKey: String(v.verse_key || `${surahId}:${v.verse_number}`),
        textUthmani: String(v.text_uthmani || ''),
        transliteration: stripHtmlInline(tlMatch?.text),
        translation: stripHtmlInline(trMatch?.text),
        juzNumber: Number(v.juz_number || 1),
        pageNumber: Number(v.page_number || 1),
      });
    }

    totalPages = Number(data?.pagination?.total_pages || 1);
    page += 1;
  } while (page <= totalPages && page <= 10);

  const payload: ReaderSurahPayload = {
    surahId,
    translationId,
    verses: allVerses,
    fetchedAt: Date.now(),
    fromCache: false,
  };

  try {
    await readerStore.setItem(cacheKey, payload);
  } catch {}

  return payload;
}

export async function fetchVerseTafsir(
  verseKey: string,
  tafsirId: number = DEFAULT_READER_PREFERENCES.tafsirId,
  options: { signal?: AbortSignal } = {}
): Promise<ReaderTafsirPayload> {
  const cacheKey = `tafsir_${tafsirId}_${verseKey}`;

  try {
    const cached = await readerStore.getItem<ReaderTafsirPayload>(cacheKey);
    if (options.signal?.aborted) {
      throw options.signal.reason ?? new DOMException('Aborted', 'AbortError');
    }
    if (cached && Array.isArray(cached.paragraphs) && cached.paragraphs.length > 0) {
      return { ...cached, fromCache: true };
    }
  } catch (err) {
    if (options.signal?.aborted) throw err;
  }

  const { signal, cleanup } = createCombinedAbortSignal(options.signal, 15000);
  let data: any;
  try {
    const res = await fetch(buildTafsirUrl(tafsirId, verseKey), { signal });
    if (!res.ok) {
      throw new Error(`Unable to load tafsir for ${verseKey} (${res.status}).`);
    }
    data = await res.json();
  } finally {
    cleanup();
  }

  const tafsir = data?.tafsir;
  const paragraphs = stripHtmlToParagraphs(tafsir?.text);
  const meta = TAFSIR_OPTIONS.find((opt) => opt.id === tafsirId);

  const payload: ReaderTafsirPayload = {
    verseKey,
    tafsirId,
    resourceName: String(tafsir?.resource_name || meta?.name || 'Tafsir'),
    paragraphs: paragraphs.length > 0 ? paragraphs : ['No tafsir text available for this verse yet.'],
    fetchedAt: Date.now(),
    fromCache: false,
  };

  try {
    await readerStore.setItem(cacheKey, payload);
  } catch {}

  return payload;
}

// ---------------- User-Scoped Local Persistence (Prefs, Last Read, Bookmarks) ----------------

export function getReaderPreferences(userScope?: string | null): ReaderPreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_READER_PREFERENCES };
  try {
    const raw = localStorage.getItem(getScopedReaderKey(PREFS_KEY, userScope));
    if (!raw) return { ...DEFAULT_READER_PREFERENCES };
    const parsed = JSON.parse(raw);
    return {
      showArabic: typeof parsed.showArabic === 'boolean' ? parsed.showArabic : DEFAULT_READER_PREFERENCES.showArabic,
      showTransliteration:
        typeof parsed.showTransliteration === 'boolean'
          ? parsed.showTransliteration
          : DEFAULT_READER_PREFERENCES.showTransliteration,
      showTranslation:
        typeof parsed.showTranslation === 'boolean'
          ? parsed.showTranslation
          : DEFAULT_READER_PREFERENCES.showTranslation,
      viewMode: parsed.viewMode === 'mushaf' ? 'mushaf' : 'verse',
      arabicFontSize:
        typeof parsed.arabicFontSize === 'number'
          ? Math.min(44, Math.max(20, parsed.arabicFontSize))
          : DEFAULT_READER_PREFERENCES.arabicFontSize,
      translationFontSize:
        typeof parsed.translationFontSize === 'number'
          ? Math.min(22, Math.max(13, parsed.translationFontSize))
          : DEFAULT_READER_PREFERENCES.translationFontSize,
      translationId: TRANSLATION_OPTIONS.some((o) => o.id === parsed.translationId)
        ? parsed.translationId
        : DEFAULT_READER_PREFERENCES.translationId,
      tafsirId: TAFSIR_OPTIONS.some((o) => o.id === parsed.tafsirId)
        ? parsed.tafsirId
        : DEFAULT_READER_PREFERENCES.tafsirId,
    };
  } catch {
    return { ...DEFAULT_READER_PREFERENCES };
  }
}

export function saveReaderPreferences(prefs: ReaderPreferences, userScope?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(getScopedReaderKey(PREFS_KEY, userScope), JSON.stringify(prefs));
    window.dispatchEvent(new CustomEvent('nooraya-reader-prefs-changed', { detail: prefs }));
  } catch {}
}

export function getLastReadPosition(userScope?: string | null): LastReadPosition | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(getScopedReaderKey(LAST_READ_KEY, userScope));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.surahId !== 'number' || typeof parsed.verseNumber !== 'number') {
      return null;
    }
    return parsed as LastReadPosition;
  } catch {
    return null;
  }
}

export function saveLastReadPosition(
  pos: Omit<LastReadPosition, 'updatedAt'>,
  userScope?: string | null
): void {
  if (typeof window === 'undefined') return;
  const entry: LastReadPosition = { ...pos, updatedAt: Date.now() };
  try {
    localStorage.setItem(getScopedReaderKey(LAST_READ_KEY, userScope), JSON.stringify(entry));
    window.dispatchEvent(new CustomEvent('nooraya-reader-last-read-changed', { detail: entry }));
  } catch {}
}

export function getReaderBookmarks(userScope?: string | null): ReaderBookmark[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(getScopedReaderKey(BOOKMARKS_KEY, userScope));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleReaderBookmark(
  bookmark: Omit<ReaderBookmark, 'savedAt'>,
  userScope?: string | null
): ReaderBookmark[] {
  const existing = getReaderBookmarks(userScope);
  const idx = existing.findIndex((b) => b.verseKey === bookmark.verseKey);
  const next =
    idx >= 0
      ? existing.filter((b) => b.verseKey !== bookmark.verseKey)
      : [{ ...bookmark, savedAt: Date.now() }, ...existing].slice(0, 100);
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(getScopedReaderKey(BOOKMARKS_KEY, userScope), JSON.stringify(next));
      window.dispatchEvent(new CustomEvent('nooraya-reader-bookmarks-changed', { detail: next }));
    } catch {}
  }
  return next;
}
