// What Adjust holds until it is saved, and what a card shows meanwhile. Only the
// rows that the User changed are sent, and the others follow what is loaded.
import type { submitContributions } from '../../server/savings.functions.ts';
import { amountText, centsOf } from '../../money/money.ts';
import { wrongRows } from '../member-rows.ts';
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
 * One row as the User left it. `asks` is the amount that it asks to have saved:
 * `undefined` leaves the Member on Income Split.
 */
function rowStateOf(memberId: string, adjustment: Adjustment, amounts: Amounts) {
  const saved = amounts.saved.get(memberId);
  const change = changeOf(adjustment, memberId, amounts);
  const before = change?.reset === true ? undefined : saved;
  const typed = change?.text ?? null;
  const isWrong = isUnreadable(typed);
  const asks = typed === null || isWrong ? before : change?.asks;
  return { typed, isWrong, asks, saved, seenSplit: change?.seenSplit };
}

/** A card's row with its field. */
function withField(row: ContributionRow, state: ReturnType<typeof rowStateOf>) {
  const { typed, isWrong, asks, saved, seenSplit } = state;
  // A row that asks for Income Split shows what that gives now, not what it gave.
  const isOutOfDate = !isWrong && asks === undefined && seenSplit !== row.amount;
  const text = typed === null || isOutOfDate ? amountText(asks ?? row.amount) : typed;
  return { ...row, text, isWrong, isTyped: typed !== null, asks, saved };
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
  const stateOf = (row: ContributionRow) => rowStateOf(row.member.id, adjustment, amounts);
  const customised = onIncomeSplit.rows.flatMap((row) => {
    const { asks } = stateOf(row);
    return asks === undefined ? [] : [{ memberId: row.member.id, amountCents: asks }];
  });
  const view = viewOf({ ...goal, customised }, members, currentMonth);
  const rows = view.rows.map((row) => withField(row, stateOf(row)));
  const changed: ContributionChange[] = rows
    .filter((row) => row.asks !== row.saved)
    .map(({ member, asks }) => ({ memberId: member.id, amountCents: asks ?? null }));
  const wrong = rows.filter((row) => row.isWrong).map((row) => row.member.name);
  return {
    ...view,
    rows,
    /** What `typeIn` and `resetRows` hold a change against. */
    amounts,
    changed,
    /** What is wrong with what was typed, or `null` when it can be saved. */
    wrong: wrongRows('amount', wrong),
  };
}
