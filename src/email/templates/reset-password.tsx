import type { ReactElement } from 'react';
import { ActionEmail } from '../layout.tsx';

function ResetPassword({ link }: { link: string }): ReactElement {
  return (
    <ActionEmail
      preview="Choose a new password for your account."
      heading="Reset your password"
      link={link}
      label="Reset password"
      note="If you didn't ask for this, you can safely ignore this email. Your password stays as it is."
    >
      Open this link to choose a new password for your Calculoides account. It works for 1 hour.
    </ActionEmail>
  );
}

// What the local preview shows.
ResetPassword.PreviewProps = {
  link: 'http://localhost:3000/api/auth/reset-password/example?callbackURL=%2Freset-password',
};

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default ResetPassword;
