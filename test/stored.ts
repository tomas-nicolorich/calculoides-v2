// What the actions of the permissions table can change, as the database holds it,
// so that a test can say that a refused one changed none of it. Import it only
// from database tests: it loads the app, which reads its settings on import.
import { eq } from 'drizzle-orm';
import { database } from '../src/database/database.ts';
import {
  archivedAmountsOwed,
  archivedQuotas,
  categories,
  customContributions,
  expenses,
  groups,
  invitations,
  members,
  periodCategories,
  periodCategoryMembers,
  periodMembers,
  periods,
  savingsGoals,
  settlements,
  transfers,
} from '../src/database/schema.ts';

async function ofTheGroup(groupId: string) {
  return {
    name: (await database.select().from(groups).where(eq(groups.id, groupId)))[0]?.name,
    members: await database
      .select()
      .from(members)
      .where(eq(members.groupId, groupId))
      .orderBy(members.id),
    invitations: await database
      .select()
      .from(invitations)
      .where(eq(invitations.groupId, groupId))
      .orderBy(invitations.id),
    goals: await database
      .select()
      .from(savingsGoals)
      .where(eq(savingsGoals.groupId, groupId))
      .orderBy(savingsGoals.id),
    contributions: await database
      .select()
      .from(customContributions)
      .where(eq(customContributions.groupId, groupId))
      .orderBy(customContributions.goalId, customContributions.memberId),
  };
}

async function ofItsMonths(groupId: string) {
  return {
    months: await database
      .select()
      .from(periods)
      .where(eq(periods.groupId, groupId))
      .orderBy(periods.month),
    incomes: await database
      .select()
      .from(periodMembers)
      .where(eq(periodMembers.groupId, groupId))
      .orderBy(periodMembers.month, periodMembers.memberId),
    categoryIds: await database
      .select()
      .from(categories)
      .where(eq(categories.groupId, groupId))
      .orderBy(categories.id),
    categories: await database
      .select()
      .from(periodCategories)
      .where(eq(periodCategories.groupId, groupId))
      .orderBy(periodCategories.month, periodCategories.categoryId),
    selections: await database
      .select()
      .from(periodCategoryMembers)
      .where(eq(periodCategoryMembers.groupId, groupId))
      .orderBy(
        periodCategoryMembers.month,
        periodCategoryMembers.categoryId,
        periodCategoryMembers.memberId,
      ),
    expenses: await database
      .select()
      .from(expenses)
      .where(eq(expenses.groupId, groupId))
      .orderBy(expenses.id),
    transfers: await database
      .select()
      .from(transfers)
      .where(eq(transfers.groupId, groupId))
      .orderBy(transfers.id),
  };
}

async function ofItsArchives(groupId: string) {
  return {
    settlements: await database
      .select()
      .from(settlements)
      .where(eq(settlements.groupId, groupId))
      .orderBy(settlements.month, settlements.memberId),
    archivedQuotas: await database
      .select()
      .from(archivedQuotas)
      .where(eq(archivedQuotas.groupId, groupId))
      .orderBy(archivedQuotas.month, archivedQuotas.categoryId, archivedQuotas.memberId),
    amountsOwed: await database
      .select()
      .from(archivedAmountsOwed)
      .where(eq(archivedAmountsOwed.groupId, groupId))
      .orderBy(
        archivedAmountsOwed.month,
        archivedAmountsOwed.fromMemberId,
        archivedAmountsOwed.toMemberId,
      ),
  };
}

export async function stored(groupId: string) {
  return {
    ...(await ofTheGroup(groupId)),
    ...(await ofItsMonths(groupId)),
    ...(await ofItsArchives(groupId)),
  };
}
