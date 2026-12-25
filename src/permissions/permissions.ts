// Who may do what (see "Permissions" in the spec). A new action is one line in
// `rules`, and a row in server/permissions.db.test.ts.

export type Role = 'owner' | 'member';

/** The current Member a User is in a Group. Former Members and outsiders are nobody. */
export interface Actor {
  memberId: string;
  role: Role;
}

const anyMember = (): boolean => true;
const ownerOnly = (actor: Actor): boolean => actor.role === 'owner';

const rules = {
  'see-members': anyMember,
  // Every Period, open or archived.
  'see-months': anyMember,
  // From the Current Period on. See server/incomes.ts for which of the two it is.
  'change-own-income': anyMember,
  'change-others-income': ownerOnly,
  // Both from the Current Period on. A new name shows in every Open Period.
  'create-category': anyMember,
  'edit-category': anyMember,
  // In a past Open Period, for that month alone.
  'correct-income': ownerOnly,
  'correct-amount': ownerOnly,
  'leave-group': anyMember,
  'rename-group': ownerOnly,
  'change-owner': ownerOnly,
  'manage-invitations': ownerOnly,
  'delete-group': ownerOnly,
  'remove-member': ownerOnly,
};

export type Action = keyof typeof rules;

export function may(actor: Actor | null, action: Action): boolean {
  return actor !== null && rules[action](actor);
}
