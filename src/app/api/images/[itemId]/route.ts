import { ImageBusyError } from "@/lib/image-work";
import { db } from "@/lib/db";
import { productJpeg } from "@/lib/product-image";
export const runtime = "nodejs";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ itemId: string }> },
) {
  const item = await db.wishlistItem.findUnique({
    where: { id: (await params).itemId },
    select: { imageUrl: true },
  });
  if (!item) return new Response(null, { status: 404 });
  try {
    const bytes = await productJpeg(item.imageUrl);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof ImageBusyError)
      return new Response(null, {
        status: 503,
        headers: { "Retry-After": "5" },
      });
    return new Response(null, { status: 422 });
  }
}
