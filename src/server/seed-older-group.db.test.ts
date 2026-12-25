// The seed over a Group that is older than its records, on a database of its own.
import { expect, it, vi } from 'vitest';
import { confirmedUser, seed, seedLogin } from '../../scripts/seed-data.ts';
import { loggedInHeaders } from '../../scripts/seed-members.ts';
import { seededFlat } from '../../test/seeded-flat.ts';
import { createGroup } from './groups.ts';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-02-10T12:00:00Z') });

it('records last month too where it only counted the Owner', async () => {
  await confirmedUser(seedLogin);
  const headers = await loggedInHeaders(seedLogin.email, seedLogin.password);
  await createGroup(headers, { id: '33333333-3333-4333-8333-333333333333', name: 'Example flat' });
  vi.setSystemTime(new Date('2027-03-10T12:00:00Z'));

  await seed();

  const flat = await seededFlat();
  const past = await flat.expenses('2027-02-01');
  expect(past.count).toBeGreaterThan(25);
  expect(past.payers.size).toBeGreaterThan(1);
});
