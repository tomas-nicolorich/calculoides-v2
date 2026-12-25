// A field for an amount of money, with what to say when what was typed isn't one.
import type { ReactElement } from 'react';
import { centsOf, largestAmount } from '../../money/money.ts';
import { Field } from './form.tsx';
import { Input } from './input.tsx';

export function AmountField({
  id,
  label,
  value,
  pending,
  onChange,
  isAboveZero = false,
  isOptional = false,
}: {
  id: string;
  label: string;
  /** As typed. */
  value: string;
  /** A save is on its way. */
  pending: boolean;
  onChange: (typed: string) => void;
  /** An amount of 0 won't do. */
  isAboveZero?: boolean;
  /** It can be left empty. */
  isOptional?: boolean;
}): ReactElement {
  const amount = value.trim();
  const cents = centsOf(amount);
  const wrong = amount !== '' && (cents === null || (isAboveZero && cents === 0));
  return (
    <Field id={id} label={label}>
      <Input
        id={id}
        type="number"
        inputMode="decimal"
        min={isAboveZero ? '0.01' : '0'}
        max={largestAmount}
        step="0.01"
        placeholder="0.00"
        required={!isOptional}
        aria-invalid={wrong}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        readOnly={pending}
      />
      {wrong && (
        <p className="text-sm text-brand-expense">
          {isAboveZero
            ? 'Enter an amount above 0, like 25.50.'
            : 'Enter an amount of 0 or more, like 250.00.'}
        </p>
      )}
    </Field>
  );
}
