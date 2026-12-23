// The only file that rounds and formats money. Amounts are whole cents.

const euros = { style: 'currency', currency: 'EUR' } as const;
const full = new Intl.NumberFormat('en-IE', euros);
const compact = new Intl.NumberFormat('en-IE', {
  ...euros,
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** `€1,234.56` */
export function formatMoney(cents: number): string {
  return full.format(cents / 100);
}

/** As `formatMoney`, but `€1.2M` from a million euros. */
export function formatMoneyCompact(cents: number): string {
  return Math.abs(cents) < 100_000_000 ? formatMoney(cents) : compact.format(cents / 100);
}
