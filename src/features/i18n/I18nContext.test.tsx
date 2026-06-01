import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider, useI18n } from './I18nContext';

function Probe() {
  const { language, setLanguage, t } = useI18n();
  return (
    <div>
      <p data-testid="language">{language}</p>
      <p data-testid="hello">{t('HelloWorld')}</p>
      <p data-testid="missing">{t('MissingKey')}</p>
      <button type="button" onClick={() => setLanguage('fr-FR')}>
        French
      </button>
    </div>
  );
}

function renderProbe() {
  return render(
    <I18nProvider>
      <Probe />
    </I18nProvider>,
  );
}

describe('I18nProvider', () => {
  it('uses a stored language before the browser language', () => {
    localStorage.setItem('language', 'fr-FR');
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-US');

    renderProbe();

    expect(screen.getByTestId('language')).toHaveTextContent('fr-FR');
    expect(screen.getByTestId('hello')).toHaveTextContent('Bonjour le monde !');
  });

  it('matches browser languages by region when needed', () => {
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('fr-CA');

    renderProbe();

    expect(screen.getByTestId('language')).toHaveTextContent('fr-FR');
  });

  it('falls back to English and then the key for missing translations', () => {
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('es-MX');

    renderProbe();

    expect(screen.getByTestId('language')).toHaveTextContent('en-US');
    expect(screen.getByTestId('hello')).toHaveTextContent('Hello world!');
    expect(screen.getByTestId('missing')).toHaveTextContent('MissingKey');
  });

  it('persists language changes', async () => {
    const user = userEvent.setup();
    vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-US');
    renderProbe();

    await user.click(screen.getByRole('button', { name: 'French' }));

    expect(screen.getByTestId('language')).toHaveTextContent('fr-FR');
    expect(localStorage.getItem('language')).toBe('fr-FR');
  });

  it('throws when useI18n is used outside its provider', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() => render(<Probe />)).toThrow('useI18n must be used within an I18nProvider');
    consoleError.mockRestore();
  });
});
