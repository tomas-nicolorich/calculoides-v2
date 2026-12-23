// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Card } from './card.tsx';

describe('Card', () => {
  it('renders its children inside the card surface', () => {
    render(<Card>Body content</Card>);

    expect(screen.getByText('Body content')).toHaveClass('rounded-2xl', 'bg-card', 'shadow-sm');
  });

  it('renders an optional title above the body', () => {
    render(<Card title="Groceries">Body content</Card>);

    expect(screen.getByRole('heading', { name: 'Groceries' })).toBeInTheDocument();
  });

  it('applies a left accent edge by default when an accent is set', () => {
    render(<Card accent="income">Body</Card>);

    expect(screen.getByText('Body').style.borderLeftColor).toBe('var(--color-brand-income)');
  });

  it('applies a top accent edge when accentSide is top', () => {
    render(
      <Card accent="transfer" accentSide="top">
        Body
      </Card>,
    );

    expect(screen.getByText('Body').style.borderTopColor).toBe('var(--color-brand-transfer)');
  });

  it('lifts on hover only when hover is true', () => {
    const { rerender } = render(<Card>Body</Card>);
    expect(screen.getByText('Body')).not.toHaveClass('hover:shadow-md');

    rerender(<Card hover>Body</Card>);
    expect(screen.getByText('Body')).toHaveClass('hover:shadow-md');
  });
});
