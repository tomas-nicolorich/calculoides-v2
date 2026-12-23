import { useState } from 'react';
import { requestConfirmation } from '../../server/accounts.functions.ts';

/** For a failure the screen has nothing more exact to say about. */
export const generalError = 'Something went wrong. Please try again.';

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

/** The "Try again" after a confirmation email that could not be sent. */
export function useResend(): {
  resending: boolean;
  /** Set when trying again failed for another reason than the email. */
  error: string | null;
  forgetError: () => void;
  resend: (email: string, onSent: () => void, onRefused?: () => void) => Promise<void>;
} {
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function forgetError(): void {
    setError(null);
  }

  async function resend(email: string, onSent: () => void, onRefused?: () => void): Promise<void> {
    setResending(true);
    forgetError();
    try {
      // While the email still can't be sent, the message and its "Try again" stay.
      const outcome = await requestConfirmation({ data: { email } });
      if (outcome === 'check-email') {
        onSent();
      } else if (outcome !== 'email-not-sent') {
        setError(tooMany[outcome]);
        onRefused?.();
      }
    } catch {
      setError(generalError);
    }
    setResending(false);
  }

  return { resending, error, forgetError, resend };
}

/** The action of the Alert that reports the failure. */
export function retryAction(
  resending: boolean,
  onClick: () => void,
): { label: string; onClick: () => void; disabled: boolean } {
  return { label: resending ? 'Sending…' : 'Try again', onClick, disabled: resending };
}
