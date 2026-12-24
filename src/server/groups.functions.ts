import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { createGroup, deleteGroup, myGroups, openGroup } from './groups.ts';
import { textField } from './input.ts';

export const submitNewGroup = createServerFn({ method: 'POST' })
  .validator((input: { id: string; name: string }) => ({
    id: textField(input, 'id'),
    name: textField(input, 'name'),
  }))
  .handler(({ data }) => createGroup(getRequestHeaders(), data));

export const submitGroupDeletion = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string }) => ({ groupId: textField(input, 'groupId') }))
  .handler(({ data }) => deleteGroup(getRequestHeaders(), data));

export const fetchMyGroups = createServerFn({ method: 'GET' }).handler(() =>
  myGroups(getRequestHeaders()),
);

export const fetchGroup = createServerFn({ method: 'GET' })
  .validator((input: { groupId: string }) => ({ groupId: textField(input, 'groupId') }))
  .handler(({ data }) => openGroup(getRequestHeaders(), data.groupId));
