import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Experience } from "@/components/experience";
import { getWishlist } from "@/lib/wishlist";
import { isDev } from "@/lib/config";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const w = await getWishlist((await params).username);
  if (!w) return { title: "Wishlist not found" };
  const image = `/api/og/wishlist/${w.username}?v=${new Date(w.updatedAt).getTime()}`;
  return {
    title: `${w.name}’s Christmas wishlist`,
    description: w.bio,
    openGraph: { title: `A Christmas wish for ${w.name}`, images: [image] },
    twitter: { card: "summary_large_image", images: [image] },
  };
}
export default async function WishlistPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const w = await getWishlist((await params).username);
  if (!w) notFound();
  return <Experience initial={w} mode="wishlist" dev={isDev()} />;
}
