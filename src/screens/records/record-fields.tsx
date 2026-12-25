// The fields that the forms and the filters of both records are made of, and what
// stands in for those that are still loading.
import type { ReactElement } from 'react';
import { centsOf, largestAmount } from '../../money/money.ts';
import { Field } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';
import { Select } from '../ui/select.tsx';
import { Skeleton } from '../ui/skeleton.tsx';

export function ChoiceFilter({
  id,
  label,
  all,
  value,
  choices,
  onChange,
}: {
  id: string;
  label: string;
  /** What choosing none of them is called. */
  all: string;
  value: string | null;
  choices: { id: string; name: string }[];
  onChange: (id: string | null) => void;
}): ReactElement {
  return (
    <Field id={id} label={label}>
      <Select
        id={id}
        value={value ?? ''}
        placeholder={all}
        options={[
          { value: '', label: all },
          ...choices.map((choice) => ({ value: choice.id, label: choice.name })),
        ]}
        onChange={(chosen) => {
          onChange(chosen === '' ? null : chosen);
        }}
      />
    </Field>
  );
}

/** In place of the two fields that only the loaded month of the date can fill. */
export function MonthFieldsSkeleton(): ReactElement {
  return (
    <div aria-hidden="true" data-testid="month-fields-skeleton" className="space-y-4">
      <Skeleton className="h-16" />
      <Skeleton className="h-16" />
    </div>
  );
}

/** In place of the Member and category filters while what they offer is on its way. */
export function FiltersSkeleton(): ReactElement {
  return (
    <div
      aria-hidden="true"
      data-testid="filters-skeleton"
      className="col-span-2 grid grid-cols-2 gap-3"
    >
      <Skeleton className="h-16" />
      <Skeleton className="h-16" />
    </div>
  );
}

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
