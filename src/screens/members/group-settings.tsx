import type { ReactElement, SubmitEvent } from 'react';
import { submitGroupName } from '../../server/members.functions.ts';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { Field, FormError } from '../ui/form.tsx';
import { Input } from '../ui/input.tsx';
import { useGroupSave } from './use-group-save.ts';

interface NameFormProps {
  groupId: string;
  /** The saved name. */
  name: string;
  /** What was typed and not saved yet, or `null`. The page holds it. */
  draft: string | null;
  onDraft: (draft: string | null) => void;
}

function NameForm({ groupId, name, draft, onDraft }: NameFormProps): ReactElement {
  const { save, pending, refused, failure } = useGroupSave(
    (typed: string) => submitGroupName({ data: { groupId, name: typed } }),
    () => {
      onDraft(null);
    },
  );
  const shown = draft ?? name;
  const unchanged = shown.trim() === '' || shown.trim() === name;

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    save(shown);
  }

  return (
    <form onSubmit={submit} className="space-y-2">
      <Field id="group-name" label="Name">
        <div className="flex gap-2">
          <Input
            id="group-name"
            value={shown}
            onChange={(event) => {
              onDraft(event.target.value);
            }}
            required
            autoComplete="off"
            readOnly={pending}
          />
          <Button type="submit" disabled={pending || refused || unchanged}>
            {pending ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </Field>
      <FormError message={failure} className="text-left" />
    </form>
  );
}

/** What only the Owner sees. */
export function GroupSettings({
  onChangeOwner,
  ...name
}: NameFormProps & {
  /** Missing when there is nobody to hand the Group to. */
  onChangeOwner?: () => void;
}): ReactElement {
  return (
    <section aria-labelledby="group-settings">
      <Card>
        <h2
          id="group-settings"
          className="mb-4 text-lg font-semibold tracking-tight text-slate-900 dark:text-white"
        >
          Group settings
        </h2>
        <NameForm {...name} />
        {onChangeOwner !== undefined && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div>
              <div className="font-medium text-slate-900 dark:text-white">Owner</div>
              <div className="text-sm text-slate-500 dark:text-slate-400">
                Hand the Group over to another Member.
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={onChangeOwner}>
              Change Owner
            </Button>
          </div>
        )}
      </Card>
    </section>
  );
}
