import { inboundSchema, processInbound, verifySignature } from "@/lib/email";
import { isDev } from "@/lib/config";
import { ApiError } from "@/lib/http";
import { readBody, errorResponse } from "@/lib/http";
export const runtime = "nodejs";
export async function POST(req: Request) {
  try {
    if (!isDev()) throw new ApiError(404, "Not found");
    const raw = await readBody(req);
    verifySignature(
      raw,
      req.headers.get("x-sleigh-timestamp"),
      req.headers.get("x-sleigh-signature"),
    );
    return Response.json(
      await processInbound(inboundSchema.parse(JSON.parse(raw))),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
