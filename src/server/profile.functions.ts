import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { passwordField, textField } from './input.ts';
import { changeEmail, changeName, changePassword } from './profile.ts';

export const submitName = createServerFn({ method: 'POST' })
  .validator((input: { name: string }) => ({ name: textField(input, 'name') }))
  .handler(({ data }) => changeName(getRequestHeaders(), data.name));

export const submitPasswordChange = createServerFn({ method: 'POST' })
  .validator((input: { currentPassword: string; newPassword: string }) => ({
    currentPassword: passwordField(input, 'currentPassword'),
    newPassword: passwordField(input, 'newPassword'),
  }))
  .handler(({ data }) => changePassword(getRequestHeaders(), data));

export const submitEmailChange = createServerFn({ method: 'POST' })
  .validator((input: { email: string; currentPassword: string }) => ({
    email: textField(input, 'email'),
    currentPassword: passwordField(input, 'currentPassword'),
  }))
  .handler(({ data }) => changeEmail(getRequestHeaders(), data));
