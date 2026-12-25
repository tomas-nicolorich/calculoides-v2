// The fields of an Expense's form.
import type { ReactElement } from 'react';
import { choiceName } from '../member-names.ts';
import { MonthFieldsSkeleton, Problem } from '../records/record-fields.tsx';
import { AmountField } from '../ui/amount-field.tsx';
import { DateField } from '../ui/date-field.tsx';
import { Field } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';
import { Select } from '../ui/select.tsx';
import type { Choices, ExpenseDraft } from './expense-draft.ts';

/** A select for the Owner. Everyone else sees their own name. */
function PaidBy({
  choices,
  onChange,
}: {
  choices: Choices;
  onChange: (changed: Partial<ExpenseDraft>) => void;
}): ReactElement {
  if (!choices.choosesPayer) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">Paid By</p>
        <p className="text-sm text-slate-900 dark:text-slate-100">{choices.payer?.name ?? 'You'}</p>
        <Problem message={choices.payerProblem} />
      </div>
    );
  }
  return (
    <Field id="expense-payer" label="Paid By">
      <Select
        id="expense-payer"
        value={choices.payer?.id ?? ''}
        placeholder="Select member"
        options={choices.members.map((member) => ({
          value: member.id,
          label: choiceName(member),
        }))}
        onChange={(payerId) => {
          const name = choices.members.find((member) => member.id === payerId)?.name ?? '';
          onChange({ payerId, payerName: name });
        }}
      />
      <Problem message={choices.payerProblem} />
    </Field>
  );
}

/** The two fields that offer what the month of the date has. */
function MonthFields({
  choices,
  onChange,
}: {
  choices: Choices;
  onChange: (changed: Partial<ExpenseDraft>) => void;
}): ReactElement {
  return (
    <>
      <Field id="expense-category" label="Category">
        <Select
          id="expense-category"
          value={choices.category?.id ?? ''}
          placeholder="Select category..."
          options={choices.categories.map(({ id, name }) => ({ value: id, label: name }))}
          onChange={(categoryId) => {
            const name = choices.categories.find(({ id }) => id === categoryId)?.name ?? '';
            onChange({ categoryId, categoryName: name });
          }}
        />
        <Problem message={choices.categoryProblem} />
      </Field>
      <PaidBy choices={choices} onChange={onChange} />
    </>
  );
}

export function ExpenseFields({
  draft,
  choices,
  isLoading,
  dates,
  dateProblem,
  pending,
  onChange,
}: {
  draft: ExpenseDraft;
  /** `null` until the month of the date is loaded. */
  choices: Choices | null;
  /** That month is on its way. */
  isLoading: boolean;
  /** The first and the last day an Expense can have. */
  dates: { min: string | undefined; max: string };
  /** Why nothing can be saved on the chosen date. */
  dateProblem: string | null;
  pending: boolean;
  onChange: (changed: Partial<ExpenseDraft>) => void;
}): ReactElement {
  return (
    <>
      <Field id="expense-description" label="Description">
        <Input
          id="expense-description"
          value={draft.description}
          onChange={(event) => {
            onChange({ description: event.target.value });
          }}
          placeholder="e.g. Groceries, Electricity bill"
          required
          autoFocus
          autoComplete="off"
          readOnly={pending}
        />
      </Field>
      <div className="grid grid-cols-2 items-start gap-4">
        <AmountField
          id="expense-amount"
          label="Amount (€)"
          isAboveZero
          value={draft.amount}
          pending={pending}
          onChange={(amount) => {
            onChange({ amount });
          }}
        />
        <DateField
          id="expense-date"
          label="Date"
          value={draft.date}
          {...dates}
          disabled={pending}
          onChange={(date) => {
            onChange({ date });
          }}
        >
          <Problem message={dateProblem} />
        </DateField>
      </div>
      {choices === null ? (
        isLoading && <MonthFieldsSkeleton />
      ) : (
        <MonthFields choices={choices} onChange={onChange} />
      )}
    </>
  );
}
