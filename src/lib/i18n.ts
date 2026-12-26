/**
 * Dynamic Language & RTL Controller (English LTR / Arabic RTL)
 *
 * All navigation labels, group titles, accessibility labels, and status text
 * are resolved from this dictionary so zero UI copy is hardcoded inside layout components.
 */
import { useState, useEffect, useCallback } from 'react';

export type SupportedLocale = 'en' | 'ar';

export const LOCALE_STORAGE_KEY = 'nooraya_locale_v1';

export interface LocaleMeta {
  code: SupportedLocale;
  nativeLabel: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LOCALES: LocaleMeta[] = [
  { code: 'en', nativeLabel: 'English', dir: 'ltr' },
  { code: 'ar', nativeLabel: 'العربية', dir: 'rtl' },
];

export const NAV_TRANSLATIONS = {
  en: {
    brandName: 'Nooraya',
    brandSubtitle: 'Quran Sanctuary',
    openMenu: 'Open navigation menu',
    closeMenu: 'Close navigation menu',
    goBack: 'Go back',
    primaryNavLabel: 'Primary navigation',
    drawerNavLabel: 'App menu',
    sidebarNavLabel: 'Sidebar navigation',
    skipToContent: 'Skip to main content',
    guestListener: 'Guest Listener',
    signInPrompt: 'Sign in to sync across devices',
    signOut: 'Sign out',
    freePlan: 'Free plan',
    premiumPlan: 'Premium',
    premiumActive: 'Active',
    premiumRenews: 'Renews',
    premiumExpires: 'Expires',
    premiumExpiringSoon: 'Expiring soon',
    premiumLifetime: 'Lifetime',
    upgradeCardTitle: 'Unlock Offline & HD Audio',
    upgradeCardBody: 'Download Surahs for offline listening with ambient soundscapes.',
    upgradeCardCta: 'View Premium',
    themeLabel: 'Appearance',
    themeDark: 'Dark',
    themeLight: 'Light',
    languageLabel: 'Language',
    versionLabel: 'Version',
    changeReciter: 'Change reciter',
    premiumRequiredTag: 'Premium',
    groups: {
      listen: 'Listen',
      worship: 'Worship',
      focus: 'Focus',
      library: 'Library',
      community: 'Community',
      admin: 'Admin',
      help: 'Help & About',
    },
    items: {
      explore: 'Explore',
      surah: 'Surah',
      premium: 'Premium',
      settings: 'Settings',
      reciters: 'Reciters',
      ambient: 'Ambient Studio',
      prayerTimes: 'Prayer Times',
      qibla: 'Qibla',
      azkar: 'Daily Azkar',
      focusSpace: 'Focus Space',
      downloads: 'Downloads',
      activity: 'Activity',
      referrals: 'Referral Program',
      adminUsers: 'Users',
      adminBackgrounds: 'Backgrounds',
      adminFeed: 'Recitations Feed',
      adminPayments: 'Payments',
      helpFaq: 'Help & FAQ',
      about: 'About Nooraya',
      privacy: 'Privacy Policy',
      terms: 'Terms of Use',
      diagnostics: 'Diagnostics',
      player: 'Now Playing',
      reader: 'Read Quran',
    },
  },
  ar: {
    brandName: 'نُورَايَا',
    brandSubtitle: 'ملاذ القرآن الكريم',
    openMenu: 'فتح قائمة التنقل',
    closeMenu: 'إغلاق قائمة التنقل',
    goBack: 'رجوع',
    primaryNavLabel: 'التنقل الرئيسي',
    drawerNavLabel: 'قائمة التطبيق',
    sidebarNavLabel: 'الشريط الجانبي',
    skipToContent: 'الانتقال إلى المحتوى الرئيسي',
    guestListener: 'مستمع زائر',
    signInPrompt: 'سجّل الدخول للمزامنة عبر أجهزتك',
    signOut: 'تسجيل الخروج',
    freePlan: 'خطة مجانية',
    premiumPlan: 'بريميوم',
    premiumActive: 'نشط',
    premiumRenews: 'يتجدد',
    premiumExpires: 'ينتهي',
    premiumExpiringSoon: 'ينتهي قريباً',
    premiumLifetime: 'مدى الحياة',
    upgradeCardTitle: 'فعّل الاستماع بدون إنترنت',
    upgradeCardBody: 'حمّل السور للاستماع في أي وقت مع الأصوات الهادئة.',
    upgradeCardCta: 'عرض بريميوم',
    themeLabel: 'المظهر',
    themeDark: 'داكن',
    themeLight: 'فاتح',
    languageLabel: 'اللغة',
    versionLabel: 'الإصدار',
    changeReciter: 'تغيير القارئ',
    premiumRequiredTag: 'بريميوم',
    groups: {
      listen: 'الاستماع',
      worship: 'العبادة',
      focus: 'التركيز',
      library: 'المكتبة',
      community: 'المجتمع',
      admin: 'الإدارة',
      help: 'المساعدة وحول التطبيق',
    },
    items: {
      explore: 'استكشاف',
      surah: 'السور',
      premium: 'بريميوم',
      settings: 'الإعدادات',
      reciters: 'القراء',
      ambient: 'استوديو الأجواء',
      prayerTimes: 'مواقيت الصلاة',
      qibla: 'القبلة',
      azkar: 'الأذكار اليومية',
      focusSpace: 'مساحة التركيز',
      downloads: 'التنزيلات',
      activity: 'النشاط',
      referrals: 'برنامج الإحالة',
      adminUsers: 'المستخدمون',
      adminBackgrounds: 'الخلفيات',
      adminFeed: 'التلاوات والمحتوى',
      adminPayments: 'المدفوعات',
      helpFaq: 'المساعدة والأسئلة',
      about: 'عن نُورَايَا',
      privacy: 'سياسة الخصوصية',
      terms: 'شروط الاستخدام',
      diagnostics: 'التشخيص',
      player: 'قيد التشغيل',
      reader: 'قراءة القرآن',
    },
  },
} as const;

export type NavTranslations = (typeof NAV_TRANSLATIONS)['en'] | (typeof NAV_TRANSLATIONS)['ar'];

export function getSavedLocale(): SupportedLocale {
  if (typeof window === 'undefined') return 'en';
  try {
    const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
    return raw === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

export function getLocaleDir(locale: SupportedLocale): 'ltr' | 'rtl' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function applyLocaleToDocument(locale: SupportedLocale): void {
  if (typeof document === 'undefined') return;
  const dir = getLocaleDir(locale);
  document.documentElement.lang = locale;
  document.documentElement.dir = dir;
  document.documentElement.setAttribute('data-locale', locale);
}

export function setAppLocale(locale: SupportedLocale): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {}
  applyLocaleToDocument(locale);
  window.dispatchEvent(new CustomEvent('nooraya-locale-changed', { detail: locale }));
}

export function getTranslations(locale: SupportedLocale) {
  return NAV_TRANSLATIONS[locale] || NAV_TRANSLATIONS.en;
}

export function useAppLocale() {
  const [locale, setLocaleState] = useState<SupportedLocale>(() => getSavedLocale());

  useEffect(() => {
    applyLocaleToDocument(locale);
  }, [locale]);

  useEffect(() => {
    const onChange = (e: Event) => {
      const next = (e as CustomEvent).detail;
      if (next === 'en' || next === 'ar') {
        setLocaleState(next);
      }
    };
    window.addEventListener('nooraya-locale-changed', onChange);
    return () => window.removeEventListener('nooraya-locale-changed', onChange);
  }, []);

  const setLocale = useCallback((next: SupportedLocale) => {
    setLocaleState(next);
    setAppLocale(next);
  }, []);

  return {
    locale,
    dir: getLocaleDir(locale),
    isRtl: locale === 'ar',
    t: getTranslations(locale),
    setLocale,
  };
}
