// What a browser sent, one field at a time.

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/** Whether an ID can be one of the database's. A query with any other text fails. */
export function isUuid(value: string): boolean {
  return uuid.test(value);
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

/** A number. Whoever takes it checks which numbers it can be. */
export function numberField(input: unknown, name: string): number {
  const value = valueOf(input, name);
  if (typeof value !== 'number') {
    throw missing(name);
  }
  return value;
}

/** A password, as typed: spaces count. Better Auth checks how long a new one is. */
export function passwordField(input: unknown, name = 'password'): string {
  const value = textOf(input, name);
  if (value === '') {
    throw missing(name);
  }
  return value;
}
