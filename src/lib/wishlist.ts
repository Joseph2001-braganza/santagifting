import { db } from "./db";
import type { PublicWishlist } from "./types";
export async function getWishlist(
  username: string,
): Promise<PublicWishlist | null> {
  const user = await db.user.findUnique({
    where: { username },
    select: {
      username: true,
      name: true,
      avatar: true,
      bio: true,
      wishlist: {
        select: {
          id: true,
          updatedAt: true,
          items: {
            orderBy: { createdAt: "asc" },
            select: {
              id: true,
              title: true,
              category: true,
              imageUrl: true,
              targetInr: true,
              fundedInr: true,
              note: true,
              amazonUrl: true,
              state: true,
              manualLocked: true,
              createdAt: true,
              updatedAt: true,
              contributions: {
                orderBy: { receivedAt: "desc" },
                select: {
                  id: true,
                  amountInr: true,
                  senderAlias: true,
                  message: true,
                  receivedAt: true,
                  verifiedByDkim: true,
                  overfunded: true,
                },
              },
            },
          },
        },
      },
    },
  });
  if (!user?.wishlist) return null;
  return JSON.parse(
    JSON.stringify({
      id: user.wishlist.id,
      username: user.username,
      name: user.name,
      avatar: user.avatar,
      bio: user.bio,
      updatedAt: user.wishlist.updatedAt,
      items: user.wishlist.items,
    }),
  );
}
