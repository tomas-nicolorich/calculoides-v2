// The seed on the 1st of a month, on a database of its own.
import { expect, it, vi } from 'vitest';
import { seed } from '../../scripts/seed-data.ts';
import { seededFlat } from '../../test/seeded-flat.ts';

// A minute after midnight in Madrid, which is still February in UTC.
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-02-28T23:01:00Z') });

it('dates nothing in the future when run on the 1st of a month', async () => {
  await seed();

  const flat = await seededFlat();
  const current = await flat.expenses('2027-03-01');
  expect(new Set(current.dates)).toStrictEqual(new Set(['2027-03-01']));
  const past = await flat.expenses('2027-02-01');
  expect(past.count).toBeGreaterThan(25);
  expect(past.dates.filter((date) => !date.startsWith('2027-02-'))).toStrictEqual([]);
  await expect(flat.transferCount('2027-03-01')).resolves.toBe(1);
});
