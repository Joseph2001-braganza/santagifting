import { z } from "zod";
import { db } from "./db";
import { opaqueCode } from "./crypto";
import { ApiError } from "./http";
import { MAX_WISH_INR } from "./wish-policy";
import { isDev } from "./config";
export const giftIntentInput = z
  .object({
    itemId: z.string().min(1).max(100),
    amountInr: z.number().int().min(1).max(MAX_WISH_INR),
    publicNote: z.string().trim().max(300).default(""),
    anonymous: z.boolean().default(true),
    requestKey: z.uuid(),
  })
  .strict();
export function liveGiftReady() {
  return (
    !isDev() &&
    process.env.RELAY_LIVE === "true" &&
    !!process.env.RESEND_API_KEY &&
    !!process.env.FORWARD_FROM &&
    !process.env.FORWARD_FROM.toLowerCase().includes("@resend.dev") &&
    !process.env.FORWARD_FROM.includes("your-verified-domain") &&
    /^whsec_[A-Za-z0-9+/=]+$/.test(process.env.RESEND_WEBHOOK_SECRET || "") &&
    /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(
      process.env.RELAY_DOMAIN || "",
    )
  );
}
export async function createGiftIntent(
  sender: { id: string; emailVerified: boolean },
  data: z.infer<typeof giftIntentInput>,
) {
  if (!sender.emailVerified)
    throw new ApiError(403, "Verify your email before sending a gift.");
  const existing = await db.giftIntent.findUnique({
    where: {
      senderId_requestKey: { senderId: sender.id, requestKey: data.requestKey },
    },
  });
  if (existing) {
    if (
      existing.itemId !== data.itemId ||
      existing.amountInr !== data.amountInr ||
      existing.anonymous !== data.anonymous ||
      existing.publicNote !== data.publicNote
    )
      throw new ApiError(
        409,
        "This request was already used for a different gift.",
      );
    return existing;
  }
  const item = await db.wishlistItem.findUnique({
    where: { id: data.itemId },
    include: {
      wishlist: { include: { user: { select: { emailVerified: true } } } },
    },
  });
  if (!item) throw new ApiError(404, "Wish not found.");
  if (!item.wishlist.user.emailVerified)
    throw new ApiError(409, "The recipient still needs to verify their inbox.");
  if (
    item.manualLocked ||
    item.state !== "ACTIVE" ||
    item.fundedInr >= item.targetInr
  )
    throw new ApiError(409, "This wish is no longer accepting new gifts.");
  if (item.wishlist.userId === sender.id)
    throw new ApiError(409, "Choose someone else’s wish to send a gift.");
  // upsert makes retries idempotent; a fresh request receives a fresh opaque address.
  const created = await db.giftIntent.upsert({
    where: {
      senderId_requestKey: { senderId: sender.id, requestKey: data.requestKey },
    },
    update: {},
    create: {
      senderId: sender.id,
      itemId: item.id,
      requestKey: data.requestKey,
      amountInr: data.amountInr,
      anonymous: data.anonymous,
      publicNote: data.publicNote,
      relayCode: opaqueCode(),
    },
  });
  if (
    created.itemId !== data.itemId ||
    created.amountInr !== data.amountInr ||
    created.anonymous !== data.anonymous ||
    created.publicNote !== data.publicNote
  )
    throw new ApiError(
      409,
      "This request was already used for a different gift.",
    );
  return created;
}
