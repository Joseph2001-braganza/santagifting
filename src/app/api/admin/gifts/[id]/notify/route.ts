import { requireAdmin } from "@/lib/admin";
import { notifyGiftMismatch } from "@/lib/admin-gift-actions";
import { consumeRateLimit } from "@/lib/rate-limit";
import { sameOrigin, errorResponse } from "@/lib/http";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    sameOrigin(req);
    const user = await requireAdmin();
    const { id } = await params;
    await consumeRateLimit(`admin-notify:${user.id}`, 10);
    await consumeRateLimit(`mismatch-notify:${id}`, 3, 86400);
    return Response.json(await notifyGiftMismatch(user.id, id), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
