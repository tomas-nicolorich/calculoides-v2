import { describe, expect, it } from 'vitest';
import { readDirectDatabaseUrl, readSettings } from './settings.ts';

describe('settings', () => {
  it('refuses to start without the database address, naming the variable', () => {
    expect(() => readSettings({})).toThrow('DATABASE_URL');
    expect(() => readSettings({ DATABASE_URL: '' })).toThrow('DATABASE_URL');
  });

  it('reads the database address', () => {
    const settings = readSettings({ DATABASE_URL: 'postgres://app@db/calculoides' });

    expect(settings.databaseUrl).toBe('postgres://app@db/calculoides');
  });

  it('requires the direct address for migrations, not the pooled one', () => {
    const environment = { DATABASE_URL: 'postgres://app@pooler/calculoides' };
    expect(() => readDirectDatabaseUrl(environment)).toThrow('DATABASE_URL_UNPOOLED');

    expect(readDirectDatabaseUrl({ DATABASE_URL_UNPOOLED: 'postgres://app@db/calculoides' })).toBe(
      'postgres://app@db/calculoides',
    );
  });
});
