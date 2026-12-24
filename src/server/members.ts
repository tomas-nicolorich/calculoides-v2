// The Members page: who is in the Group, and what its Owner changes there. Every
// function checks the login itself, and asks the permissions module what the User
// may do.
import { and, asc, eq, isNull } from 'drizzle-orm';
import { database } from '../database/database.ts';
import { groups, members, users } from '../database/schema.ts';
import { changeGroup, type Refusal } from '../permissions/change-group.ts';
import { may, type Actor, type Role } from '../permissions/permissions.ts';
import { signedInUserId } from './groups.ts';
import { isUuid } from './input.ts';

interface ListedMember {
  id: string;
  name: string;
  email: string;
  isOwner: boolean;
  /** The User who is asking. */
  isSelf: boolean;
}

interface MembersPage {
  name: string;
  /** Of the User who is asking. */
  role: Role;
  /** Current Members, in the order they joined. */
  members: ListedMember[];
}

/** The Group's page of Members, or nothing if the User may not see it. */
export async function membersPage(headers: Headers, groupId: string): Promise<MembersPage | null> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return null;
  }
  const rows = await database
    .select({
      groupName: groups.name,
      id: members.id,
      userId: members.userId,
      name: users.name,
      email: users.email,
      isOwner: members.isOwner,
    })
    .from(groups)
    .innerJoin(members, and(eq(members.groupId, groups.id), isNull(members.leftAt)))
    .innerJoin(users, eq(users.id, members.userId))
    .where(eq(groups.id, groupId))
    .orderBy(asc(members.joinedAt), asc(members.id));

  const self = rows.find((row) => row.userId === userId);
  const actor: Actor | null =
    self === undefined ? null : { memberId: self.id, role: self.isOwner ? 'owner' : 'member' };
  if (actor === null || !may(actor, 'see-members')) {
    return null;
  }
  return {
    name: rows[0]?.groupName ?? '',
    role: actor.role,
    members: rows.map(({ id, name, email, isOwner }) => ({
      id,
      name,
      email,
      isOwner,
      isSelf: id === actor.memberId,
    })),
  };
}

/** For an ID that can't be a Group's: nobody is anything there. */
const nobody: Refusal = { outcome: 'refused', role: null };

/** Gives the Group another name. */
export async function renameGroup(
  headers: Headers,
  input: { groupId: string; name: string },
): Promise<{ outcome: 'done' } | Refusal> {
  const userId = await signedInUserId(headers);
  const { groupId } = input;
  const name = input.name.trim();
  if (name === '') {
    throw new Error('A Group needs a name.');
  }
  if (!isUuid(groupId)) {
    return nobody;
  }
  return changeGroup({ groupId, userId, action: 'rename-group' }, async (transaction) => {
    await transaction.update(groups).set({ name }).where(eq(groups.id, groupId));
    return { outcome: 'done' } as const;
  });
}

/**
 * Makes another current Member the Owner, and the Owner an ordinary Member. The
 * new Owner doesn't have to accept.
 */
export async function changeOwner(
  headers: Headers,
  { groupId, memberId }: { groupId: string; memberId: string },
): Promise<{ outcome: 'done' | 'not-a-member' } | Refusal> {
  const userId = await signedInUserId(headers);
  if (!isUuid(groupId)) {
    return nobody;
  }
  return changeGroup({ groupId, userId, action: 'change-owner' }, async (transaction, actor) => {
    const chosen = and(
      eq(members.groupId, groupId),
      eq(members.id, memberId),
      isNull(members.leftAt),
    );
    const found = isUuid(memberId)
      ? await transaction.select({ id: members.id }).from(members).where(chosen)
      : [];
    if (found.length === 0) {
      return { outcome: 'not-a-member' } as const;
    }
    // In this order: the database allows no second Owner, not even for a moment.
    await transaction.update(members).set({ isOwner: false }).where(eq(members.id, actor.memberId));
    await transaction.update(members).set({ isOwner: true }).where(chosen);
    return { outcome: 'done' } as const;
  });
}
