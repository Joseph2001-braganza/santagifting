import type { PrismaClient } from "@prisma/client";
import type { z } from "zod";
import { itemInput } from "./validation";
import { opaqueCode } from "./crypto";
import { ApiError } from "./http";
import { MONTHLY_WISH_MESSAGE, wishMonth } from "./wish-policy";
export async function createMonthlyWish(
  client: PrismaClient,
  wishlistId: string,
  data: z.infer<typeof itemInput>,
  now = new Date(),
) {
  const month = wishMonth(now);
  return client.$transaction(async (tx) => {
    // Claim the month on the owner’s single wishlist row. Concurrent requests
    // cannot both claim it, even across multiple application instances.
    const claimed = await tx.wishlist.updateMany({
      where: {
        id: wishlistId,
        OR: [{ lastWishMonth: null }, { lastWishMonth: { not: month.key } }],
      },
      data: { lastWishMonth: month.key },
    });
    if (!claimed.count) throw new ApiError(409, MONTHLY_WISH_MESSAGE);
    const existing = await tx.wishlistItem.findFirst({
      where: {
        wishlistId: wishlistId,
        createdAt: { gte: month.start, lt: month.end },
      },
    });
    if (existing) throw new ApiError(409, MONTHLY_WISH_MESSAGE);
    return tx.wishlistItem.create({
      data: { ...data, wishlistId: wishlistId, relayCode: opaqueCode() },
    });
  });
}
