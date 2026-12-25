// What the lists of Expenses and of Transfers both ask for.
import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { deleteAll } from './delete-all.ts';
import { textField, textOrNullField } from './input.ts';
import { recordChoices } from './record-choices.ts';

const monthOfGroup = (input: { groupId: string; month: string }) => ({
  groupId: textField(input, 'groupId'),
  month: textField(input, 'month'),
});

export const submitDeleteAllExpenses = createServerFn({ method: 'POST' })
  .validator(monthOfGroup)
  .handler(({ data }) => deleteAll(getRequestHeaders(), { ...data, records: 'expenses' }));

export const submitDeleteAllTransfers = createServerFn({ method: 'POST' })
  .validator(monthOfGroup)
  .handler(({ data }) => deleteAll(getRequestHeaders(), { ...data, records: 'transfers' }));

export const fetchRecordChoices = createServerFn({ method: 'GET' })
  .validator((input: { groupId: string; month: string | null }) => ({
    groupId: textField(input, 'groupId'),
    month: textOrNullField(input, 'month'),
  }))
  .handler(({ data }) => recordChoices(getRequestHeaders(), data));
