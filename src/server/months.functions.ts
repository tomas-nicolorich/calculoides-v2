import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { changeIncomes, type NewIncome } from './incomes.ts';
import { incomesField, textField } from './input.ts';
import { monthBudget, monthMembers } from './months.ts';

const oneMonth = (input: { groupId: string; month: string }) => ({
  groupId: textField(input, 'groupId'),
  month: textField(input, 'month'),
});

export const fetchMonthMembers = createServerFn({ method: 'GET' })
  .validator(oneMonth)
  .handler(({ data }) => monthMembers(getRequestHeaders(), data));

export const fetchMonthBudget = createServerFn({ method: 'GET' })
  .validator(oneMonth)
  .handler(({ data }) => monthBudget(getRequestHeaders(), data));

export const submitIncomes = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; incomes: NewIncome[] }) => ({
    groupId: textField(input, 'groupId'),
    incomes: incomesField(input, 'incomes'),
  }))
  .handler(({ data }) => changeIncomes(getRequestHeaders(), data));
