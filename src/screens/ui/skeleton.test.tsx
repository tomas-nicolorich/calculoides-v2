// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Skeleton } from './skeleton.tsx';

describe('Skeleton', () => {
  it('pulses', () => {
    render(<Skeleton data-testid="skeleton" />);

    expect(screen.getByTestId('skeleton')).toHaveClass('animate-pulse', 'rounded-md');
  });

  it('takes its shape from the classes it is given', () => {
    render(<Skeleton data-testid="skeleton" className="h-4 w-24 rounded-full" />);

    const skeleton = screen.getByTestId('skeleton');
    expect(skeleton).toHaveClass('animate-pulse', 'h-4', 'w-24', 'rounded-full');
    expect(skeleton).not.toHaveClass('rounded-md');
  });
});
