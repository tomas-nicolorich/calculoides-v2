// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from './button.tsx';

describe('Button', () => {
  it("uses the income variant's brand colour for an income action", () => {
    render(<Button variant="income">Save income</Button>);

    expect(screen.getByRole('button', { name: 'Save income' })).toHaveClass('bg-brand-income');
  });

  it("uses the balance variant's brand colour by default", () => {
    render(<Button>Confirm</Button>);

    expect(screen.getByRole('button', { name: 'Confirm' })).toHaveClass('bg-brand-balance');
  });

  it("uses the expense variant's colour", () => {
    render(<Button variant="expense">Delete expense</Button>);

    expect(screen.getByRole('button', { name: 'Delete expense' })).toHaveClass('bg-[#dc2626]');
  });

  it("uses the transfer variant's brand colour", () => {
    render(<Button variant="transfer">Move funds</Button>);

    expect(screen.getByRole('button', { name: 'Move funds' })).toHaveClass('bg-brand-transfer');
  });

  it('supports the cta, outline and ghost variants', () => {
    const { rerender } = render(<Button variant="cta">Get started</Button>);
    expect(screen.getByRole('button', { name: 'Get started' })).toHaveClass(
      'shadow-[var(--glow-balance)]',
    );

    rerender(<Button variant="outline">Cancel</Button>);
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveClass('border-slate-200');

    rerender(<Button variant="ghost">Dismiss</Button>);
    expect(screen.getByRole('button', { name: 'Dismiss' })).toHaveClass('bg-transparent');
  });

  it('looks disabled when it is disabled', () => {
    render(<Button disabled>Saving</Button>);

    const button = screen.getByRole('button', { name: 'Saving' });
    expect(button).toBeDisabled();
    expect(button).toHaveClass('disabled:opacity-50');
  });

  it('renders leading and trailing icons around the label', () => {
    render(
      <Button
        leadingIcon={<span data-testid="leading" />}
        trailingIcon={<span data-testid="trailing" />}
      >
        Label
      </Button>,
    );

    expect(screen.getByTestId('leading')).toBeInTheDocument();
    expect(screen.getByTestId('trailing')).toBeInTheDocument();
  });
});
