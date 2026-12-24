import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translations } from './translations.js';

const LangContext = createContext(null);
const STORAGE_KEY = 'mab_lang';

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'ar' || saved === 'en' ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* storage unavailable: language just won't persist */
    }
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title = translations[lang]['app.title'];
  }, [lang]);

  const t = useCallback(
    (key, params) => {
      let text = translations[lang][key] ?? translations.en[key] ?? key;
      if (params) {
        for (const [name, value] of Object.entries(params)) {
          text = text.split(`{${name}}`).join(String(value));
        }
      }
      return text;
    },
    [lang]
  );

  /** Translates an ApiError by its code; falls back to the server message, then a generic text. */
  const tErr = useCallback(
    (error) => {
      const key = `err.${error?.code}`;
      if (translations[lang][key]) return translations[lang][key];
      return error?.message || translations[lang]['err.generic'];
    },
    [lang]
  );

  const value = useMemo(() => {
    const locale = lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB';
    const format = (iso, options) => new Date(iso).toLocaleString(locale, options);
    return {
      lang,
      dir: lang === 'ar' ? 'rtl' : 'ltr',
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      setLang,
      toggleLang: () => setLang((current) => (current === 'ar' ? 'en' : 'ar')),
      t,
      tErr,
      // Times are shown in the user's local time zone (the API returns UTC).
      fmtDate: (iso) => format(iso, { dateStyle: 'medium' }),
      fmtTime: (iso) => format(iso, { timeStyle: 'short' }),
      fmtDateTime: (iso) => format(iso, { dateStyle: 'medium', timeStyle: 'short' }),
    };
  }, [lang, t, tErr]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used inside LanguageProvider');
  return ctx;
}
