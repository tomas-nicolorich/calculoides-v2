// What a browser sent, one field at a time.

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/** Whether an ID can be one of the database's. A query with any other text fails. */
export function isUuid(value: string): boolean {
  return uuid.test(value);
}

function textOf(input: unknown, name: string): string {
  const value: unknown =
    typeof input === 'object' && input !== null ? Reflect.get(input, name) : undefined;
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

/** A password, as typed: spaces count. Better Auth checks how long a new one is. */
export function passwordField(input: unknown, name = 'password'): string {
  const value = textOf(input, name);
  if (value === '') {
    throw missing(name);
  }
  return value;
}
