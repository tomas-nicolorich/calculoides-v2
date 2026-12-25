import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { monthOfGroup, textField } from './input.ts';
import {
  changeOwner,
  departureBalances,
  leaveGroup,
  membersPage,
  removeMember,
  renameGroup,
} from './members.ts';

const oneMember = (input: { groupId: string; memberId: string }) => ({
  groupId: textField(input, 'groupId'),
  memberId: textField(input, 'memberId'),
});

export const fetchMembersPage = createServerFn({ method: 'GET' })
  .validator((input: { groupId: string }) => ({ groupId: textField(input, 'groupId') }))
  .handler(({ data }) => membersPage(getRequestHeaders(), data.groupId));

export const submitGroupName = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; name: string }) => ({
    groupId: textField(input, 'groupId'),
    name: textField(input, 'name'),
  }))
  .handler(({ data }) => renameGroup(getRequestHeaders(), data));

export const submitNewOwner = createServerFn({ method: 'POST' })
  .validator(oneMember)
  .handler(({ data }) => changeOwner(getRequestHeaders(), data));

export const fetchDepartureBalances = createServerFn({ method: 'GET' })
  .validator(oneMember)
  .handler(({ data }) => departureBalances(getRequestHeaders(), data));

export const submitDeparture = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; month: string; nextOwnerId?: string }) => ({
    ...monthOfGroup(input),
    // Only an Owner has to send one.
    nextOwnerId: input.nextOwnerId === undefined ? undefined : textField(input, 'nextOwnerId'),
  }))
  .handler(({ data }) => leaveGroup(getRequestHeaders(), data));

export const submitMemberRemoval = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; month: string; memberId: string }) => ({
    ...monthOfGroup(input),
    memberId: textField(input, 'memberId'),
  }))
  .handler(({ data }) => removeMember(getRequestHeaders(), data));
