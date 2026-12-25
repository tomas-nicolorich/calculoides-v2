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
