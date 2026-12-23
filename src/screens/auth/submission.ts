import { useState } from 'react';
import { requestConfirmation } from '../../server/accounts.functions.ts';

/** For a failure the screen has nothing more exact to say about. */
export const generalError = 'Something went wrong. Please try again.';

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
  resend: (email: string, onSent: () => void) => Promise<void>;
} {
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function forgetError(): void {
    setError(null);
  }

  async function resend(email: string, onSent: () => void): Promise<void> {
    setResending(true);
    forgetError();
    try {
      // While the email still can't be sent, the message and its "Try again" stay.
      if ((await requestConfirmation({ data: { email } })) === 'check-email') {
        onSent();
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
