// What the screens' forms share: reading what was typed, and what to say when
// something didn't work.
import { useState } from 'react';

/** For a failure the screen has nothing more exact to say about. */
export const generalError = 'Something went wrong. Please try again.';

/** For a save whose answer never came. */
export const unconfirmedSave = "We couldn't confirm that this was saved. Try again.";

/** What to say when an attempt is above a limit, by how long the limit lasts. */
export const tooMany = {
  'too-many-for-minutes': 'Too many attempts. Try again in a few minutes.',
  'too-many-for-an-hour': 'Too many attempts. Try again in an hour.',
};

/**
 * To empty the password fields and leave the rest as typed: they take
 * `clearings` in their key, and a field with a new key starts empty.
 */
export function useClearPasswords(): { clearings: number; clearPasswords: () => void } {
  const [clearings, setClearings] = useState(0);
  function clearPasswords(): void {
    setClearings((before) => before + 1);
  }
  return { clearings, clearPasswords };
}

/** What was typed into the named field of the form that an event reports on. */
export function typed(event: { currentTarget: HTMLFormElement }, name: string): string {
  const value = new FormData(event.currentTarget).get(name);
  return typeof value === 'string' ? value : '';
}

/**
 * For a form that asks for a new password twice. `compare` shows or clears the
 * message, and says whether the two match. An empty second one is not a mistake
 * yet. Forms compare again when submitted, because the fields may have been
 * filled before the page was interactive.
 */
export function useRepeatedPassword(): {
  mismatch: string | null;
  compare: (event: { currentTarget: HTMLFormElement }) => boolean;
} {
  const [mismatch, setMismatch] = useState<string | null>(null);
  function compare(event: { currentTarget: HTMLFormElement }): boolean {
    const repeated = typed(event, 'confirmPassword');
    const differ = repeated !== '' && repeated !== typed(event, 'password');
    setMismatch(differ ? 'Passwords do not match' : null);
    return !differ;
  }
  return { mismatch, compare };
}
