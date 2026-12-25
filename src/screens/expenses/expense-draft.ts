// What an Expense's form holds, and what it can be given. Its category and payer
// are those of the month of its date, so a change of date can take one away.
import { byAmount } from '../../calculations/category.ts';
import { monthAndYear } from '../../calendar/months.ts';
import { amountText, centsOf } from '../../money/money.ts';
import type { Budget } from '../categories/category-draft.ts';
import type { ListedExpense } from './queries.ts';

export interface ExpenseDraft {
  description: string;
  /** As typed. */
  amount: string;
  date: string;
  categoryId: string | null;
  /** Of the chosen one, to name it when the month doesn't have it. */
  categoryName: string;
  /** `null`: the User. */
  payerId: string | null;
  payerName: string;
}

/** The form as it opens: for a new Expense on `date`, or with what `expense` has. */
export function expenseDraftOf(expense: ListedExpense | null, date: string): ExpenseDraft {
  return expense === null
    ? {
        description: '',
        amount: '',
        date,
        categoryId: null,
        categoryName: '',
        payerId: null,
        payerName: '',
      }
    : {
        description: expense.description,
        amount: amountText(expense.amountCents),
        date: expense.date,
        categoryId: expense.category.id,
        categoryName: expense.category.name,
        payerId: expense.payer.id,
        payerName: expense.payer.name,
      };
}

function categoryProblem(draft: ExpenseDraft, budget: Budget, month: string): string | null {
  if (budget.categories.length === 0) {
    return `${monthAndYear(month)} has no Budget Category yet. Add one on the dashboard first.`;
  }
  const gone =
    draft.categoryId !== null && budget.categories.every(({ id }) => id !== draft.categoryId);
  return gone
    ? `${monthAndYear(month)} doesn’t have “${draft.categoryName}”. Choose another category.`
    : null;
}

/** Only the Owner chooses who paid: everyone else records what they paid. */
function payerIn(draft: ExpenseDraft, budget: Budget, month: string) {
  const self = budget.members.find((member) => member.isSelf);
  if (budget.role !== 'owner') {
    const problem =
      self === undefined
        ? `${monthAndYear(month)} doesn’t count you, so you can’t record an Expense in it.`
        : null;
    return { payer: self, payerProblem: problem };
  }
  const wanted = draft.payerId ?? self?.id;
  const payer = budget.members.find((member) => member.id === wanted);
  const problem =
    payer === undefined && draft.payerId !== null
      ? `${monthAndYear(month)} doesn’t count ${draft.payerName}. Choose who paid.`
      : null;
  return { payer, payerProblem: problem };
}

/** What the form offers and has chosen, in the month of its date, once it is loaded. */
export function choicesFor(draft: ExpenseDraft, budget: Budget | null | undefined, month: string) {
  if (budget === null || budget === undefined) {
    return {
      choosesPayer: false,
      members: [],
      categories: [],
      category: undefined,
      categoryProblem: null,
      payer: undefined,
      payerProblem: null,
    };
  }
  return {
    choosesPayer: budget.role === 'owner',
    members: budget.members,
    categories: budget.categories.toSorted(byAmount),
    category: budget.categories.find((category) => category.id === draft.categoryId),
    categoryProblem: categoryProblem(draft, budget, month),
    ...payerIn(draft, budget, month),
  };
}

export type Choices = ReturnType<typeof choicesFor>;

/** What to send, or `null` while the form can't be saved. */
export function expenseFieldsOf(draft: ExpenseDraft, { category, payer }: Choices) {
  const description = draft.description.trim();
  const amountCents = centsOf(draft.amount.trim());
  if (description === '' || amountCents === null || amountCents === 0) {
    return null;
  }
  if (category === undefined || payer === undefined) {
    return null;
  }
  return {
    description,
    amountCents,
    date: draft.date,
    categoryId: category.id,
    payerId: payer.id,
  };
}
