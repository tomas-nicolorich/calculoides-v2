import { notFound, redirect } from '@tanstack/react-router';
import { DrizzleQueryError } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorForBrowser, logFailure } from './errors.ts';

let log = '';

beforeEach(() => {
  log = '';
  vi.spyOn(process.stderr, 'write').mockImplementation((text) => {
    log += String(text);
    return true;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** A query Postgres refused, as Drizzle reports it: the values are in the message. */
function refused(params: unknown[], code: string, message: string): DrizzleQueryError {
  const cause = Object.assign(new Error(message), {
    code,
    detail: `Failing row contains (${params.join(', ')}).`,
    table: 'accounts',
  });
  return new DrizzleQueryError('insert into "accounts" values ($1, $2)', params, cause);
}

describe('what the browser gets of a failed server function', () => {
  it('is a fixed message, while the log says what failed, without the values', () => {
    const error = refused(['ada', 'hash-of-a-password'], '23502', 'null value in column "id"');

    expect(errorForBrowser(error)).toStrictEqual(new Error('Something went wrong on the server.'));

    expect(log).toContain('insert into "accounts" values ($1, $2)');
    expect(log).toContain('23502 null value in column "id"');
    expect(log).toContain('table accounts');
    expect(log).toContain('at ');
    expect(log).not.toContain('hash-of-a-password');
  });

  it('logs no value that Postgres quotes back', () => {
    errorForBrowser(refused(['s3cret'], '22P02', 'invalid input syntax for type uuid: "s3"cr"et"'));

    expect(log).toContain('22P02 invalid input syntax for type uuid: "…"');
    expect(log).not.toContain('cr');
  });

  it('is the redirect or "not found" the function answered with', () => {
    // How a server function sends the browser elsewhere.
    const elsewhere = redirect({ to: '/' });
    const nothing = notFound();

    expect(errorForBrowser(elsewhere)).toBe(elsewhere);
    expect(errorForBrowser(nothing)).toBe(nothing);
    expect(log).toBe('');
  });
});

describe('logging a line that others wrote', () => {
  it('drops the values a database message lists', () => {
    logFailure('Failed query: select 1 where token = $1\nparams: the-token');

    expect(log).toContain('select 1 where token = $1');
    expect(log).not.toContain('the-token');
  });
});
