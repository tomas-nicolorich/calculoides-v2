// What to say when a save to a month was not made, for every screen that writes
// to one. A save that only the Owner is offered can use it as it is.
import { monthAndYear, monthName } from '../../calendar/months.ts';
import { refusedBecause } from '../use-save.ts';

/** The answers of server/month-access.ts that wrote nothing. */
type Refused =
  | { outcome: 'refused'; role: 'owner' | 'member' | null }
  | { outcome: 'archived' | 'missing' | 'future' | 'ended'; month: string };

export function monthRefusal(result: Refused): string {
  switch (result.outcome) {
    case 'refused': {
      return refusedBecause(result.role);
    }
    case 'archived': {
      return `${monthName(result.month)} was archived, so it can't change.`;
    }
    case 'missing': {
      return `This Group has no ${monthAndYear(result.month)}, so this wasn't saved.`;
    }
    case 'ended': {
      return `${monthName(result.month)} has ended, so this wasn't saved.`;
    }
    case 'future': {
      break;
    }
  }
  return "The date can't be after today.";
}
