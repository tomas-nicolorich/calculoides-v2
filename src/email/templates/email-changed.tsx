import type { ReactElement } from 'react';
import { EmailLayout, EmailNote, EmailText } from '../layout.tsx';

/** The notice to the old address. */
function EmailChanged({ newEmail }: { newEmail: string }): ReactElement {
  return (
    <EmailLayout
      preview="Your Calculoides account has a new email."
      heading="Your email was changed"
    >
      <EmailText>
        Your Calculoides account now uses {newEmail}. You log in with that address from now on, and
        this one no longer works.
      </EmailText>
      <EmailNote>If you didn&apos;t change it, someone else has been in your account.</EmailNote>
    </EmailLayout>
  );
}

// What the local preview shows.
EmailChanged.PreviewProps = { newEmail: 'new@example.com' };

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default EmailChanged;
