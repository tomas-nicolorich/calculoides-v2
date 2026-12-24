import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { signedIn } from '../../test/users.ts';
import { visitor } from '../../test/visitor.ts';
import { currentUser, logIn } from './accounts.ts';
import { handleAuthRequest } from './auth.ts';
import { createGroup, myGroups } from './groups.ts';
import { changeName, changePassword } from './profile.ts';

const password = 'correct horse battery';
const newPassword = 'staple the battery';
const MINUTE = 60 * 1000;

/** A second device that is logged in as the same User. */
async function anotherDevice(email: string): Promise<Headers> {
  const response = await handleAuthRequest(
    new Request('http://localhost:3000/api/auth/sign-in/email', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'http://localhost:3000' },
      body: JSON.stringify({ email, password }),
    }),
  );
  const cookie = response.headers
    .getSetCookie()
    .map((value) => value.split(';')[0])
    .join('; ');
  return new Headers({ cookie });
}

function canLogIn(email: string, secret: string): ReturnType<typeof logIn> {
  return logIn({ email, password: secret }, visitor());
}

// The limit's tests hash dozens of passwords, and hashing is slow on purpose.
vi.setConfig({ testTimeout: 30_000 });

afterEach(() => {
  vi.useRealTimers();
});

describe('changing the name', () => {
  it('shows the new name for the User and in the list of their Groups', async () => {
    const ada = await signedIn('Ada', 'ada@example.com');
    await createGroup(ada, { id: randomUUID(), name: 'Flat 4B' });

    await changeName(ada, '  Ada Lovelace ');

    await expect(currentUser(ada)).resolves.toMatchObject({ name: 'Ada Lovelace' });
    const [group] = await myGroups(ada);
    expect(group?.members.map((member) => member.name)).toStrictEqual(['Ada Lovelace']);
  });

  it('refuses an empty name, and anyone who is not logged in', async () => {
    const grace = await signedIn('Grace', 'grace@example.com');

    await expect(changeName(grace, ' ')).rejects.toThrow(/name/u);
    await expect(changeName(new Headers(), 'Someone')).rejects.toThrow(/logged in/u);

    await expect(currentUser(grace)).resolves.toMatchObject({ name: 'Grace' });
  });
});

describe('changing the password', () => {
  it('needs the current one, and then only the new one works', async () => {
    const device = await signedIn('Alan', 'alan@example.com');

    await expect(
      changePassword(device, { currentPassword: 'a wrong guess', newPassword }),
    ).resolves.toBe('wrong-password');
    await expect(canLogIn('alan@example.com', password)).resolves.toBe('logged-in');

    await expect(changePassword(device, { currentPassword: password, newPassword })).resolves.toBe(
      'changed',
    );
    await expect(canLogIn('alan@example.com', password)).resolves.toBe('wrong-credentials');
    await expect(canLogIn('alan@example.com', newPassword)).resolves.toBe('logged-in');
  });

  it('logs out every other device', async () => {
    const here = await signedIn('Barbara', 'barbara@example.com');
    const elsewhere = await anotherDevice('barbara@example.com');
    await expect(currentUser(elsewhere)).resolves.not.toBeNull();

    await changePassword(here, { currentPassword: password, newPassword });

    await expect(currentUser(elsewhere)).resolves.toBeNull();
  });

  it('refuses a new password under 8 characters', async () => {
    const device = await signedIn('Edsger', 'edsger@example.com');

    await expect(
      changePassword(device, { currentPassword: password, newPassword: '1234567' }),
    ).rejects.toThrow(/password/iu);

    await expect(canLogIn('edsger@example.com', password)).resolves.toBe('logged-in');
    await expect(
      changePassword(device, { currentPassword: password, newPassword: '12345678' }),
    ).resolves.toBe('changed');
  });

  it('refuses the eleventh wrong current password in 15 minutes, and then the right one too', async () => {
    const start = new Date('2026-03-01T10:00:00Z').getTime();
    vi.useFakeTimers({ toFake: ['Date'], now: start });
    const device = await signedIn('Donald', 'donald@example.com');
    const guess = { currentPassword: 'a wrong guess', newPassword };
    const right = { currentPassword: password, newPassword };

    const guesses = await Promise.all(
      Array.from({ length: 11 }, () => changePassword(device, guess)),
    );
    expect(guesses.filter((outcome) => outcome === 'wrong-password')).toHaveLength(10);
    expect(guesses.filter((outcome) => outcome === 'too-many-for-minutes')).toHaveLength(1);
    await expect(changePassword(device, right)).resolves.toBe('too-many-for-minutes');
    await expect(canLogIn('donald@example.com', password)).resolves.toBe('logged-in');

    vi.setSystemTime(start + 16 * MINUTE);
    await expect(changePassword(device, right)).resolves.toBe('changed');
  });

  it('counts wrong passwords from scratch after a right one', async () => {
    const first = await signedIn('Frances', 'frances@example.com');
    const guess = { currentPassword: 'a wrong guess', newPassword };
    await Promise.all(Array.from({ length: 9 }, () => changePassword(first, guess)));
    // Keeping the same password still logs in anew, with a new cookie.
    await changePassword(first, { currentPassword: password, newPassword: password });
    const second = await anotherDevice('frances@example.com');

    await expect(changePassword(second, guess)).resolves.toBe('wrong-password');
    await expect(changePassword(second, guess)).resolves.toBe('wrong-password');
  });
});
