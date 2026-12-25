// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './badge.tsx';

describe('Badge', () => {
  it.each([
    ['balance', 'text-brand-balance'],
    ['expense', 'text-brand-expense'],
    ['transfer', 'text-brand-transfer'],
  ] as const)("uses the %s tone's brand colour", (tone, colour) => {
    render(<Badge tone={tone}>{tone}</Badge>);

    expect(screen.getByText(tone)).toHaveClass(colour);
  });

  it('defaults to the neutral tone', () => {
    render(<Badge>Expired</Badge>);

    expect(screen.getByText('Expired')).toHaveClass('bg-slate-100');
  });
});
