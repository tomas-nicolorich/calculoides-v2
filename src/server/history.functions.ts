import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { fullMonth, listHistory } from './history.ts';
import { monthOfGroup, textField } from './input.ts';

export const fetchHistory = createServerFn({ method: 'GET' })
  .validator((input: { groupId: string }) => ({ groupId: textField(input, 'groupId') }))
  .handler(({ data }) => listHistory(getRequestHeaders(), data.groupId));

export const fetchFullMonth = createServerFn({ method: 'GET' })
  .validator(monthOfGroup)
  .handler(({ data }) => fullMonth(getRequestHeaders(), data));
