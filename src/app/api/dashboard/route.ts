import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { errorResponse } from "@/lib/http";
export async function GET() {
  try {
    const user = await requireUser();
    const items = await db.wishlistItem.findMany({
      where: { wishlist: { userId: user.id } },
      select: {
        contributions: {
          select: { id: true, forwarded: true, receivedAt: true },
        },
      },
    });
    return Response.json(
      {
        deliveries: items.flatMap((i) => i.contributions),
        rejectedCount: await db.rejectedEmailLog.count(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
