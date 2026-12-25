// What the form of a Savings Goal holds, and what it sends.
import { amountText, centsOf } from '../../money/money.ts';
import { otherIcon } from '../ui/category-icon.tsx';
import type { Goal } from './queries.ts';

export interface Draft {
  name: string;
  icon: string;
  /** As typed, like `current`. */
  target: string;
  /** The Current Amount. */
  current: string;
  /** The Target Date, as its first day, or nothing. */
  targetMonth: string;
}

export function newDraft(): Draft {
  return { name: '', icon: otherIcon, target: '', current: '0', targetMonth: '' };
}

/** The form as it opens with what `goal` has. */
export function draftOf(goal: Goal): Draft {
  return {
    name: goal.name,
    icon: goal.icon ?? otherIcon,
    target: amountText(goal.targetCents),
    current: amountText(goal.currentCents),
    targetMonth: goal.targetMonth,
  };
}

/** What to send, or `null` while the form can't be saved. */
export function fieldsOf({ name, icon, target, current, targetMonth }: Draft) {
  const targetCents = centsOf(target.trim());
  // Left empty, nothing is saved yet.
  const currentCents = current.trim() === '' ? 0 : centsOf(current.trim());
  if (
    name.trim() === '' ||
    targetCents === null ||
    targetCents === 0 ||
    currentCents === null ||
    targetMonth === ''
  ) {
    return null;
  }
  return { name: name.trim(), icon, targetCents, currentCents, targetMonth };
}
