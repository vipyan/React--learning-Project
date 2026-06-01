import enUS from './translations/en-US.json';
import frFR from './translations/fr-FR.json';

export type TranslationDict = Record<string, string>;

export const translations: Record<string, TranslationDict> = {
  'en-US': enUS,
  'fr-FR': frFR,
};
