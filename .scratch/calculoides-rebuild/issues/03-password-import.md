# Importing Supabase passwords into Better Auth

Type: research
Label: wayfinder:research
Status: claimed

## Question

How do the existing users move from Supabase Auth to Better Auth 1.7 while keeping their UUIDs and current passwords?

Cover how to read the bcrypt hashes out of Supabase, how Better Auth verifies them (its default hash is not bcrypt), where the hashes go in its tables, how to make it use UUIDs, what happens to email-confirmed status, and whether a bcrypt library runs in Vercel's Node functions.
