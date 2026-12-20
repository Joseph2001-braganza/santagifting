import { requireAdmin } from "@/lib/admin";
import { changeAdminGift, adminGiftChange } from "@/lib/admin-gift-actions";
import { consumeRateLimit } from "@/lib/rate-limit";
import { sameOrigin, readBody, errorResponse } from "@/lib/http";
export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    sameOrigin(req);
    const user = await requireAdmin();
    await consumeRateLimit(`admin-edit:${user.id}`, 20);
    return Response.json(
      await changeAdminGift(
        user.id,
        (await params).id,
        adminGiftChange.parse(JSON.parse(await readBody(req, 4096))),
      ),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
