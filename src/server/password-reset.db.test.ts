// A User who forgot their password asks for a link and chooses a new one.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backgroundWork } from '../../test/background.ts';
import { openLink } from '../../test/links.ts';
import { emailsTo, linkSentTo } from '../../test/outbox.ts';
import { breakTheSender, fixTheSender, slowSender } from '../../test/sender.ts';
import { signedIn } from '../../test/users.ts';
import { visitor } from '../../test/visitor.ts';
import { readSettings } from '../settings/settings.ts';
import { currentUser, logIn, requestPasswordReset, resetPassword, signUp } from './accounts.ts';
import { auth } from './auth.ts';

// The folder that test/database-setup.ts set up for this file.
const { outbox } = readSettings().email as { outbox: string };

/** The one `test/users.ts` signs up with. */
const password = 'correct horse battery';
const chosen = 'a brand new password';

function logInAs(email: string, secret: string): ReturnType<typeof logIn> {
  return logIn({ email, password: secret }, visitor());
}

/** The headers of one more logged-in browser. */
async function anotherLogin(email: string): Promise<Headers> {
  const { headers } = await auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  });
  const cookie = headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  return new Headers({ cookie });
}

/** Asks for a link and returns the one that arrives. */
async function resetLink(email: string): Promise<string> {
  await requestPasswordReset(email);
  await backgroundWork();
  return linkSentTo(outbox, email.toLowerCase());
}

/** Opens the link on a new device, which lands on the page for a new password. */
async function tokenFrom(link: string): Promise<string> {
  const { location } = await openLink(link);
  const page = new URL(location, 'http://localhost:3000');
  expect(page.pathname).toBe('/reset-password');
  return page.searchParams.get('token') ?? '';
}

function at(time: string): void {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(time) });
}

// Passwords are slow to hash on purpose.
vi.setConfig({ testTimeout: 30_000 });

afterEach(async () => {
  await backgroundWork();
  fixTheSender(outbox);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('a password reset', () => {
  it('sets the new password through a link opened on another device', async () => {
    await signedIn('Ada', 'forgot@example.com');
    const token = await tokenFrom(await resetLink('Forgot@Example.com'));

    await expect(resetPassword({ token, password: chosen })).resolves.toBe('password-reset');

    await expect(logInAs('forgot@example.com', password)).resolves.toBe('wrong-credentials');
    await expect(logInAs('forgot@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('logs out every device', async () => {
    const laptop = await signedIn('Ada', 'everywhere@example.com');
    const phone = await anotherLogin('everywhere@example.com');
    const token = await tokenFrom(await resetLink('everywhere@example.com'));
    await expect(currentUser(phone)).resolves.not.toBeNull();

    await resetPassword({ token, password: chosen });

    await expect(currentUser(laptop)).resolves.toBeNull();
    await expect(currentUser(phone)).resolves.toBeNull();
  });

  it('confirms the email of a User who had not', async () => {
    await signUp({ name: 'Ada', email: 'unproven@example.com', password }, visitor());
    const token = await tokenFrom(await resetLink('unproven@example.com'));

    await resetPassword({ token, password: chosen });

    await expect(logInAs('unproven@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('works once', async () => {
    await signedIn('Ada', 'once@example.com');
    const token = await tokenFrom(await resetLink('once@example.com'));
    await resetPassword({ token, password: chosen });

    await expect(resetPassword({ token, password: 'a third password' })).resolves.toBe(
      'link-invalid',
    );
    await expect(logInAs('once@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('has a link that lasts 1 hour', async () => {
    await signedIn('Ada', 'hourly@example.com');
    at('2026-03-01T10:00:00Z');
    const link = await resetLink('hourly@example.com');

    at('2026-03-01T10:59:00Z');
    const token = await tokenFrom(link);
    expect(token).not.toBe('');

    at('2026-03-01T11:01:00Z');
    const tooLate = await openLink(link);
    expect(tooLate.location).toContain('/reset-password?error=INVALID_TOKEN');
    await expect(resetPassword({ token, password: chosen })).resolves.toBe('link-invalid');
    await expect(logInAs('hourly@example.com', password)).resolves.toBe('logged-in');
  });

  it('has no link left for a signup that another replaced', async () => {
    await signUp({ name: 'Ada', email: 'twice@example.com', password }, visitor());
    const token = await tokenFrom(await resetLink('twice@example.com'));
    await signUp({ name: 'Eve', email: 'twice@example.com', password }, visitor());

    await expect(resetPassword({ token, password: chosen })).resolves.toBe('link-invalid');
  });
});

describe('asking for a reset link', () => {
  it('answers the same without an account, and sends nothing', async () => {
    await expect(requestPasswordReset('nobody@example.com')).resolves.toBe('check-email');

    await backgroundWork();
    expect(await emailsTo(outbox, 'nobody@example.com')).toHaveLength(0);
  });

  it('answers the same when the email cannot be sent, and logs it', async () => {
    await signedIn('Ada', 'undelivered@example.com');
    const log = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await breakTheSender(outbox);

    await expect(requestPasswordReset('undelivered@example.com')).resolves.toBe('check-email');

    await backgroundWork();
    expect(log.mock.calls.join('\n')).toContain('Could not send the "Reset your password" email');
  });

  it('does not wait for the email to be sent', async () => {
    await signedIn('Ada', 'patient@example.com');
    slowSender(3000);

    const started = performance.now();
    await requestPasswordReset('patient@example.com');

    expect(performance.now() - started).toBeLessThan(2000);
  });

  it('is refused after 5 in an hour, with or without an account', async () => {
    await signedIn('Ada', 'eager@example.com');
    at('2026-03-01T10:00:00Z');

    for (const email of ['eager@example.com', 'unknown@example.com']) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one address, then the other
      const answers = await Promise.all(
        Array.from({ length: 6 }, () => requestPasswordReset(email.toUpperCase())),
      );
      expect(answers.toSorted()).toStrictEqual([
        ...Array.from({ length: 5 }, () => 'check-email'),
        'too-many-for-an-hour',
      ]);
    }
    await backgroundWork();
    // The signup's confirmation, and 5.
    expect(await emailsTo(outbox, 'eager@example.com')).toHaveLength(6);

    at('2026-03-01T11:00:00Z');
    await expect(requestPasswordReset('eager@example.com')).resolves.toBe('check-email');
  });
});
