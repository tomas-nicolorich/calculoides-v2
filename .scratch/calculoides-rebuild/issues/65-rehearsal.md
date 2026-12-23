# Rehearsal

Type: build
Status: ready-for-human
Blocked by: 64

Build step 7. Details: [Migration, switch and rollback](18-migration-switch.md) points 9 and 10, [Local, preview and production environments](22-environments.md).

## What to build

The whole move runs once on a copy of the real data, in a temporary environment that emails only Tomas.

An agent builds the email limit, runs the security scan and writes an exact checklist. Tomas creates the Neon branch, Vercel project and Resend key, and runs the steps that touch real data.

## Acceptance criteria

- [ ] In the rehearsal environment, emails to anyone but Tomas go to the Vercel logs. A test covers this before any real data is loaded.
- [ ] Fallow's security scan has run, and each finding is fixed or has a written reason.
- [ ] The import runs on the real data, and the comparison passes.
- [ ] Tomas has confirmed the Demo Group and answered "everyone" or "only these" for each restricted category. The answers are kept outside Git for the switch.
- [ ] Tomas logs in with the current password, and every other hash has the expected format.
- [ ] Tomas has checked the main screens and one email.
- [ ] Pausing and resuming the old app has been tried once.
- [ ] It is known whether both Vercel projects are in the same account, and the checklist for moving the domain fits that.
- [ ] After it passes, Tomas deletes the Neon branch, its Vercel project and its Resend key.

Until the switch, only fixes go in. A fix to the schema, the import or the calculations means repeating the rehearsal in a new environment.
