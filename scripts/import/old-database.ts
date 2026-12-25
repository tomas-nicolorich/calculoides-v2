// What the import and the comparison read from the old app's database, as it is
// stored there: amounts as text in euros, and times as the old tables hold them,
// in UTC without a time zone. Each script turns the values into its own, so that
// the comparison can catch a wrong conversion.
import type { Pool, PoolClient, QueryResultRow } from 'pg';

export interface OldUser {
  id: string;
  email: string;
  name: string | null;
  /** `2025-03-31 23:30:00.000`, in UTC. So are the other times that are text. */
  createdAt: string;
  updatedAt: string;
}

/** A row of Supabase's `auth.users`. */
export interface OldLogin {
  id: string;
  email: string | null;
  passwordHash: string | null;
  confirmedAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  deletedAt: Date | null;
  bannedUntil: Date | null;
  isSso: boolean;
  isAnonymous: boolean;
}

export interface OldGroup {
  id: string;
  name: string;
  /** A User's ID. */
  ownerId: string;
  createdAt: string;
}

export interface OldMember {
  id: string;
  userId: string;
  groupId: string;
  income: string;
  joinedAt: string;
}

export interface OldCategory {
  id: string;
  groupId: string;
  name: string;
  icon: string | null;
  monthlyBudget: string;
}

interface OldGoal {
  id: string;
  groupId: string;
  name: string;
  icon: string | null;
  targetAmount: string;
  currentAmount: string;
  targetDate: string;
  createdAt: string;
}

interface OldContribution {
  id: string;
  goalId: string;
  memberId: string;
  customAmount: string;
}

export interface OldData {
  users: OldUser[];
  logins: OldLogin[];
  groups: OldGroup[];
  members: OldMember[];
  categories: OldCategory[];
  /** No link: the category is for everyone. */
  categoryLinks: { categoryId: string; memberId: string }[];
  goals: OldGoal[];
  contributions: OldContribution[];
}

/** A time of a column without a time zone, as the text it holds. */
function stored(column: string): string {
  return `to_char("${column}", 'YYYY-MM-DD HH24:MI:SS.MS') as "${column}"`;
}

const queries = {
  users: `select id, email, name, ${stored('createdAt')}, ${stored('updatedAt')}
    from calculoides.users order by id`,
  logins: `select id, email, encrypted_password as "passwordHash",
      email_confirmed_at as "confirmedAt", created_at as "createdAt", updated_at as "updatedAt",
      deleted_at as "deletedAt", banned_until as "bannedUntil",
      is_sso_user as "isSso", is_anonymous as "isAnonymous"
    from auth.users order by id`,
  groups: `select id, name, "ownerId", ${stored('createdAt')} from calculoides.groups order by id`,
  members: `select id, "userId", "groupId", income::text as income, ${stored('joinedAt')}
    from calculoides.group_members order by id`,
  categories: `select id, "groupId", name, icon, "monthlyBudget"::text as "monthlyBudget"
    from calculoides.categories order by id`,
  categoryLinks: `select "categoryId", "memberId" from calculoides.category_members
    order by "categoryId", "memberId"`,
  goals: `select id, "groupId", name, icon, "targetAmount"::text as "targetAmount",
      "currentAmount"::text as "currentAmount", ${stored('targetDate')}, ${stored('createdAt')}
    from calculoides.savings_goals order by id`,
  contributions: `select id, "goalId", "memberId", "customAmount"::text as "customAmount"
    from calculoides.savings_goal_contributions order by id`,
};

// No app with Users is without any of these, so none means the role can't see them.
const neverEmpty = ['users', 'logins', 'groups', 'members'] as const;

async function read<Row extends QueryResultRow>(client: PoolClient, query: string): Promise<Row[]> {
  const { rows } = await client.query<Row>(query);
  return rows;
}

async function readTables(client: PoolClient): Promise<OldData> {
  return {
    users: await read<OldUser>(client, queries.users),
    logins: await read<OldLogin>(client, queries.logins),
    groups: await read<OldGroup>(client, queries.groups),
    members: await read<OldMember>(client, queries.members),
    categories: await read<OldCategory>(client, queries.categories),
    categoryLinks: await read<OldData['categoryLinks'][number]>(client, queries.categoryLinks),
    goals: await read<OldGoal>(client, queries.goals),
    contributions: await read<OldContribution>(client, queries.contributions),
  };
}

/**
 * Runs `work` in one read-only transaction of the old database, so that nothing
 * is written to it and every table is as it was at the same instant.
 */
export async function inOldDatabase<Result>(
  pool: Pool,
  work: (client: PoolClient) => Promise<Result>,
): Promise<Result> {
  const client = await pool.connect();
  try {
    await client.query('begin isolation level repeatable read read only');
    // Fails a query that row-level security would cut rows from, instead of
    // answering with fewer: a hidden restriction would read as "everyone".
    await client.query('set local row_security = off');
    const result = await work(client);
    await client.query('commit');
    return result;
  } finally {
    // Closed rather than reused, whatever state the transaction was left in.
    client.release(true);
  }
}

/** Reads the whole old database. */
export async function readOldDatabase(pool: Pool): Promise<OldData> {
  const data = await inOldDatabase(pool, readTables);
  const empty = neverEmpty.filter((table) => data[table].length === 0);
  if (empty.length > 0) {
    throw new Error(
      `The old database gave no ${empty.join(', no ')}. Check the role it is read with.`,
    );
  }
  return data;
}
