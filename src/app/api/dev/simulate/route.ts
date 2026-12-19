import { requireUser } from "@/lib/auth";
import { opaqueCode } from "@/lib/crypto";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "@/lib/db";
import { brand, isDev } from "@/lib/config";
import { signPayload } from "@/lib/email";
import { ApiError, errorResponse, sameOrigin, rateLimit } from "@/lib/http";
export async function POST(req: Request) {
  try {
    if (!isDev()) throw new ApiError(404, "Not found");
    sameOrigin(req);
    const user = await requireUser();
    rateLimit("simulator", 30);
    const b = z
      .object({
        itemId: z.string(),
        amount: z.number().int().min(1).max(5000),
        alias: z.string().max(100),
        note: z.string().max(300),
        spam: z.boolean().default(false),
      })
      .parse(await req.json());
    const item = await db.wishlistItem.findUniqueOrThrow({
      where: { id: b.itemId, wishlist: { userId: user.id } },
    });
    const gift = await db.giftIntent.create({
      data: {
        senderId: user.id,
        itemId: item.id,
        amountInr: b.amount,
        requestKey: randomUUID(),
        relayCode: opaqueCode(),
        anonymous: true,
        publicNote: b.note,
      },
    });
    const mockCode =
      `${opaqueCode().slice(0, 4)}-${opaqueCode().slice(0, 6)}-${opaqueCode().slice(0, 4)}`.toUpperCase();
    const raw = JSON.stringify({
      messageId: `sandbox-${randomUUID()}`,
      to: `gift-${gift.relayCode}@${brand.relayDomain}`,
      fromDomain: b.spam ? "gmail.com" : "gc.email.amazon.in",
      authentication: {
        spf: b.spam ? "fail" : "pass",
        dkim: b.spam ? "fail" : "pass",
        dmarc: b.spam ? "fail" : "pass",
        dkimDomain: b.spam ? "gmail.com" : "gc.email.amazon.in",
      },
      text: `You received an Amazon.in Gift Card worth INR ${b.amount}. Sandbox claim code ${mockCode}. This is a test, not redeemable.`,
      senderAlias: b.alias,
      note: b.note,
    });
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const response = await fetch(`${brand.url}/api/webhooks/inbound-email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-sleigh-timestamp": timestamp,
        "x-sleigh-signature": signPayload(raw, timestamp),
      },
      body: raw,
    });
    return Response.json(await response.json(), { status: response.status });
  } catch (e) {
    return errorResponse(e);
  }
}
