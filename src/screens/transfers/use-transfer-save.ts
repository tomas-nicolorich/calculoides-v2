// The saves of a Transfer: recording it, and deleting it.
import { shortDate } from '../../calendar/months.ts';
import { formatMoney } from '../../money/money.ts';
import { submitNewTransfer, submitTransferDeletion } from '../../server/transfers.functions.ts';
import { monthRefusal } from '../month/month-refusal.ts';
import { recordRefusal, type Named } from '../records/record-refusal.ts';
import { useSave } from '../use-save.ts';
import type { transferFieldsOf } from './transfer-draft.ts';

type Result = Awaited<ReturnType<typeof submitNewTransfer>>;

/** Which Transfer of which Group. */
interface Which {
  groupId: string;
  transferId: string;
}

type Sent = NonNullable<ReturnType<typeof transferFieldsOf>> & Which;

/** Why a save wasn't made. `refusal` is for someone who may not make it. */
function explainFor(group: Named | null | undefined, refusal: string) {
  return (result: Result): string | null => {
    switch (result.outcome) {
      case 'done': {
        return null;
      }
      case 'over-quota': {
        return result.availableCents === 0
          ? "The giver has nothing to give in this category, so this wasn't saved."
          : `The giver can give only ${formatMoney(result.availableCents)} in this category, so this wasn't saved.`;
      }
      case 'recorded': {
        return `Your first try was saved after all: ${formatMoney(result.amountCents)} on ${shortDate(result.date)}. A Transfer can't be changed, so delete that one and record it again.`;
      }
      case 'former-member': {
        return "Only the Owner can record a Transfer with a Former Member, so this wasn't saved.";
      }
      case 'not-counted': {
        return "That month doesn't count both of these Members.";
      }
      case 'no-category': {
        return "That month doesn't have this category.";
      }
      case 'deleted': {
        return "This Transfer was deleted, so this wasn't saved.";
      }
      case 'refused': {
        return result.role === null ? monthRefusal(result) : refusal;
      }
      case 'archived':
      case 'missing':
      case 'future': {
        break;
      }
    }
    return recordRefusal(result, group);
  };
}

export function useTransferSave({
  group,
  onDone,
}: {
  group: Named | null | undefined;
  onDone: () => void;
}) {
  return useSave((data: Sent) => submitNewTransfer({ data }), {
    onDone,
    explain: explainFor(
      group,
      "You can only record a Transfer that you give or receive, so this wasn't saved.",
    ),
  });
}

export function useTransferDeletion(onDone: () => void) {
  return useSave((data: Which) => submitTransferDeletion({ data }), {
    onDone,
    // A delete sends no date, so no month can be before the Group's first.
    explain: explainFor(
      null,
      "Only its two Members and the Owner can delete a Transfer, so this wasn't deleted.",
    ),
  });
}
