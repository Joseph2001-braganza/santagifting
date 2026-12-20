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

export async function browseWishes(filter = "open", page = 1) {
  const open = { state: "ACTIVE", manualLocked: false };
  const eligible = { wishlist: { user: { emailVerified: true } } };
  const where = {
    ...eligible,
    ...(filter === "open"
      ? open
      : filter === "granted"
        ? { state: "FUNDED_LOCKED" }
        : {}),
  };
  const [items, total, all, openCount, granted] = await Promise.all([
    db.wishlistItem.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }, { id: "asc" }],
      skip: (page - 1) * 6,
      take: 6,
      select: {
        id: true,
        wishlist: { select: { user: { select: { username: true } } } },
      },
    }),
    db.wishlistItem.count({ where }),
    db.wishlistItem.count({ where: eligible }),
    db.wishlistItem.count({ where: { ...eligible, ...open } }),
    db.wishlistItem.count({ where: { ...eligible, state: "FUNDED_LOCKED" } }),
  ]);
  const letters = await Promise.all(
    items.map(async (item) => {
      const owner = (await getWishlist(item.wishlist.user.username))!;
      return {
        item: owner.items.find((value) => value.id === item.id)!,
        wishlist: {
          ...owner,
          items: owner.items.filter((value) => value.id === item.id),
        },
      };
    }),
  );
  return {
    letters,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / 6)),
    counts: { all, open: openCount, granted },
  };
}
