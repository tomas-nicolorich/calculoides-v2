import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useHydrated, useRouter } from '@tanstack/react-router';
import { Save, User } from 'lucide-react';
import { submitName } from '../../server/profile.functions.ts';
import { FormField } from '../auth/auth-card.tsx';
import { generalError, typed } from '../auth/submission.ts';
import { groupsKey } from '../groups/queries.ts';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';

export function NameForm({ name }: { name: string }): ReactElement {
  const hydrated = useHydrated();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [empty, setEmpty] = useState(false);
  const save = useMutation({
    mutationFn: (newName: string) => submitName({ data: { name: newName } }),
    onSuccess: async () => {
      // The menus take the name from the route, and the Groups list it too.
      await queryClient.cancelQueries({ queryKey: groupsKey });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: groupsKey }),
        router.invalidate(),
      ]);
    },
  });

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const newName = typed(event, 'name').trim();
    setEmpty(newName === '');
    if (newName !== '') {
      save.mutate(newName);
    }
  }

  let failure = save.isError ? generalError : null;
  if (empty) {
    failure = "Display name can't be empty.";
  }

  return (
    <form
      method="post"
      onSubmit={submit}
      onChange={() => {
        setEmpty(false);
        save.reset();
      }}
      className="space-y-4"
    >
      <FormField
        id="name"
        label="Display Name"
        type="text"
        // A new key after a save shows the name as the server keeps it.
        key={name}
        defaultValue={name}
        maxLength={100}
        autoComplete="name"
        // Typing would forget the save that is running, and allow a second one.
        readOnly={save.isPending}
        leadingIcon={<User size={18} aria-hidden="true" />}
      />
      {save.isSuccess && <Alert tone="success">Profile updated successfully!</Alert>}
      {failure !== null && <Alert>{failure}</Alert>}
      <Button
        type="submit"
        variant="outline"
        className="w-full"
        leadingIcon={<Save size={18} aria-hidden="true" />}
        disabled={!hydrated || save.isPending}
      >
        {save.isPending ? 'Saving…' : 'Update Profile'}
      </Button>
    </form>
  );
}
