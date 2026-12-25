// What Tomas is shown about a run of the import: what moves, what stays behind
// and the restricted categories. It holds no password hash.
import { emailOf, nameOf } from './new-rows.ts';
import type { OldData, OldMember, OldUser } from './old-database.ts';
import type { Moving } from './who-moves.ts';

export interface Person {
  id: string;
  name: string;
  email: string;
}

export function survey(data: OldData, moving: Moving) {
  const logins = new Map(data.logins.map((login) => [login.id, login]));
  const users = new Map(data.users.map((user) => [user.id, user]));
  // As the new database names them, and shows them.
  const person = (user: OldUser): Person => {
    const email = emailOf(user, logins.get(user.id)) ?? user.email.toLowerCase();
    return { id: user.id, name: nameOf(user, email), email };
  };
  const ofUsers = (some: OldUser[]) => some.map((user) => person(user));
  const ofMembers = (members: OldMember[]) => {
    const theirs = new Set(members.map((member) => member.userId));
    return ofUsers(data.users.filter((user) => theirs.has(user.id)));
  };

  return {
    groups: data.groups.map((group) => ({
      id: group.id,
      name: group.name,
      members: ofMembers(data.members.filter((member) => member.groupId === group.id)),
    })),
    demoGroup: moving.demoGroup,
    onlyInDemo: ofUsers(moving.onlyInDemo),
    loginsWithoutUser: data.logins
      .filter((login) => !users.has(login.id))
      .map(({ id, email }) => ({ id, email: email ?? 'no email' })),
    inNoGroup: ofUsers(moving.inNoGroup),
    withoutPassword: ofUsers(moving.users.filter((user) => !logins.get(user.id)?.passwordHash)),
    unconfirmed: ofUsers(moving.users.filter((user) => !logins.get(user.id)?.confirmedAt)),
    restricted: moving.restricted.map(({ category, group, linked, leftOut, suggestion }) => ({
      id: category.id,
      name: category.name,
      groupName: group.name,
      linked: ofMembers(linked),
      leftOut: ofMembers(leftOut),
      suggestion,
    })),
    ignoredLinks: moving.ignoredLinks.map(({ category, memberId }) => ({
      categoryName: category.name,
      memberId,
    })),
  };
}

export type Survey = ReturnType<typeof survey>;
