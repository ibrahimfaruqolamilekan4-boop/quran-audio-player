import localforage from 'localforage';

export interface AyahContent {
  numberInSurah: number;
  globalNumber: number;
  arabic: string;
  transliteration: string;
  translation: string;
}

export interface SurahTextBundle {
  surahId: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  revelationType: string;
  numberOfAyahs: number;
  ayahs: AyahContent[];
  fetchedAt: number;
}

export interface LastReadState {
  surahId: number;
  ayah: number;
  updatedAt: number;
}

export interface QuranBookmark {
  surahId: number;
  ayah: number;
  surahName: string;
  arabicPreview: string;
  savedAt: number;
}

const SURAH_CACHE_PREFIX = 'nooraya:quran_text_v1:';
const TAFSIR_CACHE_PREFIX = 'nooraya:tafsir_169_v1:';
const LAST_READ_KEY = 'nooraya:last_read';
const BOOKMARKS_KEY = 'nooraya:quran_bookmarks';

function stripHtml(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function fetchSurahText(surahId: number): Promise<SurahTextBundle> {
  const cacheKey = `${SURAH_CACHE_PREFIX}${surahId}`;
  try {
    const cached = await localforage.getItem<SurahTextBundle>(cacheKey);
    if (cached && Array.isArray(cached.ayahs) && cached.ayahs.length > 0) {
      return cached;
    }
  } catch {
    // Proceed to network fetch
  }

  const url = `https://api.alquran.cloud/v1/surah/${surahId}/editions/quran-uthmani,en.transliteration,en.sahih`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not load Surah ${surahId} (HTTP ${res.status})`);
  }
  const json = await res.json();
  const editions = json?.data;
  if (!Array.isArray(editions) || editions.length < 3) {
    throw new Error('Unexpected response format from Quran text service.');
  }

  const [arEd, trEd, enEd] = editions;
  const ayahs: AyahContent[] = (arEd.ayahs || []).map((a: any, idx: number) => ({
    numberInSurah: a.numberInSurah,
    globalNumber: a.number,
    arabic: a.text || '',
    transliteration: trEd.ayahs?.[idx]?.text || '',
    translation: enEd.ayahs?.[idx]?.text || '',
  }));

  const bundle: SurahTextBundle = {
    surahId: arEd.number,
    name: arEd.name || '',
    englishName: arEd.englishName || `Surah ${surahId}`,
    englishNameTranslation: arEd.englishNameTranslation || '',
    revelationType: arEd.revelationType || '',
    numberOfAyahs: arEd.numberOfAyahs || ayahs.length,
    ayahs,
    fetchedAt: Date.now(),
  };

  try {
    await localforage.setItem(cacheKey, bundle);
  } catch {
    // Offline cache is best-effort
  }

  return bundle;
}

export async function fetchAyahTafsir(surahId: number, ayah: number): Promise<string> {
  const cacheKey = `${TAFSIR_CACHE_PREFIX}${surahId}:${ayah}`;
  try {
    const cached = await localforage.getItem<string>(cacheKey);
    if (cached) return cached;
  } catch {
    // Proceed to network fetch
  }

  // Tafsir ID 169 = Tafsir Ibn Kathir (Abridged, English) on api.quran.com
  const url = `https://api.quran.com/api/v4/tafsirs/169/by_ayah/${surahId}:${ayah}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Could not load Tafsir for ${surahId}:${ayah}.`);
  }
  const json = await res.json();
  const rawHtml = json?.tafsir?.text || '';
  const text = stripHtml(rawHtml);
  if (!text) {
    throw new Error('Tafsir explanation is not available for this verse yet.');
  }

  try {
    await localforage.setItem(cacheKey, text);
  } catch {
    // Best-effort cache
  }

  return text;
}

export function getLastRead(): LastReadState | null {
  try {
    const raw = localStorage.getItem(LAST_READ_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.surahId === 'number' && typeof parsed?.ayah === 'number') {
      return parsed;
    }
  } catch {}
  return null;
}

export function saveLastRead(surahId: number, ayah: number): void {
  try {
    localStorage.setItem(
      LAST_READ_KEY,
      JSON.stringify({ surahId, ayah, updatedAt: Date.now() })
    );
  } catch {}
}

export function getBookmarks(): QuranBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleBookmark(item: Omit<QuranBookmark, 'savedAt'>): QuranBookmark[] {
  const existing = getBookmarks();
  const idx = existing.findIndex(b => b.surahId === item.surahId && b.ayah === item.ayah);
  let next: QuranBookmark[];
  if (idx >= 0) {
    next = existing.filter((_, i) => i !== idx);
  } else {
    next = [{ ...item, savedAt: Date.now() }, ...existing];
  }
  try {
    localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
  } catch {}
  return next;
}
