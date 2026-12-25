// The Owner's correction of the incomes of a past Open Period, for that month alone.
import type { ReactElement } from 'react';
import { monthAndYear } from '../../calendar/months.ts';
import type { Member } from '../month/queries.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { IncomeFields, useIncomeForm } from './income-form.tsx';
import { useIncomeCorrection } from './use-income-save.ts';

/** Give it a new `key` for each opening, so that it starts afresh. */
export function CorrectIncomesDialog({
  open,
  groupId,
  month,
  members,
  onClose,
}: {
  open: boolean;
  groupId: string;
  /** The past month, which alone changes. */
  month: string;
  /** Those the month counts, including anyone who has left since. */
  members: Member[];
  onClose: () => void;
}): ReactElement {
  // Only the Owner gets here, who can correct anyone's.
  const form = useIncomeForm(members, true);
  const { save, pending, blocked, failure } = useIncomeCorrection({ groupId, month }, onClose);

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={`Correct incomes for ${monthAndYear(month)}`}
      description={`Only ${monthAndYear(month)} changes. The months before and after it keep their figures.`}
      pending={pending}
      onSubmit={() => {
        if (form.wrong !== null) {
          return;
        }
        if (form.changed.length === 0) {
          onClose();
          return;
        }
        save(form.changed);
      }}
      failure={form.wrong ?? failure}
      submit={{ label: 'Save Correction', disabled: blocked || form.wrong !== null }}
    >
      <IncomeFields form={form} readOnly={pending} />
    </FormDialog>
  );
}
