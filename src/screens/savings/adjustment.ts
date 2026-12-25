// What Adjust holds until it is saved, and what a card shows meanwhile. Only the
// rows that the User changed are sent, and the others follow what is loaded.
import type { submitContributions } from '../../server/savings.functions.ts';
import { amountText, centsOf } from '../../money/money.ts';
import type { Member } from '../month/queries.ts';
import { viewOf, type ContributionRow } from './goal-view.ts';
import type { Goal } from './queries.ts';

/** One row of a save, as the server takes it. */
export type ContributionChange = Parameters<
  typeof submitContributions
>[0]['data']['contributions'][number];

/** A goal's amounts by Member ID: the customised ones, and what Income Split gives. */
interface Amounts {
  saved: ReadonlyMap<string, number>;
  split: ReadonlyMap<string, number>;
}

/** What the User did to one row. */
interface Change {
  /** What its field reads, or `null` while it shows what a reset gave it. */
  text: string | null;
  reset: boolean;
  /** What it asks to have saved: `undefined` is Income Split. */
  asks: number | undefined;
  /** The row's amounts when the User last changed it. */
  seenSaved: number | undefined;
  seenSplit: number | undefined;
}

/** What was done to a goal's rows since Adjust was opened. */
interface Adjustment {
  /** By Member ID. */
  changes: ReadonlyMap<string, Change>;
  /** As it was before the last Reset to Income Split, for its undo. */
  beforeReset: Adjustment | null;
}

export const untouched: Adjustment = { changes: new Map(), beforeReset: null };

const isUnreadable = (text: string | null): boolean =>
  text !== null && centsOf(text.trim()) === null;

/**
 * What the User did to a row, as long as it counts. A row that asks for what was
 * already stored, as one typed back does, counts only until its amounts are
 * loaded anew and differ.
 */
function changeOf(
  adjustment: Adjustment,
  memberId: string,
  { saved, split }: Amounts,
): Change | undefined {
  const change = adjustment.changes.get(memberId);
  if (change === undefined) {
    return undefined;
  }
  const isTheirs = isUnreadable(change.text) || change.asks !== change.seenSaved;
  const isAsSeen =
    change.seenSaved === saved.get(memberId) && change.seenSplit === split.get(memberId);
  return isTheirs || isAsSeen ? change : undefined;
}

export function typeIn(
  adjustment: Adjustment,
  { memberId, text }: { memberId: string; text: string },
  amounts: Amounts,
): Adjustment {
  const reset = changeOf(adjustment, memberId, amounts)?.reset ?? false;
  const seenSaved = amounts.saved.get(memberId);
  const seenSplit = amounts.split.get(memberId);
  const before = reset ? undefined : seenSaved;
  const cents = centsOf(text.trim());
  // Typing what Income Split gives into a row that follows it asks for nothing new.
  const asks = cents === null || (before === undefined && cents === seenSplit) ? before : cents;
  const change = { text, reset, asks, seenSaved, seenSplit };
  return { ...adjustment, changes: new Map(adjustment.changes).set(memberId, change) };
}

export function resetRows(
  adjustment: Adjustment,
  memberIds: readonly string[],
  amounts: Amounts,
): Adjustment {
  // Pressed again with nothing typed since: the undo still goes back past it.
  const isReset = memberIds.every((id) => {
    const change = changeOf(adjustment, id, amounts);
    return change?.reset === true && change.text === null;
  });
  if (isReset) {
    return adjustment;
  }
  const changes = new Map(adjustment.changes);
  for (const id of memberIds) {
    changes.set(id, {
      text: null,
      reset: true,
      asks: undefined,
      seenSaved: amounts.saved.get(id),
      seenSplit: amounts.split.get(id),
    });
  }
  return { changes, beforeReset: adjustment };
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
  adjustment: Adjustment,
  amounts: Amounts,
) {
  const saved = amounts.saved.get(member.id);
  const change = changeOf(adjustment, member.id, amounts);
  const before = change?.reset === true ? undefined : saved;
  const typed = change?.text ?? null;
  const isWrong = isUnreadable(typed);
  const amount = typed === null || isWrong ? before : change?.asks;
  // A row that asks for Income Split shows what that gives now, not what it gave.
  const isOutOfDate = !isWrong && amount === undefined && change?.seenSplit !== calculated;
  const text = typed === null || isOutOfDate ? amountText(amount ?? calculated) : typed;
  return { member, text, isWrong, isTyped: typed !== null, amount, saved };
}

/** The card's figures with what has been done in Adjust. */
export function adjustedView(
  goal: Goal,
  members: readonly Member[],
  currentMonth: string,
  adjustment: Adjustment,
) {
  const onIncomeSplit = viewOf({ ...goal, customised: [] }, members, currentMonth);
  const amounts: Amounts = {
    saved: new Map(goal.customised.map((row) => [row.memberId, row.amountCents])),
    split: onIncomeSplit.contributions,
  };
  const drafts = onIncomeSplit.rows.map((row) => draftOf(row, adjustment, amounts));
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
    /** What `typeIn` and `resetRows` hold a change against. */
    amounts,
    /** Whose field the User typed in. */
    typed: new Set(drafts.filter((draft) => draft.isTyped).map((draft) => draft.member.id)),
    changed,
    /** What is wrong with what was typed, or `null` when it can be saved. */
    wrong: wrong.length > 0 ? `Enter a valid non-negative amount for ${wrong.join(', ')}.` : null,
  };
}
