import { useState } from 'react';
import type { ReactElement } from 'react';
import { Link } from '@tanstack/react-router';
import { requestConfirmation } from '../../server/accounts.functions.ts';
import { AuthCard, AuthFooter, CardLink } from './auth-card.tsx';
import { EmailRequestForm } from './email-request-form.tsx';

/** A confirmation link that expired, was used, or belonged to a replaced signup. */
export function DeadConfirmationLink(): ReactElement {
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo !== null) {
    return (
      <AuthCard
        title="Check your email"
        subtitle={`If ${sentTo} is waiting to be confirmed, a new link is on its way.`}
      >
        <CardLink to="/login">Back to Sign In</CardLink>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="This link no longer works"
      subtitle="It has expired, was used, or was replaced."
    >
      <EmailRequestForm
        label="Send New Link"
        send={(email) => requestConfirmation({ data: { email } })}
        onSent={setSentTo}
      />
      <AuthFooter>
        Already confirmed your email?{' '}
        <Link to="/login" className="text-brand-balance hover:underline font-medium">
          Sign In
        </Link>
      </AuthFooter>
    </AuthCard>
  );
}
