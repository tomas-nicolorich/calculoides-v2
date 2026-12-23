// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Input } from './input.tsx';

describe('Input', () => {
  it('passes changes to onChange', () => {
    const onChange = vi.fn();
    render(<Input value="" onChange={onChange} placeholder="Amount" />);

    fireEvent.change(screen.getByPlaceholderText('Amount'), { target: { value: '5' } });

    expect(onChange).toHaveBeenCalledWith(expect.anything());
  });

  it('shows a prefix and makes room for it', () => {
    render(<Input prefix="€" placeholder="Amount" />);

    expect(screen.getByText('€')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Amount')).toHaveClass('pl-6');
  });

  it("merges the caller's classes with its own", () => {
    render(<Input placeholder="Amount" className="border-red-500" />);

    expect(screen.getByPlaceholderText('Amount')).toHaveClass('border-red-500', 'rounded-xl');
  });
});
