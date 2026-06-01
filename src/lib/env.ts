// Environment config. In dev, serverUrl defaults to "/api" so the Vite proxy
// forwards to the Express backend on localhost:3000. In prod, set VITE_SERVER_URL.
const fallbackServerUrl = import.meta.env.PROD
  ? 'https://api.chucknorris.io'
  : '/api';

export const env = {
  production: import.meta.env.PROD,
  version: '1.0.0',
  serverUrl: (import.meta.env.VITE_SERVER_URL as string | undefined) ?? fallbackServerUrl,
  defaultLanguage: 'en-US',
  supportedLanguages: ['en-US', 'fr-FR'] as const,
};

export type SupportedLanguage = (typeof env.supportedLanguages)[number];
