// Who a category's form picks, and what it sends for them.
import { describe, expect, it } from 'vitest';
import { draftOf, fieldsOf, newDraft, picksOf, reachOf, toggled } from './category-draft.ts';

const member = (id: string, isFormer = false) => ({
  id,
  name: id,
  income: 0,
  isSelf: false,
  isFormer,
});

const members = [member('ana'), member('bea'), member('gone', true)];

function category(appliesTo: 'everyone' | string[]) {
  return {
    id: 'rent',
    name: 'Rent',
    icon: 'rent',
    amount: 100_050,
    appliesTo,
    showsAmountsOwed: false,
    isEnding: false,
  };
}

const pressed = (...args: Parameters<typeof picksOf>) =>
  picksOf(...args)
    .filter((pick) => pick.on)
    .map((pick) => pick.member.id);

describe('a new category’s form', () => {
  const draft = newDraft();

  it('starts with everyone who is still in the Group picked', () => {
    expect(pressed(draft.picked, null, members)).toStrictEqual(['ana', 'bea']);
    // Also someone who joins while it is open.
    expect(pressed(draft.picked, null, [...members, member('carl')])).toContain('carl');
    expect(reachOf(draft.picked, null, members)).toBe('everyone');
  });

  it('keeps the Members picked once one is left out, and is for everyone when all are back', () => {
    const without = toggled(draft.picked, null, members, 'bea');
    expect(without).toStrictEqual(['ana']);
    expect(reachOf(without, null, members)).toBe('subset');

    expect(toggled(without, null, members, 'bea')).toBe('everyone');
  });

  it('can’t be saved without a name, an amount and a Member', () => {
    const filled = { ...draft, name: ' Food ', amount: '30' };

    expect(fieldsOf(filled, null, members)).toStrictEqual({
      name: 'Food',
      icon: 'other',
      amountCents: 3000,
      showsAmountsOwed: false,
      selection: 'everyone',
    });
    expect(fieldsOf({ ...filled, name: '  ' }, null, members)).toBeNull();
    expect(fieldsOf({ ...filled, amount: '' }, null, members)).toBeNull();
    expect(fieldsOf({ ...filled, amount: '-1' }, null, members)).toBeNull();
    expect(fieldsOf({ ...filled, picked: [] }, null, members)).toBeNull();
  });
});

describe('a category’s form', () => {
  it('starts from what is saved, and leaves who it applies to alone', () => {
    // Every Member who is left is in this Member Subset.
    const rent = category(['ana', 'bea']);
    const draft = draftOf(rent);

    expect(pressed(draft.picked, rent, members)).toStrictEqual(['ana', 'bea']);
    expect(reachOf(draft.picked, rent, members)).toBe('subset');
    expect(fieldsOf(draft, rent, members)).toStrictEqual({
      name: 'Rent',
      icon: 'rent',
      amountCents: 100_050,
      showsAmountsOwed: false,
      selection: null,
    });
  });

  it('is for everyone when the Members are picked again, all of them', () => {
    const rent = category(['ana', 'bea']);
    const without = toggled(draftOf(rent).picked, rent, members, 'bea');

    expect(toggled(without, rent, members, 'bea')).toBe('everyone');
  });

  it('needs a Member before "No Members selected" is saved', () => {
    const rent = category([]);
    const draft = draftOf(rent);

    expect(pressed(draft.picked, rent, members)).toStrictEqual([]);
    expect(reachOf(draft.picked, rent, members)).toBe('nobody');
    expect(fieldsOf(draft, rent, members)).toBeNull();
    const picked = toggled(draft.picked, rent, members, 'ana');
    expect(fieldsOf({ ...draft, picked }, rent, members)?.selection).toStrictEqual(['ana']);
  });

  it('drops a picked Member who has left since', () => {
    const left = [member('ana'), member('bea', true), member('carl')];
    const draft = { ...draftOf(category(['ana'])), picked: ['ana', 'bea'] };

    expect(fieldsOf(draft, category(['ana']), left)?.selection).toStrictEqual(['ana']);
  });
});
