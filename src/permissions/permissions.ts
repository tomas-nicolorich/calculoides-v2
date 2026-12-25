// Who may do what (see "Permissions" in the spec). A new action is one line in
// `rules`, and a row of the permissions table (test/permissions.ts).

export type Role = 'owner' | 'member';

/** The current Member a User is in a Group. Former Members and outsiders are nobody. */
export interface Actor {
  memberId: string;
  role: Role;
}

/**
 * A rule about a record is told the Members it is in the name of: an Expense's
 * payer, or a Transfer's giver and receiver. The other rules look at the actor
 * only.
 */
type Rule = (actor: Actor, inNameOf: readonly string[]) => boolean;

const anyMember: Rule = () => true;
const ownerOnly: Rule = (actor) => actor.role === 'owner';
const ownerOrNamed: Rule = (actor, inNameOf) =>
  actor.role === 'owner' || inNameOf.includes(actor.memberId);

const rules = {
  'see-members': anyMember,
  // Every Period, open or archived.
  'see-months': anyMember,
  // From the Current Period on. `mayChangeRows` says which of the two it is.
  'change-own-income': anyMember,
  'change-others-income': ownerOnly,
  // Both from the Current Period on. A new name shows in every Open Period.
  'create-category': anyMember,
  'edit-category': anyMember,
  // Both in the Current Period only.
  'delete-category': ownerOnly,
  'keep-category': ownerOnly,
  // In a past Open Period, for that month alone.
  'correct-income': ownerOnly,
  'correct-amount': ownerOnly,
  // In an Open Period. A change needs it for the old payer and for the new one,
  // so only the Owner can change who paid.
  'record-expense': ownerOrNamed,
  'delete-expense': ownerOrNamed,
  // In an Open Period, named: the giver and the receiver. Nothing edits one.
  'record-transfer': ownerOrNamed,
  'delete-transfer': ownerOrNamed,
  // "Delete all" the Expenses or the Transfers of one Open Period.
  'delete-all-records': ownerOnly,
  // Needed as well to record a Transfer with someone who has left the Group.
  'record-for-former-member': ownerOnly,
  // A month that has ended, and one that is archived.
  'archive-month': ownerOnly,
  'undo-archive': ownerOnly,
  // Savings Goals belong to no month.
  'create-goal': anyMember,
  'edit-goal': anyMember,
  'delete-goal': ownerOnly,
  // Customising and resetting alike. `mayChangeRows` says which of the two it is.
  'change-own-contribution': anyMember,
  'change-others-contribution': ownerOnly,
  'leave-group': anyMember,
  'rename-group': ownerOnly,
  'change-owner': ownerOnly,
  'manage-invitations': ownerOnly,
  'delete-group': ownerOnly,
  'remove-member': ownerOnly,
};

export type Action = keyof typeof rules;

export function may(
  actor: Actor | null,
  action: Action,
  inNameOf: readonly string[] = [],
): boolean {
  return actor !== null && rules[action](actor, inNameOf);
}

/**
 * For a save of several Members' rows at once, which is one action when they are
 * all the actor's own and another when any is someone else's.
 */
export function mayChangeRows(
  actor: Actor,
  memberIds: readonly string[],
  { own, others }: { own: Action; others: Action },
): boolean {
  return may(actor, memberIds.every((id) => id === actor.memberId) ? own : others);
}
