// The rows of the permissions table that are about a Group and who is in it, for
// src/server/permissions-group.db.test.ts. Import it only from database tests: it
// loads the app, which reads its settings on import.
import { randomUUID } from 'node:crypto';
import { deleteGroup, myGroups, openGroup } from '../src/server/groups.ts';
import {
  invite,
  listInvitations,
  removeInvitation,
  resendInvitation,
} from '../src/server/invitations.ts';
import {
  changeOwner,
  departureBalances,
  leaveGroup,
  membersPage,
  removeMember,
  renameGroup,
} from '../src/server/members.ts';
import { seen, type MonthFlat, type Row } from './flat.ts';

/** A flat with the one Invitation that nobody has answered. */
type Flat = MonthFlat & { invitationId: string };

export const groupRows: Row<Flat>[] = [
  {
    action: 'see the Members page',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      seen(await membersPage(people[who].headers, groupId)),
  },
  {
    action: 'rename the Group',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) =>
      (await renameGroup(people[who].headers, { groupId, name: 'New name' })).outcome,
  },
  {
    action: 'change the Owner',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { memberId } = people.Member;
      return (await changeOwner(people[who].headers, { groupId, memberId })).outcome;
    },
  },
  {
    action: 'see Invitations',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) =>
      seen(await listInvitations(people[who].headers, groupId)),
  },
  {
    action: 'invite someone',
    allowed: ['Owner'],
    done: 'sent',
    attempt: async ({ groupId, people }, who) => {
      const email = `${randomUUID()}@example.com`;
      return (await invite(people[who].headers, { groupId, email })).outcome;
    },
  },
  {
    action: 'resend an Invitation',
    allowed: ['Owner'],
    done: 'sent',
    attempt: async ({ groupId, invitationId, people }, who) =>
      (await resendInvitation(people[who].headers, { groupId, invitationId })).outcome,
  },
  {
    action: 'cancel or remove an Invitation',
    allowed: ['Owner'],
    attempt: async ({ groupId, invitationId, people }, who) =>
      (await removeInvitation(people[who].headers, { groupId, invitationId })).outcome,
  },
  {
    action: 'delete the Group',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) =>
      (await deleteGroup(people[who].headers, { groupId })).outcome,
  },
  {
    action: 'leave the Group',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, month, people }, who) => {
      // Only the Owner has to say who takes over.
      const nextOwnerId = people.Member.memberId;
      return (await leaveGroup(people[who].headers, { groupId, month, nextOwnerId })).outcome;
    },
  },
  {
    action: 'remove another Member',
    allowed: ['Owner'],
    attempt: async ({ groupId, month, people }, who) => {
      const { memberId } = who === 'Member' ? people.Owner : people.Member;
      return (await removeMember(people[who].headers, { groupId, month, memberId })).outcome;
    },
  },
  {
    action: 'see their own balances before leaving',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const { headers, memberId } = people[who];
      return seen(await departureBalances(headers, { groupId, memberId }));
    },
  },
  {
    action: 'see another Member’s balances before removing them',
    allowed: ['Owner'],
    attempt: async ({ groupId, people }, who) => {
      const { memberId } = who === 'Member' ? people.Owner : people.Member;
      return seen(await departureBalances(people[who].headers, { groupId, memberId }));
    },
  },
  {
    action: 'open the Group',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) =>
      seen(await openGroup(people[who].headers, groupId)),
  },
  {
    action: 'see the Group on My Groups',
    allowed: ['Owner', 'Member'],
    attempt: async ({ groupId, people }, who) => {
      const listed = await myGroups(people[who].headers);
      return seen(listed.find((group) => group.id === groupId) ?? null);
    },
  },
];
