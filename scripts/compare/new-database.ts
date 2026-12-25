// What the comparison reads from the new database, in one read-only transaction.
// It goes to the tables itself, because the app's own reads can write: they
// create a month that is missing.
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { Pool } from 'pg';
import * as schema from '../../src/database/schema.ts';

export function readNewDatabase(pool: Pool) {
  return drizzle({ client: pool }).transaction(
    async (transaction) => {
      const { members, users } = schema;
      return {
        users: await transaction
          .select({
            id: users.id,
            email: users.email,
            name: users.name,
            confirmed: users.emailVerified,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(users.id),
        accounts: await transaction.select().from(schema.accounts).orderBy(schema.accounts.userId),
        groups: await transaction.select().from(schema.groups).orderBy(schema.groups.id),
        members: await transaction
          .select({
            id: members.id,
            groupId: members.groupId,
            userId: members.userId,
            isOwner: members.isOwner,
            // As the old database holds it: in UTC, without saying so.
            joinedAt: sql<string>`to_char(${members.joinedAt} at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS.MS')`,
            left: sql<boolean>`${members.leftAt} is not null`,
          })
          .from(members)
          .orderBy(members.id),
        periods: await transaction.select().from(schema.periods),
        periodMembers: await transaction
          .select()
          .from(schema.periodMembers)
          .orderBy(schema.periodMembers.memberId),
        categories: await transaction
          .select()
          .from(schema.categories)
          .orderBy(schema.categories.id),
        periodCategories: await transaction
          .select()
          .from(schema.periodCategories)
          .orderBy(schema.periodCategories.categoryId),
        subsets: await transaction.select().from(schema.periodCategoryMembers),
        goals: await transaction.select().from(schema.savingsGoals).orderBy(schema.savingsGoals.id),
        customised: await transaction
          .select()
          .from(schema.customContributions)
          .orderBy(schema.customContributions.goalId, schema.customContributions.memberId),
        expenses: await transaction.$count(schema.expenses),
        transfers: await transaction.$count(schema.transfers),
      };
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' },
  );
}

export type NewData = Awaited<ReturnType<typeof readNewDatabase>>;
