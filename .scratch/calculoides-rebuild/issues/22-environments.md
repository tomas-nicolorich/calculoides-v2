# Local, preview and production environments

Type: grilling
Label: wayfinder:grilling
Status: open

## Question

How do the local, preview and production environments each get their database, auth URL and secrets?

Decide:

1. Which database local development uses: Postgres in a container or a Neon branch.
2. Whether preview deployments exist at all, and if so, whether each one gets its own Neon branch.
3. How Better Auth learns its URL in each environment. The test app used `VERCEL_PROJECT_PRODUCTION_URL`, and trusted `VERCEL_URL` for other deployments; only production was tested.
4. Who runs migrations against production, and when.
5. How deploys start while the repo has no remote. The stack test used `vercel deploy --prod` from Tomas's machine.
6. What happens to emails outside production. Login needs a confirmed email ([Signup, confirmation and password reset](08-account-flows.md)), so local development needs a way to get the links.

Start from the settings in [Stack test on Vercel and Neon](01-stack-test.md).
