import { db } from "@/lib/db";
import { brand, isDev } from "@/lib/config";
import { rateLimit, errorResponse } from "@/lib/http";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    if (
      isDev() ||
      process.env.RELAY_LIVE !== "true" ||
      !process.env.RESEND_API_KEY
    ) {
      return Response.json(
        {
          error:
            "Real gift delivery is not enabled. Do not buy an Amazon gift card for this demo. Use Santa’s sandbox to test without spending money.",
        },
        { status: 503, headers: { "Cache-Control": "no-store" } },
      );
    }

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
