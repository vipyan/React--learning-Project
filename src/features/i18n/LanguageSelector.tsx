import { useEffect, useRef, useState } from 'react';
import type { SupportedLanguage } from '@/lib/env';
import { useI18n } from './I18nContext';

// Small dropdown of supported languages with outside-click handling.
export function LanguageSelector() {
  const { language, supportedLanguages, setLanguage, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const choose = (lang: SupportedLanguage) => {
    setLanguage(lang);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="rounded-md px-3 py-1.5 text-sm text-slate-100 hover:bg-slate-700"
      >
        {t(language)}
      </button>
      {open && (
        <div className="absolute right-0 mt-1 min-w-[8rem] overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
          {supportedLanguages.map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => choose(lang)}
              className={`block w-full px-3 py-2 text-left text-sm hover:bg-slate-100 ${
                lang === language ? 'font-semibold text-primary' : 'text-slate-700'
              }`}
            >
              {t(lang)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
