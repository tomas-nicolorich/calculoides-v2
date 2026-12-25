// The fields of a new Transfer's form.
import type { ReactElement } from 'react';
import { monthAndYear } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import type { Member } from '../categories/category-draft.ts';
import { MonthFieldsSkeleton, Problem, RecordAmountField } from '../records/record-fields.tsx';
import { Avatar } from '../ui/avatar.tsx';
import { DateField } from '../ui/date-field.tsx';
import { Field } from '../ui/form.tsx';
import { Select } from '../ui/select.tsx';
import type { TransferChoices, TransferDraft } from './transfer-draft.ts';

const firstName = (name: string) => name.trim().split(/\s+/u)[0] ?? name;

/** One side of the Transfer: a select, or the only one it can be, as plain text. */
function Side({
  id,
  label,
  chosen,
  options,
  placeholder,
  isFixed,
  members,
  problem,
  onChange,
}: {
  id: string;
  label: string;
  chosen: Member | undefined;
  options: Member[];
  placeholder: string;
  isFixed: boolean;
  /** The month's, whose order gives each their colour. */
  members: Member[];
  problem: string | null;
  onChange: (member: Member) => void;
}): ReactElement {
  if (isFixed) {
    return (
      <div className="space-y-2">
        <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</p>
        {chosen !== undefined && (
          <p className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-200">
            <Avatar
              size="xs"
              name={chosen.name}
              colorIndex={members.findIndex(({ id: kept }) => kept === chosen.id)}
            />
            <span className="truncate">{chosen.name}</span>
          </p>
        )}
        <Problem message={problem} />
      </div>
    );
  }
  return (
    <Field id={id} label={label}>
      <Select
        id={id}
        value={chosen?.id ?? ''}
        placeholder={placeholder}
        options={options.map((member) => ({
          value: member.id,
          label: member.isFormer ? `${member.name} (Former Member)` : member.name,
        }))}
        onChange={(chosenId) => {
          const member = options.find((option) => option.id === chosenId);
          if (member !== undefined) {
            onChange(member);
          }
        }}
      />
      <Problem message={problem} />
    </Field>
  );
}

/** Who gives and who receives, among those the month of the date counts. */
function Parties({
  choices,
  onChange,
}: {
  choices: TransferChoices;
  onChange: (changed: Partial<TransferDraft>) => void;
}): ReactElement {
  return (
    <>
      <Side
        id="transfer-giver"
        label="From"
        chosen={choices.giver}
        options={choices.givers}
        placeholder="Select giver"
        isFixed={!choices.choosesGiver}
        members={choices.members}
        problem={choices.giverProblem}
        onChange={(giver) => {
          onChange({ giverId: giver.id, giverName: giver.name });
        }}
      />
      <Side
        id="transfer-receiver"
        label="To"
        chosen={choices.receiver}
        options={choices.receivers}
        placeholder="Select recipient"
        isFixed={!choices.choosesReceiver}
        members={choices.members}
        problem={choices.receiverProblem}
        onChange={(receiver) => {
          onChange({ receiverId: receiver.id, receiverName: receiver.name });
        }}
      />
    </>
  );
}

/** How much the giver can still give in the category, in the month of the date. */
function Available({
  choices,
  month,
}: {
  choices: TransferChoices | null;
  month: string;
}): ReactElement | null {
  const { giver, available, category } = choices ?? {};
  if (giver === undefined || available === undefined || category === undefined) {
    return null;
  }
  const name = firstName(giver.name);
  const where = `in ${category.name} in ${monthAndYear(month)}.`;
  return (
    <p className="text-xs text-slate-500 dark:text-slate-400">
      {available === 0
        ? `${name} has nothing to give ${where}`
        : `${name} can give up to ${formatMoney(available)} ${where}`}
    </p>
  );
}

export function TransferFields({
  draft,
  choices,
  isLoading,
  month,
  dates,
  dateProblem,
  pending,
  onChange,
}: {
  draft: TransferDraft;
  /** `null` until the month of the date is loaded. */
  choices: TransferChoices | null;
  /** That month is on its way. */
  isLoading: boolean;
  /** The month of the date. */
  month: string;
  /** The first and the last day a Transfer can have. */
  dates: { min: string | undefined; max: string };
  /** Why nothing can be saved on the chosen date. */
  dateProblem: string | null;
  pending: boolean;
  onChange: (changed: Partial<TransferDraft>) => void;
}): ReactElement {
  return (
    <>
      {choices === null ? (
        isLoading && <MonthFieldsSkeleton />
      ) : (
        <Parties choices={choices} onChange={onChange} />
      )}
      <div className="grid grid-cols-2 items-start gap-4">
        <RecordAmountField
          id="transfer-amount"
          value={draft.amount}
          pending={pending}
          onChange={(amount) => {
            onChange({ amount });
          }}
        />
        <DateField
          id="transfer-date"
          label="Date"
          value={draft.date}
          {...dates}
          disabled={pending}
          onChange={(date) => {
            onChange({ date });
          }}
        >
          <Problem message={dateProblem ?? choices?.categoryProblem ?? null} />
        </DateField>
      </div>
      <Available choices={choices} month={month} />
    </>
  );
}
