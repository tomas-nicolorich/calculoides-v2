import { describe, expect, it } from 'vitest';
import { readDirectDatabaseUrl, readSettings } from './settings.ts';

const complete = {
  DATABASE_URL: 'postgres://app@db/calculoides',
  BETTER_AUTH_URL: 'http://localhost:3000',
  BETTER_AUTH_SECRET: 'made-up',
  EMAIL_OUTBOX: '.emails',
};

describe('settings', () => {
  it.each(['DATABASE_URL', 'BETTER_AUTH_URL', 'BETTER_AUTH_SECRET'])(
    'refuses to start without %s, naming the variable',
    (name) => {
      expect(() => readSettings({ ...complete, [name]: undefined })).toThrow(name);
      expect(() => readSettings({ ...complete, [name]: '' })).toThrow(name);
    },
  );

  it('reads what the app needs', () => {
    expect(readSettings(complete)).toStrictEqual({
      databaseUrl: 'postgres://app@db/calculoides',
      authUrl: 'http://localhost:3000',
      authSecret: 'made-up',
      email: { outbox: '.emails' },
      version: 'local',
    });
    expect(readSettings({ ...complete, APP_VERSION: 'abc123' }).version).toBe('abc123');
  });

  it('sends through Resend when it has a Resend key', () => {
    const settings = readSettings({
      ...complete,
      EMAIL_OUTBOX: undefined,
      RESEND_API_KEY: 'made-up-key',
    });

    expect(settings.email).toStrictEqual({ resendApiKey: 'made-up-key' });
  });

  it('refuses to start without exactly one way to send email', () => {
    const neither = { ...complete, EMAIL_OUTBOX: undefined };
    const both = { ...complete, RESEND_API_KEY: 'made-up-key' };

    expect(() => readSettings(neither)).toThrow(/RESEND_API_KEY.*EMAIL_OUTBOX/u);
    expect(() => readSettings(both)).toThrow(/RESEND_API_KEY.*EMAIL_OUTBOX/u);
  });

  it('requires the direct address for migrations, not the pooled one', () => {
    const environment = { DATABASE_URL: 'postgres://app@pooler/calculoides' };
    expect(() => readDirectDatabaseUrl(environment)).toThrow('DATABASE_URL_UNPOOLED');

    expect(readDirectDatabaseUrl({ DATABASE_URL_UNPOOLED: 'postgres://app@db/calculoides' })).toBe(
      'postgres://app@db/calculoides',
    );
  });
});
