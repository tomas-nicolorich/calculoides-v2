// Days are `2026-03-15`, and a month is its first day, `2026-03-01`.

/**
 * Whether the text is written like a day. Days written like this sort as text,
 * so `<` compares them. It doesn't check that the month has that many days.
 */
export function isDay(text: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/u.test(text);
}

/** Whether the text is a month, written as its first day. */
export function isMonth(text: string): boolean {
  return /^\d{4}-(?:0[1-9]|1[0-2])-01$/u.test(text);
}

/** `2026-03`: how a month is written in a page's address. */
export function monthInAddress(month: string): string {
  return month.slice(0, -3);
}

/** The month that an address names, or nothing if it doesn't name one. */
export function monthOfAddress(text: string): string | null {
  const month = `${text}-01`;
  return isMonth(month) ? month : null;
}

/** The month a day is in. */
export function monthOf(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

/**
 * Months since year 0, to count and add them. It reads from the end, so a year
 * can have more than four digits.
 */
export function monthNumber(month: string): number {
  return Number(month.slice(0, -6)) * 12 + Number(month.slice(-5, -3)) - 1;
}

const names = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** The month's name, for example "March". */
export function monthName(month: string): string {
  return names[monthNumber(month) % 12] ?? '';
}

/** The year a month is in, for example "2026". */
export function yearOf(month: string): string {
  return month.slice(0, -6);
}

/** The month with its year, for example "March 2026". */
export function monthAndYear(month: string): string {
  return `${monthName(month)} ${yearOf(month)}`;
}

/** The month that many months later. */
export function monthAfter(month: string, months: number): string {
  const number = monthNumber(month) + months;
  const inYear = String((number % 12) + 1).padStart(2, '0');
  return `${(number - (number % 12)) / 12}-${inYear}-01`;
}

/** The months after `from`, up to and including `to`, oldest first. */
export function monthsAfter(from: string, to: string): string[] {
  const months: string[] = [];
  for (let month = monthAfter(from, 1); month <= to; month = monthAfter(month, 1)) {
    months.push(month);
  }
  return months;
}
