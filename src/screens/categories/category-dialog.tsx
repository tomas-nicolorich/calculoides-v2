// The form for a new Budget Category, and for changing one.
import { useState } from 'react';
import type { ReactElement } from 'react';
import type { Category, Member } from '../month/queries.ts';
import { AmountField } from '../ui/amount-field.tsx';
import { FormDialog } from '../ui/form-dialog.tsx';
import { Field } from '../ui/form.tsx';
import { IconPicker } from '../ui/icon-picker.tsx';
import { Input } from '../ui/input.tsx';
import { draftOf, fieldsOf, newDraft, type Draft } from './category-draft.ts';
import { MemberPicks } from './member-picks.tsx';
import {
  sendCategoryChange,
  sendNewCategory,
  useCategorySave,
  type Sent,
} from './use-category-save.ts';

interface CategoryDialogProps {
  open: boolean;
  groupId: string;
  /** The current month when the dialog opened, which the change starts with. */
  month: string;
  /** Chosen when the dialog opens, so that trying again can't create a second category. */
  categoryId: string;
  /** The category as it is now, or `null` for a new one. */
  category: Category | null;
  /** The current month's. */
  members: Member[];
  onClose: () => void;
}

/** What differs between a new category and a change to one. */
interface Form<Untouched extends null> extends CategoryDialogProps {
  start: () => Draft<Untouched>;
  send: (sent: Sent<Untouched>) => ReturnType<typeof sendNewCategory>;
}

function CategoryForm<Untouched extends null>({
  open,
  groupId,
  month,
  categoryId,
  category,
  members,
  onClose,
  start,
  send,
}: Form<Untouched>): ReactElement {
  const isNew = category === null;
  const [draft, setDraft] = useState(start);
  const { save, pending, blocked, failure } = useCategorySave(send, onClose);
  const fields = fieldsOf(draft, category, members);

  function change(changed: Partial<Draft<Untouched>>): void {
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
          save({ groupId, month, categoryId, ...fields });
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
      <AmountField
        id="category-amount"
        label="Monthly Budget (€)"
        value={draft.amount}
        pending={pending}
        onChange={(amount) => {
          change({ amount });
        }}
      />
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

/** Give it a new `key` for each opening, so that it starts afresh. */
export function CategoryDialog(props: CategoryDialogProps): ReactElement {
  const { category } = props;
  return category === null ? (
    <CategoryForm {...props} start={newDraft} send={sendNewCategory} />
  ) : (
    <CategoryForm {...props} start={() => draftOf(category)} send={sendCategoryChange} />
  );
}
