// What a Transfer's form holds, and who it can name. Its category and Members
// are those of the month of its date, so a change of date can take one away.
import { categoryLines } from '../../calculations/category.ts';
import { monthAndYear } from '../../calendar/months.ts';
import { centsOf } from '../../money/money.ts';
import type { Budget, Member } from '../categories/category-draft.ts';

export interface TransferDraft {
  /** As typed. */
  amount: string;
  date: string;
  giverId: string;
  /** Of the chosen one, to name them when the month doesn't count them. */
  giverName: string;
  receiverId: string | null;
  receiverName: string;
}

/** The form as it opens from `giver`'s row, on `date`. */
export function transferDraftOf(giver: { id: string; name: string }, date: string): TransferDraft {
  return {
    amount: '',
    date,
    giverId: giver.id,
    giverName: giver.name,
    receiverId: null,
    receiverName: '',
  };
}

const nobody: { givers: Member[]; receivers: Member[] } = { givers: [], receivers: [] };

/**
 * Who the User can name in a Transfer given by `giverId`. The Owner can name
 * anyone the month counts. A Member either gives, to someone still in the Group,
 * or receives from them.
 */
export function partiesOf(
  budget: Pick<Budget, 'role' | 'members'>,
  giverId: string,
): { givers: Member[]; receivers: Member[] } {
  const { role, members } = budget;
  const others = members.filter((member) => member.id !== giverId);
  if (role === 'owner') {
    return { givers: members, receivers: others };
  }
  const self = members.find((member) => member.isSelf);
  const giver = members.find((member) => member.id === giverId);
  if (self === undefined || giver === undefined || giver.isFormer) {
    return nobody;
  }
  return giver.isSelf
    ? { givers: [self], receivers: others.filter((member) => !member.isFormer) }
    : { givers: [giver], receivers: [self] };
}

/** Why the User can't have the giver in this month. */
function giverProblem(draft: TransferDraft, budget: Budget, month: string): string | null {
  if (budget.role !== 'owner' && budget.members.every((member) => !member.isSelf)) {
    return `${monthAndYear(month)} doesn’t count you, so you can’t record a Transfer in it.`;
  }
  return budget.members.some((member) => member.id === draft.giverId)
    ? null
    : `${monthAndYear(month)} doesn’t count ${draft.giverName}.`;
}

function receiverProblem(draft: TransferDraft, budget: Budget, month: string): string | null {
  const { receiverId, receiverName } = draft;
  return receiverId === null || budget.members.some((member) => member.id === receiverId)
    ? null
    : `${monthAndYear(month)} doesn’t count ${receiverName}.`;
}

/** What the form offers before the month of its date is loaded. */
const unloaded = {
  choosesGiver: false,
  choosesReceiver: false,
  members: [] as Member[],
  ...nobody,
  giver: undefined,
  receiver: undefined,
  category: undefined,
  /** What the giver can still give, in cents. */
  available: undefined,
  categoryProblem: null,
  giverProblem: null,
  receiverProblem: null,
};

/** What the form offers and has chosen, in the month of its date. */
export function transferChoices(
  draft: TransferDraft,
  wanted: { id: string; name: string },
  { budget, month }: { budget: Budget | null | undefined; month: string },
) {
  if (budget === null || budget === undefined) {
    return unloaded;
  }
  const { givers, receivers } = partiesOf(budget, draft.giverId);
  const giver = givers.find((member) => member.id === draft.giverId);
  const isOwner = budget.role === 'owner';
  // A Member who receives has nobody to choose but themselves.
  const fixed = !isOwner && giver?.isSelf === false;
  const category = budget.categories.find(({ id }) => id === wanted.id);
  const line =
    category === undefined
      ? undefined
      : categoryLines(category, budget).find(({ id }) => id === giver?.id);
  return {
    choosesGiver: isOwner,
    choosesReceiver: !fixed,
    members: budget.members,
    givers,
    receivers,
    giver,
    receiver: fixed ? receivers[0] : receivers.find((member) => member.id === draft.receiverId),
    category,
    available: line === undefined ? undefined : Math.max(line.quota, 0),
    categoryProblem:
      category === undefined
        ? `${monthAndYear(month)} doesn’t have “${wanted.name}”. Choose another date.`
        : null,
    giverProblem: giverProblem(draft, budget, month),
    receiverProblem: receiverProblem(draft, budget, month),
  };
}

export type TransferChoices = ReturnType<typeof transferChoices>;

/** What to send, or `null` while the form can't be saved. */
export function transferFieldsOf(
  draft: TransferDraft,
  { category, giver, receiver }: TransferChoices,
) {
  const amountCents = centsOf(draft.amount.trim());
  if (amountCents === null || amountCents === 0) {
    return null;
  }
  if (category === undefined || giver === undefined || receiver === undefined) {
    return null;
  }
  return {
    categoryId: category.id,
    giverId: giver.id,
    receiverId: receiver.id,
    amountCents,
    date: draft.date,
  };
}
