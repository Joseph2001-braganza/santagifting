import { db } from "@/lib/db";
import { brand } from "@/lib/config";
import { rateLimit, errorResponse } from "@/lib/http";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    rateLimit(`relay:${req.headers.get("x-forwarded-for") || "local"}`, 50);
    const item = await db.wishlistItem.findUnique({
      where: { id: (await params).id },
      include: {
        wishlist: { include: { user: { select: { emailVerified: true } } } },
      },
    });
    if (!item) return Response.json({ error: "Not found" }, { status: 404 });
    if (!item.wishlist.user.emailVerified)
      return Response.json(
        {
          error:
            "The owner is verifying their private inbox. Please come back soon.",
        },
        { status: 409 },
      );
    if (item.state === "FUNDED_LOCKED" || item.manualLocked)
      return Response.json({ error: "This gift is locked." }, { status: 409 });
    return Response.json(
      { email: `gift-${item.relayCode}@${brand.relayDomain}` },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
