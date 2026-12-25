import { describe, expect, it } from 'vitest';
import type { Budget } from '../month/queries.ts';
import {
  choicesFor as choicesOnceLoaded,
  expenseDraftOf as draftOf,
  expenseFieldsOf as fieldsOf,
} from './expense-draft.ts';

/** The choices of a month that is loaded. */
function choicesFor(...asked: Parameters<typeof choicesOnceLoaded>) {
  const choices = choicesOnceLoaded(...asked);
  if (choices === null) {
    throw new Error('The month is not loaded.');
  }
  return choices;
}

const member = (id: string, name: string, isSelf: boolean) => ({
  id,
  name,
  income: 0,
  isFormer: false,
  isSelf,
});

const category = (id: string, name: string) => ({
  id,
  name,
  icon: null,
  amount: 100,
  appliesTo: 'everyone' as const,
  showsAmountsOwed: false,
  isEnding: false,
});

function budget(changed: Partial<Budget> = {}): Budget {
  return {
    role: 'member',
    members: [member('olga', 'Olga Owner', false), member('mel', 'Mel Member', true)],
    categories: [category('rent', 'Rent')],
    transfers: [],
    expenses: [],
    // The form reads no figures.
    results: { members: [], quotas: [], amountsOwed: [] },
    ...changed,
  };
}

const kept = {
  id: 'e',
  description: 'Bread',
  amountCents: 250,
  date: '2026-04-10',
  category: { id: 'food', name: 'Food', icon: null },
  payer: { id: 'olga', name: 'Olga Owner', colorIndex: 0, isFormer: false, isSelf: false },
  canChange: true,
};

const typed = { ...draftOf(null, '2026-04-10'), description: ' Milk ', amount: '1.5' };

describe('the Expense form', () => {
  it('starts with the date given, and paid by the User', () => {
    const draft = draftOf(null, '2026-04-10');

    expect(draft).toMatchObject({ description: '', amount: '', date: '2026-04-10' });
    expect(choicesFor(draft, budget(), '2026-04-01').payer?.id).toBe('mel');
  });

  it('starts with what an Expense has', () => {
    expect(draftOf(kept, '2026-05-01')).toStrictEqual({
      description: 'Bread',
      amount: '2.50',
      date: '2026-04-10',
      categoryId: 'food',
      categoryName: 'Food',
      payerId: 'olga',
      payerName: 'Olga Owner',
    });
  });

  it('sends what was typed', () => {
    const draft = { ...typed, categoryId: 'rent' };

    expect(fieldsOf(draft, choicesFor(draft, budget(), '2026-04-01'))).toStrictEqual({
      description: 'Milk',
      amountCents: 150,
      date: '2026-04-10',
      categoryId: 'rent',
      payerId: 'mel',
    });
  });

  it.each([
    ['without a description', { description: '  ' }],
    ['with an amount of 0', { amount: '0' }],
    ['with part of a cent', { amount: '1.555' }],
    ['without a category', { categoryId: null }],
  ])('can’t be sent %s', (_how, changed) => {
    const draft = { ...typed, categoryId: 'rent', ...changed };

    expect(fieldsOf(draft, choicesFor(draft, budget(), '2026-04-01'))).toBeNull();
  });

  it('offers nothing and can’t be sent while the month is on its way', () => {
    const draft = { ...typed, categoryId: 'rent' };

    const choices = choicesOnceLoaded(draft, undefined, '2026-04-01');

    expect(choices).toBeNull();
    expect(fieldsOf(draft, choices)).toBeNull();
  });

  it('clears a category the month doesn’t have, and says so', () => {
    const draft = { ...typed, categoryId: 'food', categoryName: 'Food' };

    const choices = choicesFor(draft, budget(), '2026-03-01');

    expect(choices.category).toBeUndefined();
    expect(choices.categoryProblem).toBe(
      'March 2026 doesn’t have “Food”. Choose another category.',
    );
  });

  it('says when the month has no category at all', () => {
    const choices = choicesFor(typed, budget({ categories: [] }), '2026-04-01');

    expect(choices.categoryProblem).toBe(
      'April 2026 has no Budget Category yet. Add one on the dashboard first.',
    );
  });

  it('clears a payer the month doesn’t count, for the Owner to choose again', () => {
    const draft = { ...typed, payerId: 'sam', payerName: 'Sam Saver' };

    const choices = choicesFor(draft, budget({ role: 'owner' }), '2026-03-01');

    expect(choices.payer).toBeUndefined();
    expect(choices.payerProblem).toBe('March 2026 doesn’t count Sam Saver. Choose who paid.');
  });

  it('says when the month doesn’t count a Member themselves', () => {
    const choices = choicesFor(
      typed,
      budget({ members: [member('olga', 'Olga Owner', false)] }),
      '2026-03-01',
    );

    expect(choices.payer).toBeUndefined();
    expect(choices.payerProblem).toBe(
      'March 2026 doesn’t count you, so you can’t record an Expense in it.',
    );
  });
});
