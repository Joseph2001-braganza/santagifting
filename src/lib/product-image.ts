import { lookup } from "node:dns/promises";
import { request } from "node:https";
import ipaddr from "ipaddr.js";
import sharp from "sharp";
import { imageWork } from "./image-work";

// Avoid retaining native pixel buffers and large thread pools on the small instance.
sharp.cache(false);
sharp.concurrency(1);

const MAX_BYTES = 5 * 1024 * 1024;
export function publicImageAddress(address: string) {
  try {
    return ipaddr.process(address).range() === "unicast";
  } catch {
    return false;
  }
}
export function imageTarget(input: string) {
  const target = new URL(input);
  if (
    target.protocol !== "https:" ||
    target.username ||
    target.password ||
    (target.port && target.port !== "443")
  )
    throw new Error("Use a public HTTPS image link.");
  return target;
}
export async function jpegImage(bytes: Buffer) {
  return imageWork.transforms.run(() => convertJpeg(bytes));
}
async function convertJpeg(bytes: Buffer) {
  const image = sharp(bytes, { limitInputPixels: 16000000, animated: false });
  const metadata = await image.metadata();
  if (
    !["jpeg", "png", "webp", "gif", "heif", "avif", "tiff"].includes(
      metadata.format || "",
    )
  )
    throw new Error("Unsupported image format.");
  return image
    .rotate()
    .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#fff5e3" })
    .jpeg({ quality: 82 })
    .timeout({ seconds: 4 })
    .toBuffer();
}
async function download(
  target: URL,
  signal: AbortSignal,
): Promise<{ bytes: Buffer } | { redirect: string }> {
  const addresses = await Promise.race([
    lookup(target.hostname.replace(/^\[|\]$/g, ""), { all: true, family: 4 }),
    new Promise<never>((_, reject) =>
      signal.addEventListener(
        "abort",
        () => reject(new Error("Image timed out.")),
        { once: true },
      ),
    ),
  ]);
  if (
    !addresses.length ||
    addresses.some((value) => !publicImageAddress(value.address))
  )
    throw new Error("Image host is not public.");
  const address = addresses[0];
  // Pin the checked DNS result to the connection, preventing DNS rebinding.
  return new Promise((resolve, reject) => {
    const req = request(
      target,
      {
        signal,
        agent: false,
        family: 4,
        lookup: (_hostname, _options, callback) =>
          callback(null, address.address, 4),
        headers: { Accept: "image/*", "User-Agent": "DearWish-Image/1.0" },
      },
      (response) => {
        if (
          [301, 302, 303, 307, 308].includes(response.statusCode || 0) &&
          response.headers.location
        ) {
          const redirect = response.headers.location;
          response.destroy();
          resolve({ redirect });
          return;
        }
        if (
          response.statusCode !== 200 ||
          Number(response.headers["content-length"] || 0) > MAX_BYTES
        ) {
          response.destroy();
          reject(new Error("Image could not be loaded or exceeds 5 MB."));
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            response.destroy(new Error("Image exceeds 5 MB."));
            return;
          }
          chunks.push(chunk);
        });
        response.on("error", reject);
        response.on("end", () => resolve({ bytes: Buffer.concat(chunks) }));
      },
    );
    req.on("error", reject);
    req.end();
  });
}
export async function productJpeg(url: string) {
  return imageWork.products.get(url, async () => {
    let target = imageTarget(url);
    const signal = AbortSignal.timeout(10000);
    for (let redirects = 0; redirects <= 3; redirects++) {
      const result = await download(target, signal);
      if ("redirect" in result) {
        target = imageTarget(new URL(result.redirect, target).href);
        continue;
      }
      return jpegImage(result.bytes);
    }
    throw new Error("Too many image redirects.");
  });
}
