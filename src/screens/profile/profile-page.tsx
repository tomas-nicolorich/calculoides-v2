import type { ReactElement } from 'react';
import type { ShownUser } from '../shell/logged-in-user.ts';
import { Alert } from '../ui/alert.tsx';
import { Card } from '../ui/card.tsx';
import { EmailForm } from './email-form.tsx';
import { NameForm } from './name-form.tsx';
import { PasswordForm } from './password-form.tsx';

export function ProfilePage({
  user,
  linkFailed,
}: {
  user: ShownUser;
  /** A link for a new email has just led here without changing it. */
  linkFailed: boolean;
}): ReactElement {
  return (
    <div className="p-4 md:p-8 max-w-2xl mx-auto space-y-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white">
          Profile
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Manage your personal information and security
        </p>
      </header>

      {linkFailed && (
        <Alert>
          That link no longer works. If your email hasn&apos;t changed, change it again below to get
          a new link.
        </Alert>
      )}

      <Card title="Personal Information">
        <div className="space-y-6">
          <NameForm name={user.name} />
          <div className="h-px bg-slate-100 dark:bg-slate-800" />
          <EmailForm email={user.email} />
        </div>
      </Card>
      <Card title="Security">
        <PasswordForm />
      </Card>
    </div>
  );
}
