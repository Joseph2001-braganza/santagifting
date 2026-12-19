import { requireUser } from "@/lib/auth";
import { ApiError, errorResponse } from "@/lib/http";
// Legacy per-wish relay addresses are never disclosed. All gifts use POST /api/gifts.
export async function GET() {
  try {
    await requireUser();
    throw new ApiError(
      410,
      "Choose an amount and create a gift to get its private relay address.",
    );
  } catch (e) {
    return errorResponse(e);
  }
}
