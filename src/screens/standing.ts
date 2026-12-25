// How screens say where a Member stands against their quotas.
import { formatMoney } from '../money/money.ts';

function wording(cents: number): { text: string; color: string } {
  if (cents < 0) {
    return { text: 'under quota', color: 'text-brand-expense' };
  }
  if (cents > 0) {
    return { text: 'over quota', color: 'text-emerald-600 dark:text-emerald-400' };
  }
  return { text: 'even', color: 'text-slate-500 dark:text-slate-400' };
}

/** `cents` is what they paid minus their Budget Quotas. `amount` leaves the sign to `text`. */
export function standing(cents: number): { amount: string; text: string; color: string } {
  return { amount: formatMoney(Math.abs(cents)), ...wording(cents) };
}
