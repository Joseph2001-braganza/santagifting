import { productJpeg } from "./product-image";
import { readFile } from "node:fs/promises";
import path from "node:path";
const localAssets = new Set([
  "/images/keyboard.svg",
  "/images/coffee.svg",
  "/images/headphones.svg",
  "/images/shoes.svg",
]);
/** Known local illustrations are trusted; remote images are bounded, checked and converted. */
export async function postcardPhoto(url: string): Promise<string> {
  if (localAssets.has(url))
    return `data:image/svg+xml;base64,${(await readFile(path.join(process.cwd(), "public", url))).toString("base64")}`;
  try {
    return `data:image/jpeg;base64,${(await productJpeg(url)).toString("base64")}`;
  } catch {
    return "";
  }
}
