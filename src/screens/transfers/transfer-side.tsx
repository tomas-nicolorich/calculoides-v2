// One side of a new Transfer: who gives, or who receives.
import type { ReactElement } from 'react';
import { choiceName } from '../member-names.ts';
import type { Member } from '../month/queries.ts';
import { Problem } from '../records/record-fields.tsx';
import { Avatar } from '../ui/avatar.tsx';
import { Field } from '../ui/form.tsx';
import { Select } from '../ui/select.tsx';

/** A select, or the only one it can be, as plain text. */
export function TransferSide({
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
        options={options.map((member) => ({ value: member.id, label: choiceName(member) }))}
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
