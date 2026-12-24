import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { getRequestHeaders, setResponseHeader } from '@tanstack/react-start/server';
import { currentUser, logIn, logOut, resendConfirmation, signUp } from './accounts.ts';
import { handleAuthRequest } from './auth.ts';
import { passwordField, textField } from './input.ts';
import { requestPasswordReset, resetPassword } from './password-reset.ts';

// Each validator copies only the fields it names, so a browser can't add others.

export const submitSignup = createServerFn({ method: 'POST' })
  .validator((input: { name: string; email: string; password: string; again?: boolean }) => ({
    name: textField(input, 'name'),
    email: textField(input, 'email'),
    password: passwordField(input),
    again: input.again === true,
  }))
  .handler(({ data }) => signUp(data, getRequestHeaders()));

export const submitLogin = createServerFn({ method: 'POST' })
  .validator((input: { email: string; password: string }) => ({
    email: textField(input, 'email'),
    password: passwordField(input),
  }))
  .handler(({ data }) => logIn(data, getRequestHeaders()));

export const requestConfirmation = createServerFn({ method: 'POST' })
  .validator((input: { email: string }) => ({ email: textField(input, 'email') }))
  .handler(({ data }) => resendConfirmation(data.email));

export const submitResetRequest = createServerFn({ method: 'POST' })
  .validator((input: { email: string }) => ({ email: textField(input, 'email') }))
  .handler(({ data }) => requestPasswordReset(data.email));

export const submitNewPassword = createServerFn({ method: 'POST' })
  .validator((input: { token: string; password: string }) => ({
    token: textField(input, 'token'),
    password: passwordField(input),
  }))
  .handler(({ data }) => resetPassword(data));

export const submitLogout = createServerFn({ method: 'POST' }).handler(async () => {
  await logOut(getRequestHeaders());
  // The browser drops what it kept of the app's pages and answers.
  setResponseHeader('Clear-Site-Data', '"cache"');
});

export const fetchCurrentUser = createServerFn({ method: 'GET' }).handler(() =>
  currentUser(getRequestHeaders()),
);

/** Answers the links in emails, which are plain requests and not server functions. */
export const answerEmailLink = createServerOnlyFn(handleAuthRequest);
