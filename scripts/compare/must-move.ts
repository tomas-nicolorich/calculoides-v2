// What of the old database the new one must hold, worked out from the old rows and
// the Demo Group's ID alone. On purpose it shares nothing with the import's
// `who-moves.ts`, so that a wrong rule there shows as a difference.
import type { OldData } from '../import/old-database.ts';

export function idsOf(...tables: { id: string }[][]): Set<string> {
  return new Set(tables.flat().map((row) => row.id));
}

/**
 * Everything but the Demo Group, what is in it, and the logins without a User. A
 * User stays behind only when they have a Member row and each is in the Demo Group.
 */
export function mustMove(data: OldData, demoGroupId: string | null): OldData {
  const outside = <Row extends { groupId: string }>(rows: Row[]) =>
    rows.filter((row) => row.groupId !== demoGroupId);
  const members = outside(data.members);
  const categories = outside(data.categories);
  const goals = outside(data.goals);

  const stay = new Set(
    data.members.filter((row) => row.groupId === demoGroupId).map((row) => row.userId),
  );
  for (const { userId } of members) {
    stay.delete(userId);
  }
  const users = data.users.filter((user) => !stay.has(user.id));

  const [userIds, categoryIds, goalIds] = [idsOf(users), idsOf(categories), idsOf(goals)];
  return {
    users,
    logins: data.logins.filter((login) => userIds.has(login.id)),
    groups: data.groups.filter((group) => group.id !== demoGroupId),
    members,
    categories,
    categoryLinks: data.categoryLinks.filter((link) => categoryIds.has(link.categoryId)),
    goals,
    contributions: data.contributions.filter((row) => goalIds.has(row.goalId)),
  };
}
