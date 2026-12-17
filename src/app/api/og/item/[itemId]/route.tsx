import { db } from "@/lib/db";
import { getWishlist } from "@/lib/wishlist";
import { postcardImage } from "@/lib/og";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ itemId: string }> },
) {
  const item = await db.wishlistItem.findUnique({
    where: { id: (await params).itemId },
    include: { wishlist: { include: { user: true } } },
  });
  if (!item) return Response.json({ error: "Not found" }, { status: 404 });
  const w = await getWishlist(item.wishlist.user.username);
  if (!w) return Response.json({ error: "Not found" }, { status: 404 });
  return postcardImage(
    w,
    w.items.find((i) => i.id === item.id),
    req,
  );
}
