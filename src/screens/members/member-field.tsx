import type { ReactElement } from 'react';
import { Field } from '../ui/form.tsx';
import { Select } from '../ui/select.tsx';
import type { MembersPageData } from './queries.ts';

/** A choice of one Member. */
export function MemberField({
  id,
  label,
  members,
  value,
  onChange,
  disabled,
}: {
  id: string;
  label: string;
  members: MembersPageData['members'];
  /** The chosen Member's ID. */
  value: string;
  onChange: (memberId: string) => void;
  disabled: boolean;
}): ReactElement {
  return (
    <Field id={id} label={label}>
      <Select
        id={id}
        value={value}
        onChange={onChange}
        // The email tells two people with one name apart.
        options={members.map((member) => ({
          value: member.id,
          label: `${member.name} (${member.email})`,
        }))}
        disabled={disabled}
      />
    </Field>
  );
}
