import { useState } from 'react';

/**
 * Whether a dialog is open, and how many times it has been. Its `key` is the
 * count, so that each opening starts afresh while a closing one keeps what it
 * shows.
 */
export function useOpening(): {
  open: boolean;
  opening: number;
  show: () => void;
  close: () => void;
} {
  const [state, setState] = useState({ open: false, opening: 0 });
  return {
    ...state,
    show: () => {
      setState(({ opening }) => ({ open: true, opening: opening + 1 }));
    },
    close: () => {
      setState((current) => ({ ...current, open: false }));
    },
  };
}
