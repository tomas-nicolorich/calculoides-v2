import preview from '@react-email/ui/package.json' with { type: 'json' };
import { describe, expect, it } from 'vitest';
import app from '../../package.json' with { type: 'json' };

describe('the email preview', () => {
  // `bun run email:preview` loads @react-email/ui by name, and asks to install
  // it again when its version differs from the react-email one.
  it('has a preview server of the same version as react-email', () => {
    expect(preview.version).toBe(app.dependencies['react-email']);
  });
});
