// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Logo } from './logo.tsx';

describe('Logo', () => {
  it('renders the brand mark, hidden from assistive technology', () => {
    render(<Logo />);

    expect(screen.getByTestId('brand-mark')).toHaveAttribute('aria-hidden', 'true');
  });

  it('passes className to the svg', () => {
    render(<Logo className="h-8 w-8" />);

    expect(screen.getByTestId('brand-mark')).toHaveClass('h-8', 'w-8');
  });
});
