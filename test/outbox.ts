import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';

/** The names in the folder. The sender makes it with the first email, so none until then. */
async function savedIn(outbox: string): Promise<string[]> {
  try {
    return await readdir(outbox);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

/** The files the local email sender saved for one address, oldest first. */
export async function emailsTo(outbox: string, address: string): Promise<string[]> {
  const names = await savedIn(outbox);
  const files = await Promise.all(
    names
      .filter((name) => name.startsWith(`${address}-`))
      .map(async (name) => {
        const path = join(outbox, name);
        const { mtimeMs } = await stat(path);
        return { mtimeMs, html: await readFile(path, 'utf8') };
      }),
  );
  return files.toSorted((a, b) => a.mtimeMs - b.mtimeMs).map((file) => file.html);
}

/** The link under a path in the newest email to an address. */
async function linkUnder(path: RegExp, outbox: string, address: string): Promise<string> {
  const newest = (await emailsTo(outbox, address)).at(-1);
  const links = [...(newest ?? '').matchAll(/href="(?<link>[^"]*)"/gu)];
  const link = links.map((match) => match.groups?.link ?? '').find((href) => path.test(href));
  if (link === undefined) {
    throw new Error(`No email with a link was saved for ${address}.`);
  }
  return link.replaceAll('&amp;', '&');
}

/** The link a person would click in the newest email to an address. */
export function linkSentTo(outbox: string, address: string): Promise<string> {
  return linkUnder(/\/api\/auth\//u, outbox, address);
}

/** The same, for the link of an Invitation. */
export function invitationLinkSentTo(outbox: string, address: string): Promise<string> {
  return linkUnder(/\/invitations\//u, outbox, address);
}
