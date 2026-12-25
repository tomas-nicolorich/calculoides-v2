// How screens name a Member.

/** The first name, and the rest, which is `''` for a single one. */
export function nameParts(name: string): { first: string; rest: string } {
  const [first = '', ...rest] = name.trim().split(/\s+/u);
  return { first, rest: rest.join(' ') };
}

export const firstName = (name: string): string => nameParts(name).first;

/** As a printed document names them, which says who has left the Group. */
export function printedName({ name, isFormer }: { name: string; isFormer: boolean }): string {
  return isFormer ? `${name} (Former)` : name;
}

/** As a select names them, which says who has left the Group. */
export function choiceName({ name, isFormer }: { name: string; isFormer: boolean }): string {
  return isFormer ? `${name} (Former Member)` : name;
}
