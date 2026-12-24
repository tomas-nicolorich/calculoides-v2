// Stand-ins for commands that a test must not really run.
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished, vi } from 'vitest';

/** A folder that is deleted after the test. */
export async function temporaryFolder(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'calculoides-commands-'));
  onTestFinished(() => rm(folder, { recursive: true, force: true }));
  return folder;
}

/** Puts shell scripts in front of the system's commands, by name. They find their folder in `$0`. */
export async function replaceCommands(scripts: Record<string, string>): Promise<string> {
  const folder = await temporaryFolder();
  await Promise.all(
    Object.entries(scripts).map(([name, body]) =>
      writeFile(join(folder, name), `#!/bin/sh\nhere="\${0%/*}"\n${body}\n`, { mode: 0o755 }),
    ),
  );
  vi.stubEnv('PATH', `${folder}:/usr/bin:/bin`);
  onTestFinished(() => {
    vi.unstubAllEnvs();
  });
  return folder;
}
