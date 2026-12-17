import { randomBytes } from "node:crypto";
import { db } from "./db";
import { hash } from "./crypto";
import { brand } from "./config";
import { ApiError } from "./http";
export async function sendVerification(userId: string, email: string) {
  if (!process.env.RESEND_API_KEY || !process.env.FORWARD_FROM)
    throw new ApiError(503, "The post office is not configured for email yet.");
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hash(token);
  await db.emailVerification.create({
    data: { userId, tokenHash, expiresAt: new Date(Date.now() + 86400000) },
  });
  const link = `${brand.url}/api/auth/verify?token=${token}`;
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.FORWARD_FROM,
      to: [email],
      subject: "A little confirmation · SleighMail",
      text: `Welcome to SleighMail! Confirm that this private inbox belongs to you before receiving gifts. This link expires in 24 hours:\n\n${link}\n\nIf you didn’t create a wishlist, ignore this message.`,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok)
    throw new ApiError(
      502,
      "Could not send the verification email. Please try again.",
    );
}
