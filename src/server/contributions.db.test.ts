// Customising Contributions, and putting them back on Income Split.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { confirmRemoval } from '../../test/departures.ts';
import { inTurn } from '../../test/locks.ts';
import { goalWith, rentFlat } from '../../test/rent-flat.ts';
import { goalFigures } from '../calculations/savings.ts';
import { monthBudget } from './months.ts';
import { createGoal, listGoals, saveContributions, type ContributionChange } from './savings.ts';

const done = { outcome: 'done' } as const;

type Flat = Awaited<ReturnType<typeof rentFlat>>;

/** The rent flat with a goal in which each of its Members saves 5 cents of their own. */
async function customisedFlat() {
  const group = await rentFlat();
  const goalId = await goalWith(group.groupId, [group.olga, group.mel]);
  return { ...group, goalId };
}

/** Sends these rows, as one of the Members. */
function saveAs(
  headers: Headers,
  { groupId, goalId }: { groupId: string; goalId: string },
  contributions: ContributionChange[],
) {
  return saveContributions(headers, { groupId, goalId, contributions });
}

/** Amounts by name instead of by Member ID. */
function byName({ olga, mel, otto }: Flat, amounts: Iterable<[string, number]>) {
  const names = new Map([
    [olga, 'Olga'],
    [mel, 'Mel'],
    [otto, 'Otto'],
  ]);
  return Object.fromEntries([...amounts].map(([id, cents]) => [names.get(id) ?? id, cents]));
}

/** The flat's one goal, as its Owner reads it. */
async function onlyGoal({ groupId, people }: Flat) {
  const [goal] = (await listGoals(people.Owner.headers, groupId)) ?? [];
  if (goal === undefined) {
    throw new Error('The flat has no goal.');
  }
  const customised = goal.customised.map((row): [string, number] => [
    row.memberId,
    row.amountCents,
  ]);
  return { ...goal, customised: new Map(customised) };
}

/** The customised Contributions of the flat's one goal, by who saves them. */
async function customisedIn(group: Flat) {
  return byName(group, (await onlyGoal(group)).customised);
}

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('saving Contributions', () => {
  it('changes the rows that are sent, and leaves the others', async () => {
    const group = await customisedFlat();

    await expect(
      saveAs(group.people.Member.headers, group, [{ memberId: group.mel, amountCents: 1200 }]),
    ).resolves.toStrictEqual(done);

    await expect(customisedIn(group)).resolves.toStrictEqual({ Olga: 5, Mel: 1200 });
  });

  it('customises one that was on Income Split, 0 included', async () => {
    const group = await rentFlat();
    const goalId = await goalWith(group.groupId, []);
    const rows = [
      { memberId: group.olga, amountCents: 0 },
      { memberId: group.mel, amountCents: 700 },
    ];

    await expect(
      saveAs(group.people.Owner.headers, { ...group, goalId }, rows),
    ).resolves.toStrictEqual(done);

    await expect(customisedIn(group)).resolves.toStrictEqual({ Olga: 0, Mel: 700 });
  });

  it('puts a Member back on Income Split', async () => {
    const group = await customisedFlat();

    await expect(
      saveAs(group.people.Owner.headers, group, [{ memberId: group.mel, amountCents: null }]),
    ).resolves.toStrictEqual(done);

    await expect(customisedIn(group)).resolves.toStrictEqual({ Olga: 5 });
  });
});

/** What each Member saves toward the flat's one goal, as the Savings screen works it out. */
async function monthlyIn(group: Flat) {
  const { groupId, people } = group;
  const goal = await onlyGoal(group);
  const budget = await monthBudget(people.Owner.headers, { groupId, month: '2026-04-01' });
  const members = (budget?.members ?? []).filter((member) => !member.isFormer);
  const { contributions } = goalFigures(
    {
      target: goal.targetCents,
      currentAmount: goal.currentCents,
      targetMonth: goal.targetMonth,
      customised: goal.customised,
    },
    members,
    '2026-04-01',
  );
  return byName(group, contributions);
}

describe('after someone leaves', () => {
  it('keeps what the others customised, and splits the rest among those left', async () => {
    const group = await rentFlat({ withOtto: true });
    const { groupId } = group;
    const olga = group.people.Owner.headers;
    const goalId = randomUUID();
    // €250 a month, over May to August.
    await createGoal(olga, {
      groupId,
      goalId,
      name: 'Sofa',
      icon: 'sofa',
      targetCents: 100_000,
      currentCents: 0,
      targetMonth: '2026-09-01',
    });
    await saveAs(olga, { groupId, goalId }, [{ memberId: group.otto, amountCents: 1000 }]);
    await expect(monthlyIn(group)).resolves.toStrictEqual({ Olga: 18_750, Mel: 6250, Otto: 1000 });

    await confirmRemoval(olga, { groupId, memberId: group.mel });

    await expect(monthlyIn(group)).resolves.toStrictEqual({ Olga: 25_000, Otto: 1000 });
  });
});

const rowForMel = (group: Flat) => [{ memberId: group.mel, amountCents: 900 }];

const removeMel = (group: Flat) => () =>
  confirmRemoval(group.people.Owner.headers, { groupId: group.groupId, memberId: group.mel });

describe('saving while the Member is removed', () => {
  it('writes nothing for them when the removal comes first', async () => {
    const group = await customisedFlat();

    const [, saved] = await inTurn('custom_contributions', removeMel(group), () =>
      saveAs(group.people.Owner.headers, group, rowForMel(group)),
    );

    expect(saved).toStrictEqual({ outcome: 'not-a-member' });
    await expect(customisedIn(group)).resolves.toStrictEqual({ Olga: 5 });
  });

  it('leaves nothing of theirs when the save comes first', async () => {
    const group = await customisedFlat();

    const [saved, removed] = await inTurn(
      'custom_contributions',
      () => saveAs(group.people.Member.headers, group, rowForMel(group)),
      removeMel(group),
    );

    expect([saved, removed]).toStrictEqual([done, done]);
    await expect(customisedIn(group)).resolves.toStrictEqual({ Olga: 5 });
  });
});

describe('a save that can’t be made whole', () => {
  it('writes nothing when one of them has left the Group', async () => {
    const group = await rentFlat({ withOtto: true });
    const goalId = await goalWith(group.groupId, [group.olga, group.mel]);
    const olga = group.people.Owner.headers;
    await confirmRemoval(olga, { groupId: group.groupId, memberId: group.otto });
    const rows = [
      { memberId: group.olga, amountCents: 900 },
      { memberId: group.mel, amountCents: null },
      { memberId: group.otto, amountCents: 100 },
    ];

    await expect(saveAs(olga, { ...group, goalId }, rows)).resolves.toStrictEqual({
      outcome: 'not-a-member',
    });

    await expect(customisedIn(group)).resolves.toStrictEqual({ Olga: 5, Mel: 5 });
  });

  it.each([
    ['of another Group', async () => (await rentFlat()).mel],
    ['that is nobody’s', () => Promise.resolve(randomUUID())],
    ['that is no ID', () => Promise.resolve('everyone')],
  ])('writes nothing when a row is for a Member %s', async (_what, otherId) => {
    const group = await customisedFlat();
    const rows = [
      { memberId: group.olga, amountCents: 900 },
      { memberId: await otherId(), amountCents: 100 },
    ];

    await expect(saveAs(group.people.Owner.headers, group, rows)).resolves.toStrictEqual({
      outcome: 'not-a-member',
    });

    await expect(customisedIn(group)).resolves.toStrictEqual({ Olga: 5, Mel: 5 });
  });

  it('writes nothing for a Member who names another beside themselves', async () => {
    const group = await customisedFlat();
    const rows = [
      { memberId: group.mel, amountCents: 900 },
      { memberId: group.olga, amountCents: null },
    ];

    await expect(saveAs(group.people.Member.headers, group, rows)).resolves.toStrictEqual({
      outcome: 'refused',
      role: 'member',
    });

    await expect(customisedIn(group)).resolves.toStrictEqual({ Olga: 5, Mel: 5 });
  });

  it.each([
    ['half a cent', 1.5],
    ['below 0', -1],
  ])('takes no amount of %s', async (_what, amountCents) => {
    const group = await customisedFlat();
    const rows = [
      { memberId: group.olga, amountCents: 900 },
      { memberId: group.mel, amountCents },
    ];

    await expect(saveAs(group.people.Owner.headers, group, rows)).rejects.toThrow('Contribution');

    await expect(customisedIn(group)).resolves.toStrictEqual({ Olga: 5, Mel: 5 });
  });

  it('says that the goal was deleted, also for one of another Group', async () => {
    const group = await customisedFlat();
    const other = await customisedFlat();
    const rows = [{ memberId: group.olga, amountCents: 900 }];
    const olga = group.people.Owner.headers;

    await expect(saveAs(olga, { ...group, goalId: other.goalId }, rows)).resolves.toStrictEqual({
      outcome: 'deleted',
    });
    await expect(saveAs(olga, { ...group, goalId: 'sofa' }, rows)).resolves.toStrictEqual({
      outcome: 'deleted',
    });

    await expect(customisedIn(other)).resolves.toStrictEqual({ Olga: 5, Mel: 5 });
  });
});
