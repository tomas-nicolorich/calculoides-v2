// Days are `2026-03-15`, and a month is its first day, `2026-03-01`.

/**
 * Whether the text is written like a day. Days written like this sort as text,
 * so `<` compares them. It doesn't check that the month has that many days.
 */
export function isDay(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/u.test(text);
}

/** The month a day is in. */
export function monthOf(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

function monthAfter(month: string): string {
  const year = Number(month.slice(0, 4));
  const number = Number(month.slice(5, 7));
  return number === 12 ? `${year + 1}-01-01` : `${year}-${String(number + 1).padStart(2, '0')}-01`;
}

/** The months after `from`, up to and including `to`, oldest first. */
export function monthsAfter(from: string, to: string): string[] {
  const months: string[] = [];
  for (let month = monthAfter(from); month <= to; month = monthAfter(month)) {
    months.push(month);
  }
  return months;
}
