import { Client } from 'pg';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { backgroundWork } from '../../test/background.ts';
import { openLink } from '../../test/links.ts';
import { emailsTo, linkSentTo } from '../../test/outbox.ts';
import { breakTheSender, fixTheSender, slowSender } from '../../test/sender.ts';
import { visitor } from '../../test/visitor.ts';
import { readSettings } from '../settings/settings.ts';
import * as accounts from './accounts.ts';

const { currentUser, logOut, resendConfirmation } = accounts;

// Each call comes from an address of its own, so that no limit by address is met here.
function signUp(input: Parameters<typeof accounts.signUp>[0]): ReturnType<typeof accounts.signUp> {
  return accounts.signUp(input, visitor());
}

function logIn(input: Parameters<typeof accounts.logIn>[0]): ReturnType<typeof accounts.logIn> {
  return accounts.logIn(input, visitor());
}

const password = 'correct horse battery';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// The folder that test/database-setup.ts set up for this file.
const { outbox } = readSettings().email as { outbox: string };

async function signUpAndConfirm(email: string): Promise<Headers> {
  await signUp({ name: 'Ada', email, password });
  const { cookies } = await openLink(await linkSentTo(outbox, email));
  return cookies;
}

async function query(sql: string): Promise<unknown[]> {
  const client = new Client({ connectionString: readSettings().databaseUrl });
  await client.connect();
  const { rows } = await client.query<Record<string, unknown>>(sql);
  await client.end();
  return rows;
}

afterEach(async () => {
  await backgroundWork();
  fixTheSender(outbox);
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('signing up', () => {
  it('emails a confirmation link and leaves the User logged out until they open it', async () => {
    await expect(signUp({ name: 'Ada', email: 'ada@example.com', password })).resolves.toBe(
      'check-email',
    );

    expect(await emailsTo(outbox, 'ada@example.com')).toHaveLength(1);
    await expect(logIn({ email: 'ada@example.com', password })).resolves.not.toBe('logged-in');
  });

  it('stores the email in lowercase and gives the User a UUID', async () => {
    await signUp({ name: 'Grace', email: 'Grace.Hopper@Example.COM', password });
    const { cookies } = await openLink(await linkSentTo(outbox, 'grace.hopper@example.com'));

    const user = await currentUser(cookies);
    expect(user).toMatchObject({ name: 'Grace', email: 'grace.hopper@example.com' });
    expect(user?.id).toMatch(uuid);
  });

  it('refuses a password under 8 characters and accepts one of 8', async () => {
    await expect(
      signUp({ name: 'Short', email: 'short@example.com', password: '1234567' }),
    ).rejects.toThrow(/password/iu);
    expect(await emailsTo(outbox, 'short@example.com')).toHaveLength(0);

    await expect(
      signUp({ name: 'Short', email: 'short@example.com', password: '12345678' }),
    ).resolves.toBe('check-email');
  });

  it('says when the confirmation email could not be sent, and logs it', async () => {
    const log = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await breakTheSender(outbox);

    await expect(signUp({ name: 'Alan', email: 'alan@example.com', password })).resolves.toBe(
      'email-not-sent',
    );
    expect(log.mock.calls.join('\n')).toContain('Could not send');
  });

  it('calls only a failed send "not sent": any other failure is passed on', async () => {
    await signUp({ name: 'Ada', email: 'broken@example.com', password });
    await query('alter table users rename to users_away');
    onTestFinished(async () => {
      await query('alter table users_away rename to users');
    });

    await expect(signUp({ name: 'Ada', email: 'broken@example.com', password })).rejects.toThrow(
      /users/u,
    );
  });

  it('saves nothing when part of the signup fails', async () => {
    await query(`create function refuse() returns trigger language plpgsql as
      $$ begin raise exception 'no accounts today'; end $$`);
    await query('create trigger refuse before insert on accounts execute function refuse()');

    await expect(signUp({ name: 'Half', email: 'half@example.com', password })).rejects.toThrow(
      /accounts/u,
    );

    await query('drop trigger refuse on accounts');
    await expect(
      query(`select 1 from users where email = 'half@example.com'`),
    ).resolves.toHaveLength(0);
  });
});

// Only an unconfirmed account gets this email, so nothing about sending it may
// reach the answer.
describe('asking for a new confirmation link', () => {
  it('sends one that works', async () => {
    await signUp({ name: 'Ada', email: 'again@example.com', password });

    await expect(resendConfirmation('Again@example.com')).resolves.toBe('check-email');

    await backgroundWork();
    expect(await emailsTo(outbox, 'again@example.com')).toHaveLength(2);
    const { cookies } = await openLink(await linkSentTo(outbox, 'again@example.com'));
    await expect(currentUser(cookies)).resolves.toMatchObject({ email: 'again@example.com' });
  });

  it('answers the same when the email cannot be sent, and logs it', async () => {
    await signUp({ name: 'Ada', email: 'down@example.com', password });
    const log = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await breakTheSender(outbox);

    await expect(resendConfirmation('down@example.com')).resolves.toBe('check-email');
    await expect(resendConfirmation('nobody-down@example.com')).resolves.toBe('check-email');

    await backgroundWork();
    expect(log.mock.calls.join('\n')).toContain('Could not send');
  });

  it('does not wait for the email to be sent', async () => {
    await signUp({ name: 'Ada', email: 'slow@example.com', password });
    slowSender(3000);

    const started = performance.now();
    await resendConfirmation('slow@example.com');

    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe('the confirmation link', () => {
  it('logs the User in on a device that did not sign up, and lands on the confirmation page', async () => {
    await signUp({ name: 'Ada', email: 'device@example.com', password });

    const { location, cookies } = await openLink(await linkSentTo(outbox, 'device@example.com'));

    expect(location).toBe('/confirmation');
    await expect(currentUser(cookies)).resolves.toMatchObject({ email: 'device@example.com' });
  });

  it('works for 24 hours', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-01T10:00:00Z') });
    await signUp({ name: 'Ada', email: 'early@example.com', password });
    await signUp({ name: 'Ada', email: 'late@example.com', password });

    vi.setSystemTime(new Date('2026-03-02T09:59:00Z'));
    const inTime = await openLink(await linkSentTo(outbox, 'early@example.com'));
    await expect(currentUser(inTime.cookies)).resolves.not.toBeNull();

    vi.setSystemTime(new Date('2026-03-02T10:01:00Z'));
    const tooLate = await openLink(await linkSentTo(outbox, 'late@example.com'));
    expect(tooLate.location).toBe('/confirmation?error=TOKEN_EXPIRED');
    await expect(currentUser(tooLate.cookies)).resolves.toBeNull();
    await expect(logIn({ email: 'late@example.com', password })).resolves.toBe('wrong-credentials');
  });
});

describe('logging in', () => {
  it('lets a confirmed User in, whatever the capitals in the email', async () => {
    await signUpAndConfirm('confirmed@example.com');

    await expect(logIn({ email: 'Confirmed@Example.com', password })).resolves.toBe('logged-in');
  });

  it('refuses a wrong password or an unknown email without sending anything', async () => {
    await signUp({ name: 'Ada', email: 'wrong@example.com', password });

    await expect(logIn({ email: 'wrong@example.com', password: 'not it at all' })).resolves.toBe(
      'wrong-credentials',
    );
    await expect(logIn({ email: 'nobody@example.com', password })).resolves.toBe(
      'wrong-credentials',
    );

    await backgroundWork();
    expect(await emailsTo(outbox, 'wrong@example.com')).toHaveLength(1);
    expect(await emailsTo(outbox, 'nobody@example.com')).toHaveLength(0);
  });

  // Otherwise, signing up with someone's email and then logging in with that
  // password would show whether the email has a confirmed account.
  it('answers an unconfirmed email as a wrong password, and sends it a new link', async () => {
    await signUp({ name: 'Ada', email: 'unconfirmed@example.com', password });

    await expect(logIn({ email: 'Unconfirmed@example.com', password })).resolves.toBe(
      'wrong-credentials',
    );

    await backgroundWork();
    expect(await emailsTo(outbox, 'unconfirmed@example.com')).toHaveLength(2);
  });

  it('answers the same when the new link cannot be sent, and logs it', async () => {
    await signUp({ name: 'Ada', email: 'no-link@example.com', password });
    const log = vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await breakTheSender(outbox);

    await expect(logIn({ email: 'no-link@example.com', password })).resolves.toBe(
      'wrong-credentials',
    );

    await backgroundWork();
    expect(log.mock.calls.join('\n')).toContain('Could not send');
  });

  it('does not wait for the new link to be sent', async () => {
    await signUp({ name: 'Ada', email: 'slow-link@example.com', password });
    slowSender(3000);

    const started = performance.now();
    await logIn({ email: 'slow-link@example.com', password });

    expect(performance.now() - started).toBeLessThan(2000);
  });
});

describe('a login', () => {
  it('ends on the server when the User signs out', async () => {
    const cookies = await signUpAndConfirm('leaving@example.com');

    await logOut(cookies);

    await expect(currentUser(cookies)).resolves.toBeNull();
  });

  it('lasts 30 days from the last renewal', async () => {
    const start = new Date('2026-03-01T10:00:00Z').getTime();
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    const used = await signUpAndConfirm('regular@example.com');
    const unused = await signUpAndConfirm('absent@example.com');

    vi.setSystemTime(start + 29 * DAY);
    await expect(currentUser(used)).resolves.not.toBeNull();

    vi.setSystemTime(start + 30 * DAY + HOUR);
    await expect(currentUser(unused)).resolves.toBeNull();

    vi.setSystemTime(start + 58 * DAY);
    await expect(currentUser(used)).resolves.not.toBeNull();

    vi.setSystemTime(start + 89 * DAY);
    await expect(currentUser(used)).resolves.toBeNull();
  });
});
