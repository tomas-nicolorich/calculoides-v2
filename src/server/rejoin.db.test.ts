// A Former Member who accepts a new Invitation.
import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { inviteBack, melsIncome, rejoin } from '../../test/rejoin.ts';
import { rentFlat } from '../../test/rent-flat.ts';
import { database } from '../database/database.ts';
import { attempts, expenses, members } from '../database/schema.ts';
import { createMissingPeriods } from '../periods/create.ts';
import { currentUser } from './accounts.ts';
import { openInvitationLink, receivedInvitations } from './invitation-answers.ts';
import { departureBalances, leaveGroup, membersPage } from './members.ts';

const february = '2026-02-01';
const march = '2026-03-01';
const april = '2026-04-01';
const may = '2026-05-01';
const june = '2026-06-01';

type Group = Awaited<ReturnType<typeof rentFlat>>;

/** The Owner's quota in each Open Period, as the balance of someone who paid nothing. */
async function olgasBalances({ groupId, people, olga }: Group) {
  const shown = await departureBalances(people.Owner.headers, { groupId, memberId: olga });
  return shown?.balances.map(({ month, cents }) => [month, cents]);
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
  // The tests of a file share their Users, and so what each may still send.
  await database.delete(attempts);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a Former Member who accepts a new Invitation', () => {
  it('is offered the joining card, like anyone invited', async () => {
    const group = await rentFlat();
    const { groupId, people } = group;
    await leaveGroup(people.Member.headers, { groupId, month: april });
    const token = await inviteBack(group);

    await expect(openInvitationLink(people.Member.headers, token)).resolves.toMatchObject({
      state: 'open',
    });
    await expect(receivedInvitations(people.Member.headers)).resolves.toContainEqual(
      expect.objectContaining({ groupName: 'Flat' }),
    );
  });

  it('continues their old Member record, with their records', async () => {
    const group = await rentFlat();
    const { groupId, people, mel, rent } = group;
    await database.insert(expenses).values({
      groupId,
      categoryId: rent,
      payerId: mel,
      description: 'Bulbs',
      amountCents: 500,
      date: '2026-02-10',
    });
    await leaveGroup(people.Member.headers, { groupId, month: april });

    await expect(rejoin(group, 100_000)).resolves.toStrictEqual({ outcome: 'joined', groupId });

    const rows = await database
      .select()
      .from(members)
      .where(and(eq(members.groupId, groupId), eq(members.userId, people.Member.userId)));
    expect(rows).toMatchObject([{ id: mel, leftAt: null, isOwner: false }]);
    await expect(
      departureBalances(people.Member.headers, { groupId, memberId: mel }),
    ).resolves.toMatchObject({ balances: [{ month: february, cents: -24_500 }, {}, {}] });
  });

  it('restarts their Tenure, so they are the newest Member', async () => {
    const group = await rentFlat({ withOtto: true });
    const { groupId, people } = group;
    await leaveGroup(people.Member.headers, { groupId, month: april });

    await rejoin(group, 100_000);

    const page = await membersPage(people.Owner.headers, groupId);
    expect(page?.members.map((member) => member.name)).toStrictEqual([
      'Olga Owner',
      'Otto Outsider',
      'Mel Member',
    ]);
  });

  it('counts from the month they rejoin, and the months away stay without them', async () => {
    const group = await rentFlat();
    const { groupId, people, mel } = group;
    await leaveGroup(people.Member.headers, { groupId, month: april });
    // Nobody opens the Group in May. The two logins are renewed meanwhile.
    vi.setSystemTime(new Date('2026-05-10T12:00:00Z'));
    await currentUser(people.Owner.headers);
    await currentUser(people.Member.headers);
    vi.setSystemTime(new Date('2026-06-05T12:00:00Z'));

    await rejoin(group, 300_000);

    const months = [february, march, april, may, june];
    await expect(
      Promise.all(months.map((month) => melsIncome(groupId, month))),
    ).resolves.toStrictEqual([100_000, 100_000, 100_000, undefined, 300_000]);
    await expect(
      departureBalances(people.Member.headers, { groupId, memberId: mel }),
    ).resolves.toMatchObject({
      balances: [february, march, april, june].map((month) => ({ month })),
    });
  });

  it('doesn’t change the quotas of the month they left, with the same income', async () => {
    const group = await rentFlat();
    const { groupId, people } = group;
    await createMissingPeriods([groupId]);
    const before = await olgasBalances(group);
    await leaveGroup(people.Member.headers, { groupId, month: april });

    await rejoin(group, 100_000);

    await expect(olgasBalances(group)).resolves.toStrictEqual(before);
    await expect(melsIncome(groupId, april)).resolves.toBe(100_000);
  });

  it('changes the quotas from that month on, with a different income', async () => {
    const group = await rentFlat();
    const { groupId, people } = group;
    await leaveGroup(people.Member.headers, { groupId, month: april });

    await rejoin(group, 300_000);

    await expect(olgasBalances(group)).resolves.toStrictEqual([
      [february, -75_000],
      [march, -75_000],
      [april, -50_000],
    ]);
  });
});
