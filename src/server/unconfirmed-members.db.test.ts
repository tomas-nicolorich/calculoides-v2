// An unconfirmed User with a Member row, as the import can leave one. A signup
// that nobody confirmed gives way to a new one, but this User stays: the Group
// has a Member for them.
import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emailsSentTo, forgetAttempts, linkFor } from '../../test/answers.ts';
import { backgroundWork } from '../../test/background.ts';
import { openLink } from '../../test/links.ts';
import { linkSentTo } from '../../test/outbox.ts';
import { breakTheSender, fixTheSender } from '../../test/sender.ts';
import { outbox, signedIn } from '../../test/users.ts';
import { visitor } from '../../test/visitor.ts';
import { database } from '../database/database.ts';
import { accounts, groups, members, users } from '../database/schema.ts';
import { currentUser, logIn, resendConfirmation, signUp } from './accounts.ts';
import { signUpByInvitation } from './invitation-answers.ts';
import { changeEmail } from './profile.ts';

// Made by Postgres's own `crypt`, from 'abc123'.
const oldPassword = 'abc123';
const oldHash = '$2a$10$ViPAmIotktbzbx2S7wdxiebjA6c8L1wCGohJ.v3nJHXBhmU6oMrHe';
const another = 'another password';

async function unconfirmedMember(email: string): Promise<string> {
  const [user] = await database
    .insert(users)
    .values({ name: 'Cleo', email })
    .returning({ id: users.id });
  const [group] = await database
    .insert(groups)
    .values({ name: 'Flat' })
    .returning({ id: groups.id });
  const userId = user?.id ?? '';
  await database
    .insert(accounts)
    .values({ userId, accountId: userId, providerId: 'credential', password: oldHash });
  await database.insert(members).values({ userId, groupId: group?.id ?? '' });
  return userId;
}

/** The User of an email and their password, as saved. */
function saved(email: string) {
  return database
    .select({
      id: users.id,
      name: users.name,
      confirmed: users.emailVerified,
      password: accounts.password,
    })
    .from(users)
    .innerJoin(accounts, eq(accounts.userId, users.id))
    .where(eq(users.email, email));
}

function signUpAs(email: string): ReturnType<typeof signUp> {
  return signUp({ name: 'Mallory', email, password: another }, visitor());
}

function logInAs(email: string, password: string): ReturnType<typeof logIn> {
  return logIn({ email, password }, visitor());
}

// Passwords are slow to hash on purpose, and every signup answers after half a second.
vi.setConfig({ testTimeout: 30_000 });

beforeEach(forgetAttempts);

afterEach(async () => {
  await backgroundWork();
  fixTheSender(outbox);
  vi.restoreAllMocks();
});

describe("signing up with an unconfirmed Member's email", () => {
  it('keeps the User, their name and password, and emails a confirmation link', async () => {
    const userId = await unconfirmedMember('kept@example.com');

    await expect(signUpAs('Kept@example.com')).resolves.toBe('check-email');

    await expect(saved('kept@example.com')).resolves.toStrictEqual([
      { id: userId, name: 'Cleo', confirmed: false, password: oldHash },
    ]);
    const { cookies } = await openLink(await linkSentTo(outbox, 'kept@example.com'));
    await expect(currentUser(cookies)).resolves.toMatchObject({ id: userId, name: 'Cleo' });
    await expect(logInAs('kept@example.com', another)).resolves.toBe('wrong-credentials');
    await expect(logInAs('kept@example.com', oldPassword)).resolves.toBe('logged-in');
  });

  it('answers as for a new email when no more links may be sent', async () => {
    await unconfirmedMember('full@example.com');
    for (let asked = 0; asked < 5; asked += 1) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await resendConfirmation('full@example.com');
    }
    await backgroundWork();
    const before = await emailsSentTo('full@example.com');

    await expect(signUpAs('full@example.com')).resolves.toBe('check-email');

    await backgroundWork();
    await expect(emailsSentTo('full@example.com')).resolves.toHaveLength(before.length);
    await expect(saved('full@example.com')).resolves.toMatchObject([{ password: oldHash }]);
  });

  it('answers as for a new email when the email cannot be sent', async () => {
    await unconfirmedMember('down@example.com');
    vi.spyOn(process.stderr, 'write').mockReturnValue(true);
    await breakTheSender(outbox);

    await expect(signUpAs('down@example.com')).resolves.toBe('email-not-sent');
  });

  it('emails the same link to a signup through an Invitation, and changes nothing', async () => {
    const userId = await unconfirmedMember('invited@example.com');
    const { token } = await linkFor('invited@example.com');
    const answer = { token, name: 'Mallory', password: another };

    await expect(signUpByInvitation(visitor(), answer)).resolves.toBe('check-email');

    await expect(saved('invited@example.com')).resolves.toStrictEqual([
      { id: userId, name: 'Cleo', confirmed: false, password: oldHash },
    ]);
    const { cookies } = await openLink(await linkSentTo(outbox, 'invited@example.com'));
    await expect(currentUser(cookies)).resolves.toMatchObject({ id: userId });
  });
});

describe("changing to an unconfirmed Member's email", () => {
  it('changes and sends nothing, and answers as for a free address', async () => {
    const userId = await unconfirmedMember('held@example.com');
    const device = await signedIn('Ada', 'mover@example.com');
    const input = { email: 'held@example.com', currentPassword: 'correct horse battery' };

    await expect(changeEmail(device, input)).resolves.toBe('check-email');

    await expect(emailsSentTo('held@example.com')).resolves.toHaveLength(0);
    await expect(saved('held@example.com')).resolves.toMatchObject([{ id: userId }]);
  });
});
