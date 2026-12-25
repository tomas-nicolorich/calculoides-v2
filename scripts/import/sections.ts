// How the reports of the import and the comparison lay out what they print.

/** A heading and its lines, or nothing when there are none. */
export function section(heading: string, lines: string[]): string[] {
  return lines.length === 0 ? [] : ['', `${heading}:`, ...lines];
}

export const list = (heading: string, lines: string[]) =>
  section(
    heading,
    lines.map((line) => `- ${line}`),
  );
