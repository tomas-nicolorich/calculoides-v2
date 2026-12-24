// The only file that reads today's date.
import { monthOf } from './months.ts';

// `en-CA` writes a date as 2026-03-15.
const madridDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Madrid',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** This instant, to see whether something has expired. */
export function currentInstant(): Date {
  return new Date();
}

/** The instant that many seconds from now, for something that expires then. */
export function secondsFromNow(seconds: number): Date {
  return new Date(Date.now() + seconds * 1000);
}

/** Today in Madrid, for example `2026-03-15`. */
export function today(): string {
  return madridDate.format(new Date());
}

/** The month that holds today in Madrid, as its first day, for example `2026-03-01`. */
export function currentMonth(): string {
  return monthOf(today());
}
