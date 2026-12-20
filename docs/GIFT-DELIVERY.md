# Gift delivery and the private ledger

## What is implemented

1. A sender must sign in and verify their inbox. A session cookie, not a supplied user ID, identifies them.
2. `POST /api/gifts` validates an integer amount of ₹1–₹5,000, a public-alias preference and optional public note. The server looks up the recipient through the wish. Unknown ownership/status fields are rejected.
3. Each gift attempt receives a random 144-bit relay token. A request key makes a double submission idempotent; a new attempt gets a new address. The old per-wish relay endpoint never reveals an address.
4. `/api/webhooks/resend` verifies the original request with Svix. It fetches canonical email content and provider authentication results directly from Resend, then retrieves the original message and verifies its DKIM signature with mailauth. The signed From, To, Subject and Message-ID must be present and bind the message to this gift. SPF, DKIM and DMARC must pass; the signing domain must exactly match an explicitly allowed Amazon sender domain. Unknown formats are rejected for review, not guessed.
5. The authenticated Amazon card amount is authoritative, even when it differs from the sender’s selected amount. Only that actual value credits progress. A hashed gift-code fingerprint, original message hash and unique contribution per intent prevent duplicate credit. No redeemable gift code is stored in the app's database.
6. The email is forwarded to the recipient's encrypted private address using a stable provider idempotency key. Only after forwarding is accepted does a transaction insert the contribution and increment progress. A forwarding failure cannot increment progress. After the provider's idempotency window, uncertain sends require manual reconciliation rather than an automatic resend.
7. The ledger distinguishes awaiting email, verification/forwarding, accepted forwarding, confirmed delivery to the destination mail server, delivery failure and review. A delivered event is not proof that the user read or redeemed the card. Progress means verified card value received and forwarded, not item purchase or current card balance.

A purchase made with someone else's Amazon account cannot be linked to a verified Amazon payer identity. We track the app account that created the relay address. Warn users not to share or reuse that address. If Amazon reissues a gift card with a new code or a second card arrives at a used address, reconcile it with the provider before making any correction; never add credit by accepting a sender's assertion.

## Render configuration

Keep `RELAY_LIVE=false` until a controlled end-to-end delivery has succeeded.

- Deploy the committed migrations, including `20261219020000_gift_intents_and_admin`.
- Verify a sending domain in Resend and set `RESEND_API_KEY` and `FORWARD_FROM` privately on Render. The `onboarding@resend.dev` test sender cannot deliver to arbitrary recipients.
- Enable receiving for your chosen domain/subdomain (or use your account's receiving-only `<id>.resend.app` domain). Set `RELAY_DOMAIN` to the exact lowercase receiving hostname, with no `@` or URL prefix.
- In Resend add `https://YOUR-APP/api/webhooks/resend` and subscribe to `email.received`, `email.delivered`, `email.bounced` and `email.failed`. Store its signing secret in `RESEND_WEBHOOK_SECRET`, not in source control or chat.
- Keep `NEXT_PUBLIC_DEV_MODE=false` in production. The previous normalized webhook endpoint is development-only; Resend must use the new endpoint.
- Register separate real sender and recipient accounts and verify both inboxes. Check an authenticated Amazon email sample against the parser before making any paid test. The initial parser is intentionally conservative about gift-code labels and ambiguous amounts. An unsupported legitimate template needs a reviewed parser update, not relaxed authentication.
- Enable live mode only for the controlled test, confirm private forwarding, one funding update on retries, delivery status, and anonymous public serialization. Review provider account permissions, storage/retention and bounce handling before publishing the site broadly.

Emails with permanently unsupported formatting or failed authentication receive an acknowledged rejection so the provider doesn't retry forever. The original remains in the provider account for support. Temporary failures return a retryable error. Monitor rejected and failed deliveries in the provider dashboard; the app does not expose original email contents.

## Assigning the administrator

The intended handle is `joseph1409_jane_1903`. It was not registered when this change was prepared. No default admin password or automatic username-based promotion exists.

1. Register that account and verify its inbox in the actual deployment.
2. From a trusted shell connected to that deployment's database, run `npm run admin:lookup -- joseph1409_jane_1903`.
3. Confirm that the account is yours. Put the returned ID in Render's private `ADMIN_USER_IDS` variable and redeploy. Separate multiple IDs with commas only if deliberately granting another administrator access.
4. Sign in and open `/admin`. The matching private API is `/api/admin/gifts`. Removing the ID revokes access on subsequent requests, even with an existing session.

The admin dashboard is read-only and paginated, with status filters. Every successful ledger read records an audit entry. It shows app sender/recipient identities, the wish, expected and verified amounts, status and timestamps. It shows decrypted sender and recipient inbox addresses only after admin authorization. It omits email contents, relay tokens and claim codes. Do not manually change funding or verification flags through database tools to make a gift appear successful.

The sender's own private history is `/gifts`. Another user cannot retrieve their gift records. Public wishlists expose only the chosen public alias, sanitized explicit public note and contribution amount. They do not expose intent IDs, account mapping, relay tokens or private emails. Forwarding the original Amazon email can reveal the name/message entered on Amazon; the alias option promises anonymity on the public wishlist only.

## Security boundaries and operations

Prisma uses parameterized queries; there are no raw SQL endpoints. All identifiers and limits are validated server-side. React escapes displayed text; public notes are also sanitized. Mutations check the configured same origin and require verified sessions. Cookies are HttpOnly, SameSite=Lax, and Secure in production. API responses and private pages are not publicly cached. Database-backed throttles apply across Render instances to account and gift creation; put an edge/WAF limit ahead of the app for volumetric abuse as well. Keep Render/provider accounts protected with MFA, encrypt backups and restrict database access. Never log webhook bodies, download URLs or private inbox addresses.

This is application hardening, not a guarantee of zero vulnerabilities or a substitute for an independent security review. Amazon policy approval and real gift format/delivery verification are operational launch requirements; the app cannot validate redemption or guarantee that an Amazon card remains redeemable.

## Admin review controls

The ledger now provides **Manage gift** on each row. Admin-only `PATCH /api/admin/gifts/:id` supports `correct_amount`, `archive` and `restore`. Changes require the row's latest `updatedAt` and a reason. Every change records the actor, gift ID and before/after expected values in the audit log. Archiving is reversible and never subtracts money, erases contributions or stops in-flight delivery.

Only uncounted, unclaimed gifts can have their expected amount corrected. When a verified email has provided an amount, the correction must match that observed value. For older mismatch records without an observed value, replay the latest webhook first. Replay the latest valid email to process legacy mismatch records; no amount correction is required. Authentication, duplicate protection and forwarding still run before progress increases. These controls do not edit already-counted contribution values or issue refunds.

`POST /api/admin/gifts/:id/notify` sends a fixed mismatch notice to the registered, verified sender, using the expected and authenticated observed amounts. It requires admin authentication, same-origin checks and shared throttling; callers cannot choose a recipient or email body. A stable provider idempotency key suppresses repeat clicks within the provider's retention window. The ledger's notification button explicitly triggers sending; reviewing an entry never sends an email automatically. Send the notice before correcting the expectation if a notice is needed.

Sender delivery confirmations are sent after the verified Resend `email.delivered` event for the forwarded gift. A persisted sent timestamp and stable provider idempotency key prevent repeat notices; temporary failures retry through the webhook. Uncertain retries after 23 hours require review to avoid duplicate sending beyond provider retention. Delivery confirms acceptance by the recipient mail server, not redemption.

Home browsing includes verified users’ wishes across all wishlists, defaults to open wishes, orders by most recent wish activity, and displays six per page. Public responses exclude private emails and gift mappings.
