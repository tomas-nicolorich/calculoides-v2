import { RuleTester } from 'oxlint/plugins-dev';
import { describe, it } from 'vitest';
import { disableReason, glossaryWords, oneClock } from './lint-rules.ts';

RuleTester.describe = describe;
RuleTester.it = it;
const tester = new RuleTester({ languageOptions: { parserOptions: { lang: 'tsx' } } });

tester.run('glossary-words', glossaryWords, {
  valid: [
    '<p>Each Member&apos;s quota is set by income.</p>',
    '<p>People who join later are added.</p>',
    "const preview = 'You are invited to share expenses on Calculoides.';",
    "const kind = 'recipient';",
  ],
  invalid: [
    { code: "<p>Each Member's share is set by income.</p>", errors: [/avoids "'s share"/u] },
    { code: "const text = 'That person is no longer here';", errors: [/Write User or Member/u] },
    { code: 'const text = `Leave ${group} and its open months`;', errors: [/Open Period/u] },
  ],
});

tester.run('one-clock', oneClock, {
  valid: ['sql`update members set left_at = ${currentInstant()}`', "const zone = 'UTC';"],
  invalid: [
    { code: 'sql`update members set left_at = now()`', errors: [/currentInstant/u] },
    { code: 'sql`select CURRENT_DATE`', errors: [/currentInstant/u] },
    { code: "const zone = 'Europe/Madrid';", errors: [/time zone/u] },
  ],
});

tester.run('disable-reason', disableReason, {
  valid: ['// oxlint-disable-next-line eslint/no-alert -- the browser asks\nalert(1);'],
  invalid: [
    { code: '// oxlint-disable-next-line eslint/no-alert\nalert(1);', errors: [/reason/u] },
    { code: '/* eslint-disable no-alert -- */\nalert(1);', errors: [/reason/u] },
  ],
});
