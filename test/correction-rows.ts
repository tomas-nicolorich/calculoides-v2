// The rows of the permissions table that are about correcting a past month, and
// the past month they correct. test/month-rows.ts puts them in the table. Import
// it only from database tests: it loads the app, which reads its settings on import.
import { eq } from 'drizzle-orm';
import { monthAfter } from '../src/calendar/months.ts';
import { currentMonth } from '../src/calendar/today.ts';
import { database } from '../src/database/database.ts';
import { periodCategories, periodMembers, periods } from '../src/database/schema.ts';
import { correctAmount, correctIncomes } from '../src/server/corrections.ts';
import { archive } from './categories.ts';
import { archivedRefusals, type MonthFlat, type Row, type Who } from './flat.ts';

/** A copy of the current month, one month earlier. */
export async function addPastMonth(groupId: string): Promise<string> {
  const month = monthAfter(currentMonth(), -1);
  await database.insert(periods).values({ groupId, month });
  const members = await database
    .select()
    .from(periodMembers)
    .where(eq(periodMembers.groupId, groupId));
  await database.insert(periodMembers).values(members.map((row) => Object.assign(row, { month })));
  const categories = await database
    .select()
    .from(periodCategories)
    .where(eq(periodCategories.groupId, groupId));
  await database
    .insert(periodCategories)
    .values(categories.map((row) => Object.assign(row, { month })));
  return month;
}

/** Corrects one income of the past month, as `who`. */
async function income(group: MonthFlat, who: Who, memberId: string): Promise<string> {
  const { groupId, pastMonth: month, people } = group;
  const incomes = [{ memberId, incomeCents: 100 }];
  return (await correctIncomes(people[who].headers, { groupId, month, incomes })).outcome;
}

/** Corrects the category's amount in the past month, as `who`. */
async function amount(group: MonthFlat, who: Who): Promise<string> {
  const { groupId, categoryId, pastMonth: month, people } = group;
  const input = { groupId, month, categoryId, amountCents: 200 };
  return (await correctAmount(people[who].headers, input)).outcome;
}

const anotherThan = ({ people }: MonthFlat, who: Who) =>
  who === 'Member' ? people.Owner.memberId : people.Member.memberId;

/** What only the Owner can do, and only while the month isn't archived. */
const corrections: Row<MonthFlat>[] = [
  {
    action: 'correct their own income in a past month',
    allowed: ['Owner'],
    attempt: (group, who) => income(group, who, group.people[who].memberId),
  },
  {
    action: 'correct another Member’s income in a past month',
    allowed: ['Owner'],
    attempt: (group, who) => income(group, who, anotherThan(group, who)),
  },
  {
    action: 'correct a Former Member’s income in a past month',
    allowed: ['Owner'],
    attempt: (group, who) => income(group, who, group.people['Former Member'].memberId),
  },
  { action: 'correct a category amount in a past month', allowed: ['Owner'], attempt: amount },
];

export const correctionRows: Row<MonthFlat>[] = [
  ...corrections,
  ...corrections.map(({ action, attempt }) => ({
    action: `${action} that is archived`,
    allowed: [],
    refusals: archivedRefusals,
    prepare: (group: MonthFlat) => archive(group.groupId, group.pastMonth),
    attempt,
  })),
];
