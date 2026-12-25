// The limits on login, signup and email attempts.
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { backgroundWork, emailsOnceSent } from '../../test/background.ts';
import { signedIn } from '../../test/users.ts';
import { from, visitor } from '../../test/visitor.ts';
import { database } from '../database/database.ts';
import { attempts, users } from '../database/schema.ts';
import { readSettings } from '../settings/settings.ts';
import { logIn, resendConfirmation, signUp } from './accounts.ts';
import { auth } from './auth.ts';

// The folder that test/database-setup.ts set up for this file.
const { outbox } = readSettings().email as { outbox: string };

/** The one `test/users.ts` signs up with. */
const password = 'correct horse battery';
const wrong = 'not the password';

async function signedUpAndConfirmed(email: string): Promise<void> {
  await signedIn('Ada', email);
}

function atOnce<Answer>(
  times: number,
  attempt: (index: number) => Promise<Answer>,
): Promise<Answer[]> {
  return Promise.all(Array.from({ length: times }, (_, index) => attempt(index)));
}

/** How many times each answer came back. */
function tally(answers: string[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const answer of answers) {
    counts[answer] = (counts[answer] ?? 0) + 1;
  }
  return counts;
}

function wrongLogin(email: string, headers: Headers): ReturnType<typeof logIn> {
  return logIn({ email, password: wrong }, headers);
}

/** The answers to the same thing tried again and again, one attempt after another. */
async function inTurn<Answer>(times: number, attempt: () => Promise<Answer>): Promise<Answer[]> {
  const answers: Answer[] = [];
  for (let tried = 0; tried < times; tried += 1) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- one after another is the point
    answers.push(await attempt());
  }
  return answers;
}

function at(time: string): void {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(time) });
}

// Each test here hashes dozens of passwords, and hashing is slow on purpose.
vi.setConfig({ testTimeout: 30_000 });

afterEach(async () => {
  await backgroundWork();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('wrong passwords for one email from one network address', () => {
  it('are refused after 10 in 15 minutes, and counted again after that', async () => {
    const attacker = from('203.0.113.1');
    at('2026-03-01T10:00:00Z');

    await expect(
      inTurn(10, () => wrongLogin('guessed@example.com', attacker)),
    ).resolves.toStrictEqual(Array.from({ length: 10 }, () => 'wrong-credentials'));
    await expect(wrongLogin('Guessed@Example.com', attacker)).resolves.toBe('too-many-for-minutes');

    at('2026-03-01T10:14:59Z');
    await expect(wrongLogin('guessed@example.com', attacker)).resolves.toBe('too-many-for-minutes');
    at('2026-03-01T10:15:00Z');
    await expect(wrongLogin('guessed@example.com', attacker)).resolves.toBe('wrong-credentials');
  });

  it('lock out nobody else', async () => {
    await inTurn(11, () => wrongLogin('shared@example.com', from('203.0.113.2')));

    await expect(wrongLogin('shared@example.com', visitor())).resolves.toBe('wrong-credentials');
    await expect(wrongLogin('other@example.com', from('203.0.113.2'))).resolves.toBe(
      'wrong-credentials',
    );
  });

  it('are still 10 when they all arrive at once', async () => {
    const attacker = visitor();
    // Off a multiple of the pool's 5 connections, so that a race can't land on 10 by luck.
    await inTurn(3, () => wrongLogin('hammered@example.com', attacker));

    const answers = await atOnce(30, () => wrongLogin('hammered@example.com', attacker));

    expect(tally(answers)).toStrictEqual({ 'wrong-credentials': 7, 'too-many-for-minutes': 23 });
  });
});

function claiming(address: string): Headers {
  return new Headers({ 'x-forwarded-for': address });
}

describe("a visitor's network address", () => {
  it("is read from Vercel's header only, whatever else the visitor sends", async () => {
    let requests = 0;
    const faked = (): Headers => {
      requests += 1;
      const fake = `198.51.100.${requests}`;
      return new Headers({
        'x-vercel-forwarded-for': '203.0.113.3',
        'x-forwarded-for': fake,
        'x-real-ip': fake,
        forwarded: `for=${fake}`,
        'cf-connecting-ip': fake,
        'true-client-ip': fake,
      });
    };

    const answers = await inTurn(11, () => wrongLogin('faked@example.com', faked()));

    expect(answers.at(-1)).toBe('too-many-for-minutes');
  });

  it('is the same for everyone where that header is missing, so the limits stay on', async () => {
    const first = await inTurn(10, () =>
      wrongLogin('headerless@example.com', claiming('198.51.100.200')),
    );
    expect(tally(first)).toStrictEqual({ 'wrong-credentials': 10 });

    await expect(wrongLogin('headerless@example.com', claiming('198.51.100.201'))).resolves.toBe(
      'too-many-for-minutes',
    );
    await expect(wrongLogin('headerless@example.com', new Headers())).resolves.toBe(
      'too-many-for-minutes',
    );
  });
});

describe('what is stored', () => {
  it('gives away no email, password or address', async () => {
    const careless = from('203.0.113.4');
    await logIn({ email: 'secret.person@example.com', password: wrong }, careless);
    // A password typed into the wrong field.
    await logIn({ email: 'hunter2-hunter2', password: wrong }, careless);

    const stored = JSON.stringify(await database.select().from(attempts));

    expect(stored).toContain('expiresAt');
    expect(stored).not.toMatch(/secret\.person|hunter2|not the password|203\.0\./u);
  });

  it('is deleted by the next attempt once it no longer counts', async () => {
    at('2040-01-01T10:00:00Z');
    await inTurn(3, () => wrongLogin('old@example.com', visitor()));
    at('2040-01-01T10:15:00Z');

    await wrongLogin('new@example.com', visitor());

    // What is left is that one attempt's two counts.
    await expect(database.$count(attempts)).resolves.toBe(2);
  });
});

describe('wrong passwords from one network address, all emails together', () => {
  it('are refused after 50, also when they arrive at once', async () => {
    const attacker = visitor();
    await inTurn(3, () => wrongLogin('first-try@example.com', attacker));

    const answers = await atOnce(70, (index) =>
      wrongLogin(`sprayed-${index % 14}@example.com`, attacker),
    );

    expect(tally(answers)).toStrictEqual({ 'wrong-credentials': 47, 'too-many-for-minutes': 23 });
    await expect(wrongLogin('one-more@example.com', attacker)).resolves.toBe(
      'too-many-for-minutes',
    );
    await expect(wrongLogin('one-more@example.com', visitor())).resolves.toBe('wrong-credentials');
  });
});

function signUpAs(email: string, headers: Headers): ReturnType<typeof signUp> {
  return signUp({ name: 'Ada', email, password }, headers);
}

describe('signups from one network address', () => {
  it('are refused after 10 in an hour, without hashing the password or making a User', async () => {
    const crowd = visitor();
    at('2026-03-01T10:00:00Z');
    const first = await inTurn(10, () => signUpAs('many@example.com', crowd));
    expect(tally(first)).toStrictEqual({ 'check-email': 10 });
    const { password: passwords } = await auth.$context;
    const hashed = vi.spyOn(passwords, 'hash');

    at('2026-03-01T10:59:00Z');
    await expect(signUpAs('eleventh@example.com', crowd)).resolves.toBe('too-many-for-an-hour');
    expect(hashed).not.toHaveBeenCalled();
    await expect(database.$count(users, eq(users.email, 'eleventh@example.com'))).resolves.toBe(0);
    await expect(signUpAs('eleventh@example.com', visitor())).resolves.toBe('check-email');

    at('2026-03-01T11:00:00Z');
    await expect(signUpAs('twelfth@example.com', crowd)).resolves.toBe('check-email');
  });

  it('are still 10 when they all arrive at once', async () => {
    const crowd = visitor();
    await inTurn(3, () => signUpAs('early-bird@example.com', crowd));

    const answers = await atOnce(25, (index) => signUpAs(`rush-${index}@example.com`, crowd));

    expect(tally(answers)).toStrictEqual({ 'check-email': 7, 'too-many-for-an-hour': 18 });
  });

  it('are answered the same whether or not the email has an account', async () => {
    await signedUpAndConfirmed('member@example.com');
    const member = visitor();
    const stranger = visitor();

    const forAMember = await inTurn(12, () => signUpAs('member@example.com', member));
    const forAStranger = await inTurn(12, () => signUpAs('stranger@example.com', stranger));

    expect(forAMember).toStrictEqual(forAStranger);
    expect(tally(forAMember)).toStrictEqual({ 'check-email': 10, 'too-many-for-an-hour': 2 });
  });
});

/** How many emails the address has had. */
async function received(email: string): Promise<number> {
  const emails = await emailsOnceSent(outbox, email);
  return emails.length;
}

/** The answers to six requests for a new link, made at once. */
async function sixResends(email: string): Promise<Record<string, number>> {
  return tally(await atOnce(6, () => resendConfirmation(email)));
}

describe('confirmation emails to one email', () => {
  it('are refused after 5 in an hour, whoever asks', async () => {
    at('2026-03-01T10:00:00Z');
    await signUpAs('popular@example.com', visitor());

    const resent = await inTurn(4, () => resendConfirmation('Popular@Example.com'));
    expect(tally(resent)).toStrictEqual({ 'check-email': 4 });
    await expect(resendConfirmation('popular@example.com')).resolves.toBe('too-many-for-an-hour');
    expect(await received('popular@example.com')).toBe(5);

    at('2026-03-01T11:00:00Z');
    await expect(resendConfirmation('popular@example.com')).resolves.toBe('check-email');
  });

  it('are still 5 when they are all asked for at once', async () => {
    await signUpAs('flooded@example.com', visitor());

    const answers = await atOnce(20, () => resendConfirmation('flooded@example.com'));

    expect(tally(answers)).toStrictEqual({ 'check-email': 4, 'too-many-for-an-hour': 16 });
    expect(await received('flooded@example.com')).toBe(5);
  });

  it('are answered the same whether or not the email has an account', async () => {
    at('2026-03-01T08:00:00Z');
    await signUpAs('unconfirmed-holder@example.com', visitor());
    await signedUpAndConfirmed('confirmed-holder@example.com');
    // Two hours on, nothing is counted for any of these.
    at('2026-03-01T10:00:00Z');
    const emails = ['unconfirmed-holder', 'confirmed-holder', 'nobody'].map(
      (name) => `${name}@example.com`,
    );
    const fiveOfSix = { 'check-email': 5, 'too-many-for-an-hour': 1 };

    await expect(Promise.all(emails.map((email) => sixResends(email)))).resolves.toStrictEqual([
      fiveOfSix,
      fiveOfSix,
      fiveOfSix,
    ]);

    // Signing up counts one too, for a new email and a taken one alike.
    at('2026-03-01T12:00:00Z');
    const fourOfSix = { 'check-email': 4, 'too-many-for-an-hour': 2 };
    const afterSigningUp = emails.map(async (email) => {
      await signUpAs(email, visitor());
      return sixResends(email);
    });
    await expect(Promise.all(afterSigningUp)).resolves.toStrictEqual([
      fourOfSix,
      fourOfSix,
      fourOfSix,
    ]);
  });

  it('never stop a first signup, which is the first email the address gets', async () => {
    await inTurn(5, () => resendConfirmation('coming@example.com'));

    await expect(signUpAs('coming@example.com', visitor())).resolves.toBe('check-email');

    expect(await received('coming@example.com')).toBe(1);
    await expect(resendConfirmation('coming@example.com')).resolves.toBe('too-many-for-an-hour');
  });
});

/** Signs up, logs in with that password, then asks for links until refused. */
async function probe(email: string): Promise<string[]> {
  await signUp({ name: 'Eve', email, password: wrong }, visitor());
  await wrongLogin(email, visitor());
  await backgroundWork();
  return inTurn(6, () => resendConfirmation(email));
}

// Nothing here may differ from a wrong password, or signing up with someone's
// email and then logging in would show whether it has a confirmed account.
describe('logging in with an email that is not confirmed', () => {
  it('is counted and refused like a wrong password', async () => {
    await signUpAs('waiting@example.com', visitor());
    const owner = visitor();

    const answers = await inTurn(12, () =>
      logIn({ email: 'waiting@example.com', password }, owner),
    );

    expect(tally(answers)).toStrictEqual({ 'wrong-credentials': 10, 'too-many-for-minutes': 2 });
  });

  it('sends at most 5 links in an hour', async () => {
    at('2026-03-01T10:00:00Z');
    await signUpAs('often@example.com', visitor());

    await inTurn(8, () => logIn({ email: 'often@example.com', password }, visitor()));

    // The signup's own email, and 5.
    expect(await received('often@example.com')).toBe(6);
    at('2026-03-01T11:00:00Z');
    await logIn({ email: 'often@example.com', password }, visitor());
    expect(await received('often@example.com')).toBe(7);
  });

  it('leaves as many "Try again"s as when the email has a confirmed account', async () => {
    at('2026-03-01T08:00:00Z');
    await signedUpAndConfirmed('theirs@example.com');
    at('2026-03-01T10:00:00Z');

    const taken = await probe('theirs@example.com');
    const free = await probe('unused@example.com');

    expect(free).toStrictEqual(taken);
    expect(tally(taken)).toStrictEqual({ 'check-email': 4, 'too-many-for-an-hour': 2 });
  });
});

describe('a successful login', () => {
  it('clears the count for that email and address, and is not counted', async () => {
    const owner = visitor();
    await signedUpAndConfirmed('forgetful@example.com');
    const right = (): ReturnType<typeof logIn> =>
      logIn({ email: 'Forgetful@example.com', password }, owner);
    const fail = (email: string): ReturnType<typeof logIn> => wrongLogin(email, owner);

    // 49 wrong passwords from this address, 9 of them for this email.
    await inTurn(9, () => fail('forgetful@example.com'));
    await atOnce(40, (index) => fail(`typo-${index % 8}@example.com`));
    await expect(inTurn(3, right)).resolves.toStrictEqual(['logged-in', 'logged-in', 'logged-in']);

    // The count for this email starts again, and the address still has room for one.
    await expect(fail('forgetful@example.com')).resolves.toBe('wrong-credentials');
    await expect(fail('forgetful@example.com')).resolves.toBe('too-many-for-minutes');
  });

  it('can be followed by another 10 wrong passwords', async () => {
    const owner = visitor();
    await signedUpAndConfirmed('again@example.com');
    await inTurn(9, () => wrongLogin('again@example.com', owner));

    await logIn({ email: 'again@example.com', password }, owner);

    await expect(atOnce(11, () => wrongLogin('again@example.com', owner))).resolves.toSatisfy(
      (answers: string[]) => tally(answers)['wrong-credentials'] === 10,
    );
  });
});

describe('a refused login', () => {
  it('does not check the password, and lets nobody in with the right one', async () => {
    const guesser = visitor();
    await signedUpAndConfirmed('target@example.com');
    await inTurn(10, () => wrongLogin('target@example.com', guesser));
    const { password: passwords } = await auth.$context;
    const verified = vi.spyOn(passwords, 'verify');
    const hashed = vi.spyOn(passwords, 'hash');

    await expect(logIn({ email: 'target@example.com', password }, guesser)).resolves.toBe(
      'too-many-for-minutes',
    );
    expect(verified).not.toHaveBeenCalled();
    expect(hashed).not.toHaveBeenCalled();
  });

  it('is answered the same whether or not the email has an account', async () => {
    await signedUpAndConfirmed('real@example.com');
    const atReal = visitor();
    const atImaginary = visitor();

    const real = await inTurn(12, () => wrongLogin('real@example.com', atReal));
    const imaginary = await inTurn(12, () => wrongLogin('imaginary@example.com', atImaginary));

    expect(real).toStrictEqual(imaginary);
    expect(tally(real)).toStrictEqual({ 'wrong-credentials': 10, 'too-many-for-minutes': 2 });
  });
});
