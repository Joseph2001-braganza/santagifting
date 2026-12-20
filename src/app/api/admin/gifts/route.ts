import { adminLedger } from "@/lib/admin-ledger";
import { errorResponse } from "@/lib/http";
export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    return Response.json(
      await adminLedger({
        status: url.searchParams.get("status") || undefined,
        after: url.searchParams.get("after") || undefined,
        archived: url.searchParams.get("archived") || undefined,
      }),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
