import { requireUser } from "@/lib/auth";
import { brand } from "@/lib/config";
import {
  createGiftIntent,
  giftIntentInput,
  liveGiftReady,
} from "@/lib/gift-intents";
import { ApiError, errorResponse, readBody, sameOrigin } from "@/lib/http";
import { consumeRateLimit } from "@/lib/rate-limit";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    await consumeRateLimit(`gift-create:${user.id}`, 12);
    const input = giftIntentInput.parse(JSON.parse(await readBody(req, 4096)));
    if (!liveGiftReady())
      throw new ApiError(
        503,
        "Email delivery is in preview. No purchase should be made yet.",
      );
    const gift = await createGiftIntent(user, input);
    if (gift.status !== "AWAITING_EMAIL")
      throw new ApiError(
        409,
        "This gift is already being processed. Check your gift history.",
      );
    return Response.json(
      {
        id: gift.id,
        email: `gift-${gift.relayCode}@${brand.relayDomain}`,
        amountInr: gift.amountInr,
        status: gift.status,
      },
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
