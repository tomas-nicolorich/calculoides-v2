import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import {
  createCategory,
  editCategory,
  type CategoryChange,
  type NewCategory,
} from './categories.ts';
import { deleteCategory, keepCategory } from './category-deletion.ts';
import { flagField, isNull, numberField, selectionField, textField } from './input.ts';

/** One category, in the month that was on screen. */
const inMonth = (input: { groupId: string; categoryId: string; month: string }) => ({
  groupId: textField(input, 'groupId'),
  categoryId: textField(input, 'categoryId'),
  month: textField(input, 'month'),
});

const fields = (input: NewCategory | CategoryChange) => ({
  groupId: textField(input, 'groupId'),
  categoryId: textField(input, 'categoryId'),
  name: textField(input, 'name'),
  icon: textField(input, 'icon'),
  amountCents: numberField(input, 'amountCents'),
  showsAmountsOwed: flagField(input, 'showsAmountsOwed'),
});

export const submitNewCategory = createServerFn({ method: 'POST' })
  .validator((input: NewCategory) => ({
    ...fields(input),
    selection: selectionField(input, 'selection'),
  }))
  .handler(({ data }) => createCategory(getRequestHeaders(), data));

export const submitCategory = createServerFn({ method: 'POST' })
  .validator((input: CategoryChange) => ({
    ...fields(input),
    selection: isNull(input, 'selection') ? null : selectionField(input, 'selection'),
  }))
  .handler(({ data }) => editCategory(getRequestHeaders(), data));

export const submitCategoryDeletion = createServerFn({ method: 'POST' })
  .validator(inMonth)
  .handler(({ data }) => deleteCategory(getRequestHeaders(), data));

export const submitKeptCategory = createServerFn({ method: 'POST' })
  .validator(inMonth)
  .handler(({ data }) => keepCategory(getRequestHeaders(), data));
