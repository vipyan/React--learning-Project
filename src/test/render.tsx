import { render, type RenderOptions } from '@testing-library/react';
import { MemoryRouter, type MemoryRouterProps } from 'react-router-dom';
import type { ReactElement, ReactNode } from 'react';
import { I18nProvider } from '@/features/i18n/I18nContext';
import {
  NotificationDispatcherBridge,
  NotificationProvider,
} from '@/features/notifications/NotificationContext';

interface RenderWithProvidersOptions extends Omit<RenderOptions, 'wrapper'> {
  router?: MemoryRouterProps;
}

export function renderWithProviders(
  ui: ReactElement,
  { router, ...renderOptions }: RenderWithProvidersOptions = {},
) {
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <MemoryRouter {...router}>
        <I18nProvider>
          <NotificationProvider>
            <NotificationDispatcherBridge />
            {children}
          </NotificationProvider>
        </I18nProvider>
      </MemoryRouter>
    );
  }

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}
