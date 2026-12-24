// Inviting a Former Member again. Import it only from database tests: it loads
// the app, which reads its settings on import.
import { acceptInvitation } from '../src/server/invitation-answers.ts';
import { invite } from '../src/server/invitations.ts';
import { periodOf } from './groups.ts';
import { tokenSentTo } from './invitations.ts';
import type { rentFlat } from './rent-flat.ts';

type Group = Awaited<ReturnType<typeof rentFlat>>;

/** The Owner invites Mel again. Returns the token of the link. */
export async function inviteBack({ groupId, people }: Group): Promise<string> {
  const { email } = people.Member;
  await invite(people.Owner.headers, { groupId, email });
  return tokenSentTo(email);
}

/** The same, and Mel accepts with this income. */
export async function rejoin(group: Group, incomeCents: number) {
  const token = await inviteBack(group);
  return acceptInvitation(group.people.Member.headers, { token, incomeCents });
}

/** Mel's income in a month, or nothing if the month doesn't count them. */
export async function melsIncome(groupId: string, month: string): Promise<number | undefined> {
  const { members } = await periodOf(groupId, month);
  return members.find((member) => member.name === 'Mel Member')?.incomeCents;
}
