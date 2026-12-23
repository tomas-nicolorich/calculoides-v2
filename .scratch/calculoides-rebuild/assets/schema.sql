-- Calculoides data model. Reference for the Drizzle schema, which is what the app will use.
-- Every amount is in cents. Every "month" is the first day of that month.

-- Better Auth -----------------------------------------------------------------

create table users (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null unique check (email = lower(email)),
  email_verified boolean not null default false,
  image text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  token text not null unique,
  expires_at timestamptz not null,
  ip_address text,
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on sessions (user_id);

create table accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users on delete cascade,
  account_id text not null,
  provider_id text not null,
  password text,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider_id, account_id)
);
create index on accounts (user_id);

create table verifications (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  value text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on verifications (identifier);

-- Attempt limits ----------------------------------------------------------------

-- One row for each login, signup or confirmation email that still counts towards
-- a limit. Every new attempt first deletes the expired rows.
create table attempts (
  id uuid primary key default gen_random_uuid(),
  key text not null, -- SHA-256 hash of the limit, and the email and network address it is for
  expires_at timestamptz not null
);
create index on attempts (key);
create index on attempts (expires_at);

-- Groups and people -----------------------------------------------------------

create table groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name <> ''),
  created_at timestamptz not null default now()
);

-- A Former Member has left_at set. Rejoining clears it and restarts joined_at.
create table members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups on delete cascade,
  user_id uuid not null references users,
  is_owner boolean not null default false,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  unique (group_id, user_id),
  unique (group_id, id), -- target of the composite foreign keys
  check (not (is_owner and left_at is not null))
);
create unique index members_one_owner on members (group_id) where is_owner;
create index on members (user_id);

create type invitation_status as enum ('unanswered', 'accepted', 'declined');

-- "Expired" is not stored: it is an unanswered Invitation past expires_at.
-- Accepted rows stay, so their link can lead a Member to the Group.
create table invitations (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups on delete cascade,
  email text not null check (email = lower(email)),
  token_hash text not null unique,
  status invitation_status not null default 'unanswered',
  sent_by uuid not null references users,
  expires_at timestamptz not null,
  email_failed boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index invitations_one_per_email on invitations (group_id, email) where status <> 'accepted';
create index on invitations (email);

-- Periods ---------------------------------------------------------------------

create table periods (
  group_id uuid not null references groups on delete cascade,
  month date not null check (extract(day from month) = 1),
  archived_at timestamptz, -- null while the Period is open
  primary key (group_id, month)
);

create table period_members (
  group_id uuid not null,
  month date not null,
  member_id uuid not null,
  income_cents integer not null check (income_cents >= 0),
  primary key (group_id, month, member_id),
  foreign key (group_id, month) references periods on delete cascade,
  foreign key (group_id, member_id) references members (group_id, id)
);

-- Only an identity, so one category can be followed across months.
create table categories (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups on delete cascade,
  unique (group_id, id)
);

create table period_categories (
  group_id uuid not null,
  month date not null,
  category_id uuid not null,
  name text not null check (name <> ''),
  icon text,
  amount_cents integer not null check (amount_cents >= 0),
  applies_to_everyone boolean not null, -- false: see period_category_members
  shows_amounts_owed boolean not null default false,
  is_ending boolean not null default false, -- true: not copied to the next month
  primary key (group_id, month, category_id),
  foreign key (group_id, month) references periods on delete cascade,
  foreign key (group_id, category_id) references categories (group_id, id)
);

-- The Member Subset. No rows and applies_to_everyone = false: "No Members selected".
create table period_category_members (
  group_id uuid not null,
  month date not null,
  category_id uuid not null,
  member_id uuid not null,
  primary key (group_id, month, category_id, member_id),
  foreign key (group_id, month, category_id) references period_categories on delete cascade,
  foreign key (group_id, month, member_id) references period_members on delete cascade
);

-- Records ---------------------------------------------------------------------

create table expenses (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  category_id uuid not null,
  payer_id uuid not null,
  description text not null check (description <> ''),
  amount_cents integer not null check (amount_cents > 0),
  date date not null,
  month date not null generated always as (date_trunc('month', date::timestamp)::date) stored,
  created_at timestamptz not null default now(),
  foreign key (group_id, month, category_id) references period_categories,
  foreign key (group_id, month, payer_id) references period_members
);
create index on expenses (group_id, month, category_id);
create index on expenses (group_id, date);

create table transfers (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null,
  category_id uuid not null,
  giver_id uuid not null,
  receiver_id uuid not null,
  amount_cents integer not null check (amount_cents > 0),
  date date not null,
  month date not null generated always as (date_trunc('month', date::timestamp)::date) stored,
  created_at timestamptz not null default now(),
  check (giver_id <> receiver_id),
  foreign key (group_id, month, category_id) references period_categories,
  foreign key (group_id, month, giver_id) references period_members,
  foreign key (group_id, month, receiver_id) references period_members
);
create index on transfers (group_id, month, category_id);
create index on transfers (group_id, date);

-- Results saved by an Archive. Undoing it deletes these rows. -------------------

create table settlements (
  group_id uuid not null,
  month date not null,
  member_id uuid not null,
  paid_cents integer not null check (paid_cents >= 0),
  quota_cents integer not null, -- after Transfers, so it can be negative
  income_percentage numeric(4, 1) not null check (income_percentage between 0 and 100), -- one decimal, as shown
  primary key (group_id, month, member_id),
  foreign key (group_id, month, member_id) references period_members on delete cascade
);

create table archived_quotas (
  group_id uuid not null,
  month date not null,
  category_id uuid not null,
  member_id uuid not null,
  quota_cents integer not null check (quota_cents >= 0), -- before Transfers
  primary key (group_id, month, category_id, member_id),
  foreign key (group_id, month, category_id) references period_categories on delete cascade,
  foreign key (group_id, month, member_id) references period_members on delete cascade
);

create table archived_amounts_owed (
  group_id uuid not null,
  month date not null,
  from_member_id uuid not null,
  to_member_id uuid not null,
  amount_cents integer not null check (amount_cents > 0),
  primary key (group_id, month, from_member_id, to_member_id),
  check (from_member_id <> to_member_id),
  foreign key (group_id, month, from_member_id) references period_members on delete cascade,
  foreign key (group_id, month, to_member_id) references period_members on delete cascade
);

-- Savings ---------------------------------------------------------------------

create table savings_goals (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references groups on delete cascade,
  name text not null check (name <> ''),
  icon text,
  target_cents integer not null check (target_cents > 0),
  current_cents integer not null default 0 check (current_cents >= 0),
  target_month date not null check (extract(day from target_month) = 1),
  created_at timestamptz not null default now(),
  unique (group_id, id)
);

-- Only customised Contributions. No rows for a goal: it is on Income Split.
create table custom_contributions (
  group_id uuid not null,
  goal_id uuid not null,
  member_id uuid not null,
  amount_cents integer not null check (amount_cents >= 0),
  primary key (goal_id, member_id),
  foreign key (group_id, goal_id) references savings_goals (group_id, id) on delete cascade,
  foreign key (group_id, member_id) references members (group_id, id) on delete cascade
);
create index on custom_contributions (group_id, member_id);
