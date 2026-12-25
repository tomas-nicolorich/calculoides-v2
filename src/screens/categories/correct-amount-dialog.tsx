// The Owner's correction of a category's amount in a past Open Period, for that
// month alone.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { monthAndYear } from '../../calendar/months.ts';
import { amountText, centsOf } from '../../money/money.ts';
import { AmountField } from '../ui/amount-field.tsx';
import { FormDialog } from '../ui/form-dialog.tsx';
import type { Category } from '../month/queries.ts';
import { useAmountCorrection } from './use-category-save.ts';

/** Give it a new `key` for each opening, so that it starts afresh. */
export function CorrectAmountDialog({
  open,
  groupId,
  month,
  category,
  onClose,
}: {
  open: boolean;
  groupId: string;
  /** The past month, which alone changes. */
  month: string;
  /** As the month has it. */
  category: Category;
  onClose: () => void;
}): ReactElement {
  const [typed, setTyped] = useState(() => amountText(category.amount));
  const { save, pending, blocked, failure } = useAmountCorrection({ groupId, month }, onClose);
  const amountCents = centsOf(typed.trim());

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={`Correct amount for ${monthAndYear(month)}`}
      description={`Only ${monthAndYear(month)} changes. Every other month keeps its amount for ${category.name}.`}
      pending={pending}
      onSubmit={() => {
        if (amountCents === null) {
          return;
        }
        if (amountCents === category.amount) {
          onClose();
          return;
        }
        save({ categoryId: category.id, amountCents });
      }}
      failure={failure}
      submit={{ label: 'Save Correction', disabled: blocked || amountCents === null }}
    >
      <AmountField
        id="category-amount"
        label="Monthly Budget (€)"
        value={typed}
        pending={pending}
        onChange={setTyped}
      />
    </FormDialog>
  );
}
