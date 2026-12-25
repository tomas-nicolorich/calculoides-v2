import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { archiveMonth, undoArchive } from './archives.ts';
import { monthOfGroup } from './input.ts';

export const submitArchive = createServerFn({ method: 'POST' })
  .validator(monthOfGroup)
  .handler(({ data }) => archiveMonth(getRequestHeaders(), data));

export const submitUndoArchive = createServerFn({ method: 'POST' })
  .validator(monthOfGroup)
  .handler(({ data }) => undoArchive(getRequestHeaders(), data));
