// What a browser sent, one field at a time.
import type { NewIncome } from './incomes.ts';

// One address, without the characters that would make it several, or a name too.
const oneAddress = /^[^\s@,;:<>()[\]"\\]+@[^\s@,;:<>()[\]"\\]+\.[^\s@,;:<>()[\]"\\]+$/u;
const longestAddress = 254;

export function isEmailAddress(value: string): boolean {
  return value.length <= longestAddress && oneAddress.test(value);
}

function valueOf(input: unknown, name: string): unknown {
  return typeof input === 'object' && input !== null ? Reflect.get(input, name) : undefined;
}

function textOf(input: unknown, name: string): string {
  const value = valueOf(input, name);
  return typeof value === 'string' ? value : '';
}

function missing(name: string): Error {
  return new Error(`${name} is missing.`);
}

/** A text field that has to say something. */
export function textField(input: unknown, name: string): string {
  const value = textOf(input, name);
  if (value.trim() === '') {
    throw missing(name);
  }
  return value;
}

/** A text field that says something, or `null` on purpose. */
export function textOrNullField(input: unknown, name: string): string | null {
  return isNull(input, name) ? null : textField(input, name);
}

/** A number. Whoever takes it checks which numbers it can be. */
export function numberField(input: unknown, name: string): number {
  const value = valueOf(input, name);
  if (typeof value !== 'number') {
    throw missing(name);
  }
  return value;
}

/** A yes or no. */
export function flagField(input: unknown, name: string): boolean {
  const value = valueOf(input, name);
  if (typeof value !== 'boolean') {
    throw missing(name);
  }
  return value;
}

/** A Group and one of its months. */
export function monthOfGroup(input: { groupId: string; month: string }) {
  return { groupId: textField(input, 'groupId'), month: textField(input, 'month') };
}

/** Incomes to save in a month of a Group. */
export function incomesOfMonth(input: { groupId: string; month: string; incomes: NewIncome[] }) {
  return { ...monthOfGroup(input), incomes: incomesField(input, 'incomes') };
}

/** The word `everyone`, or a list of IDs. */
export function selectionField(input: unknown, name: string): 'everyone' | string[] {
  const value = valueOf(input, name);
  if (value === 'everyone') {
    return value;
  }
  if (!Array.isArray(value) || !value.every((id) => typeof id === 'string')) {
    throw missing(name);
  }
  return value;
}

/** Whether the field is there on purpose with nothing in it. */
export function isNull(input: unknown, name: string): boolean {
  return valueOf(input, name) === null;
}

/** A list. Whoever takes it reads each of its entries. */
function listField(input: unknown, name: string): unknown[] {
  const value = valueOf(input, name);
  if (!Array.isArray(value)) {
    throw missing(name);
  }
  return value;
}

/** A list of incomes, each with whose it is. */
function incomesField(input: unknown, name: string) {
  return listField(input, name).map((income) => ({
    memberId: textField(income, 'memberId'),
    incomeCents: numberField(income, 'incomeCents'),
  }));
}

/** A list of Contributions, each with whose it is: an amount, or `null` for Income Split. */
export function contributionsField(input: unknown, name: string) {
  return listField(input, name).map((row) => ({
    memberId: textField(row, 'memberId'),
    amountCents: isNull(row, 'amountCents') ? null : numberField(row, 'amountCents'),
  }));
}

/** A password, as typed: spaces count. Better Auth checks how long a new one is. */
export function passwordField(input: unknown, name = 'password'): string {
  const value = textOf(input, name);
  if (value === '') {
    throw missing(name);
  }
  return value;
}
