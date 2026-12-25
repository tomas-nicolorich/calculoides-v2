// Made-up data for a developer's own database. It needs the app's settings in
// the environment, as `bun run db:seed` provides them, and goes through the
// app's own code wherever the app can already do the thing.
import { randomUUID } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { database } from '../src/database/database.ts';
import { users } from '../src/database/schema.ts';
import { logOut, signUp } from '../src/server/accounts.ts';
import { createGroup } from '../src/server/groups.ts';
import { readSettings } from '../src/settings/settings.ts';
import { localDatabaseUrl } from './postgres.ts';
import { seedGoals } from './seed-goals.ts';
import { join, loggedInHeaders, setOwnIncome } from './seed-members.ts';
import { seedRecords } from './seed-records.ts';

/** Who to log in as. README.md says the same. */
export const seedLogin = { name: 'Ada', email: 'ada@example.com', password: 'local-password' };

/** The other Users, who share Groups with Ada. */
const grace = { name: 'Grace', email: 'grace@example.com' };
const alan = { name: 'Alan', email: 'alan@example.com' };

const seededGroups = [
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Example flat',
    ownerIncomeCents: 210_000,
    others: [
      { person: grace, incomeCents: 180_000 },
      { person: alan, incomeCents: 150_000 },
    ],
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Example house',
    ownerIncomeCents: 210_000,
    others: [{ person: grace, incomeCents: 200_000 }],
  },
];

/** The seed makes a User whose password is public, so it runs on this machine only. */
function refuseUnlessLocal(): void {
  const { databaseUrl, email } = readSettings();
  const local = new URL(localDatabaseUrl);
  const target = new URL(databaseUrl);
  // A `?host=` in the address would send Postgres elsewhere.
  if (target.host !== local.host || target.search !== '') {
    throw new Error(
      `The seed runs only against the local database at ${local.host}. DATABASE_URL is another.`,
    );
  }
  if (!('outbox' in email)) {
    throw new Error('The seed sends no real email. Set EMAIL_OUTBOX, not RESEND_API_KEY.');
  }
}

/** The ID of a confirmed User, who is signed up unless they already are. No screen is involved. */
export async function confirmedUser({
  name,
  email,
}: {
  name: string;
  email: string;
}): Promise<string> {
  const [known] = await database
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.email, email), eq(users.emailVerified, true)));
  // Signing up again would email them that they have an account.
  if (known !== undefined) {
    return known.id;
  }
  // An address of its own, so that seeding never uses up the developer's signups.
  const ownAddress = new Headers({ 'x-vercel-forwarded-for': randomUUID() });
  await signUp({ name, email, password: seedLogin.password }, ownAddress);
  const [user] = await database
    .update(users)
    .set({ emailVerified: true })
    .where(eq(users.email, email))
    .returning({ id: users.id });
  if (user === undefined) {
    throw new Error(`${email} was not saved.`);
  }
  return user.id;
}

async function seedGroup(
  headers: Headers,
  ownerId: string,
  group: (typeof seededGroups)[number],
): Promise<void> {
  const { id, name } = group;
  if ((await createGroup(headers, { id, name })) === 'refused') {
    throw new Error(`Another User has the Group ${id}.`);
  }
  await setOwnIncome(headers, id, { userId: ownerId, incomeCents: group.ownerIncomeCents });
  for (const { person, incomeCents } of group.others) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- they join one after another, in this order
    await confirmedUser(person);
    const answering = { email: person.email, password: seedLogin.password, incomeCents };
    // oxlint-disable-next-line eslint/no-await-in-loop -- they join one after another, in this order
    await join(headers, id, answering);
  }
}

/** Fills the local database with made-up data. Running it again adds nothing. */
export async function seed(): Promise<void> {
  refuseUnlessLocal();
  const ownerId = await confirmedUser(seedLogin);
  const headers = await loggedInHeaders(seedLogin.email, seedLogin.password);
  for (const group of seededGroups) {
    // oxlint-disable-next-line eslint/no-await-in-loop -- the Groups are listed in this order
    await seedGroup(headers, ownerId, group);
  }
  // The first Group has something to review. The other stays empty.
  await seedRecords(headers, seededGroups[0]?.id ?? '');
  await seedGoals(headers, seededGroups[0]?.id ?? '');
  await logOut(headers);
}
