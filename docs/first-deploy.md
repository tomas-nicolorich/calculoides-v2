# First deploy

What Tomas does once, before the first `bun run deploy`. Use made-up data only: the old app stays live, and nothing here touches it.

Never paste a password, a key or a database address into a chat or a command. They go from each website straight into the vault.

## 1. The vault entry

In Bitwarden, create a login or a note named exactly `calculoides-production`. The next steps add five custom fields of type **Hidden** to it, with these exact names:

| Field | From |
|---|---|
| `DATABASE_URL` | step 2 |
| `DATABASE_URL_UNPOOLED` | step 2 |
| `RESEND_API_KEY` | step 3 |
| `BETTER_AUTH_SECRET` | step 4 |
| `BETTER_AUTH_URL` | step 5 |

## 2. Neon

1. On <https://console.neon.tech>, choose **New Project**:
   - Name: `calculoides`
   - Postgres version: **19**
   - Region: **AWS Europe Central 1 (Frankfurt)**
   - Neon Auth: off
2. Open **Connect**. With **Connection pooling** on, copy the address into `DATABASE_URL`. Its host contains `-pooler`.
3. Turn **Connection pooling** off and copy the address into `DATABASE_URL_UNPOOLED`.
4. In both fields, change `sslmode=require` to `sslmode=verify-full`.

## 3. Resend

1. On <https://resend.com/domains>, check that `calculoides.com` is **Verified**.
2. On <https://resend.com/api-keys>, create a key:
   - Name: `calculoides-v2-production`
   - Permission: **Sending access**
   - Domain: `calculoides.com`
3. Copy it into `RESEND_API_KEY`. Resend shows it only once. Leave the old app's key alone.

## 4. The auth secret

This puts a new secret on the clipboard, without showing it. Paste it into `BETTER_AUTH_SECRET`.

```sh
openssl rand -base64 32 | wl-copy --trim-newline --sensitive
```

## 5. Vercel

1. Create the project. It must have this name: `bun run deploy` refuses any other, because the old app is in the same account.

   ```sh
   bunx vercel@69.10.0 project add calculoides-v2
   ```

2. In the project on <https://vercel.com>, open **Settings > Domains**. If there is no address ending in `.vercel.app`, add `calculoides-v2.vercel.app`, or another free name. Don't add `calculoides.com`.
3. Put that address into `BETTER_AUTH_URL`, with `https://` and without a slash at the end.
4. Don't connect the GitHub repo. Vercel would then deploy every merge.

## 6. Copy the secrets to Vercel

With the vault unlocked, run this. It copies four fields and shows none of them. `DATABASE_URL_UNPOOLED` stays only in the vault.

```sh
omawarden vault sync
for name in DATABASE_URL BETTER_AUTH_URL BETTER_AUTH_SECRET RESEND_API_KEY; do
  value=$(omawarden vault get calculoides-production --field "custom.$name") || break
  printf %s "$value" | bunx vercel@69.10.0 env add "$name" \
    --environment production --sensitive --project calculoides-v2
done
unset value
```

Then check that all four are listed, for Production only:

```sh
bunx vercel@69.10.0 env ls --project calculoides-v2
```

## 7. Deploy

With the vault still unlocked, on an up-to-date `main`:

```sh
bun run deploy
```

It takes a few minutes and ends with `Live:` and the address. If it stops, it says why and what state production is in.

## 8. Try it

1. In the Vercel project, open the deployment and check that its function runs in **fra1** on **Node.js 26**.
2. On the live app, sign up with your own email and a made-up name.
3. Open the link in the email.
4. Create a Group with a made-up name.
5. Tell the agent the address. It tries the eleventh wrong password with made-up network addresses.
