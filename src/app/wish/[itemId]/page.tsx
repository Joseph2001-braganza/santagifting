import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { getWishlist } from "@/lib/wishlist";
import { Experience } from "@/components/experience";
import { isDev, money } from "@/lib/config";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ itemId: string }>;
}): Promise<Metadata> {
  const item = await db.wishlistItem.findUnique({
    where: { id: (await params).itemId },
  });
  if (!item) return { title: "Wish not found" };
  const image = `/api/og/item/${item.id}?v=${item.updatedAt.getTime()}`;
  return {
    title: item.title,
    description: `${money(item.fundedInr)} of ${money(item.targetInr)} · Send an Amazon.in e-gift card.`,
    openGraph: { images: [image] },
    twitter: { card: "summary_large_image", images: [image] },
  };
}
export default async function ItemPage({
  params,
}: {
  params: Promise<{ itemId: string }>;
}) {
  const item = await db.wishlistItem.findUnique({
    where: { id: (await params).itemId },
    include: { wishlist: { include: { user: true } } },
  });
  if (!item) notFound();
  const w = await getWishlist(item.wishlist.user.username);
  if (!w) notFound();
  return (
    <Experience
      initial={{ ...w, items: w.items.filter((i) => i.id === item.id) }}
      mode="wishlist"
      dev={isDev()}
    />
  );
}
