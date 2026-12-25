import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { contributionsField, numberField, textField } from './input.ts';
import {
  createGoal,
  deleteGoal,
  editGoal,
  listGoals,
  saveContributions,
  type ContributionChange,
  type GoalInput,
} from './savings.ts';

/** One Savings Goal of a Group. */
const theGoal = (input: { groupId: string; goalId: string }) => ({
  groupId: textField(input, 'groupId'),
  goalId: textField(input, 'goalId'),
});

const fields = (input: GoalInput) => ({
  ...theGoal(input),
  name: textField(input, 'name'),
  icon: textField(input, 'icon'),
  targetCents: numberField(input, 'targetCents'),
  currentCents: numberField(input, 'currentCents'),
  targetMonth: textField(input, 'targetMonth'),
});

export const fetchGoals = createServerFn({ method: 'GET' })
  .validator((input: { groupId: string }) => ({ groupId: textField(input, 'groupId') }))
  .handler(({ data }) => listGoals(getRequestHeaders(), data.groupId));

export const submitNewGoal = createServerFn({ method: 'POST' })
  .validator(fields)
  .handler(({ data }) => createGoal(getRequestHeaders(), data));

export const submitGoal = createServerFn({ method: 'POST' })
  .validator(fields)
  .handler(({ data }) => editGoal(getRequestHeaders(), data));

export const submitContributions = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; goalId: string; contributions: ContributionChange[] }) => ({
    ...theGoal(input),
    contributions: contributionsField(input, 'contributions'),
  }))
  .handler(({ data }) => saveContributions(getRequestHeaders(), data));

export const submitGoalDeletion = createServerFn({ method: 'POST' })
  .validator(theGoal)
  .handler(({ data }) => deleteGoal(getRequestHeaders(), data));
