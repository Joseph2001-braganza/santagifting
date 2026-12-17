import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { opaqueCode } from "@/lib/crypto";
import { errorResponse, sameOrigin } from "@/lib/http";
import { itemInput } from "@/lib/validation";
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    const user = await requireUser();
    const data = itemInput.parse(await req.json());
    const wishlist = await db.wishlist.findUniqueOrThrow({
      where: { userId: user.id },
    });
    const item = await db.wishlistItem.create({
      data: { ...data, wishlistId: wishlist.id, relayCode: opaqueCode() },
    });
    await db.wishlist.update({
      where: { id: wishlist.id },
      data: { updatedAt: new Date() },
    });
    return Response.json({ id: item.id }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
