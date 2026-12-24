import type { ReactElement } from 'react';
import { EmailAction, EmailLayout, EmailNote, EmailText } from '../layout.tsx';

function ConfirmNewEmail({ link }: { link: string }): ReactElement {
  return (
    <EmailLayout preview="Confirm your new email address." title="Confirm your new email">
      <EmailText>
        Open this link to use this address for your Calculoides account. Until then, you keep
        logging in with your current email. The link works for 24 hours.
      </EmailText>
      <EmailAction href={link}>Use this email</EmailAction>
      <EmailNote>If you didn&apos;t ask for this, you can safely ignore this email.</EmailNote>
    </EmailLayout>
  );
}

// What the local preview shows.
ConfirmNewEmail.PreviewProps = {
  link: 'http://localhost:3000/api/auth/verify-email?token=example&callbackURL=%2Fprofile',
};

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default ConfirmNewEmail;
