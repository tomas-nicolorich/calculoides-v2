import { createMiddleware } from '@tanstack/react-start';
import { errorForBrowser } from './errors.ts';

/** Runs around every server function: start.ts adds it to all of them. */
export const hideServerErrors = createMiddleware({ type: 'function' }).server(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    throw errorForBrowser(error);
  }
});
