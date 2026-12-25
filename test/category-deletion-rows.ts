// The rows of the permissions table that are about deleting a category and
// keeping it. test/month-rows.ts puts them in the table. Import it only from
// database tests: it loads the app, which reads its settings on import.
import { currentMonth } from '../src/calendar/today.ts';
import { deleteCategory, keepCategory } from '../src/server/category-deletion.ts';
import type { MonthFlat, Row } from './flat.ts';

const actions = [
  { name: 'delete a Budget Category', act: deleteCategory },
  { name: '"Keep category"', act: keepCategory },
];

/** Only the Owner can, and only in the current month. */
export const categoryDeletionRows: Row<MonthFlat>[] = actions.flatMap(({ name, act }) => {
  const attemptIn = async (group: MonthFlat, month: string, who: Parameters<typeof act>[0]) => {
    const { groupId, categoryId } = group;
    return (await act(who, { groupId, categoryId, month })).outcome === 'done';
  };
  return [
    {
      action: name,
      allowed: ['Owner'],
      attempt: (group, who) => attemptIn(group, currentMonth(), group.people[who].headers),
    },
    {
      action: `${name} in a past month`,
      allowed: [],
      attempt: (group, who) => attemptIn(group, group.pastMonth, group.people[who].headers),
    },
  ];
});
