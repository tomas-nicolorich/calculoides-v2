// Creating and editing Budget Categories, from the Current Period on. Who they
// apply to as Members join and leave is in category-selection.db.test.ts.
import { randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  archive,
  categoryIn,
  endCategories,
  flatOfThree,
  food,
  history,
  renameIn,
  rentAt,
} from '../../test/categories.ts';
import { confirmRemoval } from '../../test/departures.ts';
import { periodOf } from '../../test/groups.ts';
import { inTurn } from '../../test/locks.ts';
import { rentFlat } from '../../test/rent-flat.ts';
import { createCategory, editCategory } from './categories.ts';
import { monthBudget } from './months.ts';

const done = { outcome: 'done' } as const;

/** Today is 15 April. */
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-04-15T12:00:00Z') });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a new category', () => {
  it('is saved in the current month, for everyone', async () => {
    const group = await rentFlat();
    const input = food(group);

    await expect(
      createCategory(group.people.Member.headers, { ...input, name: '  Food  ' }),
    ).resolves.toStrictEqual(done);

    await expect(categoryIn(group, '2026-04-01')).resolves.toStrictEqual({
      categoryId: input.categoryId,
      name: 'Food',
      icon: 'groceries',
      amountCents: 30_000,
      appliesToEveryone: true,
      showsAmountsOwed: false,
      isEnding: false,
      selected: [],
    });
  });

  it('does not show in past Open Periods', async () => {
    const group = await rentFlat();

    await createCategory(group.people.Member.headers, food(group));

    await expect(categoryIn(group, '2026-02-01')).resolves.toBeUndefined();
    await expect(categoryIn(group, '2026-03-01')).resolves.toBeUndefined();
  });

  it('keeps a Member Subset, and "Show who owes whom"', async () => {
    const group = await rentFlat({ withOtto: true });

    await createCategory(group.people.Member.headers, {
      ...food(group),
      showsAmountsOwed: true,
      selection: [group.mel, group.otto],
    });

    await expect(categoryIn(group, '2026-04-01')).resolves.toMatchObject({
      appliesToEveryone: false,
      showsAmountsOwed: true,
      selected: ['Mel Member', 'Otto Outsider'],
    });
  });

  // Only the word `everyone` means everyone: a list never grows.
  it('keeps a list that names every current Member a Member Subset', async () => {
    const group = await rentFlat();

    await createCategory(group.people.Member.headers, {
      ...food(group),
      selection: [group.mel, group.olga],
    });

    await expect(categoryIn(group, '2026-04-01')).resolves.toMatchObject({
      appliesToEveryone: false,
      selected: ['Mel Member', 'Olga Owner'],
    });
  });

  it('is saved once when trying again sends it again, with what was sent last', async () => {
    const group = await rentFlat();
    const input = food(group);
    await createCategory(group.people.Member.headers, input);

    await expect(
      createCategory(group.people.Member.headers, { ...input, amountCents: 35_000 }),
    ).resolves.toStrictEqual(done);

    const { categories } = await periodOf(group.groupId, '2026-04-01');
    expect(categories.map((category) => [category.name, category.amountCents])).toStrictEqual([
      ['Food', 35_000],
      ['Rent', 100_000],
    ]);
  });

  it('is refused under the ID of another Group’s category', async () => {
    const group = await rentFlat();
    const elsewhere = await rentFlat();

    await expect(
      createCategory(group.people.Member.headers, { ...food(group), categoryId: elsewhere.rent }),
    ).resolves.toStrictEqual({ outcome: 'deleted' });

    await expect(categoryIn(elsewhere, '2026-02-01', 'Rent')).resolves.toMatchObject({
      amountCents: 100_000,
    });
  });
});

describe('a month’s budget', () => {
  it('names each category, with its icon, settings and who it applies to', async () => {
    const group = await rentFlat();
    const input = { ...food(group), showsAmountsOwed: true, selection: [group.mel] };
    await createCategory(group.people.Member.headers, input);

    const budget = await monthBudget(group.people.Member.headers, {
      groupId: group.groupId,
      month: '2026-04-01',
    });

    expect(budget?.categories.find((category) => category.id === input.categoryId)).toStrictEqual({
      id: input.categoryId,
      name: 'Food',
      icon: 'groceries',
      amount: 30_000,
      appliesTo: [group.mel],
      showsAmountsOwed: true,
      isEnding: false,
    });
  });
});

describe('a changed category', () => {
  it('has its new amount, icon, selection and "Show who owes whom" from this month', async () => {
    const group = await flatOfThree();
    const february = await categoryIn(group, '2026-02-01', 'Rent');

    await expect(
      editCategory(group.people.Member.headers, {
        ...rentAt(group, 90_000),
        icon: 'house',
        showsAmountsOwed: true,
        selection: [group.mel],
      }),
    ).resolves.toStrictEqual(done);

    await expect(categoryIn(group, '2026-04-01', 'Rent')).resolves.toMatchObject({
      amountCents: 90_000,
      icon: 'house',
      showsAmountsOwed: true,
      appliesToEveryone: false,
      selected: ['Mel Member'],
    });
    await expect(categoryIn(group, '2026-02-01', 'Rent')).resolves.toStrictEqual(february);
  });

  it('shows a new name in every Open Period, and keeps it in an archived one', async () => {
    const group = await flatOfThree();
    await archive(group.groupId, '2026-02-01');

    await editCategory(group.people.Member.headers, { ...rentAt(group, 100_000), name: 'Home' });

    await expect(history(group.rent)).resolves.toStrictEqual([
      ['2026-02-01', 'Rent', 100_000],
      ['2026-03-01', 'Home', 100_000],
      ['2026-04-01', 'Home', 100_000],
    ]);
  });

  // A month whose Archive was undone gets back what it had.
  it('leaves an older month its own name when the name is not changed', async () => {
    const group = await flatOfThree();
    await renameIn(group.groupId, '2026-02-01', 'Old rent');

    await editCategory(group.people.Member.headers, rentAt(group, 90_000));

    await expect(history(group.rent)).resolves.toStrictEqual([
      ['2026-02-01', 'Old rent', 100_000],
      ['2026-03-01', 'Rent', 100_000],
      ['2026-04-01', 'Rent', 90_000],
    ]);
  });

  it('can be an Ending Category, which stays one', async () => {
    const group = await flatOfThree();
    await endCategories(group.groupId, '2026-04-01');

    await expect(
      editCategory(group.people.Member.headers, rentAt(group, 90_000)),
    ).resolves.toStrictEqual(done);

    await expect(categoryIn(group, '2026-04-01', 'Rent')).resolves.toMatchObject({
      amountCents: 90_000,
      isEnding: true,
    });
  });

  it('saves nothing for a category the current month does not have', async () => {
    const group = await flatOfThree();
    const elsewhere = await rentFlat();

    for (const categoryId of [randomUUID(), elsewhere.rent]) {
      // oxlint-disable-next-line eslint/no-await-in-loop -- one after another
      await expect(
        editCategory(group.people.Member.headers, { ...rentAt(group, 1), categoryId }),
      ).resolves.toStrictEqual({ outcome: 'deleted' });
    }

    await expect(categoryIn(elsewhere, '2026-02-01', 'Rent')).resolves.toMatchObject({
      amountCents: 100_000,
    });
  });
});

describe('a dialog that named a month that has ended', () => {
  const ended = { outcome: 'ended', month: '2026-04-01' } as const;

  it('adds no category', async () => {
    const group = await flatOfThree();
    // Seconds after April ended in Madrid.
    vi.setSystemTime(new Date('2026-04-30T22:00:10Z'));

    await expect(createCategory(group.people.Owner.headers, food(group))).resolves.toStrictEqual(
      ended,
    );

    await expect(categoryIn(group, '2026-04-01')).resolves.toBeUndefined();
    await expect(categoryIn(group, '2026-05-01')).resolves.toBeUndefined();
  });

  it('changes no category, not even its name in Open Periods', async () => {
    const group = await flatOfThree();
    vi.setSystemTime(new Date('2026-04-30T22:00:10Z'));

    await expect(
      editCategory(group.people.Owner.headers, { ...rentAt(group, 90_000), name: 'Home' }),
    ).resolves.toStrictEqual(ended);

    await expect(history(group.rent)).resolves.toStrictEqual([
      ['2026-02-01', 'Rent', 100_000],
      ['2026-03-01', 'Rent', 100_000],
      ['2026-04-01', 'Rent', 100_000],
      ['2026-05-01', 'Rent', 100_000],
    ]);
  });
});

describe('a category that is not saved', () => {
  it.each([
    { name: '   ' },
    { icon: '' },
    { amountCents: -1 },
    { amountCents: 1.5 },
    { amountCents: 2_147_483_648 },
    { categoryId: 'nonsense' },
  ])('has %o', async (wrong) => {
    const group = await rentFlat();

    await expect(
      createCategory(group.people.Owner.headers, { ...food(group), ...wrong }),
    ).rejects.toThrow(Error);

    const { categories } = await periodOf(group.groupId, '2026-04-01');
    expect(categories.map((category) => category.name)).not.toContain('Food');
  });

  it('is sent by someone who was removed while it waited', async () => {
    const group = await flatOfThree();

    const [, saved] = await inTurn(
      'members',
      () =>
        confirmRemoval(group.people.Owner.headers, {
          groupId: group.groupId,
          memberId: group.mel,
        }),
      () => createCategory(group.people.Member.headers, food(group)),
    );

    expect(saved).toStrictEqual({ outcome: 'refused', role: null });
    await expect(categoryIn(group, '2026-04-01')).resolves.toBeUndefined();
  });
});
