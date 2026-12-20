import { browseWishes } from "@/lib/wishlist";
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const filter = params.get("filter") || "open";
  const page = Number(params.get("page") || 1);
  if (
    !["all", "open", "granted"].includes(filter) ||
    !Number.isInteger(page) ||
    page < 1 ||
    page > 10000
  )
    return Response.json({ error: "Invalid page or filter" }, { status: 400 });
  return Response.json(await browseWishes(filter, page), {
    headers: { "Cache-Control": "no-store" },
  });
}
