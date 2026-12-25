// The seed stops at the first thing that the app's own code won't do.

/** Throws unless the app did what the seed asked of it. */
export function check(what: string, { outcome }: { outcome: string }): void {
  if (outcome !== 'done') {
    throw new Error(`${what} can't be seeded: ${outcome}.`);
  }
}
