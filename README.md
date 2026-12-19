# SleighMail

An editorial Secret Santa wishlist and Amazon.in gift-card relay. Built with Next.js App Router, strict TypeScript, Prisma, Tailwind CSS 4, Framer Motion and Zod. Currency is integer INR. SleighMail never accepts payment or asks for a street address.

## Run locally

```sh
npm install
npm run setup
npm run dev
```

Open http://localhost:3000. Setup creates random local secrets, initializes SQLite and seeds four illustrated Indian wishes. Open `/auth` → **Explore the demo dashboard** to manage Aarav’s wishlist, or create a new account. The demo route and simulator only run with `NEXT_PUBLIC_DEV_MODE=true` AND `NODE_ENV` other than `production`.

- `/` — interactive landing page
- `/aarav` — seeded public wishlist
- `/wish/keyboard` — individual, shareable wish
- `/auth` — sign up / password sign in
- `/dashboard` — authenticated wishlist controls and private gift history
- `/api/og/wishlist/aarav` and `/api/og/item/keyboard` — PNG social cards

`npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` verify the app. Playwright uses the running dev server; install its Chromium browser with `npx playwright install chromium` first.

## Relay security and production integration

Production receiving uses `/api/webhooks/resend`. It verifies the provider signature, fetches the original email directly from Resend and verifies Amazon's DKIM-signed content with mailauth. See [gift delivery and admin setup](docs/GIFT-DELIVERY.md) for configuration, limitations and testing requirements.

Senders must sign in with a verified inbox. `POST /api/gifts` creates one address per gift attempt, linked server-side to the sender and recipient. The old per-wish relay endpoint no longer discloses addresses. A gift's amount must match its intent, and its hashed code fingerprint and original message cannot be credited twice. Only verified gifts with accepted forwarding increase progress. Delivery confirmation is tracked separately from forwarding acceptance and redemption is not verified by this app.

Public wishlists omit sender account mappings, private email addresses, relay tokens and gift codes. Public alias and optional notes are chosen explicitly by the sender. Amazon's original email may still reveal the name/message entered on Amazon. The private `/admin` ledger requires a verified account ID in `ADMIN_USER_IDS`; knowing an admin handle is not enough. No default administrator or password exists. Senders can resume and track their own gifts at `/gifts`.

Prisma queries are parameterized. Sessions use random hashed tokens in HttpOnly SameSite cookies, Secure in production. Mutations enforce the configured origin and bound request bodies. Account and gift creation use database-backed rate limits across instances; put an edge/WAF limit in front for volumetric abuse. Private routes are not publicly cached, and displayed content is escaped by React. These measures are not a claim that the app has no vulnerabilities.

The normalized `/api/webhooks/inbound-email` endpoint and no-send simulator are development-only. The simulator requires a signed-in verified owner and can affect only that owner's wishes. Never send actual gift cards to demo addresses.

## PostgreSQL deployment

SQLite is a durable, zero-config local fallback. For production point `DATABASE_URL` to PostgreSQL. `npm run build` automatically selects the complete PostgreSQL schema in `prisma/schema.postgresql.prisma`; SQLite stays the zero-config local option. Generate a reviewed migration with `prisma migrate dev --schema prisma/schema.postgresql.prisma`, and run `prisma migrate deploy --schema prisma/schema.postgresql.prisma` during deployment. Do not deploy a development SQLite database to an ephemeral filesystem. Schema fields intentionally use portable Prisma types.

Set `NEXT_PUBLIC_DEV_MODE=false`, a real HTTPS `NEXT_PUBLIC_APP_URL`, `RELAY_DOMAIN`, `ALLOWED_AMAZON_DOMAINS`, a unique 32-byte hex `EMAIL_ENCRYPTION_KEY`, and a strong `WEBHOOK_SECRET`. Keep encryption keys backed up; losing the key prevents email decryption. The demo account has an unguessable generated password and demo sign-in is disabled in production. Create real owners through signup. Production signup sends a one-time, expiring email verification link. Sign-in and relay addresses stay unavailable until the private inbox is confirmed. Verification emails can be resent from sign-in.

## Design and sharing

Brand configuration lives in `src/lib/config.ts`. Original local vector product illustrations keep the demo reliable without external image services. User-created wishes accept HTTPS image URLs and Amazon.in reference links. The social renderer includes local illustrations and HTTPS photos from a fixed Amazon/Unsplash/Pexels host allowlist, with redirects disabled, raster MIME checks, response size limits and a deadline. Other image hosts get a branded placeholder in PNGs. Extend the reviewed host allowlist in `src/lib/images.ts` as needed.

The X studio offers wishlist and milestone copy, 1200×630 and 1080×1350 PNGs, image clipboard copying, downloads, and prefilled X intents. Clipboard image support depends on the browser and a secure context; download is always available. Social metadata includes update timestamps. X controls its own card caching, so a changed image URL cannot guarantee immediate re-crawling of the shared page.

Font packages supply Lora and Source Sans 3 locally, with Instrument Serif retained for the wordmark. Layout supports keyboard focus, dialog Escape/focus trapping, accessible controls, reduced motion and mobile views.

Real relay addresses are withheld in development and until `RELAY_LIVE=true` and outgoing email is configured. Set that flag only after verifying the inbound domain, trusted webhook adapter, and end-to-end delivery. The sandbox requires no purchase.

## Render deployment

Use the committed [Render Blueprint and deployment guide](docs/RENDER.md). It provisions a paid Node web service and private PostgreSQL database, applies versioned migrations before deployment, and keeps real gift delivery disabled until the inbound mail integration is verified.
