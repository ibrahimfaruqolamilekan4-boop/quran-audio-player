import { describe, it, expect, beforeEach } from 'vitest';
import {
  ADMIN_EMAIL,
  isFeatureEnabled,
  resetFeatureFlagOverrides,
  setFeatureFlagOverride,
} from '../featureFlags';
import {
  stripHtmlInline,
  stripHtmlToParagraphs,
  shouldShowBismillah,
  shouldSaveLastRead,
  toArabicIndicNumber,
  formatCopyVerseText,
  buildSurahVersesUrl,
  buildTafsirUrl,
  fetchVerseTafsir,
  getReaderPreferences,
  saveReaderPreferences,
  DEFAULT_READER_PREFERENCES,
  getLastReadPosition,
  saveLastReadPosition,
  getReaderBookmarks,
  toggleReaderBookmark,
  setActiveReaderUserScope,
  getActiveReaderUserScope,
  getScopedReaderKey,
  clearReaderUserData,
} from '../quranReader';
import { resolveRouteHeaderMeta } from '../navConfig';
import { NAV_TRANSLATIONS } from '../i18n';

describe('quran_reader_v1 feature flag', () => {
  beforeEach(() => {
    resetFeatureFlagOverrides();
  });

  it('defaults OFF for standard users and auto-enables for admin', () => {
    expect(isFeatureEnabled('quranReaderV1', 'user@example.com', false)).toBe(false);
    expect(isFeatureEnabled('quranReaderV1', ADMIN_EMAIL, false)).toBe(true);
    expect(isFeatureEnabled('quranReaderV1', 'other@example.com', true)).toBe(true);
  });

  it('honors kill switch override even for admins', () => {
    setFeatureFlagOverride('quranReaderV1', false);
    expect(isFeatureEnabled('quranReaderV1', ADMIN_EMAIL, true)).toBe(false);
  });
});

describe('HTML sanitization (no raw HTML injection)', () => {
  it('strips footnote markers, scripts, tags, and decodes entities inline', () => {
    const raw =
      'In the name of All&#257;h,<sup foot_note=195932>1</sup> the <em>Entirely Merciful</em>.<script>alert(1)</script> &amp; Kind';
    expect(stripHtmlInline(raw)).toBe('In the name of Allāh, the Entirely Merciful. & Kind');
  });

  it('converts tafsir HTML into safe plain-text paragraphs', () => {
    const raw =
      '<h1><span style="color:red">Meaning</span></h1><p>First line &ldquo;quote&rdquo;.</p><p>Second<sup foot_note=1>1</sup> paragraph.</p><script>evil()</script>';
    expect(stripHtmlToParagraphs(raw)).toEqual([
      'Meaning',
      'First line \u201Cquote\u201D.',
      'Second paragraph.',
    ]);
  });
});

describe('Quran Reader domain helpers & URLs', () => {
  it('shows Bismillah header except on Surah 1 (Al-Fatihah) and Surah 9 (At-Tawbah)', () => {
    expect(shouldShowBismillah(1)).toBe(false);
    expect(shouldShowBismillah(9)).toBe(false);
    expect(shouldShowBismillah(2)).toBe(true);
    expect(shouldShowBismillah(18)).toBe(true);
    expect(shouldShowBismillah(114)).toBe(true);
  });

  it('converts verse numbers to Arabic-Indic numerals', () => {
    expect(toArabicIndicNumber(1)).toBe('١');
    expect(toArabicIndicNumber(18)).toBe('١٨');
    expect(toArabicIndicNumber(255)).toBe('٢٥٥');
  });

  it('builds verified Quran.com API v4 URLs with transliteration resource 57', () => {
    const versesUrl = buildSurahVersesUrl(18, 20, 2);
    expect(versesUrl).toContain('/verses/by_chapter/18?');
    expect(versesUrl).toContain('translations=20%2C57');
    expect(versesUrl).toContain('page=2');

    const tafsirUrl = buildTafsirUrl(169, '2:255');
    expect(tafsirUrl).toContain('/tafsirs/169/by_ayah/2%3A255');
  });

  it('formats verse copy text cleanly with attribution', () => {
    const text = formatCopyVerseText(
      {
        id: 1,
        verseNumber: 1,
        verseKey: '1:1',
        textUthmani: 'بِسْمِ ٱللَّهِ',
        transliteration: 'Bismi Allahi',
        translation: 'In the name of Allah',
        juzNumber: 1,
        pageNumber: 1,
      },
      'Al-Fatihah',
      'Sahih International'
    );
    expect(text).toContain('بِسْمِ ٱللَّهِ');
    expect(text).toContain('Bismi Allahi');
    expect(text).toContain('"In the name of Allah"');
    expect(text).toContain('Quran 1:1 (Al-Fatihah · Sahih International)');
  });
});

describe('Reader persistence (user-scoped prefs, last read, bookmarks)', () => {
  beforeEach(() => {
    localStorage.clear();
    setActiveReaderUserScope(null);
  });

  it('saves and clamps reader preferences safely', () => {
    saveReaderPreferences({
      ...DEFAULT_READER_PREFERENCES,
      viewMode: 'mushaf',
      arabicFontSize: 99,
      showTransliteration: false,
    });
    const loaded = getReaderPreferences();
    expect(loaded.viewMode).toBe('mushaf');
    expect(loaded.arabicFontSize).toBe(44);
    expect(loaded.showTransliteration).toBe(false);
  });

  it('saves and reads last read position', () => {
    saveLastReadPosition({
      surahId: 18,
      surahName: 'Al-Kahf',
      surahArabic: 'الكهف',
      verseNumber: 10,
      verseKey: '18:10',
    });
    expect(getLastReadPosition()).toMatchObject({
      surahId: 18,
      surahName: 'Al-Kahf',
      verseKey: '18:10',
    });
  });

  it('toggles bookmarks on and off cleanly', () => {
    const bm = {
      verseKey: '2:255',
      surahId: 2,
      surahName: 'Al-Baqarah',
      verseNumber: 255,
      snippet: 'Allah - there is no deity except Him',
    };
    const afterAdd = toggleReaderBookmark(bm);
    expect(afterAdd).toHaveLength(1);
    expect(getReaderBookmarks()[0].verseKey).toBe('2:255');

    const afterRemove = toggleReaderBookmark(bm);
    expect(afterRemove).toHaveLength(0);
  });

  it('isolates bookmarks, prefs, and last-read across accounts and logout (guest)', () => {
    setActiveReaderUserScope('user-a');
    expect(getActiveReaderUserScope()).toBe('user-a');
    saveReaderPreferences({ ...DEFAULT_READER_PREFERENCES, showTransliteration: false });
    saveLastReadPosition({
      surahId: 36,
      surahName: 'Ya-Sin',
      surahArabic: 'يس',
      verseNumber: 12,
      verseKey: '36:12',
    });
    toggleReaderBookmark({
      verseKey: '36:12',
      surahId: 36,
      surahName: 'Ya-Sin',
      verseNumber: 12,
      snippet: 'Indeed, it is We who bring the dead to life',
    });

    // Switch to User B -> sees zero data from User A
    setActiveReaderUserScope('user-b');
    expect(getReaderPreferences().showTransliteration).toBe(true);
    expect(getLastReadPosition()).toBeNull();
    expect(getReaderBookmarks()).toHaveLength(0);

    // Log out (guest scope) -> sees zero data from User A or B
    setActiveReaderUserScope(null);
    expect(getActiveReaderUserScope()).toBe('guest');
    expect(getLastReadPosition()).toBeNull();
    expect(getReaderBookmarks()).toHaveLength(0);

    // Switching back to User A preserves User A's isolated state
    setActiveReaderUserScope('user-a');
    expect(getLastReadPosition()?.verseKey).toBe('36:12');
    expect(getReaderBookmarks()).toHaveLength(1);
    expect(getScopedReaderKey('nooraya_reader_bookmarks_v1')).toBe('nooraya_reader_bookmarks_v1:user-a');

    // clearReaderUserData removes both scoped and legacy unscoped keys
    localStorage.setItem('nooraya_reader_bookmarks_v1', '[]');
    clearReaderUserData('user-a');
    expect(localStorage.getItem('nooraya_reader_bookmarks_v1')).toBeNull();
    expect(getReaderBookmarks('user-a')).toHaveLength(0);
  });
});

describe('Surah switch & Tafsir async race guards', () => {
  it('only permits saving last-read when payload matches current surahId and translationId', () => {
    const surah1Payload = {
      surahId: 1,
      translationId: 20,
      verses: [
        {
          id: 1,
          verseNumber: 1,
          verseKey: '1:1',
          textUthmani: 'بِسْمِ ٱللَّهِ',
          transliteration: 'Bismi Allahi',
          translation: 'In the name of Allah',
          juzNumber: 1,
          pageNumber: 1,
        },
      ],
      fetchedAt: Date.now(),
    };

    expect(shouldSaveLastRead(null, 1, 20)).toBe(false);
    expect(shouldSaveLastRead(surah1Payload, 1, 20)).toBe(true);
    // Switching surah while previous payload is still in memory
    expect(shouldSaveLastRead(surah1Payload, 18, 20)).toBe(false);
    // Switching translation while previous payload is still in memory
    expect(shouldSaveLastRead(surah1Payload, 1, 85)).toBe(false);
  });

  it('aborts superseded tafsir requests cleanly when signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort(new DOMException('Superseded', 'AbortError'));
    await expect(
      fetchVerseTafsir('99:99', 169, { signal: controller.signal })
    ).rejects.toThrow();
  });
});

describe('Navigation integration for /dashboard/read & /dashboard/read/:surahId', () => {
  it('treats /dashboard/read as a main screen and /dashboard/read/:surahId as a sub-page returning to it', () => {
    expect(resolveRouteHeaderMeta('/dashboard/read')).toEqual({
      titleKey: 'reader',
      isSubPage: false,
      parentPath: '/dashboard/home',
    });
    expect(resolveRouteHeaderMeta('/dashboard/read/18')).toEqual({
      titleKey: 'reader',
      isSubPage: true,
      parentPath: '/dashboard/read',
    });
    expect(NAV_TRANSLATIONS.en.items.reader).toBeTruthy();
    expect(NAV_TRANSLATIONS.ar.items.reader).toBeTruthy();
  });
});
