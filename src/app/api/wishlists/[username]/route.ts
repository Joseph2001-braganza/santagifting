import { getWishlist } from "@/lib/wishlist";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const data = await getWishlist((await params).username);
  return Response.json(data || { error: "Wishlist not found" }, {
    status: data ? 200 : 404,
    headers: { "Cache-Control": "no-store" },
  });
}
