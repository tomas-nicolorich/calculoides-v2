import type { ReactElement } from 'react';
import { EmailLayout } from '../layout.tsx';

function ResetPassword({ link }: { link: string }): ReactElement {
  return (
    <EmailLayout
      preview="Choose a new password for your account."
      title="Reset your password"
      link={link}
      label="Reset password"
      closing="If you didn't ask for this, you can safely ignore this email. Your password stays as it is."
    >
      Open this link to choose a new password for your Calculoides account. It works for 1 hour.
    </EmailLayout>
  );
}

// What the local preview shows.
ResetPassword.PreviewProps = {
  link: 'http://localhost:3000/api/auth/reset-password/example?callbackURL=%2Freset-password',
};

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default ResetPassword;
