// Leaving and removing, as the dialogs send them: with the month on screen, which
// is the current one unless a test says otherwise. Import it only from database
// tests: it loads the app, which reads its settings on import.
import { currentMonth } from '../src/calendar/today.ts';
import { leaveGroup, removeMember } from '../src/server/members.ts';

export function confirmLeaving(
  headers: Headers,
  sent: { groupId: string; month?: string; nextOwnerId?: string },
) {
  return leaveGroup(headers, { month: currentMonth(), ...sent });
}

export function confirmRemoval(
  headers: Headers,
  sent: { groupId: string; month?: string; memberId: string },
) {
  return removeMember(headers, { month: currentMonth(), ...sent });
}
