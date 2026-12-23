// @vitest-environment jsdom
// Whether it is a sheet or a centred dialog is CSS, so the browser tests cover that.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ResponsiveDialog } from './responsive-dialog.tsx';

describe('ResponsiveDialog', () => {
  it('is named by its title and shows its description', () => {
    render(
      <ResponsiveDialog
        open
        onOpenChange={vi.fn()}
        title="Delete expense"
        description="This cannot be undone."
      >
        <p>Body</p>
      </ResponsiveDialog>,
    );

    expect(screen.getByRole('dialog', { name: 'Delete expense' })).toBeInTheDocument();
    expect(screen.getByText('This cannot be undone.')).toBeInTheDocument();
  });

  it('renders nothing while closed', () => {
    render(
      <ResponsiveDialog open={false} onOpenChange={vi.fn()} title="Hidden">
        <p>Body</p>
      </ResponsiveDialog>,
    );

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks to close on Escape and from its close button', () => {
    const onOpenChange = vi.fn<(open: boolean) => void>();
    render(
      <ResponsiveDialog open onOpenChange={onOpenChange} title="More">
        <p>Body</p>
      </ResponsiveDialog>,
    );

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onOpenChange.mock.calls.map(([open]) => open)).toStrictEqual([false, false]);
  });

  it('can leave the close button out', () => {
    render(
      <ResponsiveDialog open onOpenChange={vi.fn()} title="Form" hideCloseButton>
        <p>Body</p>
      </ResponsiveDialog>,
    );

    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
  });
});
