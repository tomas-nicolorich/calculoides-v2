import type { ReactElement } from 'react';
import { createRootRoute, HeadContent, Outlet, ScriptOnce, Scripts } from '@tanstack/react-router';
import styles from '../screens/styles.css?url';
import { THEME_SCRIPT } from '../screens/theme/theme-script.ts';

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Calculoides' },
      { name: 'description', content: 'Shared budget tracking for groups.' },
    ],
    links: [
      { rel: 'stylesheet', href: styles },
      { rel: 'icon', href: '/favicon.svg' },
    ],
  }),
  component: Document,
});

function Document(): ReactElement {
  return (
    // The theme script gives <html> a class that the server didn't render.
    <html lang="en" suppressHydrationWarning>
      <head>
        <ScriptOnce>{THEME_SCRIPT}</ScriptOnce>
        <HeadContent />
      </head>
      <body className="font-sans bg-background text-foreground antialiased">
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
