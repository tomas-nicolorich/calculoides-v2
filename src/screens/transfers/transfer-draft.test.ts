import { describe, expect, it } from 'vitest';
import { resultsOf } from '../../calculations/results.ts';
import type { Budget, Member } from '../month/queries.ts';
import {
  partiesOf,
  transferChoices as choicesFor,
  transferDraftOf as draftOf,
  transferFieldsOf as fieldsOf,
} from './transfer-draft.ts';

const member = (id: string, name: string, changed: Partial<Member> = {}): Member => ({
  id,
  name,
  income: 0,
  isFormer: false,
  isSelf: false,
  ...changed,
});

const olga = member('olga', 'Olga Owner');
const mel = member('mel', 'Mel Member', { isSelf: true });
const sam = member('sam', 'Sam Saver');
const fred = member('fred', 'Fred Former', { isFormer: true });

/** Rent is €9 for everyone, so each of the four has €2.25 of it. */
const april = {
  members: [olga, mel, sam, fred],
  categories: [
    {
      id: 'rent',
      name: 'Rent',
      icon: null,
      amount: 900,
      appliesTo: 'everyone' as const,
      showsAmountsOwed: false,
      isEnding: false,
    },
  ],
  transfers: [{ categoryId: 'rent', giverId: 'sam', receiverId: 'olga', amount: 25 }],
  expenses: [],
};
const budget: Budget = { role: 'member', ...april, results: resultsOf(april) };

const rent = { id: 'rent', name: 'Rent' };

const names = (members: Member[]) => members.map(({ id }) => id);

/** Who can be named from a row, by ID. */
function from(role: Budget['role'], giverId: string) {
  const { givers, receivers } = partiesOf({ ...budget, role }, giverId);
  return { givers: names(givers), receivers: names(receivers) };
}

/** The choices of a month that is loaded. */
function choices(changed: Partial<ReturnType<typeof draftOf>>, giver = mel, shown = budget) {
  const offered = choicesFor({ ...draftOf(giver, '2026-04-10'), ...changed }, rent, {
    budget: shown,
    month: '2026-04-01',
  });
  if (offered === null) {
    throw new Error('The month is not loaded.');
  }
  return offered;
}

describe('who a Transfer can name, from a Member’s row', () => {
  it('is anyone for the Owner', () => {
    expect(from('owner', 'fred')).toStrictEqual({
      givers: ['olga', 'mel', 'sam', 'fred'],
      receivers: ['olga', 'mel', 'sam'],
    });
  });

  it('is any other current Member for a Member who gives', () => {
    expect(from('member', 'mel')).toStrictEqual({ givers: ['mel'], receivers: ['olga', 'sam'] });
  });

  it('is the Member themselves to receive from another row', () => {
    expect(from('member', 'olga')).toStrictEqual({ givers: ['olga'], receivers: ['mel'] });
  });

  it('is nobody for a Member from a Former Member’s row', () => {
    expect(from('member', 'fred')).toStrictEqual({ givers: [], receivers: [] });
  });
});

describe('the Transfer form', () => {
  it('starts from the row, with nothing else chosen', () => {
    expect(draftOf(mel, '2026-04-10')).toStrictEqual({
      amount: '',
      date: '2026-04-10',
      giverId: 'mel',
      giverName: 'Mel Member',
      receiverId: null,
      receiverName: '',
    });
    expect(choices({}).receiver).toBeUndefined();
  });

  it('fixes the receiver to the User on another Member’s row', () => {
    const chosen = choices({}, olga);

    expect(chosen.receiver?.id).toBe('mel');
    expect(chosen).toMatchObject({ choosesGiver: false, choosesReceiver: false });
  });

  it('says what the giver can still give', () => {
    expect(choices({}).available).toBe(225);
    expect(choices({}, sam).available).toBe(200);
  });

  it('sends the chosen Members, category, date and cents', () => {
    const draft = { ...draftOf(mel, '2026-04-10'), amount: '1.5', receiverId: 'sam' };

    expect(fieldsOf(draft, choices(draft))).toStrictEqual({
      categoryId: 'rent',
      giverId: 'mel',
      receiverId: 'sam',
      amountCents: 150,
      date: '2026-04-10',
    });
  });

  it.each([
    { amount: '', receiverId: 'sam' },
    { amount: '0', receiverId: 'sam' },
    { amount: '1.234', receiverId: 'sam' },
    { amount: '1', receiverId: null },
  ])('can’t be sent with $amount to $receiverId', (changed) => {
    const draft = { ...draftOf(mel, '2026-04-10'), ...changed };

    expect(fieldsOf(draft, choices(draft))).toBeNull();
  });

  it('says which of them the month of its date doesn’t have', () => {
    const without = { ...budget, members: [mel, olga], categories: [] };
    const chosen = choices({ receiverId: 'sam', receiverName: 'Sam Saver' }, mel, without);

    expect(chosen.categoryProblem).toBe('April 2026 doesn’t have “Rent”. Choose another date.');
    expect(chosen.receiverProblem).toBe('April 2026 doesn’t count Sam Saver.');
    expect(chosen.giverProblem).toBeNull();
  });

  it('says so when the month doesn’t count the giver, or the User', () => {
    const owners = { ...budget, role: 'owner' as const, members: [olga, mel] };
    expect(choices({}, sam, owners).giverProblem).toBe('April 2026 doesn’t count Sam Saver.');

    const without = { ...budget, members: [olga, sam] };
    expect(choices({}, mel, without).giverProblem).toBe(
      'April 2026 doesn’t count you, so you can’t record a Transfer in it.',
    );
  });
});
