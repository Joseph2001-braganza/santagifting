import { NextResponse } from "next/server";
import { brand } from "./config";
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
  ) {
    super(code);
  }
}
export function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(brand.url).origin)
    throw new ApiError(403, "INVALID_ORIGIN");
}
export function errorResponse(error: unknown) {
  if (error instanceof ApiError)
    return NextResponse.json(
      { error: error.code },
      {
        status: error.status,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  if (error instanceof SyntaxError)
    return NextResponse.json(
      { error: "INVALID_JSON" },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  if (error && typeof error === "object" && "issues" in error)
    return NextResponse.json(
      { error: "Please check the information and try again." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } },
    );
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500, headers: { "Cache-Control": "private, no-store" } },
  );
}
// Small per-process throttle for local use; use a shared edge rate limiter for multi-instance deployments.
const buckets = new Map<string, { count: number; until: number }>();
export function rateLimit(key: string, limit = 20) {
  const now = Date.now();
  for (const [k, v] of buckets) if (v.until < now) buckets.delete(k);
  const value = buckets.get(key) || { count: 0, until: now + 60000 };
  if (++value.count > limit)
    throw new ApiError(429, "Too many requests. Try again in a minute.");
  buckets.set(key, value);
}
/** Bound streamed request bodies, including requests without a Content-Length header. */
export async function readBody(request: Request, limit = 450000) {
  if (Number(request.headers.get("content-length") || 0) > limit)
    throw new ApiError(413, "PAYLOAD_TOO_LARGE");
  const reader = request.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw new ApiError(413, "PAYLOAD_TOO_LARGE");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Response payloads from providers are bounded just like incoming requests. */
export async function readResponse(response: Response, limit = 2_000_000) {
  if (Number(response.headers.get("content-length") || 0) > limit)
    throw new ApiError(413, "EMAIL_TOO_LARGE");
  const reader = response.body?.getReader();
  if (!reader) throw new ApiError(502, "EMPTY_EMAIL_RESPONSE");
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw new ApiError(413, "EMAIL_TOO_LARGE");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
