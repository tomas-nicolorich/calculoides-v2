// The rows of the permissions table that are about changing an income from the
// Current Period on. test/month-rows.ts puts them in the table. Import it only
// from database tests: it loads the app, which reads its settings on import.
import { changeIncomes } from '../src/server/incomes.ts';
import { archive } from './categories.ts';
import { archivedRefusals, type MonthFlat, type Row, type Who } from './flat.ts';

type Whose = (group: MonthFlat, who: Who) => string;

const ownId: Whose = ({ people }, who) => people[who].memberId;

const anotherId: Whose = ({ people }, who) =>
  who === 'Member' ? people.Owner.memberId : people.Member.memberId;

/** Changes one income, from the month the form names. */
const changing =
  (whose: Whose, monthOf: (group: MonthFlat) => string): Row<MonthFlat>['attempt'] =>
  async (group, who) => {
    const { groupId, people } = group;
    const incomes = [{ memberId: whose(group, who), incomeCents: 100 }];
    const sent = { groupId, month: monthOf(group), incomes };
    return (await changeIncomes(people[who].headers, sent)).outcome;
  };

const inCurrent = ({ month }: MonthFlat) => month;
const inPast = ({ pastMonth }: MonthFlat) => pastMonth;

const changes: { action: string; allowed: Who[]; whose: Whose }[] = [
  { action: 'change their own income', allowed: ['Owner', 'Member'], whose: ownId },
  { action: 'change another Member’s income', allowed: ['Owner'], whose: anotherId },
  {
    action: 'change a Former Member’s income',
    allowed: ['Owner'],
    whose: ({ people }) => people['Former Member'].memberId,
  },
];

export const incomeRows: Row<MonthFlat>[] = changes.flatMap(
  ({ action, allowed, whose }): Row<MonthFlat>[] => [
    { action, allowed, attempt: changing(whose, inCurrent) },
    {
      action: `${action} naming a past month`,
      allowed: [],
      // Who may not do it at all hears that first.
      refusals: Object.fromEntries(allowed.map((who) => [who, 'ended'])),
      attempt: changing(whose, inPast),
    },
    {
      action: `${action} naming an archived month`,
      allowed: [],
      refusals: archivedRefusals,
      prepare: ({ groupId, pastMonth }) => archive(groupId, pastMonth),
      attempt: changing(whose, inPast),
    },
  ],
);
