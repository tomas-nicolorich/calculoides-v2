// Who a Budget Category applies to: everyone, a Member Subset or "No Members
// selected", as Members join and leave and new months are created.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { categoryIn, flatOfThree, flatWithSubset, food, rentAt } from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { periodOf } from '../../test/groups.ts';
import { rejoin } from '../../test/rejoin.ts';
import { rentFlat } from '../../test/rent-flat.ts';
import { createCategory, editCategory } from './categories.ts';
import { openGroup } from './groups.ts';

const done = { outcome: 'done' } as const;

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

type Group = Awaited<ReturnType<typeof flatOfThree>>;

function remove({ groupId, people }: Group, memberId: string) {
  return confirmRemoval(people.Owner.headers, { groupId, memberId });
}

/**
 * The category as May has it, once May exists. Logins last 30 days, so no test
 * here goes further than that.
 */
async function inMay(group: Group, name: string) {
  vi.setSystemTime(new Date('2026-05-02T12:00:00Z'));
  await openGroup(group.people.Owner.headers, group.groupId);
  return categoryIn(group, '2026-05-01', name);
}

describe('who a category applies to, as months go by', () => {
  it('adds someone who joins to everyone, and not to a Member Subset', async () => {
    const group = await flatWithSubset();
    await remove(group, group.mel);
    vi.setSystemTime(new Date('2026-05-02T12:00:00Z'));
    await rejoin(group, 100_000);

    const { members } = await periodOf(group.groupId, '2026-05-01');
    expect(members.map((member) => member.name)).toContain('Mel Member');
    await expect(inMay(group, 'Rent')).resolves.toMatchObject({ appliesToEveryone: true });
    await expect(inMay(group, 'Food')).resolves.toMatchObject({
      appliesToEveryone: false,
      selected: ['Olga Owner'],
    });
  });

  it('never grows a Member Subset, even when everyone outside it leaves', async () => {
    const group = await flatWithSubset();
    await remove(group, group.otto);
    await inMay(group, 'Food');

    // Every Member left is in it, and only the amount changes.
    await editCategory(group.people.Owner.headers, {
      ...food(group),
      month: '2026-05-01',
      categoryId: group.food,
      amountCents: 40_000,
      selection: null,
    });

    await expect(categoryIn(group, '2026-05-01')).resolves.toMatchObject({
      amountCents: 40_000,
      appliesToEveryone: false,
      selected: ['Mel Member', 'Olga Owner'],
    });
  });

  // The dialog was opened while Mel was still in the Group, and sends the two picked.
  it('keeps a Member Subset when the one left out leaves before the save', async () => {
    const group = await flatOfThree();
    const input = { ...food(group), selection: [group.olga, group.otto] };
    await createCategory(group.people.Owner.headers, input);
    await remove(group, group.mel);

    await expect(editCategory(group.people.Owner.headers, input)).resolves.toStrictEqual(done);

    await expect(categoryIn(group, '2026-04-01')).resolves.toMatchObject({
      appliesToEveryone: false,
      selected: ['Olga Owner', 'Otto Outsider'],
    });
  });

  it('keeps a category whose Members all left, with nobody selected and its amount', async () => {
    const group = await flatOfThree();
    await createCategory(group.people.Owner.headers, { ...food(group), selection: [group.mel] });
    await remove(group, group.mel);

    await expect(categoryIn(group, '2026-04-01')).resolves.toMatchObject({
      selected: ['Mel Member'],
    });
    await expect(inMay(group, 'Food')).resolves.toMatchObject({
      amountCents: 30_000,
      appliesToEveryone: false,
      selected: [],
    });

    // Coming back doesn't put them in it again.
    await rejoin(group, 100_000);
    await expect(categoryIn(group, '2026-05-01')).resolves.toMatchObject({
      appliesToEveryone: false,
      selected: [],
    });
  });

  it('needs a Member before a "No Members selected" category is saved again', async () => {
    const group = await flatOfThree();
    const input = { ...food(group), selection: [group.mel] };
    await createCategory(group.people.Owner.headers, input);
    await remove(group, group.mel);
    await inMay(group, 'Food');
    const edit = (selection: string[] | null) =>
      editCategory(group.people.Owner.headers, { ...input, month: '2026-05-01', selection });

    for (const selection of [null, []]) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(edit(selection)).resolves.toStrictEqual({ outcome: 'nobody-selected' });
    }
    await expect(edit([group.otto])).resolves.toStrictEqual(done);
  });
});

describe('a Former Member, in the month they left', () => {
  it('stays in a category they are in, whoever else is picked', async () => {
    const group = await flatOfThree();
    await remove(group, group.mel);

    await editCategory(group.people.Owner.headers, {
      ...rentAt(group, 100_000),
      selection: [group.otto],
    });

    await expect(categoryIn(group, '2026-04-01', 'Rent')).resolves.toMatchObject({
      appliesToEveryone: false,
      selected: ['Mel Member', 'Otto Outsider'],
    });
  });

  it('stays out of a category they are not in', async () => {
    const group = await flatOfThree();
    const edit = () =>
      editCategory(group.people.Owner.headers, {
        ...rentAt(group, 100_000),
        selection: [group.olga],
      });
    await edit();
    await remove(group, group.mel);

    await edit();

    await expect(categoryIn(group, '2026-04-01', 'Rent')).resolves.toMatchObject({
      selected: ['Olga Owner'],
    });
  });
});

describe('a selection that is not saved', () => {
  it('has a picked Member of another Group, or one who is gone', async () => {
    const group = await flatOfThree();
    const elsewhere = await rentFlat();
    await remove(group, group.otto);
    const { headers } = group.people.Owner;

    for (const stranger of [elsewhere.mel, randomUUID(), 'nonsense', group.otto]) {
      const selection = [group.olga, stranger];
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(createCategory(headers, { ...food(group), selection })).resolves.toStrictEqual({
        outcome: 'not-a-member',
      });
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(
        editCategory(headers, { ...rentAt(group, 1), selection }),
      ).resolves.toStrictEqual({ outcome: 'not-a-member' });
    }

    await expect(categoryIn(group, '2026-04-01')).resolves.toBeUndefined();
    await expect(categoryIn(group, '2026-04-01', 'Rent')).resolves.toMatchObject({
      amountCents: 100_000,
    });
  });

  it('has no Member picked', async () => {
    const group = await rentFlat();

    await expect(
      createCategory(group.people.Owner.headers, { ...food(group), selection: [] }),
    ).resolves.toStrictEqual({ outcome: 'nobody-selected' });

    await expect(categoryIn(group, '2026-04-01')).resolves.toBeUndefined();
  });
});
