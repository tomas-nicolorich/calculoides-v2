// What Adjust holds until it is saved, and what a card shows meanwhile. Only the
// rows that end up different from what is saved are sent.
import type { submitContributions } from '../../server/savings.functions.ts';
import { amountText, centsOf } from '../../money/money.ts';
import type { Member } from '../month/queries.ts';
import { viewOf, type ContributionRow } from './goal-view.ts';
import type { Goal } from './queries.ts';

/** One row of a save, as the server takes it. */
export type ContributionChange = Parameters<
  typeof submitContributions
>[0]['data']['contributions'][number];

/** What was done to a goal's rows since Adjust was opened. */
interface Adjustment {
  /** What a field reads, by Member ID. */
  typed: Readonly<Record<string, string>>;
  /** Who was put back on Income Split. */
  reset: ReadonlySet<string>;
  /** As it was before the last Reset to Income Split, for its undo. */
  beforeReset: Adjustment | null;
}

export const untouched: Adjustment = { typed: {}, reset: new Set(), beforeReset: null };

export function typeIn(adjustment: Adjustment, memberId: string, text: string): Adjustment {
  return { ...adjustment, typed: { ...adjustment.typed, [memberId]: text } };
}

export function resetRows(adjustment: Adjustment, memberIds: readonly string[]): Adjustment {
  // Pressed again with nothing typed since: the undo still goes back past it.
  const isReset = memberIds.every(
    (id) => adjustment.reset.has(id) && adjustment.typed[id] === undefined,
  );
  if (isReset) {
    return adjustment;
  }
  const kept = Object.entries(adjustment.typed).filter(([id]) => !memberIds.includes(id));
  return {
    typed: Object.fromEntries(kept),
    reset: new Set([...adjustment.reset, ...memberIds]),
    beforeReset: adjustment,
  };
}

export function undoReset(adjustment: Adjustment): Adjustment {
  return adjustment.beforeReset ?? adjustment;
}

/**
 * One row's field, and the amount it asks to have saved: `undefined` leaves the
 * Member on Income Split.
 */
function draftOf(
  { member, amount: calculated }: ContributionRow,
  saved: number | undefined,
  adjustment: Adjustment,
) {
  const before = adjustment.reset.has(member.id) ? undefined : saved;
  const typed = adjustment.typed[member.id];
  const text = typed ?? amountText(before ?? calculated);
  const cents = centsOf(text.trim());
  // Typing what Income Split gives into a row that follows it changes nothing.
  const isAsBefore =
    typed === undefined || cents === null || (before === undefined && cents === calculated);
  return { member, text, isWrong: cents === null, amount: isAsBefore ? before : cents, saved };
}

/** The card's figures with what has been done in Adjust. */
export function adjustedView(
  goal: Goal,
  members: readonly Member[],
  currentMonth: string,
  adjustment: Adjustment,
) {
  const saved = new Map(goal.customised.map((row) => [row.memberId, row.amountCents]));
  const onIncomeSplit = viewOf({ ...goal, customised: [] }, members, currentMonth).rows;
  const drafts = onIncomeSplit.map((row) => draftOf(row, saved.get(row.member.id), adjustment));
  const customised = drafts.flatMap(({ member, amount }) =>
    amount === undefined ? [] : [{ memberId: member.id, amountCents: amount }],
  );
  const view = viewOf({ ...goal, customised }, members, currentMonth);
  const changed: ContributionChange[] = drafts
    .filter((draft) => draft.amount !== draft.saved)
    .map(({ member, amount }) => ({ memberId: member.id, amountCents: amount ?? null }));
  const wrong = drafts.filter((draft) => draft.isWrong).map((draft) => draft.member.name);
  return {
    ...view,
    // The view's rows are its own, so each takes its field.
    rows: view.rows.map((row, index) =>
      Object.assign(row, {
        text: drafts[index]?.text ?? '',
        isWrong: drafts[index]?.isWrong ?? false,
      }),
    ),
    changed,
    /** What is wrong with what was typed, or `null` when it can be saved. */
    wrong: wrong.length > 0 ? `Enter a valid non-negative amount for ${wrong.join(', ')}.` : null,
  };
}
