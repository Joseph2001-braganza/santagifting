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
export function parseInr(body: string) {
  const clean = body
    .replace(/<[^>]*>/g, " ")
    .replace(/&(?:#8377|#x20b9);/gi, "₹")
    .replace(/&nbsp;/g, " ");
  const amounts = [
    ...clean.matchAll(/(?:₹|Rs\.?|INR)\s*([\d,]+(?:\.\d{1,2})?)/gi),
  ]
    .map((m) => Number(m[1].replace(/,/g, "")))
    .filter((n) => Number.isSafeInteger(n) && n > 0 && n <= 1000000);
  const unique = [...new Set(amounts)];
  if (unique.length !== 1)
    throw new ApiError(422, "AMBIGUOUS_OR_MISSING_INR_AMOUNT");
  return unique[0];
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
  }): Promise<void>;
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
  const item = await db.wishlistItem.findUnique({
    where: { relayCode: match[1] },
    include: { wishlist: { include: { user: true } } },
  });
  if (!item) throw new ApiError(404, "UNKNOWN_RELAY");
  if (!item.wishlist.user.emailVerified)
    throw new ApiError(403, "OWNER_EMAIL_NOT_VERIFIED");
  if (await db.contribution.findUnique({ where: { receiptHash: messageHash } }))
    return { ok: true, duplicate: true };
  const amountInr = parseInr(email.text || email.html || "");
  const plain = (email.text || email.html || "").replace(/<[^>]*>/g, " ");
  const senderAlias =
    email.senderAlias ||
    plain.match(/(?:^|\n)\s*From\s*:\s*([^\n]{1,100})/i)?.[1] ||
    "Secret Santa";
  const giftNote =
    email.note ||
    plain.match(
      /(?:^|\n)\s*(?:Message|Gift note)\s*:\s*([^\n]{1,300})/i,
    )?.[1] ||
    "";
  await db.messageReceipt.upsert({
    where: { hash: messageHash },
    create: { hash: messageHash },
    update: {},
  });
  const receipt = await db.messageReceipt.findUniqueOrThrow({
    where: { hash: messageHash },
  });
  if (!receipt.delivered) {
    await forwarder.forward({
      to: decrypt(item.wishlist.user.emailEncrypted),
      email,
      idempotencyKey: messageHash,
    });
    await db.messageReceipt.update({
      where: { hash: messageHash },
      data: { delivered: true },
    });
  }
  // Atomic increment + lock + contribution. Unique receipt hash protects concurrent webhook retries.
  try {
    return await db.$transaction(async (tx) => {
      const existing = await tx.contribution.findUnique({
        where: { receiptHash: messageHash },
      });
      if (existing) return { ok: true, duplicate: true };
      const current = await tx.wishlistItem.update({
        where: { id: item.id },
        data: { fundedInr: { increment: amountInr } },
      });
      const fundedInr = current.fundedInr;
      await tx.contribution.create({
        data: {
          itemId: item.id,
          receiptHash: messageHash,
          amountInr,
          senderAlias: sanitize(senderAlias) || "Secret Santa",
          message: sanitize(giftNote),
          verifiedByDkim: true,
          forwarded: true,
          overfunded:
            fundedInr - amountInr >= current.targetInr || current.manualLocked,
        },
      });
      await tx.wishlistItem.update({
        where: { id: item.id },
        data: {
          state: fundedInr >= current.targetInr ? "FUNDED_LOCKED" : "ACTIVE",
        },
      });
      await tx.wishlist.update({
        where: { id: item.wishlistId },
        data: { updatedAt: new Date() },
      });
      return {
        ok: true,
        duplicate: false,
        forwarded: true,
        fundedInr,
        locked: fundedInr >= current.targetInr,
        simulated: isDev(),
      };
    });
  } catch (e) {
    if (
      await db.contribution.findUnique({ where: { receiptHash: messageHash } })
    )
      return { ok: true, duplicate: true };
    throw e;
  }
}
