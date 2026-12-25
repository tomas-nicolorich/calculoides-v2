// The Amounts Owed of a month as the "Who pays whom" card lists them.
import { amountsOwed } from '../../calculations/amounts-owed.ts';
import type { Budget, Member } from '../categories/category-draft.ts';

/** A Member with their position in the month, which gives their colour. */
type ListedMember = Member & { colorIndex: number };

interface Payment {
  sender: ListedMember;
  receiver: ListedMember;
  amount: number;
}

const isOwn = ({ sender, receiver }: Payment) => sender.isSelf || receiver.isSelf;

/**
 * Every payment of the month, the User's own first, and otherwise by sender and
 * receiver in the order they joined. `null` while no category is marked "Show
 * who owes whom", which is when there is no card.
 */
export function paymentsOf(budget: Budget): Payment[] | null {
  if (!budget.categories.some((category) => category.showsAmountsOwed)) {
    return null;
  }
  const owed = amountsOwed(budget);
  const members = budget.members.map((member, colorIndex) => ({ ...member, colorIndex }));
  return members
    .flatMap((sender) =>
      members.flatMap((receiver) =>
        owed
          .filter((one) => one.senderId === sender.id && one.receiverId === receiver.id)
          .map(({ amount }) => ({ sender, receiver, amount })),
      ),
    )
    .toSorted((first, second) => Number(isOwn(second)) - Number(isOwn(first)));
}
