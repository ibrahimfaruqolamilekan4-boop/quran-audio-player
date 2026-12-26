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
  toArabicIndicNumber,
  formatCopyVerseText,
  buildSurahVersesUrl,
  buildTafsirUrl,
  getReaderPreferences,
  saveReaderPreferences,
  DEFAULT_READER_PREFERENCES,
  getLastReadPosition,
  saveLastReadPosition,
  getReaderBookmarks,
  toggleReaderBookmark,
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

describe('Reader persistence (prefs, last read, bookmarks)', () => {
  beforeEach(() => {
    localStorage.clear();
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
});

describe('Navigation integration for /dashboard/read/:surahId', () => {
  it('shows Back arrow returning to Surah Library with localized Read Quran title', () => {
    const meta = resolveRouteHeaderMeta('/dashboard/read/18');
    expect(meta).toEqual({
      titleKey: 'reader',
      isSubPage: true,
      parentPath: '/dashboard/library',
    });
    expect(NAV_TRANSLATIONS.en.items.reader).toBeTruthy();
    expect(NAV_TRANSLATIONS.ar.items.reader).toBeTruthy();
  });
});
