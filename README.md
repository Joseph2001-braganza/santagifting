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

The inbound endpoint deliberately **does not trust unsigned provider JSON or authentication headers copied out of an email**. Postmark, Resend, or a Cloudflare inbound worker must normalize the provider’s trusted authentication evidence into this envelope and sign it using a server-only `WEBHOOK_SECRET`:

```ts
{
  messageId: '<stable-message-id@amazon.in>',
  to: 'gift-opaqueid@gifts.your-domain.in',
  fromDomain: 'gc.email.amazon.in',
  authentication: {
    spf: 'pass', dkim: 'pass', dmarc: 'pass',
    dkimDomain: 'gc.email.amazon.in'
  },
  text: 'Trusted original message with INR 500 and gift claim details',
  html: '<p>Optional original HTML</p>',
  senderAlias: 'Secret Santa', note: 'A little joy, just for you.'
}
```

`x-sleigh-timestamp` is Unix seconds. `x-sleigh-signature` is hex `HMAC-SHA256(WEBHOOK_SECRET, timestamp + '.' + exactRawBody)`. A five-minute freshness window and constant-time comparison protect the request. Authentication results must come from your receiving mail infrastructure, never an arbitrary sender-supplied header. An Amazon domain allowlist and exact signed-domain match are required. Configure provider-native signature verification in your adapter before generating this envelope. The sample signing helper is in `scripts/sign-webhook.ts`.

The route rejects spoofed messages with `403 DKIM_VERIFICATION_FAILED`, deduplicates the hashed Message-ID, extracts one unambiguous positive integer INR amount, and immediately forwards the original email to the owner’s AES-256-GCM encrypted private address. Only sanitized contribution metadata is persisted. Neither raw mail, gift claim codes, nor private recipient addresses are logged. Codes and links are stripped from public notes. Email bodies exist transiently in memory to enable forwarding.

**EmailForwarder** is injected into `processInbound`. Local development uses a no-send sink and the simulator shows the sanitized delivery result. Production uses Resend’s send API with an idempotency key; configure `RESEND_API_KEY` and verified `FORWARD_FROM`. Delivery errors return a retryable error and cannot increment funding. Message receipts track delivery separately from the atomic funding transaction. Configure the inbound provider to retry non-2xx responses promptly; Resend idempotency keys have a finite retention window, so production must reconcile extended failures to avoid duplicate forwarding. No financial value is lost: locked and manually paused items still receive in-flight verified gifts. Their contributions are flagged as bonuses.

Only the public relay endpoint exposes an opaque address and refuses locked gifts. Private email addresses never enter client responses. Passwords use scrypt and sessions use random, hashed tokens in HttpOnly SameSite cookies. Mutations enforce the configured app origin. Shared deployments should put a distributed rate limiter/WAF before the API; the bundled limiter is per process. Configure HTTPS, rotate secrets, establish delivery monitoring, configure sender-domain DNS, verify all Amazon sender variants with real inbound samples, and review provider data retention before accepting real gifts.

## PostgreSQL deployment

SQLite is a durable, zero-config local fallback. For production point `DATABASE_URL` to PostgreSQL. `npm run build` automatically selects the complete PostgreSQL schema in `prisma/schema.postgresql.prisma`; SQLite stays the zero-config local option. Generate a reviewed migration with `prisma migrate dev --schema prisma/schema.postgresql.prisma`, and run `prisma migrate deploy --schema prisma/schema.postgresql.prisma` during deployment. Do not deploy a development SQLite database to an ephemeral filesystem. Schema fields intentionally use portable Prisma types.

Set `NEXT_PUBLIC_DEV_MODE=false`, a real HTTPS `NEXT_PUBLIC_APP_URL`, `RELAY_DOMAIN`, `ALLOWED_AMAZON_DOMAINS`, a unique 32-byte hex `EMAIL_ENCRYPTION_KEY`, and a strong `WEBHOOK_SECRET`. Keep encryption keys backed up; losing the key prevents email decryption. The demo account has an unguessable generated password and demo sign-in is disabled in production. Create real owners through signup. Production signup sends a one-time, expiring email verification link. Sign-in and relay addresses stay unavailable until the private inbox is confirmed. Verification emails can be resent from sign-in.

## Design and sharing

Brand configuration lives in `src/lib/config.ts`. Original local vector product illustrations keep the demo reliable without external image services. User-created wishes accept HTTPS image URLs and Amazon.in reference links. The social renderer includes local illustrations and HTTPS photos from a fixed Amazon/Unsplash/Pexels host allowlist, with redirects disabled, raster MIME checks, response size limits and a deadline. Other image hosts get a branded placeholder in PNGs. Extend the reviewed host allowlist in `src/lib/images.ts` as needed.

The X studio offers wishlist and milestone copy, 1200×630 and 1080×1350 PNGs, image clipboard copying, downloads, and prefilled X intents. Clipboard image support depends on the browser and a secure context; download is always available. Social metadata includes update timestamps. X controls its own card caching, so a changed image URL cannot guarantee immediate re-crawling of the shared page.

Font packages supply Instrument Serif, Plus Jakarta Sans and JetBrains Mono locally. Layout supports keyboard focus, dialog Escape/focus trapping, accessible controls, reduced motion and mobile views.

Real relay addresses are withheld in development and until `RELAY_LIVE=true` and outgoing email is configured. Set that flag only after verifying the inbound domain, trusted webhook adapter, and end-to-end delivery. The sandbox requires no purchase.

## Render deployment

Use the committed [Render Blueprint and deployment guide](docs/RENDER.md). It provisions a paid Node web service and private PostgreSQL database, applies versioned migrations before deployment, and keeps real gift delivery disabled until the inbound mail integration is verified.
