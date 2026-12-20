import { notifySenderDelivered } from "./sender-notification";
import { Webhook } from "svix";
import { dkimVerify } from "mailauth/lib/dkim/verify";
import { z } from "zod";
import { db } from "./db";
import { brand, isDev } from "./config";
import { ApiError, readResponse } from "./http";
import { hash } from "./crypto";
import { inboundSchema, processInbound } from "./email";

const receivedEmail = z.object({
  id: z.string(),
  from: z.string().max(998),
  to: z.array(z.string()).max(50),
  received_for: z.array(z.string()).max(50).optional(),
  message_id: z.string().min(1).max(998),
  subject: z.string().max(300),
  text: z.string().max(200000).nullable(),
  html: z.string().max(200000).nullable(),
  authentication: z.object({
    spf: z.literal("pass"),
    dkim: z.literal("pass"),
    dmarc: z.literal("pass"),
  }),
  raw: z.object({ download_url: z.url() }),
});
export function verifyResendEvent(
  raw: string,
  headers: Headers,
  secret = process.env.RESEND_WEBHOOK_SECRET,
) {
  if (!secret) throw new ApiError(503, "RECEIVING_NOT_CONFIGURED");
  try {
    new Webhook(secret).verify(raw, {
      "svix-id": headers.get("svix-id") || "",
      "svix-timestamp": headers.get("svix-timestamp") || "",
      "svix-signature": headers.get("svix-signature") || "",
    });
    return JSON.parse(raw);
  } catch {
    throw new ApiError(401, "INVALID_PROVIDER_SIGNATURE");
  }
}
function headerValue(raw: Buffer, key: string) {
  const header = raw
    .toString("utf8")
    .split(/\r?\n\r?\n/, 1)[0]
    .replace(/\r?\n[ \t]+/g, " ");
  const values = header
    .split(/\r?\n/)
    .filter((line) => line.toLowerCase().startsWith(`${key}:`));
  if (values.length !== 1) throw new ApiError(422, "UNSUPPORTED_EMAIL_HEADERS");
  return values[0].slice(key.length + 1).trim();
}
export async function verifyAmazonOriginal(
  raw: Buffer,
  recipient: string,
  messageId: string,
  verify: typeof dkimVerify = dkimVerify,
) {
  const checked = await verify(raw, { strict: true, maxSignatures: 8 });
  if (checked.headerFrom.length !== 1)
    throw new ApiError(403, "AMAZON_AUTHENTICATION_FAILED");
  const from = checked.headerFrom[0].toLowerCase();
  const domain = from.split("@")[1];
  const allowed = (
    process.env.ALLOWED_AMAZON_DOMAINS ||
    "gc.email.amazon.in,amazon.in,gc.email.amazon.com"
  )
    .split(",")
    .map((v) => v.trim().toLowerCase());
  if (!allowed.includes(domain))
    throw new ApiError(403, "AMAZON_AUTHENTICATION_FAILED");
  // Binding the signed To and Message-ID to the provider envelope prevents an
  // authentic email for one wish from being attributed to a different wish.
  const to = headerValue(raw, "to").toLowerCase();
  const mailbox = to.match(
    /^(?:[^<>,]*<)?(gift-[a-z0-9_-]+@[a-z0-9.-]+)>?$/,
  )?.[1];
  if (mailbox !== recipient || headerValue(raw, "message-id") !== messageId)
    throw new ApiError(403, "EMAIL_ENVELOPE_MISMATCH");
  headerValue(raw, "from");
  headerValue(raw, "subject");
  const valid = checked.results.find((result) => {
    const fields = (result.signingHeaders?.keys || "")
      .toLowerCase()
      .split(":")
      .map((v) => v.trim());
    return (
      result.status.result === "pass" &&
      result.signingDomain?.toLowerCase() === domain &&
      result.signatureTimeValid !== false &&
      !result.canonBodyLengthLimited &&
      ["from", "to", "subject", "message-id"].every((key) =>
        fields.includes(key),
      )
    );
  });
  if (!valid) {
    if (checked.results.some((result) => result.status.result === "temperror"))
      throw new ApiError(503, "EMAIL_AUTHENTICATION_TEMPORARY_FAILURE");
    throw new ApiError(403, "AMAZON_AUTHENTICATION_FAILED");
  }
  return domain;
}
export async function handleResendEvent(event: unknown) {
  const envelope = z
    .object({ type: z.string(), data: z.record(z.string(), z.unknown()) })
    .parse(event);
  if (
    ["email.delivered", "email.bounced", "email.failed"].includes(envelope.type)
  ) {
    const data = z
      .object({ email_id: z.string().min(1).max(100) })
      .parse(envelope.data);
    const delivered = envelope.type === "email.delivered";
    await db.giftIntent.updateMany({
      where: {
        providerMessageId: data.email_id,
        deliveredAt: null,
      },
      data: delivered
        ? { status: "DELIVERED", deliveredAt: new Date(), failureCode: null }
        : {
            status: "DELIVERY_FAILED",
            failureCode: "PROVIDER_DELIVERY_FAILED",
          },
    });
    if (delivered) await notifySenderDelivered(data.email_id);
    return { ok: true };
  }
  if (envelope.type !== "email.received") return { ok: true, ignored: true };
  if (isDev() || !process.env.RESEND_API_KEY)
    throw new ApiError(503, "RECEIVING_NOT_CONFIGURED");
  const data = z.object({ email_id: z.uuid() }).parse(envelope.data);
  // Fetch canonical content and authentication metadata directly from Resend.
  // No From field, body, or auth header supplied by the HTTP caller is trusted.
  const response = await fetch(
    `https://api.resend.com/emails/receiving/${data.email_id}`,
    {
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    },
  );
  if (!response.ok) throw new ApiError(502, "RECEIVED_EMAIL_UNAVAILABLE");
  const parsed = receivedEmail.safeParse(
    JSON.parse((await readResponse(response, 600000)).toString("utf8")),
  );
  if (!parsed.success)
    throw new ApiError(422, "UNVERIFIED_OR_UNSUPPORTED_EMAIL");
  const email = parsed.data;
  if (email.id !== data.email_id) throw new ApiError(422, "EMAIL_ID_MISMATCH");
  const recipients = [
    ...new Set(
      (email.received_for?.length ? email.received_for : email.to).map((v) =>
        v.toLowerCase(),
      ),
    ),
  ];
  if (recipients.length !== 1) throw new ApiError(422, "AMBIGUOUS_RECIPIENT");
  const recipient = recipients[0];
  const match = recipient.match(/^gift-([a-z0-9_-]+)@(.+)$/);
  if (!match || match[2] !== brand.relayDomain)
    throw new ApiError(404, "UNKNOWN_RELAY");
  if (
    !(await db.giftIntent.findUnique({
      where: { relayCode: match[1] },
      select: { id: true },
    }))
  )
    throw new ApiError(404, "UNKNOWN_RELAY");
  const url = new URL(email.raw.download_url);
  // URL comes from the authenticated provider API, never from the webhook body.
  if (url.protocol !== "https:" || url.username || url.password)
    throw new ApiError(422, "INVALID_RAW_EMAIL_URL");
  const original = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  if (!original.ok) throw new ApiError(502, "ORIGINAL_EMAIL_UNAVAILABLE");
  const domain = await verifyAmazonOriginal(
    await readResponse(original),
    recipient,
    email.message_id,
  );
  try {
    return await processInbound(
      inboundSchema.parse({
        messageId: email.message_id,
        to: recipient,
        fromDomain: domain,
        authentication: { ...email.authentication, dkimDomain: domain },
        text: email.text || "",
        html: email.html || undefined,
        subject: email.subject,
      }),
    );
  } catch (e) {
    throw e;
  }
}

// Only called after provider signature verification; never persist mail bodies or codes.
export async function processResendNotification(
  event: unknown,
  handle = handleResendEvent,
) {
  try {
    return await handle(event);
  } catch (error) {
    const parsed = z
      .object({
        type: z.literal("email.received"),
        data: z.object({ email_id: z.uuid() }),
      })
      .safeParse(event);
    if (parsed.success) {
      try {
        await db.rejectedEmailLog.create({
          data: {
            messageHash: hash(parsed.data.data.email_id),
            reason:
              error instanceof ApiError
                ? error.code
                : "EMAIL_PROCESSING_FAILED",
          },
        });
      } catch {}
    }
    throw error;
  }
}
