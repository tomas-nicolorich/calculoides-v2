// A month's Amounts Owed as they are listed: by the "Who pays whom" card, and in
// the Monthly Report.
import type { Budget, Member } from '../month/queries.ts';

/** A Member with their position in the month, which gives their colour. */
type ListedMember = Member & { colorIndex: number };

interface ListedAmountOwed {
  sender: ListedMember;
  receiver: ListedMember;
  amount: number;
}

const isOwn = ({ sender, receiver }: ListedAmountOwed) => sender.isSelf || receiver.isSelf;

/**
 * Every Amount Owed of the month, by sender and receiver in the order they joined.
 * `null` while no category is marked "Show who owes whom", which is when there
 * is nothing to list at all.
 */
export function amountsOwedByJoining(budget: Budget): ListedAmountOwed[] | null {
  if (!budget.categories.some((category) => category.showsAmountsOwed)) {
    return null;
  }
  const { amountsOwed } = budget.results;
  const members = budget.members.map((member, colorIndex) => ({ ...member, colorIndex }));
  return members.flatMap((sender) =>
    members.flatMap((receiver) =>
      amountsOwed
        .filter((one) => one.senderId === sender.id && one.receiverId === receiver.id)
        .map(({ amount }) => ({ sender, receiver, amount })),
    ),
  );
}

/** The same, with the User's own first: what a screen lists. */
export function listedAmountsOwed(budget: Budget): ListedAmountOwed[] | null {
  const owed = amountsOwedByJoining(budget);
  return owed?.toSorted((first, second) => Number(isOwn(second)) - Number(isOwn(first))) ?? null;
}
