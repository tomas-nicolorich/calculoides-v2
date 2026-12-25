import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { correctAmount, correctIncomes } from './corrections.ts';
import type { NewIncome } from './incomes.ts';
import { incomesField, numberField, textField } from './input.ts';

export const submitIncomeCorrection = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; month: string; incomes: NewIncome[] }) => ({
    groupId: textField(input, 'groupId'),
    month: textField(input, 'month'),
    incomes: incomesField(input, 'incomes'),
  }))
  .handler(({ data }) => correctIncomes(getRequestHeaders(), data));

export const submitAmountCorrection = createServerFn({ method: 'POST' })
  .validator(
    (input: { groupId: string; month: string; categoryId: string; amountCents: number }) => ({
      groupId: textField(input, 'groupId'),
      month: textField(input, 'month'),
      categoryId: textField(input, 'categoryId'),
      amountCents: numberField(input, 'amountCents'),
    }),
  )
  .handler(({ data }) => correctAmount(getRequestHeaders(), data));
