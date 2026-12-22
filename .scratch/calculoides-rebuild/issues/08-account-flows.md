# Signup, confirmation and password reset

Type: grilling
Label: wayfinder:grilling
Status: open

## Question

How do signup, email confirmation, password reset and changing an email or password work with Better Auth?

Decide whether an email must be confirmed before use, the password rules, how long links and sessions last, whether a reset logs out other devices, and what signup says for an email that already has an account. Reset links must work on any device. Also decide whether the app keeps its current domain and the Resend sender `invites@calculoides.com`.

[Invitation rules](07-invitation-rules.md) settled two things: signing up through an Invitation link confirms the invited email, and only a User whose confirmed email matches can answer an Invitation.

From [Importing Supabase passwords into Better Auth](03-password-import.md):

- Better Auth lets unconfirmed emails log in unless `requireEmailVerification` is on. Supabase refuses them.
- Better Auth's minimum password length is 8, and the old app allows 6. Existing short passwords still work, but new and reset ones need 8 unless we lower the minimum.
