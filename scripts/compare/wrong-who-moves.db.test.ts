// An import with a wrong rule about who moves. The comparison has its own rule, so
// it finds what such an import leaves behind.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answers, databases, disconnect } from '../../test/import.ts';
import { old } from '../../test/old-database.ts';
import { compareData } from './compare-data.ts';

/** The rows without those the wrong rule leaves behind. */
function kept<Row extends { id: string }>(rows: Row[]): Row[] {
  const dropped = new Set([old.users.eve, old.categories.firewood, old.goals.sofa]);
  return rows.filter((row) => !dropped.has(row.id));
}

vi.mock(import('../import/who-moves.ts'), async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    whoMoves: (...given: Parameters<typeof real.whoMoves>) => {
      const moving = real.whoMoves(...given);
      return {
        ...moving,
        users: kept(moving.users),
        categories: kept(moving.categories),
        goals: kept(moving.goals),
      };
    },
  };
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T12:00:00Z') });
});

afterEach(async () => {
  vi.useRealTimers();
  await disconnect();
});

describe('an import that wrongly leaves rows behind', () => {
  it('stops the switch, naming each of them', async () => {
    const made = await databases();
    await expect(made.import()).resolves.toMatchObject({ outcome: 'imported' });

    const { differences, leftBehind } = await compareData({
      from: made.from,
      to: made.to,
      answers,
    });

    const { users, categories, goals } = old;
    expect(differences).toStrictEqual(
      expect.arrayContaining([
        `The User Eve (${users.eve}) is missing from the new database.`,
        `The category Firewood (${categories.firewood}) is missing from the new database.`,
        `The Savings Goal Sofa (${goals.sofa}) is missing from the new database.`,
      ]),
    );
    // Only what the rules leave behind is listed as such.
    const listed = leftBehind.join('\n');
    expect(listed).toContain(`Users only in the Demo Group: Dora (${users.dora})`);
    expect(listed).not.toContain('Eve');
    expect(listed).not.toContain('Firewood');
    expect(listed).not.toContain('Sofa');
  });
});
