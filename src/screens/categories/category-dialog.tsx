// The form for a new Budget Category, and for changing one.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { centsOf, largestAmount } from '../../money/money.ts';
import { FormDialog } from '../ui/form-dialog.tsx';
import { Field } from '../ui/form.tsx';
import { IconPicker } from '../ui/icon-picker.tsx';
import { Input } from '../ui/input.tsx';
import { draftOf, fieldsOf, type Category, type Draft, type Member } from './category-draft.ts';
import { MemberPicks } from './member-picks.tsx';
import { useCategorySave } from './use-category-save.ts';

interface CategoryDialogProps {
  open: boolean;
  groupId: string;
  /** Chosen when the dialog opens, so that trying again can't create a second category. */
  categoryId: string;
  /** The category as it is now, or `null` for a new one. */
  category: Category | null;
  /** The current month's. */
  members: Member[];
  onClose: () => void;
}

/** Give it a new `key` for each opening, so that it starts afresh. */
export function CategoryDialog({
  open,
  groupId,
  categoryId,
  category,
  members,
  onClose,
}: CategoryDialogProps): ReactElement {
  const isNew = category === null;
  const [draft, setDraft] = useState(() => draftOf(category));
  const { save, pending, blocked, failure } = useCategorySave(isNew, onClose);
  const fields = fieldsOf(draft, category, members);
  const wrongAmount = draft.amount !== '' && centsOf(draft.amount.trim()) === null;

  function change(changed: Partial<Draft>): void {
    setDraft((before) => ({ ...before, ...changed }));
  }

  return (
    <FormDialog
      open={open}
      onClose={onClose}
      title={isNew ? 'Add Category' : 'Edit Category'}
      description={
        isNew ? 'Create a new budget category for your group.' : 'Changes apply from this month on.'
      }
      pending={pending}
      onSubmit={() => {
        if (fields !== null) {
          save({ groupId, categoryId, ...fields });
        }
      }}
      failure={failure}
      submit={{
        label: isNew ? 'Save Category' : 'Save Changes',
        disabled: blocked || fields === null,
      }}
    >
      <Field id="category-name" label="Category Name">
        <Input
          id="category-name"
          value={draft.name}
          onChange={(event) => {
            change({ name: event.target.value });
          }}
          placeholder="e.g. Rent, Groceries"
          required
          autoFocus
          autoComplete="off"
          readOnly={pending}
        />
      </Field>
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
          aria-invalid={wrongAmount}
          value={draft.amount}
          onChange={(event) => {
            change({ amount: event.target.value });
          }}
          readOnly={pending}
        />
        {wrongAmount && (
          <p className="text-sm text-brand-expense">Enter an amount of 0 or more, like 250.00.</p>
        )}
      </Field>
      <IconPicker
        icon={draft.icon}
        onChange={(icon) => {
          change({ icon });
        }}
        disabled={pending}
      />
      <MemberPicks
        picked={draft.picked}
        category={category}
        members={members}
        disabled={pending}
        onPick={(picked) => {
          change({ picked });
        }}
      />
      <div className="flex items-start gap-3 text-sm">
        <input
          id="category-owed"
          type="checkbox"
          checked={draft.showsAmountsOwed}
          disabled={pending}
          onChange={(event) => {
            change({ showsAmountsOwed: event.target.checked });
          }}
          aria-describedby="category-owed-help"
          className="mt-0.5 h-4 w-4 flex-none cursor-pointer accent-brand-balance"
        />
        <div>
          <label
            htmlFor="category-owed"
            className="cursor-pointer font-medium text-slate-700 dark:text-slate-300"
          >
            Show who owes whom
          </label>
          <p id="category-owed-help" className="text-xs text-slate-500 dark:text-slate-400">
            Turn this on for bills one Member pays in full, like Rent.
          </p>
        </div>
      </div>
    </FormDialog>
  );
}
