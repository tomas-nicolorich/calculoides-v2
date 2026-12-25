// How screens say where a Member stands against their quotas.

/** `cents` is what they paid minus their Budget Quotas. */
export function standing(cents: number): { text: string; color: string } {
  if (cents < 0) {
    return { text: 'under quota', color: 'text-brand-expense' };
  }
  if (cents > 0) {
    return { text: 'over quota', color: 'text-emerald-600 dark:text-emerald-400' };
  }
  return { text: 'even', color: 'text-slate-500 dark:text-slate-400' };
}
