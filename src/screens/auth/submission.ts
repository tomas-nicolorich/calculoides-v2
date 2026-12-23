import { useState } from 'react';
import type { SubmitEvent } from 'react';
import { requestConfirmation } from '../../server/accounts.functions.ts';

/** What was typed into the named field of a submitted form. */
export function typed(event: SubmitEvent<HTMLFormElement>, name: string): string {
  const value = new FormData(event.currentTarget).get(name);
  return typeof value === 'string' ? value : '';
}

/** The "Try again" after a confirmation email that could not be sent. */
export function useResend(): {
  resending: boolean;
  resend: (email: string, onSent: () => void) => Promise<void>;
} {
  const [resending, setResending] = useState(false);

  async function resend(email: string, onSent: () => void): Promise<void> {
    setResending(true);
    try {
      if ((await requestConfirmation({ data: { email } })) === 'check-email') {
        onSent();
      }
    } catch {
      // The message stays, with its "Try again".
    }
    setResending(false);
  }

  return { resending, resend };
}

/** The action of the Alert that reports the failure. */
export function retryAction(
  resending: boolean,
  onClick: () => void,
): { label: string; onClick: () => void; disabled: boolean } {
  return { label: resending ? 'Sending...' : 'Try again', onClick, disabled: resending };
}
