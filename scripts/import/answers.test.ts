import { describe, expect, it } from 'vitest';
import { parseAnswers, readAnswers } from './answers.ts';

describe('the answers file', () => {
  it('holds the Demo Group and an answer for each restricted category', () => {
    const text = '{"demoGroup": "g1", "categories": {"c1": "everyone", "c2": "only these"}}';

    expect(parseAnswers(text)).toStrictEqual({
      demoGroup: 'g1',
      categories: new Map([
        ['c1', 'everyone'],
        ['c2', 'only these'],
      ]),
    });
  });

  it('has no answers when there is no file yet', () => {
    expect(readAnswers('no-such-answers.json')).toStrictEqual({
      demoGroup: null,
      categories: new Map(),
    });
  });

  it.each([
    ['[]', 'The answers file has the wrong form'],
    ['{"demogroup": "g1"}', 'demogroup'],
    ['{"demoGroup": 1}', 'demoGroup'],
    ['{"categories": {"c1": "Everyone"}}', 'c1'],
    ['{"categories": ["c1"]}', 'categories has the wrong form'],
    ['{"demoGroup": "g1",}', "The answers file isn't JSON"],
  ])('refuses %s', (text, about) => {
    expect(() => parseAnswers(text)).toThrow(about);
  });
});
