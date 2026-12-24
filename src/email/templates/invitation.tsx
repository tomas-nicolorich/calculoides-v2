import type { ReactElement } from 'react';
import { ActionEmail } from '../layout.tsx';

interface InvitationProps {
  link: string;
  groupName: string;
  /** The name of who sent it. */
  inviter: string;
}

function Invitation({ link, groupName, inviter }: InvitationProps): ReactElement {
  return (
    <ActionEmail
      preview="You are invited to share a Group's expenses on Calculoides."
      heading={`Join ${groupName}`}
      link={link}
      label="View Invitation"
      note="If you weren't expecting this, you can safely ignore this email."
    >
      {`${inviter} invited you to join ${groupName} on Calculoides, a shared expense and budget app. The link works for 7 days.`}
    </ActionEmail>
  );
}

// What the local preview shows.
Invitation.PreviewProps = {
  link: 'http://localhost:3000/invitations/example',
  groupName: 'Flat 4B',
  inviter: 'Ada',
};

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default Invitation;
