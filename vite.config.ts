import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import viteReact from '@vitejs/plugin-react';
import { nitro } from 'nitro/vite';
import { defineConfig } from 'vite';
import { readSettings } from './src/settings/settings.ts';

export default defineConfig({
  plugins: [
    // `vite dev` refuses to start without the settings, instead of failing on a later request.
    { name: 'settings', apply: 'serve', configureServer: () => void readSettings() },
    tanstackStart(),
    nitro({ plugins: ['./src/server/check-settings.ts'] }),
    viteReact(),
    tailwindcss(),
  ],
});
