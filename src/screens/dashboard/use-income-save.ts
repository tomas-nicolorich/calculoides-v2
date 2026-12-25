// The saves of the income forms: a change from the current month on, and the
// Owner's correction of a past one.
import { submitIncomeCorrection } from '../../server/corrections.functions.ts';
import { submitIncomes } from '../../server/months.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';
import { useSave } from '../use-save.ts';

type Result = Awaited<ReturnType<typeof submitIncomes>>;

type Incomes = { memberId: string; incomeCents: number }[];

function explain(result: Result): string | null {
  if (result.outcome === 'done') {
    return null;
  }
  return result.outcome === 'not-a-member'
    ? 'One of these Members no longer counts in this month.'
    : monthRefusal(result);
}

/** A change from the current month on. `month` is the one the form is for. */
export function useIncomeSave(
  { groupId, month }: { groupId: string; month: string },
  onDone: () => void,
) {
  return useSave((incomes: Incomes) => submitIncomes({ data: { groupId, month, incomes } }), {
    onDone,
    explain,
  });
}

export function useIncomeCorrection(
  { groupId, month }: { groupId: string; month: string },
  onDone: () => void,
) {
  return useSave(
    (incomes: Incomes) => submitIncomeCorrection({ data: { groupId, month, incomes } }),
    { onDone, explain },
  );
}
