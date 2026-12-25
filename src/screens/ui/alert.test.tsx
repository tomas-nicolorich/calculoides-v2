// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Alert } from './alert.tsx';

describe('Alert', () => {
  it('is an assertive error by default', () => {
    render(<Alert>Something went wrong</Alert>);

    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');
    expect(screen.getByText('Something went wrong')).toHaveClass('text-red-600');
  });

  it('is polite and green for a success', () => {
    render(<Alert tone="success">Saved</Alert>);

    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByText('Saved')).toHaveClass('text-emerald-600');
  });

  it('offers an action', () => {
    const onClick = vi.fn();
    render(<Alert action={{ label: 'Try again', onClick }}>Failed to load</Alert>);

    screen.getByRole('button', { name: 'Try again' }).click();

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('can be dismissed, beside its action', () => {
    const onDismiss = vi.fn();
    const onClick = vi.fn();
    render(
      <Alert action={{ label: 'Undo', onClick }} onDismiss={onDismiss}>
        Done
      </Alert>,
    );

    screen.getByRole('button', { name: 'Dismiss' }).click();

    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
  });

  it("can't run its action while the action is disabled", () => {
    const onClick = vi.fn();
    render(<Alert action={{ label: 'Sending...', onClick, disabled: true }}>Failed to load</Alert>);

    screen.getByRole('button', { name: 'Sending...' }).click();

    expect(onClick).not.toHaveBeenCalled();
  });
});
