// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReloadButton } from './reload-button.tsx';

function renderWith(client: QueryClient): HTMLElement {
  render(
    <QueryClientProvider client={client}>
      <ReloadButton queryKey={['summary']} />
    </QueryClientProvider>,
  );
  return screen.getByRole('button', { name: 'Reload data' });
}

describe('ReloadButton', () => {
  it('reloads what is under its key', async () => {
    const client = new QueryClient();
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    fireEvent.click(renderWith(client));

    await waitFor(() => {
      expect(invalidate).toHaveBeenCalledWith({ queryKey: ['summary'] });
    });
  });

  it('spins, and takes no second press, until the data is back', async () => {
    const client = new QueryClient();
    const reload = Promise.withResolvers<void>();
    vi.spyOn(client, 'invalidateQueries').mockReturnValue(reload.promise);
    const button = renderWith(client);
    expect(button.querySelector('svg')).not.toHaveClass('animate-spin');

    fireEvent.click(button);
    await waitFor(() => {
      expect(button).toBeDisabled();
    });
    expect(button.querySelector('svg')).toHaveClass('animate-spin');

    reload.resolve();
    await waitFor(() => {
      expect(button).toBeEnabled();
    });
  });
});
