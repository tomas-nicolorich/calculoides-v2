// What a category's form holds, and what it sends. A Member Subset whose Members
// were not touched is not sent, so that changing something else can never turn it
// into "everyone", even when it holds every Member who is left.
import { amountText, centsOf } from '../../money/money.ts';
import type { Category, Member } from '../month/queries.ts';
import { otherIcon } from '../ui/category-icon.tsx';

/** Delete and "Keep category", as `use-category-deletion.tsx` does them. */
export interface CategoryDeletion {
  remove: (category: Category) => void;
  /** Acts at once. A dialog comes up only if it didn't work. */
  keep: (category: Category) => void;
  /** "Keep category" is on its way for this one. */
  keeping: string | null;
}

/** Who the form picked: everyone, or some. */
export type Picked = 'everyone' | string[];

/**
 * `Untouched` is `null` where the Members can still be as saved, because none of
 * their buttons was pressed, and `never` for a new category.
 */
export interface Draft<Untouched extends null = null> {
  name: string;
  /** As typed. */
  amount: string;
  icon: string;
  showsAmountsOwed: boolean;
  picked: Picked | Untouched;
}

/** The form as it opens for a new category. */
export function newDraft(): Draft<never> {
  return { name: '', amount: '', icon: otherIcon, showsAmountsOwed: false, picked: 'everyone' };
}

/** The form as it opens with what `category` has. */
export function draftOf(category: Category): Draft {
  return {
    name: category.name,
    amount: amountText(category.amount),
    icon: category.icon ?? otherIcon,
    showsAmountsOwed: category.showsAmountsOwed,
    picked: null,
  };
}

function isIn(who: Picked | null, category: Category | null, memberId: string): boolean {
  const applies = who ?? category?.appliesTo ?? [];
  return applies === 'everyone' || applies.includes(memberId);
}

/** The Members who can be picked, who are those still in the Group. */
export function picksOf(
  picked: Picked | null,
  category: Category | null,
  members: Member[],
): { member: Member; on: boolean }[] {
  return members
    .filter((member) => !member.isFormer)
    .map((member) => ({ member, on: isIn(picked, category, member.id) }));
}

/** What is picked after the Member's button is pressed. */
export function toggled(
  picked: Picked | null,
  category: Category | null,
  members: Member[],
  memberId: string,
): Picked {
  const picks = picksOf(picked, category, members);
  const on = picks.filter((pick) => pick.on !== (pick.member.id === memberId));
  return on.length === picks.length ? 'everyone' : on.map((pick) => pick.member.id);
}

/** What the category will apply to if saved as it is. */
export function reachOf(
  picked: Picked | null,
  category: Category | null,
  members: Member[],
): 'everyone' | 'subset' | 'nobody' {
  const applies = picked ?? category?.appliesTo ?? [];
  if (applies === 'everyone') {
    return 'everyone';
  }
  // What was left alone can hold a Former Member only.
  const some = picked === null ? applies : picksOf(picked, category, members).filter((p) => p.on);
  return some.length > 0 ? 'subset' : 'nobody';
}

/** What the form sends. `selection` is `null` where the Members stay as saved. */
export interface Fields<Untouched extends null = null> {
  name: string;
  icon: string;
  amountCents: number;
  showsAmountsOwed: boolean;
  selection: Picked | Untouched;
}

/** What to send, or `null` while the form can't be saved. */
export function fieldsOf<Untouched extends null>(
  draft: Draft<Untouched>,
  category: Category | null,
  members: Member[],
): Fields<Untouched> | null {
  const name = draft.name.trim();
  const amountCents = centsOf(draft.amount.trim());
  const { icon, showsAmountsOwed, picked } = draft;
  if (name === '' || amountCents === null || reachOf(picked, category, members) === 'nobody') {
    return null;
  }
  const selection = Array.isArray(picked)
    ? picksOf(picked, category, members)
        .filter((pick) => pick.on)
        .map((pick) => pick.member.id)
    : picked;
  return { name, icon, amountCents, showsAmountsOwed, selection };
}
