// Changing incomes from the Current Period on.
import { randomUUID } from 'node:crypto';
import { and, asc, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmRemoval } from '../../test/departures.ts';
import { inTurn, ownTransaction, untilWaiting } from '../../test/locks.ts';
import { rentFlat } from '../../test/rent-flat.ts';
import { database } from '../database/database.ts';
import { periodMembers, periods } from '../database/schema.ts';
import { openGroup } from './groups.ts';
import { changeIncomes as saveIncomes, type NewIncome } from './incomes.ts';

const done = { outcome: 'done' } as const;
const notAMember = { outcome: 'not-a-member' } as const;
const asMember = { outcome: 'refused', role: 'member' } as const;
const noLongerIn = { outcome: 'refused', role: null } as const;

/** What the form sends, with April on screen unless the test says otherwise. */
function changeIncomes(
  headers: Headers,
  { month = '2026-04-01', ...sent }: { groupId: string; month?: string; incomes: NewIncome[] },
) {
  return saveIncomes(headers, { month, ...sent });
}

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

/** Rent's flat, whose February, March and April exist. */
async function flatInApril(options?: { withOtto: boolean }) {
  const group = await rentFlat(options);
  await openGroup(group.people.Owner.headers, group.groupId);
  return group;
}

/** Each month's incomes of Olga and Mel, oldest month first. */
async function incomesOf(groupId: string, ...memberIds: string[]) {
  const rows = await database
    .select()
    .from(periodMembers)
    .where(eq(periodMembers.groupId, groupId))
    .orderBy(asc(periodMembers.month));
  return Object.fromEntries(
    [...Map.groupBy(rows, (row) => row.month)].map(([month, inMonth]) => [
      month,
      memberIds.map((id) => inMonth.find((row) => row.memberId === id)?.incomeCents),
    ]),
  );
}

const unchanged = [300_000, 100_000];

describe('a Member changing their own income', () => {
  it('changes the whole Current Period, and leaves past Open Periods', async () => {
    const { groupId, people, olga, mel } = await flatInApril();

    await expect(
      changeIncomes(people.Member.headers, {
        groupId,
        incomes: [{ memberId: mel, incomeCents: 120_000 }],
      }),
    ).resolves.toStrictEqual(done);

    await expect(incomesOf(groupId, olga, mel)).resolves.toStrictEqual({
      '2026-02-01': unchanged,
      '2026-03-01': unchanged,
      '2026-04-01': [300_000, 120_000],
    });
  });

  // A new month can start between choosing the date and getting the locks.
  it('changes later months too', async () => {
    const { groupId, people, olga, mel } = await flatInApril();
    const may = { groupId, month: '2026-05-01' };
    await database.insert(periods).values(may);
    await database.insert(periodMembers).values({ ...may, memberId: mel, incomeCents: 100_000 });

    await changeIncomes(people.Member.headers, {
      groupId,
      incomes: [{ memberId: mel, incomeCents: 120_000 }],
    });

    await expect(incomesOf(groupId, olga, mel)).resolves.toMatchObject({
      '2026-05-01': [undefined, 120_000],
    });
  });

  it('creates the missing months first, so that past ones keep the old income', async () => {
    const { groupId, people, olga, mel } = await rentFlat();

    await changeIncomes(people.Member.headers, {
      groupId,
      incomes: [{ memberId: mel, incomeCents: 0 }],
    });

    await expect(incomesOf(groupId, olga, mel)).resolves.toStrictEqual({
      '2026-02-01': unchanged,
      '2026-03-01': unchanged,
      '2026-04-01': [300_000, 0],
    });
  });

  it('cannot change anyone else’s, alone or with their own', async () => {
    const { groupId, people, olga, mel } = await flatInApril();
    const before = await incomesOf(groupId, olga, mel);

    for (const incomes of [
      [{ memberId: olga, incomeCents: 1 }],
      [
        { memberId: mel, incomeCents: 1 },
        { memberId: olga, incomeCents: 1 },
      ],
    ]) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(
        changeIncomes(people.Member.headers, { groupId, incomes }),
      ).resolves.toStrictEqual(asMember);
    }

    await expect(incomesOf(groupId, olga, mel)).resolves.toStrictEqual(before);
  });

  it('is refused when they were removed while it waited', async () => {
    const { groupId, people, olga, mel } = await flatInApril();

    const [, saved] = await inTurn(
      'members',
      () => confirmRemoval(people.Owner.headers, { groupId, memberId: mel }),
      () =>
        changeIncomes(people.Member.headers, {
          groupId,
          incomes: [{ memberId: mel, incomeCents: 1 }],
        }),
    );

    expect(saved).toStrictEqual(noLongerIn);
    await expect(incomesOf(groupId, olga, mel)).resolves.toMatchObject({
      '2026-04-01': unchanged,
    });
  });

  it('is refused in a Group that is gone', async () => {
    const { people, mel } = await flatInApril();

    for (const groupId of [randomUUID(), 'nonsense']) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(
        changeIncomes(people.Member.headers, {
          groupId,
          incomes: [{ memberId: mel, incomeCents: 1 }],
        }),
      ).resolves.toStrictEqual(noLongerIn);
    }
  });
});

describe('an Owner changing several incomes', () => {
  it('saves them together', async () => {
    const { groupId, people, olga, mel } = await flatInApril();

    await expect(
      changeIncomes(people.Owner.headers, {
        groupId,
        incomes: [
          { memberId: olga, incomeCents: 310_000 },
          { memberId: mel, incomeCents: 90_000 },
        ],
      }),
    ).resolves.toStrictEqual(done);

    await expect(incomesOf(groupId, olga, mel)).resolves.toMatchObject({
      '2026-03-01': unchanged,
      '2026-04-01': [310_000, 90_000],
    });
  });

  it.each(['nonsense', randomUUID()])(
    'saves none when one of them, "%s", is no Member of the month',
    async (stranger) => {
      const { groupId, people, olga, mel } = await flatInApril();

      await expect(
        changeIncomes(people.Owner.headers, {
          groupId,
          incomes: [
            { memberId: olga, incomeCents: 1 },
            { memberId: stranger, incomeCents: 1 },
          ],
        }),
      ).resolves.toStrictEqual(notAMember);

      await expect(incomesOf(groupId, olga, mel)).resolves.toMatchObject({
        '2026-04-01': unchanged,
      });
    },
  );

  it.each([-1, 1.5, 2_147_483_648, Number.NaN])(
    'saves none when one of them is %d cents',
    async (incomeCents) => {
      const { groupId, people, olga, mel } = await flatInApril();

      await expect(
        changeIncomes(people.Owner.headers, {
          groupId,
          incomes: [
            { memberId: olga, incomeCents: 1 },
            { memberId: mel, incomeCents },
          ],
        }),
      ).rejects.toThrow('An income is a whole number of cents, 0 or more.');

      await expect(incomesOf(groupId, olga, mel)).resolves.toMatchObject({
        '2026-04-01': unchanged,
      });
    },
  );

  it('can change that of someone who left this month, which still counts them', async () => {
    const { groupId, people, olga, mel } = await flatInApril();
    await confirmRemoval(people.Owner.headers, { groupId, memberId: mel });

    await expect(
      changeIncomes(people.Owner.headers, {
        groupId,
        incomes: [{ memberId: mel, incomeCents: 50_000 }],
      }),
    ).resolves.toStrictEqual(done);

    await expect(incomesOf(groupId, olga, mel)).resolves.toMatchObject({
      '2026-04-01': [300_000, 50_000],
    });
  });

  it('cannot change that of someone who left in an earlier month', async () => {
    const { groupId, people, mel } = await flatInApril();
    await confirmRemoval(people.Owner.headers, { groupId, memberId: mel });
    vi.setSystemTime(new Date('2026-05-02T12:00:00Z'));

    await expect(
      changeIncomes(people.Owner.headers, {
        groupId,
        month: '2026-05-01',
        incomes: [{ memberId: mel, incomeCents: 1 }],
      }),
    ).resolves.toStrictEqual(notAMember);

    const april = await database
      .select()
      .from(periodMembers)
      .where(and(eq(periodMembers.memberId, mel), eq(periodMembers.month, '2026-04-01')));
    expect(april[0]?.incomeCents).toBe(100_000);
  });
});

describe('a form that named a month that has ended', () => {
  const ended = { outcome: 'ended', month: '2026-04-01' } as const;

  it('changes nothing, in that month or the new one', async () => {
    const { groupId, people, olga, mel } = await flatInApril();
    // Seconds after April ended in Madrid.
    vi.setSystemTime(new Date('2026-04-30T22:00:10Z'));

    await expect(
      changeIncomes(people.Owner.headers, {
        groupId,
        month: '2026-04-01',
        incomes: [{ memberId: mel, incomeCents: 300_000 }],
      }),
    ).resolves.toStrictEqual(ended);

    await expect(incomesOf(groupId, olga, mel)).resolves.toMatchObject({
      '2026-04-01': unchanged,
      '2026-05-01': unchanged,
    });
  });

  it('changes nothing when the month ended while it waited', async () => {
    const { groupId, people, olga, mel } = await flatInApril();
    // A minute before May in Madrid.
    vi.setSystemTime(new Date('2026-04-30T21:59:00Z'));
    const other = await ownTransaction();
    await other.run('select 1 from periods where group_id = $1 for update', [groupId]);

    const saved = changeIncomes(people.Owner.headers, {
      groupId,
      month: '2026-04-01',
      incomes: [{ memberId: mel, incomeCents: 300_000 }],
    });
    await untilWaiting(1);
    vi.setSystemTime(new Date('2026-04-30T22:01:00Z'));
    await other.commit();

    await expect(saved).resolves.toStrictEqual(ended);
    await expect(incomesOf(groupId, olga, mel)).resolves.toMatchObject({
      '2026-04-01': unchanged,
    });
  });
});
