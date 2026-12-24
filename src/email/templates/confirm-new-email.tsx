import type { ReactElement } from 'react';
import { ActionEmail } from '../layout.tsx';

function ConfirmNewEmail({ link }: { link: string }): ReactElement {
  return (
    <ActionEmail
      preview="Confirm your new email address."
      heading="Confirm your new email"
      link={link}
      label="Use this email"
      note="If you didn't ask for this, you can safely ignore this email."
    >
      Open this link to use this address for your Calculoides account. Until then, you keep logging
      in with your current email. The link works for 24 hours.
    </ActionEmail>
  );
}

// What the local preview shows.
ConfirmNewEmail.PreviewProps = {
  link: 'http://localhost:3000/api/auth/verify-email?token=example&callbackURL=%2Fprofile',
};

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default ConfirmNewEmail;
