// Which month a screen shows, from what its address asks for.
import { monthOfAddress } from '../../calendar/months.ts';

/**
 * The month the address names, or the current one for no name, an unknown month
 * or one yet to come. Until the Group's `months` are known, a past month is taken
 * to be one of them.
 */
export function monthShown(
  asked: string | undefined,
  { current, months }: { current: string; months?: readonly string[] },
): string {
  const month = asked === undefined ? null : monthOfAddress(asked);
  if (month === null) {
    return current;
  }
  const known = months === undefined ? month <= current : months.includes(month);
  return known ? month : current;
}
