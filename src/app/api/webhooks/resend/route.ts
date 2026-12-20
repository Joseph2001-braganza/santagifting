import {
  verifyResendEvent,
  processResendNotification,
} from "@/lib/resend-inbound";
import { ApiError, errorResponse, readBody } from "@/lib/http";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    const event = verifyResendEvent(await readBody(req, 65536), req.headers);
    try {
      return Response.json(await processResendNotification(event));
    } catch (e) {
      // Acknowledge permanent rejections; retain the original in the provider.
      // Outages remain retryable. No message contents are returned or logged.
      if (e instanceof ApiError && [403, 404, 409, 413, 422].includes(e.status))
        return Response.json({ ok: true, processed: false, reason: e.code });
      throw e;
    }
  } catch (e) {
    return errorResponse(e);
  }
}
