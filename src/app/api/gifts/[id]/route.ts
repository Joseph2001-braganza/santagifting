import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { brand } from "@/lib/config";
import { liveGiftReady } from "@/lib/gift-intents";
import { ApiError, errorResponse } from "@/lib/http";
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await requireUser();
    const gift = await db.giftIntent.findFirst({
      where: { id: (await params).id, senderId: user.id },
      select: {
        id: true,
        amountInr: true,
        status: true,
        verifiedAt: true,
        forwardedAt: true,
        deliveredAt: true,
        relayCode: true,
      },
    });
    if (!gift) throw new ApiError(404, "Gift not found.");
    const { relayCode, ...safe } = gift;
    return Response.json(
      {
        ...safe,
        ...(gift.status === "AWAITING_EMAIL" && liveGiftReady()
          ? { email: `gift-${relayCode}@${brand.relayDomain}` }
          : {}),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
