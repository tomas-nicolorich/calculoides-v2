# Step 5 review: Savings

Type: review
Status: resolved
Blocked by: 57

## What to build

Tomas deploys and tries Savings on the live app, on a computer and a phone.

## Acceptance criteria

- [x] Browser journey 4 passes (`e2e/savings.spec.ts`).
- [x] Tomas has run `bun run deploy` and checked one goal's Contributions and Projected Date by hand.
- [x] Tomas approves step 5.

## Try it

Merge the pull request first: `bun run deploy` needs `main`. There is no new migration.

On your machine, `bun run db:seed` gives "Example flat" three Savings Goals; log in as Ada. The figures below are for December 2026.

1. **Income Split by hand:** "Summer vacation" needs €1,800 more by August 2027. That is seven months, January to July, so €257.15 a month. With incomes of €2,100, €1,800 and €1,500, Ada saves €100.00, Grace €85.72 and Alan €71.43. The Projected Date is July 2027.
2. **A customised Contribution by hand:** "New sofa" needs €900 more by May 2027, so €225 a month. Ada saves €20 instead of €87.50, so the total is €157.50 and the Projected Date moves to June 2027, one month late.
3. **Adjust:** type an amount and watch the Projected Date. Try Reset to Income Split, Undo Reset, Cancel and Save. Typing 5000 for Ada shows "Over Balance", and still saves.
4. **As Grace,** who isn't the Owner: Adjust opens only Grace's own row, and Delete isn't offered.
5. **A goal whose month has arrived:** "Washing machine" asks for the whole €150. Change its name and leave its month alone.
6. **An empty Group:** "Example house" offers the first goal.
7. **On a phone:** the Savings tab, the round add button, and Adjust.

## Decide

Tickets [56](56-savings-goals.md) and [57](57-customise-contributions.md) list their smaller choices under "For Tomas to review in 58". These matter most:

1. **"Over Balance" also shows outside Adjust.** The old app showed it only while adjusting. A changed income or a new goal can push someone over without anyone opening Adjust. Recommended: keep it.
2. **A negative Remaining Balance shows "Over Balance" on every card,** even beside a Contribution of €0. Recommended: keep it, because that Member has nothing left to save.
3. **An Edit saves every field except an untouched Target Date.** If someone changes the Current Amount while your Edit is open, saving a new name puts the old amount back. This is the spec's "last save wins". Recommended: keep it.
4. **When a Member leaves while someone adjusts,** that Member's row goes, and what was typed there is dropped without a message. This comes from reading the code; no test covers it. Recommended: keep it, because there is no Contribution left to save.
5. **Words from the glossary replace the old app's:** "Current Amount" for "Saved So Far", "Monthly Contributions" for "Monthly Allocation" and "Projected Date" for "Projected Completion". Recommended: keep them.

**Decided (2026-12-25):** Tomas agreed with all five recommendations, so nothing changes.

## Code review (2026-12-25)

Two reviewers checked the whole step, one against the repo's standards and one against the spec. Fixed, with tests:

- **Adjust could overwrite another Member's Contribution** when the page loaded its data again before the save.
- **Opening Edit while Adjust was saving** hid a failed save and dropped what was typed.
- **A new month** dropped what was typed in Adjust without a message.
- **Edit on one goal** ended Adjust on every other goal.
- **An Edit was refused over its month** if someone else had moved the month since it opened.
- **A goal reached or deleted during Adjust** closed it without a message.

Also fixed: duplicated rules, unclear names, and a seed test that would have passed without its Group.

Not checked: real phones, browsers other than Chromium, and `bun run db:seed` as a command.
