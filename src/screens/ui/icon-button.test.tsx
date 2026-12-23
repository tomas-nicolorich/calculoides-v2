// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IconButton } from './icon-button.tsx';

describe('IconButton', () => {
  it('passes its aria-label to the button', () => {
    render(
      <IconButton aria-label="Reload data">
        <span />
      </IconButton>,
    );

    expect(screen.getByRole('button', { name: 'Reload data' })).toBeInTheDocument();
  });

  it('is medium by default, and can be small or large', () => {
    const { rerender } = render(<IconButton aria-label="Action">icon</IconButton>);
    expect(screen.getByRole('button', { name: 'Action' })).toHaveClass('h-9', 'w-9');

    rerender(
      <IconButton aria-label="Action" size="sm">
        icon
      </IconButton>,
    );
    expect(screen.getByRole('button', { name: 'Action' })).toHaveClass('h-7', 'w-7');

    rerender(
      <IconButton aria-label="Action" size="lg">
        icon
      </IconButton>,
    );
    expect(screen.getByRole('button', { name: 'Action' })).toHaveClass('h-10', 'w-10');
  });

  it('never submits a form by itself', () => {
    render(<IconButton aria-label="Action">icon</IconButton>);

    expect(screen.getByRole('button', { name: 'Action' })).toHaveAttribute('type', 'button');
  });
});
