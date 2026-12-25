import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emailsTo, linkSentTo } from '../../test/outbox.ts';
import {
  sendAccountExistsEmail,
  sendConfirmationEmail,
  sendEmailChangedNotice,
  sendInvitationEmail,
  sendNewEmailLink,
  sendResetPasswordEmail,
} from './send.tsx';

const link = 'https://calculoides.example/api/auth/verify-email?token=abc&callbackURL=%2Fgroups';

let outbox = '';
let terminal: string[] = [];
let log: string[] = [];

function capture(lines: string[]): (text: string | Uint8Array) => boolean {
  return (text) => {
    lines.push(String(text));
    return true;
  };
}

beforeEach(async () => {
  outbox = await mkdtemp(join(tmpdir(), 'calculoides-send-'));
  terminal = [];
  log = [];
  vi.spyOn(process.stdout, 'write').mockImplementation(capture(terminal));
  vi.spyOn(process.stderr, 'write').mockImplementation(capture(log));
  vi.stubEnv('DATABASE_URL', 'postgres://unused');
  vi.stubEnv('BETTER_AUTH_URL', 'http://localhost:3000');
  vi.stubEnv('BETTER_AUTH_SECRET', 'made-up');
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await rm(outbox, { recursive: true, force: true });
});

describe('the local sender', () => {
  beforeEach(() => {
    vi.stubEnv('EMAIL_OUTBOX', outbox);
    vi.stubEnv('RESEND_API_KEY', '');
    vi.stubGlobal('fetch', () => {
      throw new Error('The local sender must not call anything.');
    });
  });

  it('prints the link in the terminal and saves the whole email as an HTML file', async () => {
    await sendConfirmationEmail({ to: 'ada@example.com', link });

    expect(terminal.join('')).toContain(`Link: ${link}\n`);
    const [html] = await emailsTo(outbox, 'ada@example.com');
    expect(html).toMatch(/^<!DOCTYPE html/u);
    expect(html).toContain('Confirm your email');
    expect(html).toContain('It works for 24 hours.');
    await expect(linkSentTo(outbox, 'ada@example.com')).resolves.toBe(link);
  });
});

describe('the Resend sender', () => {
  beforeEach(() => {
    vi.stubEnv('EMAIL_OUTBOX', '');
    vi.stubEnv('RESEND_API_KEY', 're_made_up');
    vi.stubEnv('EMAIL_RECIPIENTS', 'everyone');
  });

  it('asks Resend to send from no-reply@calculoides.com', async () => {
    const requests: Request[] = [];
    vi.stubGlobal('fetch', (input: string | URL, init?: RequestInit) => {
      requests.push(new Request(input, init));
      return Promise.resolve(Response.json({ id: 'sent' }));
    });

    await sendConfirmationEmail({ to: 'ada@example.com', link });

    expect(requests).toHaveLength(1);
    const [request] = requests;
    expect(request?.url).toBe('https://api.resend.com/emails');
    expect(request?.headers.get('authorization')).toBe('Bearer re_made_up');
    const sent = (await request?.json()) as { html: string };
    expect(sent).toMatchObject({
      from: 'Calculoides <no-reply@calculoides.com>',
      to: 'ada@example.com',
      subject: 'Confirm your email',
    });
    expect(sent.html).toContain('href="https://calculoides.example/api/auth/verify-email');
    expect(terminal.join('')).not.toContain(link);
  });

  it('fails and logs it when Resend refuses the email', async () => {
    vi.stubGlobal('fetch', () =>
      Promise.resolve(
        Response.json(
          { name: 'validation_error', message: 'The domain is not verified.' },
          { status: 403 },
        ),
      ),
    );

    await expect(sendConfirmationEmail({ to: 'ada@example.com', link })).rejects.toThrow(
      'The domain is not verified.',
    );
    expect(log.join('')).toContain('Could not send the "Confirm your email" email');
  });

  it('fails and logs it when Resend cannot be reached', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('fetch failed')));

    await expect(sendConfirmationEmail({ to: 'ada@example.com', link })).rejects.toThrow(Error);
    expect(log.join('')).toContain('Could not send the "Confirm your email" email');
  });
});

describe('the Resend sender that emails one address only, as in the rehearsal', () => {
  let requests: Request[] = [];

  beforeEach(() => {
    requests = [];
    vi.stubEnv('EMAIL_OUTBOX', '');
    vi.stubEnv('RESEND_API_KEY', 're_made_up');
    vi.stubEnv('EMAIL_RECIPIENTS', 'owner@example.com');
    vi.stubGlobal('fetch', (input: string | URL, init?: RequestInit) => {
      requests.push(new Request(input, init));
      return Promise.resolve(Response.json({ id: 'sent' }));
    });
  });

  it('writes an email to anyone else to the log, and sends nothing', async () => {
    await sendConfirmationEmail({ to: 'ada@example.com', link });

    expect(requests).toHaveLength(0);
    expect(terminal.join('')).toBe(
      `Email not sent, because only one address gets email here. To: ada@example.com | Subject: Confirm your email | Link: ${link}\n`,
    );
  });

  it('sends to that address, however it is capitalised', async () => {
    await sendConfirmationEmail({ to: 'Owner@Example.com', link });

    expect(requests).toHaveLength(1);
    await expect(requests[0]?.json()).resolves.toMatchObject({ to: 'Owner@Example.com' });
    expect(terminal.join('')).toBe('');
  });

  it.each([
    'owner+rehearsal@example.com',
    'owner@example.com.evil.example',
    'the-owner@example.com',
  ])('does not send to %s, which only looks like it', async (to) => {
    await sendConfirmationEmail({ to, link });

    expect(requests).toHaveLength(0);
  });

  it('holds back every kind of email the app has', async () => {
    const to = 'ada@example.com';

    await sendConfirmationEmail({ to, link });
    await sendNewEmailLink({ to, link });
    await sendResetPasswordEmail({ to, link });
    await sendAccountExistsEmail({ to, loginLink: link, resetLink: link });
    await sendEmailChangedNotice({ to, newEmail: 'grace@example.com' });
    await sendInvitationEmail({ to, link, groupName: 'Flat', inviter: 'Ada' });

    expect(requests).toHaveLength(0);
    expect(terminal).toHaveLength(6);
  });

  it('sends nothing when the setting is missing', async () => {
    vi.stubEnv('EMAIL_RECIPIENTS', '');

    await expect(sendConfirmationEmail({ to: 'owner@example.com', link })).rejects.toThrow(
      'EMAIL_RECIPIENTS',
    );
    expect(requests).toHaveLength(0);
  });
});
