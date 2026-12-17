import { readFile } from "node:fs/promises";
import path from "node:path";
const localAssets = new Set([
  "/images/keyboard.svg",
  "/images/coffee.svg",
  "/images/headphones.svg",
  "/images/shoes.svg",
]);
const trustedHosts = new Set([
  "m.media-amazon.com",
  "images-na.ssl-images-amazon.com",
  "images-eu.ssl-images-amazon.com",
  "images.unsplash.com",
  "images.pexels.com",
]);
/** Fixed hosts, no redirects, raster MIME types, bounded response and deadline. Never fetch arbitrary internal addresses. */
export async function postcardPhoto(url: string): Promise<string> {
  if (localAssets.has(url))
    return `data:image/svg+xml;base64,${(await readFile(path.join(process.cwd(), "public", url))).toString("base64")}`;
  try {
    const target = new URL(url);
    if (
      target.protocol !== "https:" ||
      target.port ||
      target.username ||
      target.password ||
      !trustedHosts.has(target.hostname)
    )
      return "";
    const response = await fetch(target, {
      redirect: "error",
      signal: AbortSignal.timeout(5000),
    });
    const mime = response.headers.get("content-type")?.split(";")[0];
    if (
      !response.ok ||
      !mime ||
      !["image/png", "image/jpeg", "image/webp"].includes(mime) ||
      Number(response.headers.get("content-length") || 0) > 2000000
    ) {
      await response.body?.cancel();
      return "";
    }
    const reader = response.body?.getReader();
    if (!reader) return "";
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 2000000) {
        await reader.cancel();
        return "";
      }
      chunks.push(value);
    }
    return `data:${mime};base64,${Buffer.concat(chunks).toString("base64")}`;
  } catch {
    return "";
  }
}
