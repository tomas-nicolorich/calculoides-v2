/** One text field of whatever a browser sent. */
export function textField(input: unknown, name: string): string {
  const value: unknown =
    typeof input === 'object' && input !== null ? Reflect.get(input, name) : undefined;
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${name} is missing.`);
  }
  return value;
}
