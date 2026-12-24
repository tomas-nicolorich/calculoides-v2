// The made-up data of `bun run db:seed`, on a throwaway database.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { seed, seedLogin } from '../../scripts/seed-data.ts';
import { database } from '../database/database.ts';
import {
  groups,
  invitations,
  members,
  periodMembers,
  periods,
  sessions,
  users,
} from '../database/schema.ts';
import { readSettings } from '../settings/settings.ts';
import { auth } from './auth.ts';
import { myGroups } from './groups.ts';

/** Logs in as the README says to. */
async function seededBrowser(): Promise<Headers> {
  const { email, password } = seedLogin;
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

async function rows(): Promise<number[]> {
  const tables = [users, groups, members, invitations, periods, periodMembers, sessions];
  const counts = await Promise.all(tables.map((table) => database.$count(table)));
  return counts;
}

// What test/database-setup.ts set up for this file.
const settings = readSettings();
const { outbox } = settings.email as { outbox: string };

afterEach(() => {
  vi.stubEnv('DATABASE_URL', settings.databaseUrl);
  vi.stubEnv('EMAIL_OUTBOX', outbox);
  vi.stubEnv('RESEND_API_KEY', '');
});

describe('the seed', () => {
  it('makes a User who can log in and sees Groups with Members and incomes', async () => {
    await seed();

    const mine = await myGroups(await seededBrowser());
    expect(
      mine.map((group) => ({
        name: group.name,
        role: group.role,
        members: group.members.map((member) => member.name),
        totalIncomeCents: group.totalIncomeCents,
      })),
    ).toStrictEqual([
      {
        name: 'Example flat',
        role: 'owner',
        members: ['Ada', 'Grace', 'Alan'],
        totalIncomeCents: 540_000,
      },
      {
        name: 'Example house',
        role: 'owner',
        members: ['Ada', 'Grace'],
        totalIncomeCents: 410_000,
      },
    ]);
  });

  it('adds nothing when run again', async () => {
    await seed();
    const before = await rows();

    await seed();

    await expect(rows()).resolves.toStrictEqual(before);
  });

  it.each([
    ['another server', 'postgres://postgres@db.example.com:5432/calculoides'],
    ['another port', 'postgres://postgres@127.0.0.1:1/calculoides'],
    ['another host in the query', `${settings.databaseUrl}?host=db.example.com`],
  ])('refuses %s', async (_case, url) => {
    vi.stubEnv('DATABASE_URL', url);

    await expect(seed()).rejects.toThrow('local database');
  });

  it('refuses to send real email', async () => {
    vi.stubEnv('EMAIL_OUTBOX', '');
    vi.stubEnv('RESEND_API_KEY', 're_made_up');

    await expect(seed()).rejects.toThrow('EMAIL_OUTBOX');
  });
});
