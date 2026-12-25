// Savings Goals: creating, editing, deleting and reading them. What each Member
// saves is worked out from what is read, by calculations/savings.ts.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ownTransaction, untilWaiting } from '../../test/locks.ts';
import { goalWith, rentFlat } from '../../test/rent-flat.ts';
import { createGoal, deleteGoal, editGoal, listGoals, saveContributions } from './savings.ts';

const done = { outcome: 'done' } as const;
/** The Group has no Savings Goal under this ID. */
const gone = { outcome: 'deleted' } as const;
const tooEarly = (month: string) => ({ outcome: 'month-too-early', month }) as const;

type Flat = Awaited<ReturnType<typeof rentFlat>>;

/** What the dialog sends for a new Savings Goal, unless a test says otherwise. */
function sofa({ groupId }: Flat) {
  return {
    groupId,
    goalId: randomUUID(),
    name: 'Sofa',
    icon: 'sofa',
    targetCents: 100_000,
    currentCents: 25_000,
    targetMonth: '2026-09-01',
  };
}

/** The goals as Mel reads them. */
const goalsOf = ({ groupId, people }: Flat) => listGoals(people.Member.headers, groupId);

/** Within the month that a login lasts. */
const mayTheSecond = new Date('2026-05-02T12:00:00Z');

/** A goal for September, saved, and what its dialog sent. */
async function saved(fields?: { targetMonth: string }) {
  const group = await rentFlat();
  const input = { ...sofa(group), ...fields };
  await createGoal(group.people.Owner.headers, input);
  return { group, input };
}

/** The month turns while the save waits for the Group. */
async function acrossMidnight<Result>(
  { groupId }: Flat,
  save: () => Promise<Result>,
): Promise<Result> {
  const holder = await ownTransaction();
  try {
    await holder.run('select id from groups where id = $1 for no key update', [groupId]);
    const saving = save();
    await untilWaiting(1);
    // Past midnight in Madrid, at the end of April.
    vi.setSystemTime(new Date('2026-04-30T22:00:10Z'));
    await holder.commit();
    return await saving;
  } finally {
    // Again does nothing: only a failure leaves the Group held here.
    await holder.commit();
  }
}

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a new Savings Goal', () => {
  it('is read back with what was typed, on Income Split', async () => {
    const group = await rentFlat();
    const input = sofa(group);

    await expect(
      createGoal(group.people.Member.headers, { ...input, name: '  Sofa  ' }),
    ).resolves.toStrictEqual(done);

    await expect(goalsOf(group)).resolves.toStrictEqual([
      {
        id: input.goalId,
        name: 'Sofa',
        icon: 'sofa',
        targetCents: 100_000,
        currentCents: 25_000,
        targetMonth: '2026-09-01',
        customised: [],
      },
    ]);
  });

  it('can have next month as its Target Date at the earliest', async () => {
    const group = await rentFlat();
    const save = (targetMonth: string) =>
      createGoal(group.people.Member.headers, { ...sofa(group), targetMonth });

    await expect(save('2026-03-01')).resolves.toStrictEqual(tooEarly('2026-04-01'));
    await expect(save('2026-04-01')).resolves.toStrictEqual(tooEarly('2026-04-01'));
    await expect(goalsOf(group)).resolves.toStrictEqual([]);
    await expect(save('2026-05-01')).resolves.toStrictEqual(done);
  });

  it('is held against the month that it is when the save runs, not when it was asked', async () => {
    const group = await rentFlat();
    const input = { ...sofa(group), targetMonth: '2026-05-01' };

    await expect(
      acrossMidnight(group, () => createGoal(group.people.Member.headers, input)),
    ).resolves.toStrictEqual(tooEarly('2026-05-01'));
  });
});

describe('a Savings Goal that is there', () => {
  it('takes new values for every field, from any Member', async () => {
    const { group, input } = await saved();
    const changed = {
      ...input,
      name: 'Car',
      icon: 'transport',
      targetCents: 500_000,
      currentCents: 0,
      targetMonth: '2027-01-01',
    };

    await expect(editGoal(group.people.Member.headers, changed)).resolves.toStrictEqual(done);

    await expect(goalsOf(group)).resolves.toMatchObject([
      {
        id: input.goalId,
        name: 'Car',
        icon: 'transport',
        targetCents: 500_000,
        currentCents: 0,
        targetMonth: '2027-01-01',
      },
    ]);
  });

  it('keeps a Target Date that has arrived while other fields change', async () => {
    const { group, input } = await saved({ targetMonth: '2026-05-01' });
    vi.setSystemTime(mayTheSecond);

    await expect(
      editGoal(group.people.Member.headers, { ...input, currentCents: 30_000 }),
    ).resolves.toStrictEqual(done);

    await expect(goalsOf(group)).resolves.toMatchObject([
      { currentCents: 30_000, targetMonth: '2026-05-01' },
    ]);
  });

  it('keeps the Target Date that is stored when a change doesn’t touch it', async () => {
    const { group, input } = await saved({ targetMonth: '2026-05-01' });
    // Someone else moves it, and then its old month arrives.
    await editGoal(group.people.Owner.headers, { ...input, targetMonth: '2026-12-01' });
    vi.setSystemTime(mayTheSecond);

    await expect(
      editGoal(group.people.Member.headers, { ...input, name: 'Car', targetMonth: null }),
    ).resolves.toStrictEqual(done);

    await expect(goalsOf(group)).resolves.toMatchObject([
      { name: 'Car', targetMonth: '2026-12-01' },
    ]);
  });

  it('cannot be moved to another month that has arrived', async () => {
    const { group, input } = await saved({ targetMonth: '2026-05-01' });
    vi.setSystemTime(mayTheSecond);

    await expect(
      editGoal(group.people.Member.headers, { ...input, targetMonth: '2026-04-01' }),
    ).resolves.toStrictEqual(tooEarly('2026-05-01'));

    await expect(goalsOf(group)).resolves.toMatchObject([{ targetMonth: '2026-05-01' }]);
  });

  it('is saved over, not added twice, when a new one is sent again', async () => {
    const { group, input } = await saved();

    await expect(
      createGoal(group.people.Owner.headers, { ...input, name: 'Corner sofa' }),
    ).resolves.toStrictEqual(done);

    await expect(goalsOf(group)).resolves.toMatchObject([{ name: 'Corner sofa' }]);
    await expect(goalsOf(group)).resolves.toHaveLength(1);
  });

  it('can’t be reached from another Group', async () => {
    const { group, input } = await saved();
    const other = await rentFlat();
    const elsewhere = { ...input, groupId: other.groupId, name: 'Theirs' };
    const olga = other.people.Owner.headers;

    await expect(editGoal(olga, elsewhere)).resolves.toStrictEqual(gone);
    await expect(createGoal(olga, elsewhere)).resolves.toStrictEqual(gone);

    await expect(goalsOf(group)).resolves.toMatchObject([{ name: 'Sofa' }]);
    await expect(goalsOf(other)).resolves.toStrictEqual([]);
  });
});

describe('what can’t be saved', () => {
  it.each([
    ['no name', { name: '   ' }],
    ['a target of 0', { targetCents: 0 }],
    ['half a cent', { targetCents: 1.5 }],
    ['a Current Amount below 0', { currentCents: -1 }],
    ['a day for a month', { targetMonth: '2026-09-15' }],
  ])('%s', async (_what, wrong) => {
    const group = await rentFlat();

    await expect(
      createGoal(group.people.Member.headers, { ...sofa(group), ...wrong }),
    ).rejects.toThrow('Savings Goal');
  });
});

/** The app makes every goal's ID, so any other text is a fault, whatever it is sent with. */
describe('a goal ID that is no ID', () => {
  type Attempt = (headers: Headers, group: Flat) => Promise<unknown>;
  const goalId = 'sofa';

  it.each<[string, Attempt]>([
    ['creating', (headers, group) => createGoal(headers, { ...sofa(group), goalId })],
    ['editing', (headers, group) => editGoal(headers, { ...sofa(group), goalId })],
    ['deleting', (headers, { groupId }) => deleteGoal(headers, { groupId, goalId })],
    [
      'saving Contributions',
      (headers, { groupId, mel }) => {
        const contributions = [{ memberId: mel, amountCents: 900 }];
        return saveContributions(headers, { groupId, goalId, contributions });
      },
    ],
  ])('is refused when %s', async (_what, attempt) => {
    const group = await rentFlat();

    await expect(attempt(group.people.Owner.headers, group)).rejects.toThrow('UUID');
  });
});

describe('a deleted Savings Goal', () => {
  it('goes with its customised Contributions, and no other goal', async () => {
    const { group, input } = await saved();
    const { groupId } = group;
    await goalWith(groupId, [group.mel]);
    const olga = group.people.Owner.headers;

    await expect(deleteGoal(olga, { groupId, goalId: input.goalId })).resolves.toStrictEqual(done);

    await expect(goalsOf(group)).resolves.toMatchObject([
      { customised: [{ memberId: group.mel, amountCents: 5 }] },
    ]);
    await expect(goalsOf(group)).resolves.toHaveLength(1);
  });

  it('is what deleting it again asks for', async () => {
    const { group, input } = await saved();
    const target = { groupId: group.groupId, goalId: input.goalId };
    await deleteGoal(group.people.Owner.headers, target);

    await expect(deleteGoal(group.people.Owner.headers, target)).resolves.toStrictEqual(done);
  });

  it('is not brought back by an edit', async () => {
    const { group, input } = await saved();
    const target = { groupId: group.groupId, goalId: input.goalId };
    await deleteGoal(group.people.Owner.headers, target);

    await expect(editGoal(group.people.Member.headers, input)).resolves.toStrictEqual(gone);

    await expect(goalsOf(group)).resolves.toStrictEqual([]);
  });

  it('is left alone when another Group names it', async () => {
    const { group, input } = await saved();
    const other = await rentFlat();
    const theirs = { groupId: other.groupId, goalId: input.goalId };

    await deleteGoal(other.people.Owner.headers, theirs);

    await expect(goalsOf(group)).resolves.toHaveLength(1);
  });
});
