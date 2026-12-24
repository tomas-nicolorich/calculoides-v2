import type { ReactElement } from 'react';
import { EmailAction, EmailLayout, EmailNote, EmailText } from '../layout.tsx';

function ConfirmEmail({ link }: { link: string }): ReactElement {
  return (
    <EmailLayout
      preview="Confirm your email to finish creating your account."
      title="Confirm your email"
    >
      <EmailText>
        Open this link to finish creating your Calculoides account. It works for 24 hours.
      </EmailText>
      <EmailAction href={link}>Confirm email</EmailAction>
      <EmailNote>If you didn&apos;t sign up, you can safely ignore this email.</EmailNote>
    </EmailLayout>
  );
}

// What the local preview shows.
ConfirmEmail.PreviewProps = {
  link: 'http://localhost:3000/api/auth/verify-email?token=example&callbackURL=%2Fgroups',
};

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default ConfirmEmail;
