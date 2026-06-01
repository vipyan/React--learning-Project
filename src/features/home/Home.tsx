import { useI18n } from '@/features/i18n/I18nContext';

// Public home page. Renders the localised greeting.
export function Home() {
  const { t } = useI18n();
  return (
    <div className="mx-auto mt-12 max-w-3xl px-4 text-center">
      <h1 className="text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
        {t('HelloWorld')}
      </h1>
    </div>
  );
}
