import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { textField } from './input.ts';
import { changeOwner, membersPage, renameGroup } from './members.ts';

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
  .validator((input: { groupId: string; memberId: string }) => ({
    groupId: textField(input, 'groupId'),
    memberId: textField(input, 'memberId'),
  }))
  .handler(({ data }) => changeOwner(getRequestHeaders(), data));
