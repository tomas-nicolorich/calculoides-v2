// What the forms of both records have in common.
import type { ReactElement } from 'react';
import { centsOf, largestAmount } from '../../money/money.ts';
import { Field } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';

/** Why the choice under it can't be saved. */
export function Problem({ message }: { message: string | null }): ReactElement | null {
  return message === null ? null : (
    <p role="alert" className="text-sm text-brand-expense">
      {message}
    </p>
  );
}

/** The amount of a record, which is above 0. */
export function RecordAmountField({
  id,
  value,
  pending,
  onChange,
}: {
  id: string;
  /** As typed. */
  value: string;
  pending: boolean;
  onChange: (typed: string) => void;
}): ReactElement {
  const amount = value.trim();
  const wrong = amount !== '' && (centsOf(amount) ?? 0) === 0;
  return (
    <Field id={id} label="Amount (€)">
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min="0.01"
        max={largestAmount}
        step="0.01"
        placeholder="0.00"
        required
        aria-invalid={wrong}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        readOnly={pending}
      />
      {wrong && <p className="text-sm text-brand-expense">Enter an amount above 0, like 25.50.</p>}
    </Field>
  );
}
