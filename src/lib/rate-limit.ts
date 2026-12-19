import { db } from "./db";
import { hash } from "./crypto";
import { ApiError } from "./http";
// Shared by all instances. Only hashed identifiers and short-lived counters persist.
export async function consumeRateLimit(
  identity: string,
  limit: number,
  seconds = 60,
) {
  const now = Date.now();
  const bucket = Math.floor(now / (seconds * 1000));
  const value = await db.rateLimitBucket.upsert({
    where: { key: `${hash(identity)}:${bucket}` },
    create: {
      key: `${hash(identity)}:${bucket}`,
      count: 1,
      expiresAt: new Date((bucket + 2) * seconds * 1000),
    },
    update: { count: { increment: 1 } },
  });
  await db.rateLimitBucket.deleteMany({
    where: { expiresAt: { lt: new Date(now) } },
  });
  if (value.count > limit)
    throw new ApiError(429, "Too many requests. Please try again shortly.");
}
