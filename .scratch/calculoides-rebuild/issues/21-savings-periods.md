# Savings under the period rule

Type: grilling
Label: wayfinder:grilling
Status: open

## Question

Which Period sets the savings ceiling, and how do the Projected Date and the target month count months?

The ceiling is a Member's income minus what they have budgeted. The old app calculates it from everything dated from the 1st of this month onwards, future months included, which contradicts [What a period is](05-what-a-period-is.md). Months remaining leave out both the current month and the target month (`shared/logic/projection.ts`), while the Projected Date adds months to today. Decide whether both counts stay, and fix the time zone bug in the target month by using plain calendar days and Madrid's current month.
