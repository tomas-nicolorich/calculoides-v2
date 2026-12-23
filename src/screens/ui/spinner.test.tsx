// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageSpinner } from './page-spinner.tsx';
import { Spinner } from './spinner.tsx';

describe('Spinner', () => {
  it('tells assistive technology that something is loading', () => {
    render(<Spinner />);

    expect(screen.getByRole('status')).toHaveAttribute('aria-label', 'Loading');
  });

  it('is medium by default, and can be small or large', () => {
    const { rerender } = render(<Spinner />);
    expect(screen.getByRole('status')).toHaveClass('h-8', 'w-8');

    rerender(<Spinner size="sm" />);
    expect(screen.getByRole('status')).toHaveClass('h-6', 'w-6');

    rerender(<Spinner size="lg" />);
    expect(screen.getByRole('status')).toHaveClass('h-12', 'w-12');
  });

  it("merges the caller's classes with its own", () => {
    render(<Spinner className="mx-auto" />);

    expect(screen.getByRole('status')).toHaveClass('mx-auto', 'h-8', 'w-8');
  });
});

describe('PageSpinner', () => {
  it('centres a large Spinner on the whole page', () => {
    const { container } = render(<PageSpinner />);

    expect(container.firstElementChild).toHaveClass(
      'min-h-screen',
      'flex',
      'items-center',
      'justify-center',
    );
    expect(screen.getByRole('status')).toHaveClass('h-12', 'w-12');
  });
});
