import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { contributionsField, numberField, textField, textOrNullField } from './input.ts';
import {
  createGoal,
  deleteGoal,
  editGoal,
  listGoals,
  saveContributions,
  type ContributionChange,
  type GoalChange,
  type GoalInput,
} from './savings.ts';

/** A Group and one of its Savings Goals. */
const goalOfGroup = (input: { groupId: string; goalId: string }) => ({
  groupId: textField(input, 'groupId'),
  goalId: textField(input, 'goalId'),
});

/** A goal's form without its Target Date, which a change can leave out. */
const fields = (input: GoalInput | GoalChange) => ({
  ...goalOfGroup(input),
  name: textField(input, 'name'),
  icon: textField(input, 'icon'),
  targetCents: numberField(input, 'targetCents'),
  currentCents: numberField(input, 'currentCents'),
});

export const fetchGoals = createServerFn({ method: 'GET' })
  .validator((input: { groupId: string }) => ({ groupId: textField(input, 'groupId') }))
  .handler(({ data }) => listGoals(getRequestHeaders(), data.groupId));

export const submitNewGoal = createServerFn({ method: 'POST' })
  .validator((input: GoalInput) => ({
    ...fields(input),
    targetMonth: textField(input, 'targetMonth'),
  }))
  .handler(({ data }) => createGoal(getRequestHeaders(), data));

export const submitGoal = createServerFn({ method: 'POST' })
  .validator((input: GoalChange) => ({
    ...fields(input),
    targetMonth: textOrNullField(input, 'targetMonth'),
  }))
  .handler(({ data }) => editGoal(getRequestHeaders(), data));

export const submitContributions = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; goalId: string; contributions: ContributionChange[] }) => ({
    ...goalOfGroup(input),
    contributions: contributionsField(input, 'contributions'),
  }))
  .handler(({ data }) => saveContributions(getRequestHeaders(), data));

export const submitGoalDeletion = createServerFn({ method: 'POST' })
  .validator(goalOfGroup)
  .handler(({ data }) => deleteGoal(getRequestHeaders(), data));
