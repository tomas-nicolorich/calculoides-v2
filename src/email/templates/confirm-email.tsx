import type { ReactElement } from 'react';
import { EmailLayout } from '../layout.tsx';

function ConfirmEmail({ link }: { link: string }): ReactElement {
  return (
    <EmailLayout
      preview="Confirm your email to finish creating your account."
      title="Confirm your email"
      link={link}
      label="Confirm email"
      closing="If you didn't sign up, you can safely ignore this email."
    >
      Open this link to finish creating your Calculoides account. It works for 24 hours.
    </EmailLayout>
  );
}

// What the local preview shows.
ConfirmEmail.PreviewProps = {
  link: 'http://localhost:3000/api/auth/verify-email?token=example&callbackURL=%2Fconfirmation',
};

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default ConfirmEmail;
