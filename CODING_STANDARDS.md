# Coding standards

For reviewers. Oxlint, Fallow and the commit hooks already enforce what a tool can check, so skip that and spend the review here. Report a breach of these rules as a violation, and anything else as a judgement call.

## Sources

The spec, `.scratch/calculoides-rebuild/spec.md`, owns these rules. Read each section and check the diff against it:

- "Modules": what each module is responsible for.
- "Loading and saving": every screen that loads or saves.
- "Testing Decisions": what a good test checks, and at which seam.

`GLOSSARY.md` owns the names. The linter knows only the words that are always wrong, so check the others in context, in code as well as on screen.

## Loading and saving

Reviews found these missing in three of the first four build steps. For each new button, dialog and section, check that:

- the button names its progress ("Saving…"), including Decline, Cancel and Remove;
- a dialog that needs data shows a skeleton or spinner until it arrives, never an empty choice or a wrong default;
- a failed load shows a message and Retry;
- a save that lost its answer says "We couldn't confirm that this was saved", through the shared text in `src/screens/submission.ts`;
- a success message appears only when the screen doesn't already show the result.

## Errors and impossible states

- A `catch` handles the one failure it names and passes on the rest. An unexpected failure reaches the log.
- A value that can't be missing has a type that says so. A fallback such as `?? 'everyone'` or `= ''` hides the fault that made it missing.
- A form or dialog sends the month it shows, and the server refuses the save if that month has ended.

## Duplication

- Fallow finds copied blocks. Look for the same rule written twice in different words, above all between tickets built in parallel: login checks, limits, messages, dialog shells, month arithmetic.
- Something that two folders of `src/screens` use belongs in neither of them.

## Names

- One name per thing, and one thing per name, across code, screens and tickets.
- An on-screen action has the same name on every screen.

## Exceptions

An exception's reason says why the rule is wrong here. "The same" and a description of the code are not reasons.
