// The one card that answers an Invitation: an income, "Join" and "Decline".
import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { useHydrated } from '@tanstack/react-router';
import { centsOf, largestAmount } from '../../money/money.ts';
import { AuthCard } from '../auth/auth-card.tsx';
import { unconfirmedSave } from '../members/use-group-save.ts';
import { useLeaveAfterSignOut } from '../shell/signed-out.ts';
import { Button } from '../ui/button.tsx';
import { Field, FormError } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';
import { useAnswer, type Chosen } from './use-answer.ts';

export function JoinCard({
  chosen,
  groupName,
  inviter,
  email,
}: {
  chosen: Chosen;
  groupName: string;
  inviter: string;
  email: string;
}): ReactElement {
  const hydrated = useHydrated();
  const [income, setIncome] = useState('');
  const [invalid, setInvalid] = useState(false);
  const { answer, busy, joining, failed } = useAnswer(chosen);
  // Outside the app's frame, so the card sees to this itself.
  useLeaveAfterSignOut();

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const cents = centsOf(income);
    setInvalid(cents === null);
    if (cents !== null) {
      answer(cents);
    }
  }

  let failure = failed ? unconfirmedSave : null;
  if (invalid) {
    failure = 'Enter an amount in euros, like 1234.56.';
  }

  return (
    <AuthCard title={`Join ${groupName}`} subtitle={`${inviter} invited ${email}`}>
      <form method="post" onSubmit={submit} className="space-y-4">
        <Field id="income" label="Your monthly income">
          <Input
            id="income"
            type="number"
            min="0"
            max={largestAmount}
            step="0.01"
            prefix="€"
            required
            value={income}
            onChange={(event) => {
              setIncome(event.target.value);
            }}
            readOnly={busy}
            aria-describedby="income-note"
          />
          <p id="income-note" className="text-xs text-slate-500 dark:text-slate-400">
            {groupName} splits costs by income, and every Member can see it. Enter 0 if you have
            none.
          </p>
        </Field>

        <FormError message={failure} />

        <Button type="submit" variant="cta" className="h-10 w-full" disabled={!hydrated || busy}>
          {joining ? 'Saving…' : `Join ${groupName}`}
        </Button>
        <Button
          variant="ghost"
          className="w-full"
          disabled={!hydrated || busy}
          onClick={() => {
            answer(null);
          }}
        >
          Decline
        </Button>
      </form>
    </AuthCard>
  );
}
