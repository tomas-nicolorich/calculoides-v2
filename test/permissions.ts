// The permissions table of the spec, row by row: each action is tried on the
// server as each of the four, in a Group of its own. The rows are in the
// `*-rows.ts` files, and a ticket that builds an action adds its row there. The
// `permissions-*.db.test.ts` files each try some of them: they are several, so
// that they run side by side. Import it only from database tests.
import { beforeEach, describe, expect, it } from 'vitest';
import { database } from '../src/database/database.ts';
import { attempts } from '../src/database/schema.ts';
import { leaveGroup, removeMember } from '../src/server/members.ts';
import { invite, listInvitations } from '../src/server/invitations.ts';
import { everyone, flat } from './flat.ts';
import { withGoal } from './goal-rows.ts';
import { withCategory, type Row } from './month-rows.ts';
import { withRecords } from './record-rows.ts';
import { stored } from './stored.ts';

/**
 * A Group of the four, with one unanswered Invitation, one category and its
 * records, and one Savings Goal.
 */
async function invitedFlat() {
  const group = await flat();
  const email = `${crypto.randomUUID()}@example.com`;
  await invite(group.people.Owner.headers, { groupId: group.groupId, email });
  const [invitation] = (await listInvitations(group.people.Owner.headers, group.groupId)) ?? [];
  const made = await withGoal(await withRecords(await withCategory(group)));
  return { ...made, invitationId: invitation?.id ?? '' };
}

type Flat = Awaited<ReturnType<typeof invitedFlat>>;

/** Who the row refuses, each with the outcome the server has to answer. */
const refusedBy = ({ allowed, refusals = {} }: Row<Flat>) =>
  everyone
    .filter((who) => !allowed.includes(who))
    .map((who) => [who, refusals[who] ?? 'refused'] as const);

/** The flat, ready for one action of the table. */
async function flatFor({ prepare }: Row<Flat>): Promise<Flat> {
  const group = await invitedFlat();
  await prepare?.(group);
  return group;
}

/** The two ways a Member becomes a Former Member. */
const departures = [
  {
    how: 'leaves',
    depart: ({ groupId, month, people }: Flat) =>
      leaveGroup(people.Member.headers, { groupId, month }),
  },
  {
    how: 'is removed',
    depart: ({ groupId, month, people }: Flat) =>
      removeMember(people.Owner.headers, { groupId, month, memberId: people.Member.memberId }),
  },
];

/** Tries every row as each of the four, logged out, and after leaving. */
export function tryRows(rows: Row<Flat>[]): void {
  // The Groups of a file share their Owner, and so what they may still send.
  beforeEach(async () => {
    await database.delete(attempts);
  });

  // Each row beside its action, because a title cuts a long `$action` short, and
  // not a `%s`.
  const table = rows.map(
    (row) => [row.action, Object.assign(row, { refused: refusedBy(row) })] as const,
  );

  describe.each(table)('to %s', (_action, row) => {
    const { allowed, refused, attempt, done = 'done' } = row;

    it.each(allowed)('is allowed as %s', async (who) => {
      await expect(attempt(await flatFor(row), who)).resolves.toBe(done);
    });

    it.each(refused)('is refused as %s, and changes nothing', async (who, outcome) => {
      const group = await flatFor(row);
      const before = await stored(group.groupId);

      await expect(attempt(group, who)).resolves.toBe(outcome);

      await expect(stored(group.groupId)).resolves.toStrictEqual(before);
    });

    it('is refused to someone who is not logged in', async () => {
      const group = await flatFor(row);
      const loggedOut = { ...group.people.Owner, headers: new Headers() };
      const before = await stored(group.groupId);

      await expect(
        attempt({ ...group, people: { ...group.people, Owner: loggedOut } }, 'Owner'),
      ).rejects.toThrow('Not logged in.');

      await expect(stored(group.groupId)).resolves.toStrictEqual(before);
    });
  });

  describe.each(departures)('a Member who $how', ({ depart }) => {
    it.each(table)('is refused to %s from then on', async (_action, row) => {
      const { attempt } = row;
      const group = await flatFor(row);
      await expect(depart(group)).resolves.toStrictEqual({ outcome: 'done' });
      const before = await stored(group.groupId);

      await expect(attempt(group, 'Member')).resolves.toBe('refused');

      await expect(stored(group.groupId)).resolves.toStrictEqual(before);
    });
  });
}
