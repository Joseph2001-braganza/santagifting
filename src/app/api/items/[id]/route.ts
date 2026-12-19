import { z } from "zod";
import { MAX_WISH_INR } from "@/lib/wish-policy";
import { readBody } from "@/lib/http";
import { consumeRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ApiError, errorResponse, sameOrigin } from "@/lib/http";
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    await consumeRateLimit(`wish-write:${user.id}`, 15);
    const body = z
      .object({
        manualLocked: z.boolean(),
        targetInr: z.number().int().min(1).max(MAX_WISH_INR).optional(),
      })
      .parse(JSON.parse(await readBody(req, 8192)));
    const item = await db.wishlistItem.findUnique({
      where: { id: (await params).id },
      include: { wishlist: true },
    });
    if (!item || item.wishlist.userId !== user.id)
      throw new ApiError(404, "Not found");
    const target = body.targetInr ?? item.targetInr;
    if (!body.manualLocked && item.fundedInr >= target)
      throw new ApiError(
        409,
        "Raise the target above the funded amount before reopening.",
      );
    await db.wishlistItem.update({
      where: { id: item.id },
      data: {
        manualLocked: body.manualLocked,
        targetInr: target,
        state: item.fundedInr >= target ? "FUNDED_LOCKED" : "ACTIVE",
      },
    });
    await db.wishlist.update({
      where: { id: item.wishlistId },
      data: { updatedAt: new Date() },
    });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
