import { requireUser } from "@/lib/auth";
import { ApiError, errorResponse } from "@/lib/http";
import { getWishlist } from "@/lib/wishlist";

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const params = new URL(request.url).searchParams;
    if (params.get("username") !== user.username)
      throw new ApiError(403, "You can only share your own wishlist.");
    const wishlist = await getWishlist(user.username);
    const itemId = params.get("itemId");
    if (
      !wishlist ||
      (itemId && !wishlist.items.some((item) => item.id === itemId))
    )
      throw new ApiError(404, "Wish not found.");
    return Response.json(wishlist, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
