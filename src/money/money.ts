// The only file that rounds and formats money and percentages. Amounts are whole cents.

const euros = { style: 'currency', currency: 'EUR' } as const;
const full = new Intl.NumberFormat('en-IE', euros);
const compact = new Intl.NumberFormat('en-IE', {
  ...euros,
  notation: 'compact',
  maximumFractionDigits: 1,
});

/**
 * `total × weight ÷ totalWeight`, rounded down, and `lost`: what rounding took,
 * in units of 1/`totalWeight`. Exact at any size. `totalWeight` is above 0.
 */
export function roundedDownShare(
  total: number,
  weight: number,
  totalWeight: number,
): { share: number; lost: number } {
  const product = BigInt(total) * BigInt(weight);
  const divisor = BigInt(totalWeight);
  // BigInt rounds towards 0, so a negative product leaves a negative rest.
  const rest = product % divisor;
  const lost = rest < 0n ? rest + divisor : rest;
  return { share: Number((product - lost) / divisor), lost: Number(lost) };
}

/**
 * `total ÷ divisor`, rounded up. Both are whole numbers, `total` is 0 or more
 * and `divisor` above 0.
 */
export function roundedUpQuotient(total: number, divisor: number): number {
  return Math.ceil(total / divisor);
}

/** The most a column of the database holds. */
const largestCents = 2_147_483_647;

/** The largest amount, as a number field takes it. */
export const largestAmount = '21474836.47';

/** Whether an amount of 0 or more can be saved. */
export function isStorableCents(cents: number): boolean {
  return Number.isInteger(cents) && cents >= 0 && cents <= largestCents;
}

/** The cents in an amount typed like `1234.56`, or nothing if it isn't one. */
export function centsOf(typed: string): number | null {
  // In two parts, because a number can't hold most amounts with decimals.
  const parts = /^(?=\.?\d)(?<euros>\d*)(?:\.(?<cents>\d{1,2}))?$/u.exec(typed)?.groups;
  if (parts === undefined) {
    return null;
  }
  const cents = Number(parts.euros) * 100 + Number((parts.cents ?? '').padEnd(2, '0'));
  return isStorableCents(cents) ? cents : null;
}

/** `1234.56`: an amount of 0 or more as a number field takes it, and as `centsOf` reads it. */
export function amountText(cents: number): string {
  const decimals = cents % 100;
  return `${(cents - decimals) / 100}.${String(decimals).padStart(2, '0')}`;
}

/**
 * `part` as a whole percentage of `whole`, both 0 or more. Of a whole of 0, any
 * part at all is 100.
 */
export function wholePercentage(part: number, whole: number): number {
  if (whole === 0) {
    return part > 0 ? 100 : 0;
  }
  return Math.round((part / whole) * 100);
}

const oneDecimal = new Intl.NumberFormat('en-IE', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

/** `33.4%`: a percentage that already has one decimal. */
export function formatPercentage(percentage: number): string {
  return `${oneDecimal.format(percentage)}%`;
}

/** `€1,234.56` */
export function formatMoney(cents: number): string {
  return full.format(cents / 100);
}

/** As `formatMoney`, but `€1.2M` from a million euros. */
export function formatMoneyCompact(cents: number): string {
  return Math.abs(cents) < 100_000_000 ? formatMoney(cents) : compact.format(cents / 100);
}
