import { createServerFn, createServerOnlyFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { currentUser, logIn, logOut, resendConfirmation, signUp } from './accounts.ts';
import { handleAuthRequest } from './auth.ts';

/** One text field of whatever a browser sent. */
function textField(input: unknown, name: string): string {
  const value: unknown =
    typeof input === 'object' && input !== null ? Reflect.get(input, name) : undefined;
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${name} is missing.`);
  }
  return value;
}

// Each validator copies only the fields it names, so a browser can't add others.

export const submitSignup = createServerFn({ method: 'POST' })
  .validator((input: { name: string; email: string; password: string }) => ({
    name: textField(input, 'name'),
    email: textField(input, 'email'),
    password: textField(input, 'password'),
  }))
  .handler(({ data }) => signUp(data));

export const submitLogin = createServerFn({ method: 'POST' })
  .validator((input: { email: string; password: string }) => ({
    email: textField(input, 'email'),
    password: textField(input, 'password'),
  }))
  .handler(({ data }) => logIn(data, getRequestHeaders()));

export const requestConfirmation = createServerFn({ method: 'POST' })
  .validator((input: { email: string }) => ({ email: textField(input, 'email') }))
  .handler(({ data }) => resendConfirmation(data.email));

export const submitLogout = createServerFn({ method: 'POST' }).handler(() =>
  logOut(getRequestHeaders()),
);

export const fetchCurrentUser = createServerFn({ method: 'GET' }).handler(() =>
  currentUser(getRequestHeaders()),
);

/** Answers the links in emails, which are plain requests and not server functions. */
export const answerEmailLink = createServerOnlyFn(handleAuthRequest);
