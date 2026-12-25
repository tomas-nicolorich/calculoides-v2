// The ways a database test makes the email sender misbehave. Each one is undone
// by `fixTheSender`.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { vi } from 'vitest';

/** Makes the local sender fail: a folder can't be made inside a file. */
export async function breakTheSender(outbox: string): Promise<void> {
  const file = join(outbox, 'not-a-folder');
  await writeFile(file, '');
  vi.stubEnv('EMAIL_OUTBOX', join(file, 'emails'));
}

/** Sends through Resend, which takes this long to accept each email. */
export function slowSender(milliseconds: number): void {
  vi.stubEnv('EMAIL_OUTBOX', '');
  vi.stubEnv('RESEND_API_KEY', 're_made_up');
  vi.stubEnv('EMAIL_RECIPIENTS', 'everyone');
  vi.stubGlobal('fetch', async () => {
    await new Promise((resolve) => {
      setTimeout(resolve, milliseconds);
    });
    return Response.json({ id: 'sent' });
  });
}

export function fixTheSender(outbox: string): void {
  vi.stubEnv('EMAIL_OUTBOX', outbox);
  vi.stubEnv('RESEND_API_KEY', '');
  vi.unstubAllGlobals();
}
