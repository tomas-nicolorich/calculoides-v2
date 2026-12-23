import { definePlugin } from 'nitro';
import { readSettings } from '../settings/settings.ts';

// Nitro runs plugins at startup, so a missing variable stops the app before it serves anything.
// oxlint-disable-next-line import/no-default-export -- Nitro loads a plugin from its default export
export default definePlugin(() => {
  readSettings();
});
