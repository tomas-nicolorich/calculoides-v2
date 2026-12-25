// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Select } from './select.tsx';

const options = [
  { value: 'mel', label: 'Mel' },
  { value: 'sam', label: 'Sam' },
];

/**
 * Base UI commits a choice only after the option was pointed at, so this mirrors
 * what a mouse does.
 */
function choose(name: string): void {
  const option = screen.getByRole('option', { name });
  fireEvent.pointerMove(option);
  fireEvent.pointerDown(option);
  fireEvent.pointerUp(option);
  fireEvent.click(option);
}

describe('Select', () => {
  it("shows the chosen option's label", () => {
    render(<Select value="sam" options={options} onChange={vi.fn()} />);

    expect(screen.getByRole('combobox')).toHaveTextContent('Sam');
  });

  it('shows the placeholder when the value is none of the options', () => {
    render(<Select value="gone" options={options} onChange={vi.fn()} />);

    expect(screen.getByRole('combobox')).toHaveTextContent('Select...');
  });

  it('gives the chosen value to onChange', () => {
    const onChange = vi.fn();
    render(<Select value="mel" options={options} onChange={onChange} />);

    fireEvent.click(screen.getByRole('combobox'));
    choose('Sam');

    expect(onChange).toHaveBeenCalledWith('sam');
  });

  it('cannot be opened while disabled', () => {
    render(<Select value="mel" options={options} onChange={vi.fn()} disabled />);

    fireEvent.click(screen.getByRole('combobox'));

    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });
});
