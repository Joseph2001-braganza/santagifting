import { z } from "zod";
import { db } from "./db";
import { ApiError } from "./http";
import { decrypt, hash } from "./crypto";
import { money } from "./config";
export const adminGiftChange = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("correct_amount"),
      amountInr: z.number().int().min(1).max(5000),
      reason: z.string().trim().min(5).max(300),
      updatedAt: z.iso.datetime(),
    })
    .strict(),
  z
    .object({
      action: z.enum(["archive", "restore"]),
      reason: z.string().trim().min(5).max(300),
      updatedAt: z.iso.datetime(),
    })
    .strict(),
]);
export async function changeAdminGift(
  actorId: string,
  id: string,
  input: z.infer<typeof adminGiftChange>,
) {
  return db.$transaction(async (tx) => {
    const gift = await tx.giftIntent.findUnique({
      where: { id },
      include: { contribution: true },
    });
    if (!gift) throw new ApiError(404, "Gift not found.");
    if (gift.updatedAt.toISOString() !== input.updatedAt)
      throw new ApiError(409, "This gift changed. Refresh before editing.");
    const amountChange = input.action === "correct_amount";
    if (amountChange) {
      if (
        gift.contribution ||
        gift.inboundMessageHash ||
        gift.forwardedAt ||
        gift.verifiedAt ||
        !["AWAITING_EMAIL", "NEEDS_REVIEW"].includes(gift.status)
      )
        throw new ApiError(
          409,
          "Counted or processing gifts cannot be edited. No funding was changed.",
        );
      if (
        gift.failureCode === "GIFT_AMOUNT_MISMATCH" &&
        gift.observedAmountInr === null
      )
        throw new ApiError(
          409,
          "Replay the latest verified email first so its actual amount is recorded.",
        );
      if (
        gift.observedAmountInr !== null &&
        input.amountInr !== gift.observedAmountInr
      )
        throw new ApiError(
          409,
          "The corrected amount must equal the amount read from the authenticated email.",
        );
    }
    const changed = await tx.giftIntent.updateMany({
      where: {
        id,
        updatedAt: new Date(input.updatedAt),
        ...(amountChange
          ? {
              inboundMessageHash: null,
              verifiedAt: null,
              forwardedAt: null,
              contribution: { is: null },
            }
          : {}),
      },
      data: amountChange
        ? {
            amountInr: input.amountInr,
            status: "AWAITING_EMAIL",
            failureCode: null,
          }
        : { archivedAt: input.action === "archive" ? new Date() : null },
    });
    if (!changed.count)
      throw new ApiError(
        409,
        "This gift changed during processing. Refresh and try again.",
      );
    await tx.adminAudit.create({
      data: {
        actorId,
        action: JSON.stringify({
          action: input.action,
          giftId: id,
          reason: input.reason,
          beforeAmount: gift.amountInr,
          afterAmount: amountChange ? input.amountInr : gift.amountInr,
        }),
      },
    });
    return { ok: true, needsReplay: amountChange };
  });
}
export async function notifyGiftMismatch(
  actorId: string,
  id: string,
  send: typeof fetch = fetch,
) {
  const gift = await db.giftIntent.findUnique({
    where: { id },
    include: { sender: true, item: { select: { title: true } } },
  });
  if (!gift) throw new ApiError(404, "Gift not found.");
  if (
    gift.failureCode !== "GIFT_AMOUNT_MISMATCH" ||
    gift.observedAmountInr === null
  )
    throw new ApiError(
      409,
      "A verified amount mismatch must be recorded before notifying the sender. Replay the email if needed.",
    );
  if (!gift.sender.emailVerified)
    throw new ApiError(409, "Sender email is not verified.");
  if (!process.env.RESEND_API_KEY || !process.env.FORWARD_FROM)
    throw new ApiError(503, "Email sending is not configured.");
  const response = await send("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": hash(
        `mismatch:${id}:${gift.amountInr}:${gift.observedAmountInr}`,
      ),
    },
    body: JSON.stringify({
      from: process.env.FORWARD_FROM,
      to: [decrypt(gift.sender.emailEncrypted)],
      subject: "Your gift amount needs a check · DearWish",
      text: `Hello ${gift.sender.name},\n\nYou selected ${money(gift.amountInr)} for “${gift.item.title}”, but the authenticated Amazon gift email shows ${money(gift.observedAmountInr)}. This gift has not been counted or forwarded because the amounts differ.\n\nPlease do not buy another card or resend it through Amazon. The administrator is reviewing the existing gift. This message does not request a payment or your gift code.\n\nDearWish`,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new ApiError(502, "Mismatch notification could not be sent.");
  await db.adminAudit.create({
    data: {
      actorId,
      action: JSON.stringify({
        action: "MISMATCH_NOTIFICATION_ACCEPTED",
        giftId: id,
        expected: gift.amountInr,
        observed: gift.observedAmountInr,
      }),
    },
  });
  return { ok: true };
}
