import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { useHydrated } from '@tanstack/react-router';
import { Button } from '../ui/button.tsx';
import { FormError } from '../ui/form.tsx';
import { FormField } from './auth-card.tsx';
import { generalError, tooMany, typed } from '../submission.ts';

/**
 * Asks for an emailed link. The answer is the same whether or not the email has
 * an account, so the screen after it can't say that one was sent.
 */
export function EmailRequestForm({
  label,
  send,
  onSent,
}: {
  /** The button's text. */
  label: string;
  send: (email: string) => Promise<'check-email' | keyof typeof tooMany>;
  onSent: (email: string) => void;
}): ReactElement {
  const hydrated = useHydrated();
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  async function request(email: string): Promise<void> {
    setPending(true);
    setFailure(null);
    try {
      const outcome = await send(email);
      if (outcome === 'check-email') {
        onSent(email);
        return;
      }
      setFailure(tooMany[outcome]);
    } catch {
      setFailure(generalError);
    }
    setPending(false);
  }

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    void request(typed(event, 'email'));
  }

  return (
    <form method="post" onSubmit={submit} className="space-y-4">
      <FormField
        id="email"
        label="Email"
        type="email"
        placeholder="name@example.com"
        autoComplete="email"
      />
      <FormError message={failure} />
      <Button type="submit" className="w-full h-10 mt-2" disabled={!hydrated || pending}>
        {pending ? 'Sending…' : label}
      </Button>
    </form>
  );
}
