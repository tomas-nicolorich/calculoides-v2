// Tomas's answers to what the old database doesn't say: which Group is the Demo
// Group, and who each restricted category is for. They are kept in a file that
// Git ignores, which the import and the comparison read.
import { readFileSync } from 'node:fs';
import type { OldData } from './old-database.ts';

export type Choice = 'everyone' | 'only these';

export interface Answers {
  demoGroup: string | null;
  /** By the category's ID. */
  categories: ReadonlyMap<string, Choice>;
}

const shape = '{ "demoGroup": "<ID>", "categories": { "<ID>": "everyone" or "only these" } }';

function fields(value: unknown, what: string): [string, unknown][] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${what} has the wrong form. The answers file looks like this: ${shape}.`);
  }
  return Object.entries(value);
}

function isChoice(value: unknown): value is Choice {
  return value === 'everyone' || value === 'only these';
}

function json(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    throw new Error(`The answers file isn't JSON. ${error.message}`, { cause: error });
  }
}

export function parseAnswers(text: string): Answers {
  const file = new Map(fields(json(text), 'The answers file'));
  const unknown = [...file.keys()].filter((key) => key !== 'demoGroup' && key !== 'categories');
  if (unknown.length > 0) {
    throw new Error(`The answers file has ${unknown.join(', ')}. It is ${shape}.`);
  }
  const demoGroup = file.get('demoGroup') ?? null;
  if (demoGroup !== null && typeof demoGroup !== 'string') {
    throw new Error(`demoGroup is not a Group's ID.`);
  }
  const categories = new Map<string, Choice>();
  for (const [id, choice] of fields(file.get('categories') ?? {}, 'categories')) {
    if (!isChoice(choice)) {
      throw new Error(`The answer for ${id} is not "everyone" or "only these".`);
    }
    categories.set(id, choice);
  }
  return { demoGroup, categories };
}

function isMissing(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** The answers in the file, or none when there is no file yet. */
export function readAnswers(path: string): Answers {
  try {
    return parseAnswers(readFileSync(path, 'utf8'));
  } catch (error) {
    if (isMissing(error)) {
      return { demoGroup: null, categories: new Map() };
    }
    throw error;
  }
}

function demoGroupProblems(data: OldData, { demoGroup }: Answers): string[] {
  if (demoGroup === null) {
    return ['The answers file names no Demo Group.'];
  }
  return data.groups.some((group) => group.id === demoGroup)
    ? []
    : [`The answers file names a Demo Group that isn't there: ${demoGroup}.`];
}

/**
 * What is wrong or missing in the answers for this data. A category with a link
 * is restricted, and needs an answer unless it is in the Demo Group.
 */
export function answerProblems(data: OldData, answers: Answers): string[] {
  const restricted = new Set(data.categoryLinks.map((link) => link.categoryId));
  const unknown = [...answers.categories.keys()]
    .filter((id) => !restricted.has(id))
    .map((id) => `The answers file answers for ${id}, which is no restricted category.`);
  const unanswered = data.categories
    .filter(
      ({ id, groupId }) =>
        groupId !== answers.demoGroup && restricted.has(id) && !answers.categories.has(id),
    )
    .map(({ id, name }) => `No answer for the restricted category ${name} (${id}).`);
  return [...demoGroupProblems(data, answers), ...unknown, ...unanswered];
}
