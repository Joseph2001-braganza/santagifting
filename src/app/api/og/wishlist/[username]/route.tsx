import { getWishlist } from "@/lib/wishlist";
import { postcardImage } from "@/lib/og";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const w = await getWishlist((await params).username);
  if (!w) return Response.json({ error: "Not found" }, { status: 404 });
  return postcardImage(w, undefined, req);
}
