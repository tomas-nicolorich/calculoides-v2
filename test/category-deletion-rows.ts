// The rows of the permissions table that are about deleting a category and
// keeping it. test/month-rows.ts puts them in the table. Import it only from
// database tests: it loads the app, which reads its settings on import.
import { deleteCategory, keepCategory } from '../src/server/category-deletion.ts';
import { archive, endCategories } from './categories.ts';
import { archivedRefusals, type MonthFlat, type Row } from './flat.ts';

const actions = [
  { name: 'delete a Budget Category', act: deleteCategory, needsEnding: false },
  { name: '"Keep category"', act: keepCategory, needsEnding: true },
];

/** Only the Owner can, and only in the current month. */
export const categoryDeletionRows: Row<MonthFlat>[] = actions.flatMap(
  ({ name, act, needsEnding }): Row<MonthFlat>[] => {
    const attemptIn =
      (monthOf: (group: MonthFlat) => string): Row<MonthFlat>['attempt'] =>
      async (group, who) => {
        const { groupId, categoryId, people } = group;
        const sent = { groupId, categoryId, month: monthOf(group) };
        return (await act(people[who].headers, sent)).outcome;
      };
    const inCurrent = attemptIn(({ month }) => month);
    const inPast = attemptIn(({ pastMonth }) => pastMonth);
    // Only an Ending Category has something to keep.
    const end = async (groupId: string, month: string) => {
      if (needsEnding) {
        await endCategories(groupId, month);
      }
    };
    return [
      {
        action: name,
        allowed: ['Owner'],
        prepare: ({ groupId, month }) => end(groupId, month),
        attempt: inCurrent,
      },
      {
        action: `${name} in a past month`,
        allowed: [],
        refusals: { Owner: 'ended' },
        prepare: ({ groupId, pastMonth }) => end(groupId, pastMonth),
        attempt: inPast,
      },
      {
        action: `${name} in an archived month`,
        allowed: [],
        refusals: archivedRefusals,
        prepare: async ({ groupId, pastMonth }) => {
          await end(groupId, pastMonth);
          await archive(groupId, pastMonth);
        },
        attempt: inPast,
      },
    ];
  },
);
