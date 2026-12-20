import { db } from "./db";
import { decrypt, hash } from "./crypto";
import { ApiError } from "./http";

// Called only for a verified provider delivery event for the forwarded gift.
export async function notifySenderDelivered(providerId: string, send = fetch) {
  const gift = await db.giftIntent.findUnique({
    where: { providerMessageId: providerId },
    include: { sender: true },
  });
  if (!gift?.deliveredAt || gift.senderNotifiedAt || !gift.sender.emailVerified)
    return;
  if (!process.env.RESEND_API_KEY || !process.env.FORWARD_FROM)
    throw new ApiError(503, "SENDER_NOTIFICATION_NOT_CONFIGURED");
  // Resend retains idempotency keys for 24 hours. Avoid uncertain late resends.
  if (Date.now() - gift.deliveredAt.getTime() > 23 * 60 * 60 * 1000)
    throw new ApiError(503, "SENDER_NOTIFICATION_REQUIRES_REVIEW");
  const response = await send("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
      "Idempotency-Key": hash(`sender-delivered:${gift.id}`),
    },
    body: JSON.stringify({
      from: process.env.FORWARD_FROM,
      to: decrypt(gift.sender.emailEncrypted),
      subject: "Your gift card has been delivered",
      text: `Thank you! Your Amazon gift card${gift.observedAmountInr ? ` worth ₹${gift.observedAmountInr}` : ""} has been delivered to your recipient’s email server. This confirms email delivery, not gift card redemption.\n\nView your gift: ${process.env.NEXT_PUBLIC_APP_URL}/gifts/${gift.id}`,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new ApiError(503, "SENDER_NOTIFICATION_FAILED");
  await db.giftIntent.update({
    where: { id: gift.id },
    data: { senderNotifiedAt: new Date() },
  });
}
