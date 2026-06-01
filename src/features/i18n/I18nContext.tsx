import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { env, type SupportedLanguage } from '@/lib/env';
import { translations } from './translations';

// i18n provider. Loads language from localStorage if present, else browser
// language (region-tolerant), else defaultLanguage. Persists on change.

const languageKey = 'language';

function pickInitialLanguage(): SupportedLanguage {
  const stored = (() => {
    try { return localStorage.getItem(languageKey); } catch { return null; }
  })();
  const browser = typeof navigator !== 'undefined' ? navigator.language : '';
  const candidates = [stored, browser, env.defaultLanguage].filter(Boolean) as string[];

  for (const candidate of candidates) {
    if (env.supportedLanguages.includes(candidate as SupportedLanguage)) {
      return candidate as SupportedLanguage;
    }
    // Region-tolerant match (e.g. "fr" -> "fr-FR")
    const base = candidate.split('-')[0];
    const match = env.supportedLanguages.find((l) => l.startsWith(base));
    if (match) return match;
  }
  return env.defaultLanguage as SupportedLanguage;
}

interface I18nContextValue {
  language: SupportedLanguage;
  supportedLanguages: readonly SupportedLanguage[];
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<SupportedLanguage>(pickInitialLanguage);

  const setLanguage = useCallback((lang: SupportedLanguage) => {
    setLanguageState(lang);
    try { localStorage.setItem(languageKey, lang); } catch { /* ignore */ }
  }, []);

  const t = useCallback(
    (key: string) => {
      const dict = translations[language] ?? {};
      // Fall back to English, then to the key itself, so missing translations
      // show something readable instead of "undefined".
      return dict[key] ?? translations[env.defaultLanguage]?.[key] ?? key;
    },
    [language],
  );

  const value = useMemo(
    () => ({ language, supportedLanguages: env.supportedLanguages, setLanguage, t }),
    [language, setLanguage, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within an I18nProvider');
  return ctx;
}
