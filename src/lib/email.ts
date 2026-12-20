import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "./db";
import { decrypt, hash } from "./crypto";
import { brand, isDev } from "./config";
import { ApiError } from "./http";
// This envelope must be created by a TRUSTED inbound worker after checking the provider's authentication results.
export const inboundSchema = z.object({
  messageId: z.string().min(1).max(998),
  to: z.email(),
  fromDomain: z.string().max(253),
  authentication: z.object({
    spf: z.enum(["pass", "fail"]),
    dkim: z.enum(["pass", "fail"]),
    dmarc: z.enum(["pass", "fail"]),
    dkimDomain: z.string().max(253),
  }),
  text: z.string().max(200000),
  html: z.string().max(200000).optional(),
  senderAlias: z.string().max(100).default(""),
  note: z.string().max(2000).default(""),
  subject: z.string().max(300).default("Your Amazon.in gift card"),
});
export type Inbound = z.infer<typeof inboundSchema>;
export function signPayload(raw: string, timestamp: string) {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) throw new Error("Missing WEBHOOK_SECRET");
  return createHmac("sha256", secret)
    .update(`${timestamp}.${raw}`)
    .digest("hex");
}
export function verifySignature(
  raw: string,
  timestamp: string | null,
  signature: string | null,
) {
  if (
    !timestamp ||
    !signature ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 ||
    !Number.isFinite(Number(timestamp))
  )
    throw new ApiError(401, "INVALID_WEBHOOK_SIGNATURE");
  const expected = Buffer.from(signPayload(raw, timestamp), "hex");
  if (!timingSafeEqual(expected, Buffer.from(signature, "hex")))
    throw new ApiError(401, "INVALID_WEBHOOK_SIGNATURE");
}
export function parseInr(body: string, requireGiftLabel = false) {
  const clean = body
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:#8377|#x20b9|rupee);/gi, "₹")
    .replace(/&(?:nbsp|#160|#xA0);/gi, " ")
    .replace(/&(?:rsquo|#8217|#x2019);/gi, "’")
    .replace(/\s+/g, " ");
  const currency =
    "(?:₹|Rs\\.?|INR)\\s*([0-9][0-9,]*(?:\\.[0-9]{1,2})?)(?![0-9,]|\\.[0-9])";
  const patterns = [
    `you(?:['’]ve| have) received (?:an? )?${currency} Amazon(?: Pay|\\.in)? (?:e[- ]?)?Gift Card`,
    `Amazon(?: Pay|\\.in)? (?:e[- ]?)?Gift Card(?: worth| value| amount| balance)?\\s*[:=–-]?\\s*${currency}`,
    `(?:Gift Card (?:Value|Amount)|(?:Value|Amount) of (?:your |the )?(?:Amazon(?: Pay)? )?Gift Card)\\s*[:=–-]\\s*${currency}`,
  ];
  const stated = patterns.flatMap((pattern) => [
    ...clean.matchAll(new RegExp(pattern, "gi")),
  ]);
  const matches = stated.length
    ? stated
    : requireGiftLabel
      ? []
      : [...clean.matchAll(new RegExp(currency, "gi"))];
  const values = matches.map((match) => {
    const text = match[1];
    if (
      text.includes(",") &&
      !/^(?:[0-9]{1,3}(?:,[0-9]{3})+|[0-9]{1,2}(?:,[0-9]{2})*,[0-9]{3})(?:\.[0-9]{1,2})?$/.test(
        text,
      )
    )
      return NaN;
    return Number(text.replaceAll(",", ""));
  });
  if (
    !values.length ||
    values.some(
      (value) => !Number.isSafeInteger(value) || value <= 0 || value > 1000000,
    ) ||
    new Set(values).size !== 1
  )
    throw new ApiError(422, "AMBIGUOUS_OR_MISSING_INR_AMOUNT");
  return values[0];
}
export function sanitize(value: string) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/\b[A-Z0-9]{4,6}(?:-[A-Z0-9]{4,6}){2,3}\b/gi, "[redacted]")
    .replace(/\b[A-Z0-9]{14,20}\b/gi, "[redacted]")
    .replace(/https?:\/\/\S+/gi, "[link removed]")
    .replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, "[private email]")
    .trim()
    .slice(0, 300);
}
export interface EmailForwarder {
  forward(input: {
    to: string;
    email: Inbound;
    idempotencyKey: string;
  }): Promise<{ id: string } | void>;
}
export class TransactionalForwarder implements EmailForwarder {
  async forward({
    to,
    email,
    idempotencyKey,
  }: {
    to: string;
    email: Inbound;
    idempotencyKey: string;
  }) {
    if (isDev()) return; // Sink: no message contents or recipient addresses are ever logged.
    if (!process.env.RESEND_API_KEY || !process.env.FORWARD_FROM)
      throw new ApiError(503, "EMAIL_FORWARDER_NOT_CONFIGURED");
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: process.env.FORWARD_FROM,
        to: [to],
        subject: "Your verified Amazon gift card · SleighMail",
        text: email.text,
        ...(email.html ? { html: email.html } : {}),
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new ApiError(502, "EMAIL_FORWARD_FAILED");
    const sent = z
      .object({ id: z.string().min(1) })
      .parse(await response.json());
    return sent;
  }
}
export async function processInbound(
  email: Inbound,
  forwarder: EmailForwarder = new TransactionalForwarder(),
) {
  const messageHash = hash(email.messageId);
  const a = email.authentication;
  const allowed = (
    process.env.ALLOWED_AMAZON_DOMAINS ||
    "gc.email.amazon.in,amazon.in,gc.email.amazon.com"
  )
    .split(",")
    .map((s) => s.trim().toLowerCase());
  if (
    a.spf !== "pass" ||
    a.dkim !== "pass" ||
    a.dmarc !== "pass" ||
    !allowed.includes(email.fromDomain.toLowerCase()) ||
    a.dkimDomain.toLowerCase() !== email.fromDomain.toLowerCase()
  ) {
    await db.rejectedEmailLog.create({
      data: { messageHash, reason: "DKIM_VERIFICATION_FAILED" },
    });
    throw new ApiError(403, "DKIM_VERIFICATION_FAILED");
  }
  const match = email.to.toLowerCase().match(/^gift-([a-z0-9_-]+)@(.+)$/);
  if (!match || match[2] !== brand.relayDomain)
    throw new ApiError(404, "UNKNOWN_RELAY");
  const gift = await db.giftIntent.findUnique({
    where: { relayCode: match[1] },
    include: {
      sender: true,
      contribution: true,
      item: { include: { wishlist: { include: { user: true } } } },
    },
  });
  if (!gift) throw new ApiError(404, "UNKNOWN_RELAY");
  const item = gift.item;
  if (!item.wishlist.user.emailVerified || !gift.sender.emailVerified)
    throw new ApiError(403, "EMAIL_NOT_VERIFIED");
  if (gift.contribution) return { ok: true, duplicate: true };
  let amountInr: number;
  let fingerprint: string;
  try {
    const content = `${email.text || ""}\n${email.html || ""}`;
    amountInr = parseInr(content, true);
    await db.giftIntent.updateMany({
      where: {
        id: gift.id,
        inboundMessageHash: null,
        contribution: { is: null },
      },
      data: { observedAmountInr: amountInr },
    });
    fingerprint = giftFingerprint(content);
    if (amountInr !== gift.amountInr)
      throw new ApiError(422, "GIFT_AMOUNT_MISMATCH");
  } catch (e) {
    await db.giftIntent.updateMany({
      where: { id: gift.id, inboundMessageHash: null },
      data: {
        status: "NEEDS_REVIEW",
        failureCode: e instanceof ApiError ? e.code : "UNSUPPORTED_GIFT_FORMAT",
      },
    });
    throw e;
  }
  // One authentic card and one inbound message can belong to only one intent.
  try {
    const claimed = await db.giftIntent.updateMany({
      where: {
        id: gift.id,
        contribution: { is: null },
        amountInr,
        OR: [{ inboundMessageHash: null }, { inboundMessageHash: messageHash }],
      },
      data: {
        inboundMessageHash: messageHash,
        giftFingerprint: fingerprint,
        verifiedAt: gift.verifiedAt || new Date(),
        status: "FORWARDING",
        failureCode: null,
      },
    });
    if (!claimed.count) {
      if (
        await db.contribution.findUnique({ where: { giftIntentId: gift.id } })
      )
        return { ok: true, duplicate: true };
      throw new ApiError(409, "GIFT_ALREADY_HAS_AN_EMAIL");
    }
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e && typeof e === "object" && "code" in e && e.code === "P2002")
      throw new ApiError(409, "GIFT_ALREADY_RECORDED");
    throw e;
  }
  const currentGift = await db.giftIntent.findUniqueOrThrow({
    where: { id: gift.id },
  });
  if (!currentGift.forwardedAt) {
    // Resend guarantees idempotency for a limited time. An uncertain send older
    // than that window needs reconciliation rather than another automatic send.
    if (
      currentGift.verifiedAt &&
      Date.now() - currentGift.verifiedAt.getTime() > 23 * 3600000
    ) {
      await db.giftIntent.update({
        where: { id: gift.id },
        data: {
          status: "NEEDS_REVIEW",
          failureCode: "DELIVERY_RECONCILIATION_REQUIRED",
        },
      });
      throw new ApiError(409, "DELIVERY_RECONCILIATION_REQUIRED");
    }
    try {
      const sent = await forwarder.forward({
        to: decrypt(item.wishlist.user.emailEncrypted),
        email,
        idempotencyKey: hash(gift.id),
      });
      await db.giftIntent.update({
        where: { id: gift.id },
        data: {
          forwardedAt: new Date(),
          providerMessageId: sent?.id || null,
          failureCode: null,
        },
      });
    } catch {
      await db.giftIntent.update({
        where: { id: gift.id },
        data: {
          status: "DELIVERY_FAILED",
          failureCode: "EMAIL_FORWARD_FAILED",
        },
      });
      throw new ApiError(502, "EMAIL_FORWARD_FAILED");
    }
  }
  try {
    return await db.$transaction(async (tx) => {
      const existing = await tx.contribution.findUnique({
        where: { giftIntentId: gift.id },
      });
      if (existing) return { ok: true, duplicate: true };
      const current = await tx.wishlistItem.update({
        where: { id: item.id },
        data: { fundedInr: { increment: amountInr } },
      });
      await tx.contribution.create({
        data: {
          itemId: item.id,
          giftIntentId: gift.id,
          receiptHash: messageHash,
          amountInr,
          senderAlias: gift.anonymous
            ? "Secret Santa"
            : sanitize(gift.sender.name),
          message: sanitize(gift.publicNote),
          verifiedByDkim: true,
          forwarded: true,
          overfunded:
            current.fundedInr - amountInr >= current.targetInr ||
            current.manualLocked,
        },
      });
      await tx.wishlistItem.update({
        where: { id: item.id },
        data: {
          state:
            current.fundedInr >= current.targetInr ? "FUNDED_LOCKED" : "ACTIVE",
        },
      });
      await tx.wishlist.update({
        where: { id: item.wishlistId },
        data: { updatedAt: new Date() },
      });
      const latestGift = await tx.giftIntent.findUniqueOrThrow({
        where: { id: gift.id },
      });
      await tx.giftIntent.update({
        where: { id: gift.id },
        data: { status: latestGift.deliveredAt ? "DELIVERED" : "FORWARDED" },
      });
      return {
        ok: true,
        duplicate: false,
        forwarded: true,
        fundedInr: current.fundedInr,
        locked: current.fundedInr >= current.targetInr,
        simulated: isDev(),
      };
    });
  } catch (e) {
    if (await db.contribution.findUnique({ where: { giftIntentId: gift.id } }))
      return { ok: true, duplicate: true };
    throw e;
  }
}

export function giftFingerprint(body: string) {
  const plain = body.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ");
  const codes = [
    ...plain.matchAll(
      /\b(?:claim\s*code|gift\s*card\s*code)\s*:?\s*([A-Z0-9]{4,6}(?:-[A-Z0-9]{4,6}){2,3}|[A-Z0-9]{14,20})\b/gi,
    ),
  ].map((m) => m[1].replaceAll("-", "").toUpperCase());
  const unique = [...new Set(codes)];
  if (unique.length !== 1) throw new ApiError(422, "UNSUPPORTED_GIFT_FORMAT");
  // Only a one-way fingerprint persists; the redeemable code is never logged.
  return hash(`amazon-gift:${unique[0]}`);
}
