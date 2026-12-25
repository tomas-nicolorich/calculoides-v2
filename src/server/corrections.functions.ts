import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { correctAmount, correctIncomes } from './corrections.ts';
import { incomesOfMonth, monthOfGroup, numberField, textField } from './input.ts';

export const submitIncomeCorrection = createServerFn({ method: 'POST' })
  .validator(incomesOfMonth)
  .handler(({ data }) => correctIncomes(getRequestHeaders(), data));

export const submitAmountCorrection = createServerFn({ method: 'POST' })
  .validator(
    (input: { groupId: string; month: string; categoryId: string; amountCents: number }) => ({
      ...monthOfGroup(input),
      categoryId: textField(input, 'categoryId'),
      amountCents: numberField(input, 'amountCents'),
    }),
  )
  .handler(({ data }) => correctAmount(getRequestHeaders(), data));
