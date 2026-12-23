// What the server says about a failure. A database error carries the values that
// were sent with the query, which can be passwords, hashes or tokens. So the
// browser is told nothing of it, and the log only what can't hold a value.
import { isNotFound } from '@tanstack/react-router';

function text(error: Error, name: string): string | null {
  const value: unknown = Reflect.get(error, name);
  return typeof value === 'string' && value !== '' ? value : null;
}

function reason(error: Error): string {
  // Drizzle's message lists the values. Its SQL has `$1` and so on in their places.
  const query = text(error, 'query');
  if (query !== null) {
    return `Failed query: ${query}`;
  }
  const code = text(error, 'code');
  // Postgres's "data exception" codes start with 22, and their messages quote the value.
  const message =
    code?.startsWith('22') === true ? error.message.replace(/".*"/su, '"…"') : error.message;
  const table = text(error, 'table');
  const constraint = text(error, 'constraint');
  return [
    `${error.name}:`,
    code,
    message,
    table === null ? null : `(table ${table})`,
    constraint === null ? null : `(constraint ${constraint})`,
  ]
    .filter((part) => part !== null)
    .join(' ');
}

/** The lines of the stack. The message above them is left out. */
function places(error: Error): string[] {
  const { stack = '', message } = error;
  const start = stack.indexOf(message);
  return start === -1
    ? []
    : stack
        .slice(start + message.length)
        .split('\n')
        .filter((line) => line.startsWith('    at '));
}

/** The error and what caused it, one per line, then where it happened. */
function linesAbout(error: unknown): string[] {
  if (!(error instanceof Error)) {
    return [`A ${typeof error} was thrown.`];
  }
  const causes = error.cause instanceof Error ? linesAbout(error.cause) : [];
  return [reason(error), ...places(error), ...causes];
}

/** Writes one failure to the server's log. */
export function logFailure(what: string, ...errors: unknown[]): void {
  // A database message that ends up in `what` lists its values after "params:".
  const [safe = ''] = what.split('\nparams:');
  process.stderr.write(`${[safe, ...errors.flatMap((error) => linesAbout(error))].join('\n')}\n`);
}

/**
 * What a server function may throw to the browser. A redirect or a "not found"
 * is an answer and stays; anything else is logged here and replaced.
 */
export function errorForBrowser(error: unknown): unknown {
  // A redirect, like any answer a function throws, is a Response.
  if (error instanceof Response || isNotFound(error)) {
    return error;
  }
  logFailure('A server function failed.', error);
  return new Error('Something went wrong on the server.');
}
