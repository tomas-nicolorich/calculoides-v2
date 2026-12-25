import { useState } from 'react';

interface Opening<Shown> {
  open: boolean;
  /** Counts the openings. */
  opening: number;
  /** What the last opening was for, or `null` before the first one. */
  shown: Shown | null;
}

/**
 * The state of a dialog. Its `key` is `opening`, so that each opening starts
 * afresh while a closing one keeps what it shows.
 */
export function useOpening<Shown = void>(): Opening<Shown> & {
  show: (shown: Shown) => void;
  close: () => void;
} {
  const [state, setState] = useState<Opening<Shown>>({ open: false, opening: 0, shown: null });
  return {
    ...state,
    show: (shown) => {
      setState(({ opening }) => ({ open: true, opening: opening + 1, shown }));
    },
    close: () => {
      setState((current) => ({ ...current, open: false }));
    },
  };
}
