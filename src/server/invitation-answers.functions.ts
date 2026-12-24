import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { numberField, passwordField, textField } from './input.ts';
import {
  acceptInvitation,
  declineInvitation,
  openInvitationLink,
  openReceivedInvitation,
  receivedInvitations,
  signUpByInvitation,
  type Chosen,
} from './invitation-answers.ts';

/** The Invitation behind a link, or one named on My Groups. */
function chosenFrom(input: Chosen): Chosen {
  return 'token' in input
    ? { token: textField(input, 'token') }
    : { invitationId: textField(input, 'invitationId') };
}

export const fetchInvitationLink = createServerFn({ method: 'GET' })
  .validator((input: { token: string }) => ({ token: textField(input, 'token') }))
  .handler(({ data }) => openInvitationLink(getRequestHeaders(), data.token));

export const fetchReceivedInvitation = createServerFn({ method: 'GET' })
  .validator((input: { invitationId: string }) => ({
    invitationId: textField(input, 'invitationId'),
  }))
  .handler(({ data }) => openReceivedInvitation(getRequestHeaders(), data.invitationId));

export const fetchReceivedInvitations = createServerFn({ method: 'GET' }).handler(() =>
  receivedInvitations(getRequestHeaders()),
);

export const submitAcceptance = createServerFn({ method: 'POST' })
  .validator((input: Chosen & { incomeCents: number }) => ({
    ...chosenFrom(input),
    incomeCents: numberField(input, 'incomeCents'),
  }))
  .handler(({ data }) => acceptInvitation(getRequestHeaders(), data));

export const submitDecline = createServerFn({ method: 'POST' })
  .validator(chosenFrom)
  .handler(({ data }) => declineInvitation(getRequestHeaders(), data));

export const submitInvitationSignup = createServerFn({ method: 'POST' })
  .validator((input: { token: string; name: string; password: string }) => ({
    token: textField(input, 'token'),
    name: textField(input, 'name'),
    password: passwordField(input),
  }))
  .handler(({ data }) => signUpByInvitation(getRequestHeaders(), data));
