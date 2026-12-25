import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { Info, MailCheck } from 'lucide-react';
import { submitResetRequest } from '../../server/accounts.functions.ts';
import { AuthCard, CardLink } from './auth-card.tsx';
import { EmailRequestForm } from './email-request-form.tsx';

function Note({ icon, children }: { icon: ReactNode; children: ReactNode }): ReactElement {
  return (
    <div className="flex gap-3 p-3 bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 rounded-xl">
      {icon}
      <p className="text-sm text-slate-500 dark:text-slate-400">{children}</p>
    </div>
  );
}

function ResetLinkSent({ email }: { email: string }): ReactElement {
  return (
    <AuthCard title="Reset Password" subtitle="Check your inbox">
      <div className="space-y-4">
        <Note icon={<MailCheck className="text-brand-balance shrink-0 mt-0.5" size={18} />}>
          If an account exists for{' '}
          <strong className="text-slate-900 dark:text-white">{email}</strong>, a password reset link
          is on its way. The link expires in 1 hour.
        </Note>
        <CardLink to="/login" primary>
          Back to Sign In
        </CardLink>
      </div>
    </AuthCard>
  );
}

export function ForgotPasswordForm(): ReactElement {
  const [sentTo, setSentTo] = useState<string | null>(null);

  if (sentTo !== null) {
    return <ResetLinkSent email={sentTo} />;
  }

  return (
    <AuthCard title="Reset Password" subtitle="We'll email you a reset link">
      <div className="space-y-4">
        <EmailRequestForm
          label="Send Reset Link"
          send={(email) => submitResetRequest({ data: { email } })}
          onSent={setSentTo}
        />
        <Note icon={<Info className="text-slate-400 shrink-0 mt-0.5" size={18} />}>
          You&apos;ll get an email with a secure link to set a new password. Remembered it?{' '}
          <Link to="/login" className="text-brand-balance hover:underline font-medium">
            Sign in instead.
          </Link>
        </Note>
      </div>
    </AuthCard>
  );
}
