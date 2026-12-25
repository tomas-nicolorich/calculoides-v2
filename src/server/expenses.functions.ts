import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { listExpenses, type ExpenseQuery } from './expense-list.ts';
import { createExpense, deleteExpense, editExpense, type ExpenseInput } from './expenses.ts';
import { numberField, textField, textOrNullField } from './input.ts';

const fields = (input: ExpenseInput) => ({
  groupId: textField(input, 'groupId'),
  expenseId: textField(input, 'expenseId'),
  description: textField(input, 'description'),
  amountCents: numberField(input, 'amountCents'),
  date: textField(input, 'date'),
  categoryId: textField(input, 'categoryId'),
  payerId: textField(input, 'payerId'),
});

export const fetchExpenses = createServerFn({ method: 'GET' })
  .validator((input: ExpenseQuery) => ({
    groupId: textField(input, 'groupId'),
    month: textField(input, 'month'),
    memberId: textOrNullField(input, 'memberId'),
    categoryId: textOrNullField(input, 'categoryId'),
    from: textOrNullField(input, 'from'),
    to: textOrNullField(input, 'to'),
    page: numberField(input, 'page'),
  }))
  .handler(({ data }) => listExpenses(getRequestHeaders(), data));

export const submitNewExpense = createServerFn({ method: 'POST' })
  .validator(fields)
  .handler(({ data }) => createExpense(getRequestHeaders(), data));

export const submitExpense = createServerFn({ method: 'POST' })
  .validator(fields)
  .handler(({ data }) => editExpense(getRequestHeaders(), data));

export const submitExpenseDeletion = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; expenseId: string }) => ({
    groupId: textField(input, 'groupId'),
    expenseId: textField(input, 'expenseId'),
  }))
  .handler(({ data }) => deleteExpense(getRequestHeaders(), data));
