import { useState } from 'react';
import type { ReactElement, SubmitEvent } from 'react';
import { Send } from 'lucide-react';
import { Alert } from '../ui/alert.tsx';
import { Button } from '../ui/button.tsx';
import { Card } from '../ui/card.tsx';
import { Input } from '../ui/input.tsx';
import { InvitationList } from './invitation-list.tsx';
import { useInvitationSaves } from './use-invitation-saves.ts';

/** Inviting by email, and every Invitation that is still of interest. */
function Invitations({
  groupId,
  isOwner,
  email,
  onEmail,
  saves,
}: {
  groupId: string;
  isOwner: boolean;
  /** What was typed and is not in the list yet. */
  email: string;
  onEmail: (email: string) => void;
  saves: ReturnType<typeof useInvitationSaves>;
}): ReactElement {
  const inviting = saves.running?.kind === 'invite';

  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    saves.run({ kind: 'invite', email });
  }

  return (
    <section aria-labelledby="invitations">
      <Card className="space-y-4">
        <h2
          id="invitations"
          className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"
        >
          Invitations
        </h2>
        <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row">
          <Input
            type="email"
            aria-label="Email address"
            placeholder="name@example.com"
            value={email}
            onChange={(event) => {
              onEmail(event.target.value);
            }}
            required
            autoComplete="off"
            readOnly={inviting}
          />
          <Button
            type="submit"
            leadingIcon={<Send size={16} />}
            disabled={saves.running !== null || saves.refused}
          >
            {inviting ? 'Saving…' : 'Send Invitation'}
          </Button>
        </form>
        {saves.notice !== null && (
          <Alert tone={saves.notice.tone} action={saves.notice.action}>
            {saves.notice.text}
          </Alert>
        )}
        {/* Someone who lost the role keeps what they typed, without the list. */}
        {isOwner && <InvitationList groupId={groupId} saves={saves} />}
      </Card>
    </section>
  );
}

/**
 * The part of the Members page that only the Owner has, or nothing. It stays for
 * someone who lost the role, to keep what they typed and to say why.
 */
export function useInvitationsSection({
  groupId,
  groupName,
  isOwner,
}: {
  groupId: string;
  groupName: string;
  isOwner: boolean;
}): { name: string; content: ReactElement } | null {
  const [email, setEmail] = useState('');
  const saves = useInvitationSaves({
    groupId,
    groupName,
    onInvited: () => {
      setEmail('');
    },
  });
  if (!isOwner && email === '' && !saves.refused) {
    return null;
  }
  return {
    name: 'Invitations',
    content: (
      <Invitations
        groupId={groupId}
        isOwner={isOwner}
        email={email}
        onEmail={setEmail}
        saves={saves}
      />
    ),
  };
}
