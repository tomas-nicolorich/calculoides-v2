// The Amounts Owed of a month as the "Who pays whom" card lists them.
import type { Budget, Member } from '../month/queries.ts';

/** A Member with their position in the month, which gives their colour. */
type ListedMember = Member & { colorIndex: number };

interface Payment {
  sender: ListedMember;
  receiver: ListedMember;
  amount: number;
}

const isOwn = ({ sender, receiver }: Payment) => sender.isSelf || receiver.isSelf;

/**
 * Every payment of the month, by sender and receiver in the order they joined.
 * `null` while no category is marked "Show who owes whom", which is when there
 * is nothing to list at all.
 */
export function paymentsByJoining(budget: Budget): Payment[] | null {
  if (!budget.categories.some((category) => category.showsAmountsOwed)) {
    return null;
  }
  const owed = budget.results.amountsOwed;
  const members = budget.members.map((member, colorIndex) => ({ ...member, colorIndex }));
  return members.flatMap((sender) =>
    members.flatMap((receiver) =>
      owed
        .filter((one) => one.senderId === sender.id && one.receiverId === receiver.id)
        .map(({ amount }) => ({ sender, receiver, amount })),
    ),
  );
}

/** The same, with the User's own first: what a screen lists. */
export function paymentsOf(budget: Budget): Payment[] | null {
  const payments = paymentsByJoining(budget);
  return (
    payments?.toSorted((first, second) => Number(isOwn(second)) - Number(isOwn(first))) ?? null
  );
}
