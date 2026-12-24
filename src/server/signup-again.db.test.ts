// Signing up with an email that already has a User: one who hasn't confirmed it
// is replaced, and one who has gets an email that says so. The browser is
// answered the same as for a new email.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backgroundWork, emailsOnceSent } from '../../test/background.ts';
import { openLink } from '../../test/links.ts';
import { emailsTo, linkSentTo } from '../../test/outbox.ts';
import { breakTheSender, fixTheSender, slowSender } from '../../test/sender.ts';
import { signedIn } from '../../test/users.ts';
import { visitor } from '../../test/visitor.ts';
import { readSettings } from '../settings/settings.ts';
import { currentUser, logIn, resendConfirmation, signUp } from './accounts.ts';

// The folder that test/database-setup.ts set up for this file.
const { outbox } = readSettings().email as { outbox: string };

/** The one `test/users.ts` signs up with. */
const password = 'correct horse battery';
const another = 'another password';

type Outcome = ReturnType<typeof signUp>;

function signUpAs(email: string, secret = password, name = 'Ada'): Outcome {
  return signUp({ name, email, password: secret }, visitor());
}

function logInAs(email: string, secret: string): ReturnType<typeof logIn> {
  return logIn({ email, password: secret }, visitor());
}

/** Uses up the confirmation emails of this hour. */
async function fillTheCount(email: string): Promise<void> {
  for (let asked = 0; asked < 5; asked += 1) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
    await resendConfirmation(email);
  }
  await backgroundWork();
}

/** How many emails the address has had. */
async function received(email: string): Promise<number> {
  const emails = await emailsOnceSent(outbox, email);
  return emails.length;
}

/** A new email, an unconfirmed one and a confirmed one, in that order. */
async function threeKinds(prefix: string): Promise<string[]> {
  const emails = ['new', 'unconfirmed', 'confirmed'].map((kind) => `${prefix}-${kind}@example.com`);
  const [, unconfirmed = '', confirmed = ''] = emails;
  await signUpAs(unconfirmed);
  await signedIn('Ada', confirmed);
  return emails;
}

// Passwords are slow to hash on purpose, and every signup answers after half a second.
vi.setConfig({ testTimeout: 30_000 });

afterEach(async () => {
  await backgroundWork();
  fixTheSender(outbox);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('signing up again before confirming', () => {
  it('keeps the latest name and password only', async () => {
    await signUpAs('mine@example.com', another, 'Mallory');

    await expect(signUpAs('Mine@example.com', password, 'Ada')).resolves.toBe('check-email');

    const { cookies } = await openLink(await linkSentTo(outbox, 'mine@example.com'));
    await expect(currentUser(cookies)).resolves.toMatchObject({ name: 'Ada' });
    await expect(logInAs('mine@example.com', password)).resolves.toBe('logged-in');
    await expect(logInAs('mine@example.com', another)).resolves.toBe('wrong-credentials');
  });

  it('stops the earlier confirmation links from working', async () => {
    await signUpAs('replaced@example.com', another);
    const earlier = await linkSentTo(outbox, 'replaced@example.com');

    await signUpAs('replaced@example.com');

    const { location, cookies } = await openLink(earlier);
    expect(location).toMatch(/^\/confirmation\?error=/u);
    await expect(currentUser(cookies)).resolves.toBeNull();
  });

  // Keeping the earlier signup while no new link can leave would keep working
  // links to an account that may have someone else's password.
  it('replaces the earlier signup also when no new link may be sent', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-01T10:00:00Z') });
    await signUpAs('full@example.com', another, 'Mallory');
    const earlier = await linkSentTo(outbox, 'full@example.com');
    await fillTheCount('full@example.com');
    const before = await received('full@example.com');

    await expect(signUpAs('full@example.com')).resolves.toBe('check-email');

    expect(await received('full@example.com')).toBe(before);
    const { cookies } = await openLink(earlier);
    await expect(currentUser(cookies)).resolves.toBeNull();
    await expect(logInAs('full@example.com', another)).resolves.toBe('wrong-credentials');

    // An hour on, a login with the latest password brings a link.
    vi.setSystemTime(new Date('2026-03-01T11:00:00Z'));
    await logInAs('full@example.com', password);
    expect(await received('full@example.com')).toBe(before + 1);
    const opened = await openLink(await linkSentTo(outbox, 'full@example.com'));
    await expect(currentUser(opened.cookies)).resolves.toMatchObject({ name: 'Ada' });
  });
});

describe("signing up with a confirmed account's email", () => {
  it('emails that the account exists, with links to log in and reset, and changes nothing', async () => {
    await signedIn('Ada', 'owner@example.com');

    await expect(signUpAs('Owner@example.com', another, 'Mallory')).resolves.toBe('check-email');

    const emails = await emailsTo(outbox, 'owner@example.com');
    expect(emails).toHaveLength(2);
    expect(emails.at(-1)).toContain('You already have an account');
    expect(emails.at(-1)).toContain('href="http://localhost:3000/login"');
    expect(emails.at(-1)).toContain('href="http://localhost:3000/forgot-password"');
    await expect(logInAs('owner@example.com', another)).resolves.toBe('wrong-credentials');
    await expect(logInAs('owner@example.com', password)).resolves.toBe('logged-in');
  });

  it('sends no email above the limit, and answers as for a new email', async () => {
    await signedIn('Ada', 'popular@example.com');
    await fillTheCount('popular@example.com');
    const before = await received('popular@example.com');

    await expect(signUpAs('popular@example.com')).resolves.toBe('check-email');

    expect(await received('popular@example.com')).toBe(before);
  });
});

describe('the answer to a signup', () => {
  it('says the email could not be sent for every kind of email alike', async () => {
    const emails = await threeKinds('down');
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await breakTheSender(outbox);

    const answers = await Promise.all(emails.map((email) => signUpAs(email)));

    expect(answers).toStrictEqual(['email-not-sent', 'email-not-sent', 'email-not-sent']);
  });

  it('is the same for every kind of email when the count is full and sending fails', async () => {
    const emails = await threeKinds('full-down');
    await Promise.all(emails.map((email) => fillTheCount(email)));
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await breakTheSender(outbox);

    const answers = await Promise.all(emails.map((email) => signUpAs(email)));

    expect(answers).toStrictEqual(['check-email', 'check-email', 'check-email']);
  });

  it('refuses "Try again" above the limit for every kind of email alike', async () => {
    const emails = await threeKinds('retry');
    await Promise.all(emails.map((email) => fillTheCount(email)));

    const answers = await Promise.all(
      emails.map((email) => signUp({ name: 'Ada', email, password, again: true }, visitor())),
    );

    const refused = 'too-many-for-an-hour';
    expect(answers).toStrictEqual([refused, refused, refused]);
  });

  // Two at once both find the email free, and only one can save its User.
  it('is the same for two signups sent at once, for every kind of email', async () => {
    const emails = await threeKinds('double');

    const answers = await Promise.all(
      emails.map((email) => Promise.all([signUpAs(email), signUpAs(email)])),
    );

    const both = ['check-email', 'check-email'];
    expect(answers).toStrictEqual([both, both, both]);
    // A new or unconfirmed email is never told that it has an account.
    const [newEmail = '', unconfirmed = ''] = emails;
    const sent = [
      ...(await emailsOnceSent(outbox, newEmail)),
      ...(await emailsOnceSent(outbox, unconfirmed)),
    ];
    expect(sent.join('')).not.toContain('You already have an account');
  });

  // Half a second is what Better Auth holds a confirmation email's answer for.
  it('takes at least half a second for every kind of email', async () => {
    const emails = await threeKinds('held');

    const times = await Promise.all(
      emails.map(async (email) => {
        const started = performance.now();
        await signUpAs(email);
        return performance.now() - started;
      }),
    );

    expect(Math.min(...times)).toBeGreaterThanOrEqual(495);
  });

  it('waits as long for every kind of email when sending is slow', async () => {
    const emails = await threeKinds('slow');
    slowSender(1500);

    const times = await Promise.all(
      emails.map(async (email) => {
        const started = performance.now();
        await signUpAs(email);
        return performance.now() - started;
      }),
    );

    expect(Math.min(...times)).toBeGreaterThanOrEqual(1495);
  });
});
