import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { changeIncomes } from './incomes.ts';
import { incomesOfMonth, monthOfGroup } from './input.ts';
import { monthBudget, monthMembers } from './months.ts';

export const fetchMonthMembers = createServerFn({ method: 'GET' })
  .validator(monthOfGroup)
  .handler(({ data }) => monthMembers(getRequestHeaders(), data));

export const fetchMonthBudget = createServerFn({ method: 'GET' })
  .validator(monthOfGroup)
  .handler(({ data }) => monthBudget(getRequestHeaders(), data));

export const submitIncomes = createServerFn({ method: 'POST' })
  .validator(incomesOfMonth)
  .handler(({ data }) => changeIncomes(getRequestHeaders(), data));
