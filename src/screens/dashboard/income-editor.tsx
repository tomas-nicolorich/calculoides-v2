// Changes incomes in place: a Member their own, and the Owner anyone's, several
// at once. Only the rows that were changed are sent.
import type { ReactElement, SubmitEvent } from 'react';
import { monthAndYear } from '../../calendar/months.ts';
import type { Member } from '../month/queries.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { IncomeFields, useIncomeForm } from './income-form.tsx';
import { useIncomeSave } from './use-income-save.ts';

export function IncomeEditor({
  groupId,
  month,
  isOwner,
  members,
  onClose,
}: {
  groupId: string;
  /** The current month, which the change starts with. */
  month: string;
  isOwner: boolean;
  members: Member[];
  onClose: () => void;
}): ReactElement {
  const form = useIncomeForm(members, isOwner);
  const { save, pending, blocked, failure } = useIncomeSave({ groupId, month }, onClose);

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (form.wrong !== null) {
      return;
    }
    if (form.changed.length === 0) {
      onClose();
      return;
    }
    save(form.changed);
  }

  const message = form.wrong ?? failure;

  return (
    // The messages here say what is wrong, instead of the browser's bubbles.
    <form noValidate onSubmit={submit} className="space-y-6">
      <p className="max-w-[60ch] text-xs text-slate-500 dark:text-slate-400">
        A change applies to the whole of {monthAndYear(month)} and to every month after it. Earlier
        months keep their incomes.
      </p>
      <IncomeFields form={form} readOnly={pending} />
      {message !== null && <Alert>{message}</Alert>}
      <div className="flex gap-3">
        <Button variant="outline" className="flex-1" disabled={pending} onClick={onClose}>
          Close
        </Button>
        <Button
          type="submit"
          className="flex-1"
          disabled={pending || blocked || form.wrong !== null}
        >
          {pending ? 'Saving…' : 'Confirm'}
        </Button>
      </div>
    </form>
  );
}
