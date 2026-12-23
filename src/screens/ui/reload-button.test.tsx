// @vitest-environment jsdom
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReloadButton } from './reload-button.tsx';

/** A screen with the button, showing what it loads. */
function Summary({ load }: { load: () => Promise<string> }) {
  const { data } = useQuery({ queryKey: ['summary'], queryFn: load, staleTime: Infinity });
  return (
    <>
      <p>{data}</p>
      <ReloadButton queryKey={['summary']} />
    </>
  );
}

async function renderWith(load: () => Promise<string>): Promise<HTMLElement> {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Summary load={load} />
    </QueryClientProvider>,
  );
  await screen.findByText('Rent €900');
  return screen.getByRole('button', { name: 'Reload data' });
}

describe('ReloadButton', () => {
  it('shows the data as it is now, however fresh the copy on screen', async () => {
    let saved = 'Rent €900';
    const button = await renderWith(() => Promise.resolve(saved));
    saved = 'Rent €950';

    fireEvent.click(button);

    await expect(screen.findByText('Rent €950')).resolves.toBeInTheDocument();
  });

  it('spins, and takes no second press, until the data is back', async () => {
    const reload = Promise.withResolvers<string>();
    // The first load answers at once, and the reload only when told to.
    const load = vi.fn(() => reload.promise).mockResolvedValueOnce('Rent €900');
    const button = await renderWith(load);
    expect(button.querySelector('svg')).not.toHaveClass('animate-spin');

    fireEvent.click(button);
    await waitFor(() => {
      expect(button).toBeDisabled();
    });
    expect(button.querySelector('svg')).toHaveClass('animate-spin');

    reload.resolve('Rent €950');
    await waitFor(() => {
      expect(button).toBeEnabled();
    });
    expect(screen.getByText('Rent €950')).toBeInTheDocument();
  });
});
