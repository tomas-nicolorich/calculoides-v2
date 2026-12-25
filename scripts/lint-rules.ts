// This project's own Oxlint rules, which .oxlintrc.json loads. Each one catches
// a mistake that reviews kept finding.
import type { RuleTester } from 'oxlint/plugins-dev';

type Rule = Parameters<RuleTester['run']>[1];

/**
 * Words that GLOSSARY.md says to avoid, in text for the screen or an email. Only
 * those that are wrong in every sentence: "payment" is a word to avoid for an
 * Expense, and right in Who pays whom. Review covers the others.
 */
const avoided: [pattern: RegExp, instead: string][] = [
  [/\bhouseholds?\b/iu, 'Group'],
  [/\b(?:ex-|deleted |inactive )members?\b/iu, 'Former Member'],
  [/\b(?:participants?|contributors?)\b/iu, 'Member'],
  [/\bpersons?\b/iu, 'User or Member'],
  [/\b(?:admin|administrator)s?\b/iu, 'Owner'],
  [/\brecipients?\b/iu, 'receiver'],
  [/(?:['’]s|\b(?:your|my|their|his|her|equal|a|the)) shares?\b/iu, 'quota or Income Percentage'],
  [/\bshares? (?:of|is|are)\b/iu, 'quota or Income Percentage'],
  [/\bspends\b/iu, 'Expenses'],
  [/\b(?:buckets?|funds?)\b/iu, 'Budget Category or Savings Goal'],
  [/\bdebts?\b/iu, 'Amount Owed or Settlement'],
  [/\b(?:open|active) months?\b/iu, 'Open Period'],
  [/\b(?:due dates?|deadlines?)\b/iu, 'Target Date'],
];

/** Text has a capital or a space. A lone lowercase word is a value in the code. */
function isText(value: string): boolean {
  return /[A-Z\s]/u.test(value.trim());
}

export const glossaryWords: Rule = {
  create(context) {
    type Reported = NonNullable<Parameters<typeof context.report>[0]['node']>;
    function check(node: Reported, text: string): void {
      const found = avoided.find(([pattern]) => pattern.test(text));
      if (found !== undefined) {
        const [word = ''] = found[0].exec(text) ?? [];
        context.report({
          node,
          message: `GLOSSARY.md avoids "${word.trim()}". Write ${found[1]}.`,
        });
      }
    }
    return {
      JSXText(node) {
        check(node, node.value);
      },
      Literal(node) {
        if (typeof node.value === 'string' && isText(node.value)) {
          check(node, node.value);
        }
      },
      TemplateElement(node) {
        if (isText(node.value.raw)) {
          check(node, node.value.raw);
        }
      },
    };
  },
};

/** Tests set today's date in the app's clock, which the database doesn't have. */
export const oneClock: Rule = {
  create(context) {
    return {
      TaggedTemplateExpression(node) {
        const text = node.quasi.quasis.map((part) => part.value.raw).join('?');
        if (/\bnow\(\)|\bcurrent_(?:date|time|timestamp)\b/iu.test(text)) {
          context.report({
            node,
            message: "The database's clock ignores the date a test sets. Pass currentInstant().",
          });
        }
      },
      Literal(node) {
        if (node.value === 'Europe/Madrid') {
          context.report({
            node,
            message: 'Only src/calendar/today.ts knows the time zone. Ask it.',
          });
        }
      },
    };
  },
};

export const disableReason: Rule = {
  create(context) {
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (
            /^\s*(?:oxlint|eslint)-disable/u.test(comment.value) &&
            !/\s--\s+\S/u.test(comment.value)
          ) {
            context.report({
              loc: comment.loc,
              message: 'Give the reason for this exception after the rule: `-- <reason>`.',
            });
          }
        }
      },
    };
  },
};

// oxlint-disable-next-line import/no-default-export -- Oxlint loads a plugin from its default export
export default {
  meta: { name: 'calculoides' },
  rules: {
    'glossary-words': glossaryWords,
    'one-clock': oneClock,
    'disable-reason': disableReason,
  },
};
