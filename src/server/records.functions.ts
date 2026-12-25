// What the lists of Expenses and of Transfers both ask for.
import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { textField, textOrNullField } from './input.ts';
import { recordChoices } from './record-choices.ts';

export const fetchRecordChoices = createServerFn({ method: 'GET' })
  .validator((input: { groupId: string; month: string | null }) => ({
    groupId: textField(input, 'groupId'),
    month: textOrNullField(input, 'month'),
  }))
  .handler(({ data }) => recordChoices(getRequestHeaders(), data));
