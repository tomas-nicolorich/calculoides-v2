import { describe, expect, it } from 'vitest';
import { cn } from './cn.ts';

describe('cn', () => {
  it('keeps truthy classes and drops falsy ones', () => {
    expect(cn('a', false, null, undefined, { b: false }, 'c')).toBe('a c');
  });

  it('lets the last of two conflicting Tailwind classes win', () => {
    expect(cn('p-2', 'p-4')).toBe('p-4');
  });
});
