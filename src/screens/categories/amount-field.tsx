// The field for a category's amount, in its form and in the Owner's correction.
import type { ReactElement } from 'react';
import { centsOf, largestAmount } from '../../money/money.ts';
import { Field } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';

export function AmountField({
  typed,
  readOnly,
  onType,
}: {
  /** As typed. */
  typed: string;
  readOnly: boolean;
  onType: (text: string) => void;
}): ReactElement {
  const wrong = typed !== '' && centsOf(typed.trim()) === null;
  return (
    <Field id="category-amount" label="Monthly Budget (€)">
      <Input
        id="category-amount"
        type="number"
        inputMode="decimal"
        min="0"
        max={largestAmount}
        step="0.01"
        placeholder="0.00"
        required
        aria-invalid={wrong}
        value={typed}
        onChange={(event) => {
          onType(event.target.value);
        }}
        readOnly={readOnly}
      />
      {wrong && (
        <p className="text-sm text-brand-expense">Enter an amount of 0 or more, like 250.00.</p>
      )}
    </Field>
  );
}
