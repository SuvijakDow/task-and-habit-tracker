import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppLanguage,
  DICTIONARIES,
  LANGUAGE_CHANGE_EVENT,
  Translations,
  applyAppLanguage,
  getStoredLanguage,
  isValidLanguage,
} from '@/i18n';

interface LanguageContextValue {
  lang: AppLanguage;
  isThai: boolean;
  t: Translations;
  setLanguage: (lang: AppLanguage, persist?: boolean) => void;
  pick: <T = string>(enValue: T, thValue: T) => T;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(() => {
    const initial = getStoredLanguage();
    if (typeof document !== 'undefined') {
      document.documentElement.lang = initial;
    }
    return initial;
  });

  useEffect(() => {
    const handleLanguageChange = (e: Event) => {
      const detail = (e as CustomEvent<AppLanguage>).detail;
      if (isValidLanguage(detail)) {
        setLangState(detail);
      }
    };
    window.addEventListener(LANGUAGE_CHANGE_EVENT, handleLanguageChange);
    return () => window.removeEventListener(LANGUAGE_CHANGE_EVENT, handleLanguageChange);
  }, []);

  const setLanguage = useCallback((nextLang: AppLanguage, persist = true) => {
    setLangState(nextLang);
    applyAppLanguage(nextLang, persist);
  }, []);

  const pick = useCallback(
    <T = string,>(enValue: T, thValue: T): T => (lang === 'th' ? thValue : enValue),
    [lang]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      isThai: lang === 'th',
      t: DICTIONARIES[lang],
      setLanguage,
      pick,
    }),
    [lang, setLanguage, pick]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextValue => {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
};
