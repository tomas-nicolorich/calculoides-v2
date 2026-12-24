// Sent instead of a confirmation when someone signs up with the email of a
// confirmed account. Only that inbox learns that the account exists.
import type { ReactElement } from 'react';
import { Link } from 'react-email';
import { EmailLayout } from '../layout.tsx';

interface AccountExistsProps {
  loginLink: string;
  resetLink: string;
}

function AccountExists({ loginLink, resetLink }: AccountExistsProps): ReactElement {
  return (
    <EmailLayout
      preview="Someone signed up with your email. Your account is unchanged."
      title="You already have an account"
      link={loginLink}
      label="Log in"
      closing={
        <>
          Forgot your password? <Link href={resetLink}>Reset your password</Link>. If you
          didn&apos;t sign up, you can safely ignore this email.
        </>
      }
    >
      Someone, maybe you, signed up for Calculoides with this email, which already has an account.
      Nothing has changed.
    </EmailLayout>
  );
}

// What the local preview shows.
AccountExists.PreviewProps = {
  loginLink: 'http://localhost:3000/login',
  resetLink: 'http://localhost:3000/forgot-password',
};

// oxlint-disable-next-line import/no-default-export -- React Email's preview shows each template's default export
export default AccountExists;
