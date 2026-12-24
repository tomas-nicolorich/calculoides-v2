// A forgotten password: asking for a link, and choosing a new one through it.
import { APIError } from 'better-auth';
import { holdingAccount } from './account-links.ts';
import { countAttempt } from './attempts.ts';
import type { Refusal } from './attempts.ts';
import { auth } from './auth.ts';
import { inBackground } from './background.ts';

/**
 * Emails a reset link to an account, and nothing to an email without one. The
 * answer waits for neither, and is counted and given the same for both.
 */
export async function requestPasswordReset(email: string): Promise<'check-email' | Refusal> {
  const attempt = await countAttempt({ limit: 'resetsToEmail', of: [email.toLowerCase()] });
  if (typeof attempt === 'string') {
    return attempt;
  }
  inBackground(auth.api.requestPasswordReset({ body: { email, redirectTo: '/reset-password' } }));
  return 'check-email';
}

/**
 * `link-invalid` when the link has expired or was used, when its signup was
 * replaced, or when the password or email has changed since.
 */
export async function resetPassword({
  token,
  password,
}: {
  token: string;
  password: string;
}): Promise<'password-reset' | 'link-invalid'> {
  const { internalAdapter } = await auth.$context;
  const link = await internalAdapter.findVerificationValue(`reset-password:${token}`);
  if (link === null) {
    return 'link-invalid';
  }
  // The link's value is its User. Better Auth looks the link up again, so one
  // that a change ended while this waited for the account does nothing.
  return holdingAccount(link.value, async () => {
    try {
      await auth.api.resetPassword({ body: { token, newPassword: password } });
    } catch (error) {
      const code = error instanceof APIError ? error.body?.code : undefined;
      if (code === 'INVALID_TOKEN' || code === 'USER_NOT_FOUND') {
        return 'link-invalid';
      }
      throw error;
    }
    return 'password-reset';
  });
}
