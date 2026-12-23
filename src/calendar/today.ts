// The only file that reads today's date.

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

/** The month that holds today in Madrid, as its first day, for example `2026-03-01`. */
export function currentMonth(): string {
  return `${madridDate.format(new Date()).slice(0, 7)}-01`;
}
