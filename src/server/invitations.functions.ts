import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { textField } from './input.ts';
import { invite, listInvitations, removeInvitation, resendInvitation } from './invitations.ts';

/** Which Invitation of which Group. */
function chosenInvitation(input: { groupId: string; invitationId: string }) {
  return {
    groupId: textField(input, 'groupId'),
    invitationId: textField(input, 'invitationId'),
  };
}

export const fetchInvitations = createServerFn({ method: 'GET' })
  .validator((input: { groupId: string }) => ({ groupId: textField(input, 'groupId') }))
  .handler(({ data }) => listInvitations(getRequestHeaders(), data.groupId));

export const submitInvitation = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; email: string }) => ({
    groupId: textField(input, 'groupId'),
    email: textField(input, 'email'),
  }))
  .handler(({ data }) => invite(getRequestHeaders(), data));

export const submitInvitationResend = createServerFn({ method: 'POST' })
  .validator(chosenInvitation)
  .handler(({ data }) => resendInvitation(getRequestHeaders(), data));

export const submitInvitationRemoval = createServerFn({ method: 'POST' })
  .validator(chosenInvitation)
  .handler(({ data }) => removeInvitation(getRequestHeaders(), data));
