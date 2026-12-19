import { readBody } from "@/lib/http";
import { consumeRateLimit } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { errorResponse, sameOrigin } from "@/lib/http";
import { itemInput } from "@/lib/validation";
import { createMonthlyWish } from "@/lib/create-wish";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    await consumeRateLimit(`wish-write:${user.id}`, 15);
    const data = itemInput.parse(JSON.parse(await readBody(req, 8192)));
    const wishlist = await db.wishlist.findUniqueOrThrow({
      where: { userId: user.id },
    });
    const item = await createMonthlyWish(db, wishlist.id, data);
    return Response.json({ id: item.id }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
