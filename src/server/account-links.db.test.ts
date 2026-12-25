// A new password, or a new email, ends every link that could undo it.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backgroundWork, emailsOnceSent } from '../../test/background.ts';
import { openLink } from '../../test/links.ts';
import { holdInserts, inTurn, untilWaiting } from '../../test/locks.ts';
import { emailsTo, linkSentTo } from '../../test/outbox.ts';
import { logInAs, outbox, signedIn } from '../../test/users.ts';
import { visitor } from '../../test/visitor.ts';
import { currentUser, signUp, signUpWithProvenEmail } from './accounts.ts';
import { requestPasswordReset, resetPassword } from './password-reset.ts';
import { changeEmail, changePassword } from './profile.ts';

/** The one `test/users.ts` signs up with. */
const password = 'correct horse battery';
const chosen = 'a brand new password';
/** Where a link for a new email lands when it no longer works. */
const deadChange = '/profile?error=INVALID_TOKEN';

/** Asks for a reset link, opens it, and returns what the page would send back. */
async function resetToken(email: string): Promise<string> {
  await requestPasswordReset(email);
  await backgroundWork();
  const { location } = await openLink(await linkSentTo(outbox, email));
  return new URL(location, 'http://localhost:3000').searchParams.get('token') ?? '';
}

function reset(token: string, secret = chosen): ReturnType<typeof resetPassword> {
  return resetPassword({ token, password: secret });
}

/** Asks for a new email and returns the link that arrives there. */
async function changeLink(session: Headers, newEmail: string): Promise<string> {
  await changeEmail(session, { email: newEmail, currentPassword: password });
  return linkSentTo(outbox, newEmail);
}

async function follow(link: string): Promise<string> {
  const { location } = await openLink(link);
  return location;
}

function newPassword(session: Headers): ReturnType<typeof changePassword> {
  return changePassword(session, { currentPassword: password, newPassword: chosen });
}

// Passwords are slow to hash on purpose.
vi.setConfig({ testTimeout: 30_000 });

afterEach(() => backgroundWork());

describe('a link for a new email', () => {
  it('ends with a password reset', async () => {
    const stolen = await signedIn('Ada', 'reset-victim@example.com');
    const pending = await changeLink(stolen, 'reset-thief@example.com');
    await reset(await resetToken('reset-victim@example.com'));

    await expect(follow(pending)).resolves.toBe(deadChange);

    await expect(logInAs('reset-victim@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('ends with a password change', async () => {
    const session = await signedIn('Bea', 'change-victim@example.com');
    const pending = await changeLink(session, 'change-thief@example.com');
    await newPassword(session);

    await expect(follow(pending)).resolves.toBe(deadChange);

    await expect(logInAs('change-victim@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('ends with another change of email, even one that is undone', async () => {
    const session = await signedIn('Cy', 'home@example.com');
    const pending = await changeLink(session, 'forgotten@example.com');
    await follow(await changeLink(session, 'away@example.com'));
    await follow(await changeLink(session, 'home@example.com'));

    await expect(follow(pending)).resolves.toBe(deadChange);

    await expect(currentUser(session)).resolves.toMatchObject({ email: 'home@example.com' });
  });

  it('is of no use when opened while a reset is being saved', async () => {
    const stolen = await signedIn('Dee', 'racing-victim@example.com');
    const pending = await changeLink(stolen, 'racing-thief@example.com');
    const token = await resetToken('racing-victim@example.com');

    const [outcome, location] = await inTurn(
      'accounts',
      () => reset(token),
      () => follow(pending),
    );

    expect(outcome).toBe('password-reset');
    expect(location).toBe(deadChange);
    await expect(logInAs('racing-victim@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('is not sent when asked for while a reset is being saved', async () => {
    const stolen = await signedIn('Eli', 'slow-victim@example.com');
    const token = await resetToken('slow-victim@example.com');

    const [outcome, answer] = await inTurn(
      'accounts',
      () => reset(token),
      () => changeEmail(stolen, { email: 'slow-thief@example.com', currentPassword: password }),
    );

    expect(outcome).toBe('password-reset');
    // As for a taken address, which gets nothing either.
    expect(answer).toBe('check-email');
    expect(await emailsTo(outbox, 'slow-thief@example.com')).toHaveLength(0);
  });
});

describe('a reset link', () => {
  it('ends with another reset', async () => {
    await signedIn('Fay', 'two-links@example.com');
    const first = await resetToken('two-links@example.com');
    const second = await resetToken('two-links@example.com');
    await reset(second);

    await expect(reset(first, 'from the first link')).resolves.toBe('link-invalid');

    await expect(logInAs('two-links@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('ends with a password change', async () => {
    const session = await signedIn('Gil', 'changed@example.com');
    const token = await resetToken('changed@example.com');
    await newPassword(session);

    await expect(reset(token, 'from the earlier link')).resolves.toBe('link-invalid');

    await expect(logInAs('changed@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('ends with a change of email, so that the old inbox has no way back', async () => {
    const session = await signedIn('Hal', 'old-inbox@example.com');
    const token = await resetToken('old-inbox@example.com');
    await follow(await changeLink(session, 'new-inbox@example.com'));

    await expect(reset(token)).resolves.toBe('link-invalid');

    await expect(logInAs('new-inbox@example.com', password)).resolves.toBe('logged-in');
  });

  it('is of no use while a password change is being saved', async () => {
    const session = await signedIn('Ida', 'during-change@example.com');
    const token = await resetToken('during-change@example.com');

    const outcomes = await inTurn(
      'accounts',
      () => newPassword(session),
      () => reset(token, 'from the earlier link'),
    );

    expect(outcomes).toStrictEqual(['changed', 'link-invalid']);
    await expect(logInAs('during-change@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('is of no use while another reset is being saved', async () => {
    await signedIn('Jo', 'during-reset@example.com');
    const first = await resetToken('during-reset@example.com');
    const second = await resetToken('during-reset@example.com');

    const outcomes = await inTurn(
      'accounts',
      () => reset(second),
      () => reset(first, 'from the first link'),
    );

    expect(outcomes).toStrictEqual(['password-reset', 'link-invalid']);
    await expect(logInAs('during-reset@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('is not sent when the email changes before it is made', async () => {
    const session = await signedIn('Kim', 'leaving-inbox@example.com');
    const pending = await changeLink(session, 'next-inbox@example.com');
    const release = await holdInserts('verifications');
    await requestPasswordReset('leaving-inbox@example.com');
    await untilWaiting(1);
    await follow(pending);
    await release();

    const received = await emailsOnceSent(outbox, 'leaving-inbox@example.com');

    expect(received.filter((email) => email.includes('Reset your password'))).toHaveLength(0);
  });

  it('is not sent when the password changes before it is made', async () => {
    const session = await signedIn('Lou', 'hurried@example.com');
    const release = await holdInserts('verifications');
    await requestPasswordReset('hurried@example.com');
    await untilWaiting(1);
    await newPassword(session);
    await release();

    const received = await emailsOnceSent(outbox, 'hurried@example.com');

    expect(received.filter((email) => email.includes('Reset your password'))).toHaveLength(0);
  });
});

// Neither of these can set a password once a reset has confirmed the email.
describe('after a reset of an unconfirmed signup', () => {
  it('has a confirmation link that logs nobody in', async () => {
    await signUp({ name: 'Mo', email: 'unproven@example.com', password }, visitor());
    const confirmation = await linkSentTo(outbox, 'unproven@example.com');
    await reset(await resetToken('unproven@example.com'));

    const { cookies } = await openLink(confirmation);

    await expect(currentUser(cookies)).resolves.toBeNull();
    await expect(logInAs('unproven@example.com', chosen)).resolves.toBe('logged-in');
  });

  it('keeps the password when someone signs up through an Invitation', async () => {
    await signUp({ name: 'Nan', email: 'invited@example.com', password }, visitor());
    await reset(await resetToken('invited@example.com'));

    await expect(
      signUpWithProvenEmail(
        { name: 'Eve', email: 'invited@example.com', password: 'someone elses' },
        visitor(),
      ),
    ).resolves.toBe('check-email');

    await expect(logInAs('invited@example.com', chosen)).resolves.toBe('logged-in');
  });
});
