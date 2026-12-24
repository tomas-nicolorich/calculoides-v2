// The only file that reads today's date, and that knows the app's time zone.
import { monthOf } from './months.ts';

const timeZone = 'Europe/Madrid';

// `en-CA` writes a date as 2026-03-15.
const madridDate = new Intl.DateTimeFormat('en-CA', {
  timeZone,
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

/** The day in Madrid that an instant falls on, for example "14 December". */
export function dayAndMonth(instant: Date): string {
  return instant.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone });
}

/** Today in Madrid, for example `2026-03-15`. */
export function today(): string {
  return madridDate.format(new Date());
}

/** The month that holds today in Madrid, as its first day, for example `2026-03-01`. */
export function currentMonth(): string {
  return monthOf(today());
}
