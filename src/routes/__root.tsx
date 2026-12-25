import type { ReactElement } from 'react';
import { createRootRoute, HeadContent, Outlet, ScriptOnce, Scripts } from '@tanstack/react-router';
import { SIDEBAR_SCRIPT } from '../screens/shell/sidebar-state.ts';
import styles from '../screens/styles.css?url';
import { THEME_SCRIPT } from '../screens/theme/theme-script.ts';

/** The files that styles.css names. */
const fonts = ['/fonts/geist-variable.woff2', '/fonts/geist-mono-variable.woff2'];

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Calculoides' },
      { name: 'description', content: 'Shared budget tracking for groups.' },
    ],
    links: [
      // Asked for with the stylesheet, not after it, so that text doesn't show in
      // another font first. Browsers fetch fonts without credentials, even their own.
      ...fonts.map((href) => ({
        rel: 'preload',
        href,
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous' as const,
      })),
      { rel: 'stylesheet', href: styles },
      { rel: 'icon', href: '/favicon.svg' },
    ],
  }),
  component: Document,
});

function Document(): ReactElement {
  return (
    // The head scripts give <html> a class and an attribute that the server didn't render.
    <html lang="en" suppressHydrationWarning>
      <head>
        <ScriptOnce>{THEME_SCRIPT}</ScriptOnce>
        <ScriptOnce>{SIDEBAR_SCRIPT}</ScriptOnce>
        <HeadContent />
      </head>
      <body className="font-sans bg-background text-foreground antialiased print:bg-white">
        <Outlet />
        <Scripts />
      </body>
    </html>
  );
}
