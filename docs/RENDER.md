# Deploy SleighMail on Render

This repository contains a Render Blueprint (`render.yaml`) for a Node web service and a PostgreSQL database, both in Singapore. It selects **paid** instances so the service can run pre-deploy migrations and the database does not expire. Check Render's displayed prices before creating resources. No Render resources are created by pushing this file to GitHub.

## Create the deployment

1. In Render choose **New → Blueprint** and connect `Joseph2001-braganza/santagifting`, branch `main`.
2. Review the two proposed resources and their prices.
3. Supply the prompted values:
   - `NEXT_PUBLIC_APP_URL`: your final HTTPS web origin, e.g. `https://sleighmail.onrender.com` (use the actual hostname Render assigns, or your configured custom domain).
   - `EMAIL_ENCRYPTION_KEY`: a new 64-character hex key. Generate privately on your computer with `openssl rand -hex 32`. Paste the result directly into Render's secret environment variable field; do not commit it or paste it in chat.
4. Render generates `WEBHOOK_SECRET` and connects `DATABASE_URL` through its internal database connection. Keep the encryption key backed up securely and stable across redeploys; changing it makes existing private emails unreadable.
5. Deploy. Build installs dev dependencies explicitly (Prisma and tsx are needed during build/pre-deploy), validates configuration and builds Next.js. Pre-deploy applies committed PostgreSQL migrations, then idempotently seeds the existing demo wishlist. Start binds to `0.0.0.0` and Render's `$PORT`.
6. Confirm `/api/health` returns `{"status":"ok"}` and `/aarav` loads. Health checks query the database without exposing connection details. Visit `/auth` to check the account screen.

If Render assigns a different hostname, update `NEXT_PUBLIC_APP_URL` and rebuild/redeploy. This value is used for CSRF origin checks, verification links and social metadata. On adding a custom domain, configure its DNS in Render and update the app URL to that HTTPS origin, then rebuild.

## What works on the first deployment

The homepage, sample public wishlist, notes, sharing studio and PNG routes are available. Local SQLite files and local accounts are **not** migrated or uploaded. The demo wishlist contains sample contributions, not actual purchases. Development simulator and demo sign-in are disabled in production.

Signup needs verified outgoing email. In the web service's Environment settings add `RESEND_API_KEY` and `FORWARD_FROM` using a sending domain verified in Resend, then redeploy. Sign up, confirm the inbox link, and access your private dashboard. Without these settings, signup returns a configuration message rather than pretending a verification email was sent.

## Real gift delivery remains off

`RELAY_LIVE=false` is intentional. The `gifts.giftingsanta.in` value in the Blueprint is a proposed relay subdomain; it does not register the domain or configure email receiving. Do not send real Amazon cards to generated relay addresses until the following are finished:

- Own/control the domain and configure its inbound provider's MX records for the relay subdomain.
- Configure the implemented Resend adapter at `/api/webhooks/resend` and its `RESEND_WEBHOOK_SECRET`. See [gift delivery setup](GIFT-DELIVERY.md).
- Verify real gift format parsing, forwarding, retry handling and the receiving provider's data retention controls.
- Configure `RESEND_API_KEY`, verified `FORWARD_FROM`, `RELAY_DOMAIN`, and tested `ALLOWED_AMAZON_DOMAINS`.
- Only after end-to-end verification, set `RELAY_LIVE=true`.

## Existing database / manual deployment

The committed initial migration is for a **new PostgreSQL database**. Do not apply it blindly to an existing populated database created with `db push`; that database needs a reviewed migration baseline first. Never use `prisma migrate reset` or `db push --accept-data-loss` on production.

For manually created paid Node web services use:

- Build: `npm ci --include=dev && npm run render:build`
- Pre-deploy: `npm run render:prepare`
- Start: `npm run start -- --port $PORT`
- Health check: `/api/health`

Set the same environment variables as the Blueprint. If using an external PostgreSQL database, supply its connection URL instead of creating the Blueprint database. The current Blueprint uses private-only database access (`ipAllowList: []`).

Free web services don't support pre-deploy commands and sleep when idle; free Render PostgreSQL expires after 30 days. For a temporary demo using a free web service and an external durable database, apply migrations and seed from a trusted environment before starting the service. Do not move schema resets into the app's startup path.

Render documentation: https://render.com/docs/deploy-nextjs-app · https://render.com/docs/blueprint-spec · https://render.com/docs/free

### Wish limits

New wishes are limited to ₹5,000 and one per user per calendar month in
Asia/Kolkata. The server claims the month atomically, so repeat submissions do
not create extra wishes. Existing wishes and contributions remain unchanged;
existing wishes created this month also consume the monthly allowance.
The monthly-limit migration runs during the normal Render pre-deploy step.

When email delivery is unconfigured, the gifting drawer offers an amount-picker
preview without a relay address or Amazon purchase link. Previewing does not
send a gift or increase funding. Configure and verify the receiving domain and
outgoing forwarding provider before enabling real delivery.

The verified sender flow, per-gift addresses and private admin ledger are described in [GIFT-DELIVERY.md](GIFT-DELIVERY.md). Admin access requires an explicitly configured verified account ID; no default administrator is created.
