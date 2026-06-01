import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  getExternalNotifier,
  NotificationDispatcherBridge,
  NotificationProvider,
  useNotifications,
} from './NotificationContext';
import { Toasts } from './Toasts';

function NotificationProbe() {
  const { showError, showSuccess } = useNotifications();
  return (
    <div>
      <button type="button" onClick={() => showError('Something failed')}>
        Show error
      </button>
      <button type="button" onClick={() => showSuccess('Saved')}>
        Show success
      </button>
      <Toasts />
    </div>
  );
}

describe('NotificationProvider', () => {
  it('pushes and dismisses notifications', async () => {
    const user = userEvent.setup();
    render(
      <NotificationProvider>
        <NotificationProbe />
      </NotificationProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Show error' }));

    const toast = await screen.findByRole('status');
    expect(toast).toHaveTextContent('Something failed');

    await user.click(toast);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('publishes and clears the external dispatcher through the bridge', () => {
    const { unmount } = render(
      <NotificationProvider>
        <NotificationDispatcherBridge />
      </NotificationProvider>,
    );

    expect(getExternalNotifier()).toEqual({
      showError: expect.any(Function),
      showSuccess: expect.any(Function),
    });

    unmount();

    expect(getExternalNotifier()).toBeNull();
  });
});
