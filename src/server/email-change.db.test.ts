import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { emailsTo, linkSentTo } from '../../test/outbox.ts';
import { signedIn } from '../../test/users.ts';
import { visitor } from '../../test/visitor.ts';
import { readSettings } from '../settings/settings.ts';
import { currentUser, logIn, signUp } from './accounts.ts';
import { handleAuthRequest } from './auth.ts';
import { changeEmail } from './profile.ts';

const password = 'correct horse battery';
const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

// The folder that test/database-setup.ts set up for this file.
const { outbox } = readSettings().email as { outbox: string };

function canLogIn(email: string): ReturnType<typeof logIn> {
  return logIn({ email, password }, visitor());
}

/** Opens the newest link sent to an address, in a browser that isn't logged in. */
async function openLinkSentTo(address: string): Promise<string> {
  const response = await handleAuthRequest(new Request(await linkSentTo(outbox, address)));
  return response.headers.get('location') ?? '';
}

/** Makes the local sender fail: a folder can't be made inside a file. */
async function breakTheSender(): Promise<void> {
  const file = join(outbox, 'not-a-folder');
  await writeFile(file, '');
  vi.stubEnv('EMAIL_OUTBOX', join(file, 'emails'));
}

function fixTheSender(): void {
  vi.stubEnv('EMAIL_OUTBOX', outbox);
}

// Some tests sign up many Users, and hashing their passwords is slow on purpose.
vi.setConfig({ testTimeout: 30_000 });

afterEach(() => {
  fixTheSender();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('changing the email', () => {
  it('sends a link to the new address, and keeps the old email until it is opened', async () => {
    const device = await signedIn('Ada', 'first@example.com');

    await expect(changeEmail(device, 'Second@Example.com')).resolves.toBe('check-email');

    expect(await emailsTo(outbox, 'second@example.com')).toHaveLength(1);
    expect(await emailsTo(outbox, 'first@example.com')).toHaveLength(1);
    await expect(currentUser(device)).resolves.toMatchObject({ email: 'first@example.com' });
    await expect(canLogIn('first@example.com')).resolves.toBe('logged-in');

    await expect(openLinkSentTo('second@example.com')).resolves.toBe('/profile');

    await expect(currentUser(device)).resolves.toMatchObject({ email: 'second@example.com' });
    await expect(canLogIn('first@example.com')).resolves.toBe('wrong-credentials');
    await expect(canLogIn('second@example.com')).resolves.toBe('logged-in');
  });

  it('tells the old address once the email has changed', async () => {
    const device = await signedIn('Grace', 'before@example.com');
    await changeEmail(device, 'after@example.com');
    const [link] = await emailsTo(outbox, 'after@example.com');
    expect(link).toContain('Confirm your new email');

    await openLinkSentTo('after@example.com');

    const received = await emailsTo(outbox, 'before@example.com');
    expect(received).toHaveLength(2);
    expect(received.at(-1)).toContain('Your email was changed');
    expect(received.at(-1)).toContain('after@example.com');
  });

  it('answers as usual for a taken address, changes nothing and sends nothing', async () => {
    const device = await signedIn('Alan', 'mine@example.com');
    await signedIn('Barbara', 'hers@example.com');
    await signUp({ name: 'Waiting', email: 'waiting@example.com', password }, visitor());

    await expect(changeEmail(device, 'Hers@example.com')).resolves.toBe('check-email');
    await expect(changeEmail(device, 'waiting@example.com')).resolves.toBe('check-email');

    // One email each from signing up.
    expect(await emailsTo(outbox, 'hers@example.com')).toHaveLength(1);
    expect(await emailsTo(outbox, 'waiting@example.com')).toHaveLength(1);
    expect(await emailsTo(outbox, 'mine@example.com')).toHaveLength(1);
    await expect(currentUser(device)).resolves.toMatchObject({ email: 'mine@example.com' });
  });

  it('takes as long for a taken address as for an email that takes a moment to send', async () => {
    const device = await signedIn('Edsger', 'quick@example.com');
    await signedIn('Donald', 'occupied@example.com');

    const started = performance.now();
    await changeEmail(device, 'occupied@example.com');

    // Timers may fire a few milliseconds early.
    expect(performance.now() - started).toBeGreaterThanOrEqual(490);
  });

  it('says that the same address is already theirs', async () => {
    const device = await signedIn('Frances', 'same@example.com');

    await expect(changeEmail(device, ' Same@Example.com ')).resolves.toBe('same-email');

    expect(await emailsTo(outbox, 'same@example.com')).toHaveLength(1);
  });

  it('refuses what is not one email address, and anyone who is not logged in', async () => {
    const device = await signedIn('John', 'john@example.com');

    await expect(changeEmail(device, 'a@example.com, b@example.com')).rejects.toThrow(/email/u);
    await expect(changeEmail(new Headers(), 'new-john@example.com')).rejects.toThrow(/logged in/u);
    expect(await emailsTo(outbox, 'new-john@example.com')).toHaveLength(0);
  });

  it('says when the email could not be sent, and can send it again', async () => {
    const device = await signedIn('Ken', 'ken@example.com');
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await breakTheSender();

    await expect(changeEmail(device, 'kenneth@example.com')).resolves.toBe('email-not-sent');
    await expect(currentUser(device)).resolves.toMatchObject({ email: 'ken@example.com' });

    fixTheSender();
    await expect(changeEmail(device, 'kenneth@example.com')).resolves.toBe('check-email');
    expect(await emailsTo(outbox, 'kenneth@example.com')).toHaveLength(1);
  });
});

describe('the link for a new email', () => {
  it('changes the email even when the notice cannot be sent, and logs it', async () => {
    const device = await signedIn('Niklaus', 'niklaus@example.com');
    await changeEmail(device, 'wirth@example.com');
    const link = await linkSentTo(outbox, 'wirth@example.com');
    const log = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await breakTheSender();

    const response = await handleAuthRequest(new Request(link));
    fixTheSender();

    expect(response.headers.get('location')).toBe('/profile');
    expect(log.mock.calls.join('\n')).toContain('Could not send the "Your email was changed"');
    await expect(currentUser(device)).resolves.toMatchObject({ email: 'wirth@example.com' });
  });

  it('works for 24 hours', async () => {
    const start = new Date('2026-05-01T10:00:00Z').getTime();
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    const early = await signedIn('Early', 'early@example.com');
    const late = await signedIn('Late', 'late@example.com');
    await changeEmail(early, 'early-new@example.com');
    await changeEmail(late, 'late-new@example.com');

    vi.setSystemTime(start + 24 * HOUR - MINUTE);
    await expect(openLinkSentTo('early-new@example.com')).resolves.toBe('/profile');
    vi.setSystemTime(start + 24 * HOUR + MINUTE);
    await expect(openLinkSentTo('late-new@example.com')).resolves.toBe(
      '/profile?error=TOKEN_EXPIRED',
    );

    await expect(currentUser(early)).resolves.toMatchObject({ email: 'early-new@example.com' });
    await expect(currentUser(late)).resolves.toMatchObject({ email: 'late@example.com' });
  });

  it('sends the User to Profile when the address has been taken, and logs no values', async () => {
    const device = await signedIn('Slow', 'slow@example.com');
    await changeEmail(device, 'wanted@example.com');
    const link = await linkSentTo(outbox, 'wanted@example.com');
    await signUp({ name: 'Quick', email: 'wanted@example.com', password }, visitor());
    const log = vi.spyOn(process.stderr, 'write').mockReturnValue(true);

    const response = await handleAuthRequest(new Request(link));

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/profile?error=EMAIL_NOT_CHANGED');
    expect(log.mock.calls.join('\n')).toContain('An email link failed.');
    expect(log.mock.calls.join('\n')).not.toContain('wanted@example.com');
    await expect(currentUser(device)).resolves.toMatchObject({ email: 'slow@example.com' });
  });
});

describe('limits on changing the email', () => {
  it('allows five changes an hour per User', async () => {
    const start = new Date('2026-04-01T10:00:00Z').getTime();
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    const device = await signedIn('Leslie', 'leslie@example.com');

    const outcomes = await Promise.all(
      [1, 2, 3, 4, 5, 6].map((number) => changeEmail(device, `leslie-${number}@example.com`)),
    );
    expect(outcomes.filter((outcome) => outcome === 'check-email')).toHaveLength(5);
    expect(outcomes.filter((outcome) => outcome === 'too-many-for-an-hour')).toHaveLength(1);

    vi.setSystemTime(start + HOUR + MINUTE);
    await expect(changeEmail(device, 'leslie-7@example.com')).resolves.toBe('check-email');
  });

  it('allows five an hour to one address, from any User, taken or not', async () => {
    await signedIn('Tony', 'popular@example.com');
    const names = ['one', 'two', 'three', 'four', 'five', 'six'];
    const devices = await Promise.all(
      names.map((name) => signedIn(name, `asker-${name}@example.com`)),
    );

    for (const address of ['popular@example.com', 'stranger@example.com']) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one address after the other
      const outcomes = await Promise.all(devices.map((device) => changeEmail(device, address)));
      expect(outcomes.filter((outcome) => outcome === 'check-email')).toHaveLength(5);
      expect(outcomes.filter((outcome) => outcome === 'too-many-for-an-hour')).toHaveLength(1);
    }
    expect(await emailsTo(outbox, 'stranger@example.com')).toHaveLength(5);
    // These counts are apart from the confirmation emails', so signing up still works.
    await expect(
      signUp({ name: 'New', email: 'stranger@example.com', password }, visitor()),
    ).resolves.toBe('check-email');
  });
});
