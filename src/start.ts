// TanStack Start reads this file by its name.
import { createCsrfMiddleware, createStart } from '@tanstack/react-start';
import { hideServerErrors } from './server/errors.functions.ts';

export const startInstance = createStart(() => ({
  // Start adds this by itself only while the app has no file like this one.
  requestMiddleware: [
    createCsrfMiddleware({ filter: ({ handlerType }) => handlerType === 'serverFn' }),
  ],
  functionMiddleware: [hideServerErrors],
}));
