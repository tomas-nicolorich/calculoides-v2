// Signing up through an Invitation's link: it confirms the invited email, and no
// other, without a second email.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  confirmationLinkTo,
  emailsSentTo,
  forgetAttempts,
  linkFor,
  usersSaved,
} from '../../test/answers.ts';
import { backgroundWork } from '../../test/background.ts';
import { openLink } from '../../test/links.ts';
import { signedIn } from '../../test/users.ts';
import { from, visitor } from '../../test/visitor.ts';
import { currentUser, logIn, signUp } from './accounts.ts';
import { auth } from './auth.ts';
import { signUpByInvitation } from './invitation-answers.ts';

/** The one `test/users.ts` signs up with. */
const password = 'correct horse battery';
const another = 'another password';

function signUpThrough(token: string, name = 'Ida', secret = password, headers = visitor()) {
  return signUpByInvitation(headers, { token, name, password: secret });
}

function logInAs(email: string, secret = password): ReturnType<typeof logIn> {
  return logIn({ email, password: secret }, visitor());
}

// Passwords are slow to hash on purpose.
vi.setConfig({ testTimeout: 30_000 });

beforeEach(forgetAttempts);

afterEach(async () => {
  await backgroundWork();
  vi.restoreAllMocks();
});

describe('signing up through the link', () => {
  it('confirms the invited email without another email, and can log in', async () => {
    const { address, token } = await linkFor();

    await expect(signUpThrough(token)).resolves.toBe('logged-in');

    // The Invitation is the only email it has had.
    await expect(emailsSentTo(address)).resolves.toHaveLength(1);
    await expect(logInAs(address)).resolves.toBe('logged-in');
  });

  it('takes the email from the Invitation, whatever the browser sends', async () => {
    const { address, token } = await linkFor();
    const forged = { token, name: 'Mallory', password, email: 'other@example.com' };

    await signUpByInvitation(visitor(), forged);

    const saved = await usersSaved();
    const emails = saved.map((user) => user.email);
    expect(emails).toContain(address);
    expect(emails).not.toContain('other@example.com');
  });

  it('replaces an earlier unconfirmed signup, whose links stop working', async () => {
    const address = 'earlier@example.com';
    await signUp({ name: 'Mallory', email: address, password: another }, visitor());
    const earlier = await confirmationLinkTo(address);
    const { token } = await linkFor(address);

    await expect(signUpThrough(token)).resolves.toBe('logged-in');

    const { location, cookies } = await openLink(earlier);
    expect(location).toMatch(/^\/confirmation\?error=/u);
    await expect(currentUser(cookies)).resolves.toBeNull();
    await expect(logInAs(address, another)).resolves.toBe('wrong-credentials');
    await expect(logInAs(address)).resolves.toBe('logged-in');
  });

  it("answers a confirmed account's email as any signup does, and changes nothing", async () => {
    const address = 'taken@example.com';
    await signedIn('Ada', address);
    const { token } = await linkFor(address);

    await expect(signUpThrough(token, 'Mallory', another)).resolves.toBe('check-email');

    const emails = await emailsSentTo(address);
    expect(emails.at(-1)).toContain('You already have an account');
    await expect(logInAs(address, another)).resolves.toBe('wrong-credentials');
    await expect(logInAs(address)).resolves.toBe('logged-in');
  });

  it('never confirms a signup that took its place meanwhile', async () => {
    const { address, token } = await linkFor();
    const real = auth.api.signUpEmail.bind(auth.api);
    // Someone else signs up with the invited email, after this signup is saved
    // and before it is confirmed.
    vi.spyOn(auth.api, 'signUpEmail').mockImplementationOnce(async (context) => {
      const saved = await real(context);
      await signUp({ name: 'Mallory', email: address, password: another }, visitor());
      return saved;
    });

    await expect(signUpThrough(token)).resolves.toBe('try-again');

    await expect(usersSaved()).resolves.toContainEqual({
      email: address,
      name: 'Mallory',
      confirmed: false,
    });
    await expect(logInAs(address, another)).resolves.toBe('wrong-credentials');
    // Trying again replaces that signup.
    await expect(signUpThrough(token)).resolves.toBe('logged-in');
  });

  it('keeps one of two signups that arrive at once', async () => {
    const { address, token } = await linkFor();
    const secrets = [password, another];

    const answers = await Promise.all(secrets.map((secret) => signUpThrough(token, 'Ida', secret)));

    const logins = await Promise.all(secrets.map((secret) => logInAs(address, secret)));
    expect(logins.filter((login) => login === 'logged-in')).toHaveLength(1);
    expect(answers.indexOf('logged-in')).toBe(logins.indexOf('logged-in'));
  });

  it('signs nobody up through a link that no longer works', async () => {
    const cancelled = await linkFor();
    await cancelled.cancel();
    const replaced = await linkFor();
    await replaced.resend();
    const before = await usersSaved();

    for (const { token } of [cancelled, replaced]) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(signUpThrough(token)).resolves.toBe('link-dead');
    }

    await expect(usersSaved()).resolves.toStrictEqual(before);
  });

  it('is limited like any signup from one network address', async () => {
    const { token } = await linkFor();
    const headers = from('203.0.113.7');
    for (let used = 0; used < 10; used += 1) {
      const email = `limit-${used}@example.com`;
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await signUp({ name: 'Ada', email, password }, headers);
    }

    await expect(signUpThrough(token, 'Ida', password, headers)).resolves.toBe(
      'too-many-for-an-hour',
    );
  });
});
