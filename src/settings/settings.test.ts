import { describe, expect, it } from 'vitest';
import { readDirectDatabaseUrl, readMoveAddresses, readSettings } from './settings.ts';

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

  const resend = { ...complete, EMAIL_OUTBOX: undefined, RESEND_API_KEY: 'made-up-key' };

  it('sends through Resend to everyone, or to one address only', () => {
    expect(readSettings({ ...resend, EMAIL_RECIPIENTS: 'everyone' }).email).toStrictEqual({
      resendApiKey: 'made-up-key',
      recipients: 'everyone',
    });
    expect(readSettings({ ...resend, EMAIL_RECIPIENTS: 'Owner@Example.com' }).email).toStrictEqual({
      resendApiKey: 'made-up-key',
      recipients: { only: 'owner@example.com' },
    });
  });

  it('refuses a Resend key that does not say who may be emailed', () => {
    expect(() => readSettings(resend)).toThrow('EMAIL_RECIPIENTS');
    expect(() => readSettings({ ...resend, EMAIL_RECIPIENTS: '' })).toThrow('EMAIL_RECIPIENTS');
  });

  it.each([
    'Everyone',
    'all',
    'owner',
    'owner@',
    '@example.com',
    ' owner@example.com',
    'owner@example.com,ada@example.com',
    'owner@example.com ada@example.com',
    'Owner <owner@example.com>',
    '*@example.com',
  ])('refuses "%s" as who may be emailed, without repeating it', (value) => {
    const reading = () => readSettings({ ...resend, EMAIL_RECIPIENTS: value });

    expect(reading).toThrow('EMAIL_RECIPIENTS must be');
    expect(reading).not.toThrow(value);
  });

  it('needs nobody named for emails that only go to a folder', () => {
    expect(readSettings(complete).email).toStrictEqual({ outbox: '.emails' });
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

function read(from: string | undefined, to: string | undefined, more = {}) {
  return readMoveAddresses({ OLD_DATABASE_URL: from, NEW_DATABASE_URL: to, ...more });
}

describe('the addresses the import reads and writes', () => {
  const old = 'postgres://reader:hunter2@db.made-up.supabase.co:5432/postgres';
  const oldAddress = `${old}?sslmode=verify-full&sslrootcert=supabase.crt`;
  const newAddress =
    'postgresql://app:hunter2@ep-made-up.aws.neon.tech/neondb?sslmode=verify-full&channel_binding=require';
  const local = 'postgres://postgres@localhost:54329/old';

  it('reads both, without any of the app settings', () => {
    expect(read(oldAddress, newAddress)).toStrictEqual({
      oldDatabaseUrl: oldAddress,
      newDatabaseUrl: newAddress,
    });
  });

  it('needs both, naming the one that is missing', () => {
    expect(() => read(undefined, newAddress)).toThrow('OLD_DATABASE_URL');
    expect(() => read(oldAddress, '')).toThrow('NEW_DATABASE_URL');
  });

  it('allows a local database without TLS', () => {
    expect(() => read(local, 'postgres://postgres@127.0.0.1:54329/new')).not.toThrow();
  });

  it.each([
    '',
    '?sslmode=require',
    '?sslmode=verify-ca',
    '?sslmode=disable',
    '?sslmode=no-verify',
    '?ssl=true',
    '?sslmode=verify-full&sslmode=disable',
    '?sslmode=verify-full&uselibpqcompat=true',
    '?sslmode=verify-full&host=elsewhere.example.com',
  ])('refuses a remote address that ends in "%s"', (ending) => {
    expect(() => read(`${old}${ending}`, newAddress)).toThrow('OLD_DATABASE_URL');
    expect(() => read(oldAddress, `${old}${ending}`)).toThrow('NEW_DATABASE_URL');
  });

  it('refuses to turn certificate checks off, also for a local database', () => {
    expect(() => read(`${local}?sslmode=no-verify`, newAddress)).toThrow('certificate');
    expect(() => read(oldAddress, newAddress, { NODE_TLS_REJECT_UNAUTHORIZED: '0' })).toThrow(
      'NODE_TLS_REJECT_UNAUTHORIZED',
    );
  });

  it('refuses the same database twice, however it is written', () => {
    expect(() => read(local, 'postgresql://other@127.0.0.1:54329/old?sslmode=disable')).toThrow(
      'same database',
    );
    const again = 'postgres://app@DB.made-up.supabase.co/postgres?sslmode=verify-full';
    expect(() => read(oldAddress, again)).toThrow('same database');
  });

  it.each([
    'db.made-up.supabase.co',
    'postgres://reader:hunter2#@db.made-up.supabase.co/postgres',
    'postgres:///postgres',
    'https://reader:hunter2@db.made-up.supabase.co/postgres',
  ])('never puts an address it refuses into the message: %s', (address) => {
    let message = '';
    try {
      read(address, newAddress);
    } catch (error) {
      message = String(error);
    }

    expect(message).toContain('OLD_DATABASE_URL');
    expect(message).not.toContain('hunter2');
    expect(message).not.toContain('supabase');
  });
});
