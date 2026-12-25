// The fields for an amount of money: one with its label and what to say when what
// was typed isn't an amount, and one that sits in a Member's line.
import type { ReactElement } from 'react';
import { centsOf, largestAmount } from '../../money/money.ts';
import { cn } from './cn.ts';
import { Field } from './form.tsx';
import { Input } from './input.tsx';

/** The field of one Member's line, without the arrows of a number field. */
export function RowAmountInput({
  label,
  value,
  isWrong,
  pending,
  onChange,
  prefix,
  className,
}: {
  /** For a screen reader: the line says whose it is. */
  label: string;
  /** As typed. */
  value: string;
  isWrong: boolean;
  /** A save is on its way. */
  pending: boolean;
  onChange: (typed: string) => void;
  prefix?: string;
  className?: string;
}): ReactElement {
  return (
    <Input
      type="number"
      inputMode="decimal"
      min="0"
      max={largestAmount}
      step="0.01"
      {...(prefix !== undefined && { prefix })}
      aria-label={label}
      aria-invalid={isWrong}
      value={value}
      readOnly={pending}
      onChange={(event) => {
        onChange(event.target.value);
      }}
      className={cn(
        'h-8 font-mono text-xs tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        className,
      )}
    />
  );
}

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
