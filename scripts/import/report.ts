// What the import prints for Tomas.
import { monthAndYear } from '../../src/calendar/months.ts';
import type { Answers } from './answers.ts';
import type { ImportResult } from './import-data.ts';
import type { Person, Survey } from './survey.ts';

const label = ({ name, email }: Person) => `${name} (${email})`;
const labels = (people: Person[]) => people.map((person) => label(person));
const listed = (people: Person[]) => labels(people).join(', ') || 'nobody';

/** A heading and its lines, or nothing when there are none. */
function section(heading: string, lines: string[]): string[] {
  return lines.length === 0 ? [] : ['', `${heading}:`, ...lines];
}

const list = (heading: string, lines: string[]) =>
  section(
    heading,
    lines.map((line) => `- ${line}`),
  );

function groupLines({ groups, demoGroup }: Survey): string[] {
  return groups.map(({ id, name, members }) => {
    const demo = id === demoGroup?.id ? ', the Demo Group, which stays behind' : '';
    return `${name} (${id})${demo}: ${listed(members)}`;
  });
}

function restrictedLines({ restricted }: Survey, { categories }: Answers): string[] {
  return restricted.flatMap(({ id, name, groupName, linked, leftOut, suggestion }) => [
    `${name} in ${groupName} (${id})`,
    `  Linked: ${listed(linked)}`,
    `  Left out: ${listed(leftOut)}`,
    `  Suggestion: ${suggestion}`,
    `  Answer: ${categories.get(id) ?? 'none yet'}`,
  ]);
}

function surveyLines(survey: Survey, answers: Answers): string[] {
  return [
    ...list('Groups', groupLines(survey)),
    ...section('Restricted categories', restrictedLines(survey, answers)),
    ...list('Users only in the Demo Group, who stay behind', labels(survey.onlyInDemo)),
    ...list(
      'Logins without a User, which stay behind',
      survey.loginsWithoutUser.map((login) => login.email),
    ),
    ...list('Users in no Group, who move', labels(survey.inNoGroup)),
    ...list('Users without a password, who move', labels(survey.withoutPassword)),
    ...list('Users whose email is not confirmed, who move', labels(survey.unconfirmed)),
    ...list(
      "Links to another Group's Member, which are ignored",
      survey.ignoredLinks.map((link) => `${link.categoryName}: Member ${link.memberId}`),
    ),
  ];
}

/** The answers file to fill in, while answers are missing. */
function answersToWrite({ demoGroup, restricted }: Survey, answers: Answers, path: string) {
  const answered = restricted.every(({ id }) => answers.categories.has(id));
  if (demoGroup !== undefined && answered) {
    return [];
  }
  const categories = Object.fromEntries(
    restricted.map(({ id, suggestion }) => [id, answers.categories.get(id) ?? suggestion]),
  );
  const file = { demoGroup: demoGroup?.id ?? "<the Demo Group's ID>", categories };
  return [
    '',
    `Write your answers in ${path}. Each one is "everyone" or "only these", and these are the suggestions:`,
    JSON.stringify(file, null, 2),
  ];
}

function counted(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

function outcomeLines(result: ImportResult): string[] {
  if (result.outcome === 'stopped') {
    return ['Nothing was written:', ...result.problems.map((problem) => `- ${problem}`)];
  }
  const { counts, month } = result;
  const written = [
    counted(counts.groups, 'Group'),
    `${counted(counts.users, 'User')} (${counts.accounts} with a password)`,
    counted(counts.members, 'Member'),
    counted(counts.categories, 'Budget Category', 'Budget Categories'),
    counted(counts.savingsGoals, 'Savings Goal'),
    counted(counts.customContributions, 'customised Contribution'),
  ];
  return [`Imported into ${monthAndYear(month)}: ${written.join(', ')}.`];
}

export function report(result: ImportResult, answers: Answers, answersPath: string): string {
  const { survey } = result;
  const toWrite = result.outcome === 'stopped' ? answersToWrite(survey, answers, answersPath) : [];
  return [...surveyLines(survey, answers), '', ...outcomeLines(result), ...toWrite].join('\n');
}
