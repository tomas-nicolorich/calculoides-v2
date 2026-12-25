// What Ada sees of the seeded "Example flat". Import it only from database
// tests: it loads the app, which reads its settings on import.
import { seedLogin } from '../scripts/seed-data.ts';
import { loggedInHeaders } from '../scripts/seed-members.ts';
import { listExpenses } from '../src/server/expense-list.ts';
import { myGroups, openGroup } from '../src/server/groups.ts';
import { monthBudget } from '../src/server/months.ts';
import { listGoals } from '../src/server/savings.ts';
import { listTransfers } from '../src/server/transfer-list.ts';

const everything = { memberId: null, categoryId: null, page: 1 };

/** Logs in as the README says to. */
export async function seededFlat() {
  const headers = await loggedInHeaders(seedLogin.email, seedLogin.password);
  const groups = await myGroups(headers);
  const groupId = groups.find((group) => group.name === 'Example flat')?.id ?? '';
  return {
    headers,
    /** By name, with how many Members each counts. */
    async categories(month: string) {
      const budget = await monthBudget(headers, { groupId, month });
      const everyone = budget?.members.length ?? 0;
      return (budget?.categories ?? [])
        .map(({ name, appliesTo, showsAmountsOwed }) => ({
          name,
          countedIn: appliesTo === 'everyone' ? everyone : appliesTo.length,
          showsAmountsOwed,
        }))
        .toSorted((left, right) => left.name.localeCompare(right.name));
    },
    async isArchived(month: string) {
      const group = await openGroup(headers, groupId);
      return group?.months.find((kept) => kept.month === month)?.isArchived;
    },
    /** The count of the month's, with the dates and payers of its first page. */
    async expenses(month: string) {
      const query = { ...everything, groupId, month, from: null, to: null };
      const listed = await listExpenses(headers, query);
      const shown = listed?.expenses ?? [];
      return {
        count: listed?.count ?? 0,
        dates: shown.map((expense) => expense.date),
        payers: new Set(shown.map((expense) => expense.payer.id)),
      };
    },
    /** The Savings Goals of the Group with this name, as Ada reads them. */
    async goals(name: string) {
      const group = groups.find((kept) => kept.name === name);
      if (group === undefined) {
        throw new Error(`The seed made no Group called ${name}.`);
      }
      const goals = await listGoals(headers, group.id);
      if (goals === null) {
        throw new Error(`Ada can't see the Savings Goals of ${name}.`);
      }
      return goals;
    },
    async transferCount(month: string) {
      const listed = await listTransfers(headers, { ...everything, groupId, month });
      return listed?.count ?? 0;
    },
  };
}
