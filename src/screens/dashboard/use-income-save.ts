// The save of the income form.
import { submitIncomes } from '../../server/months.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';
import { useSave } from '../use-save.ts';

type Result = Awaited<ReturnType<typeof submitIncomes>>;

function explain(result: Result): string | null {
  if (result.outcome === 'done') {
    return null;
  }
  return result.outcome === 'not-a-member'
    ? 'One of these Members no longer counts in this month.'
    : monthRefusal(result);
}

export function useIncomeSave(groupId: string, onDone: () => void) {
  return useSave(
    (incomes: { memberId: string; incomeCents: number }[]) =>
      submitIncomes({ data: { groupId, incomes } }),
    { onDone, explain },
  );
}
