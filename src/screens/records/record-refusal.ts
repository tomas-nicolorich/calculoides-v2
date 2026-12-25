// What to say when a record's month wouldn't take the save.
import { monthAndYear } from '../../calendar/months.ts';
import { monthRefusal } from '../month/month-refusal.ts';

/** The Group, to say when it starts. */
export interface Named {
  name: string;
  months: readonly { month: string }[];
}

type Refused = Parameters<typeof monthRefusal>[0];

export function recordRefusal(result: Refused, group: Named | null | undefined): string {
  const first = group?.months[0]?.month;
  // A date before the Group's first month is the one way to a missing one.
  return result.outcome === 'missing' && first !== undefined
    ? `${group?.name} starts in ${monthAndYear(first)}.`
    : monthRefusal(result);
}
