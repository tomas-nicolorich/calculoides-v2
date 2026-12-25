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

const monthLengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

/** How many days the month has. */
export function daysIn(month: string): number {
  const number = monthNumber(month) % 12;
  const year = Number(yearOf(month));
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return number === 1 && leap ? 29 : (monthLengths[number] ?? 0);
}

/** The month's last day, for example `2026-04-30`. */
export function lastDayOf(month: string): string {
  return `${month.slice(0, -2)}${daysIn(month)}`;
}

/** Whether the text is written like a day, and its month has that day. */
export function isRealDay(text: string): boolean {
  const month = monthOf(text);
  return isDay(text) && isMonth(month) && dayNumber(text) > 0 && text <= lastDayOf(month);
}

/** The day's number in its month, from 1. */
export function dayNumber(day: string): number {
  return Number(day.slice(-2));
}

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const wholeTimes = (number: number, divisor: number) => (number - (number % divisor)) / divisor;

// What Sakamoto's method adds for each month.
const monthOffsets = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4];

/** 0 for a Monday up to 6 for a Sunday. */
export function weekdayOf(day: string): number {
  const month = monthNumber(monthOf(day)) % 12;
  // January and February count as the end of the year before, so that a leap day comes last.
  const year = Number(yearOf(monthOf(day))) - (month < 2 ? 1 : 0);
  const leapDays = wholeTimes(year, 4) - wholeTimes(year, 100) + wholeTimes(year, 400);
  const fromSunday = (year + leapDays + (monthOffsets[month] ?? 0) + dayNumber(day)) % 7;
  return (fromSunday + 6) % 7;
}

/** `05 Dec 2026`, as lists write a day. */
export function shortDate(day: string): string {
  return `${day.slice(-2)} ${monthName(monthOf(day)).slice(0, 3)} ${yearOf(monthOf(day))}`;
}

/** `Friday, 25 December 2026`, as a calendar reads a day out. */
export function longDate(day: string): string {
  const name = weekdays[weekdayOf(day)] ?? '';
  return `${name}, ${dayNumber(day)} ${monthAndYear(monthOf(day))}`;
}

/** The months after `from`, up to and including `to`, oldest first. */
export function monthsAfter(from: string, to: string): string[] {
  const months: string[] = [];
  for (let month = monthAfter(from, 1); month <= to; month = monthAfter(month, 1)) {
    months.push(month);
  }
  return months;
}
