import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {
  imageTarget,
  publicImageAddress,
  jpegImage,
} from "../src/lib/product-image";

test("image retrieval rejects private networks and unsafe URL schemes", () => {
  for (const address of [
    "127.0.0.1",
    "10.0.0.1",
    "169.254.169.254",
    "192.168.1.1",
    "172.16.1.1",
    "0.0.0.0",
    "::1",
    "::ffff:127.0.0.1",
    "fc00::1",
    "fe80::1",
  ])
    assert.equal(publicImageAddress(address), false, address);
  assert.equal(publicImageAddress("8.8.8.8"), true);
  for (const url of [
    "http://example.com/photo",
    "file:///etc/passwd",
    "https://a:b@example.com/x",
    "https://example.com:8443/x",
  ])
    assert.throws(() => imageTarget(url));
  assert.equal(
    imageTarget("https://example.com/no-extension?format=webp").hostname,
    "example.com",
  );
});

test("common image formats become bounded JPEGs and invalid input is rejected", async () => {
  for (const format of [
    "png",
    "webp",
    "gif",
    "avif",
    "tiff",
    "jpeg",
  ] as const) {
    const bytes = await sharp({
      create: {
        width: 20,
        height: 10,
        channels: 4,
        background: { r: 10, g: 20, b: 30, alpha: 0.5 },
      },
    })
      .toFormat(format)
      .toBuffer();
    const converted = await jpegImage(bytes);
    const metadata = await sharp(converted).metadata();
    assert.equal(metadata.format, "jpeg");
    assert.equal(metadata.width, 20);
    assert.equal(metadata.hasAlpha, false);
  }
  await assert.rejects(jpegImage(Buffer.from("<html>not an image</html>")));
  await assert.rejects(
    jpegImage(
      Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>',
      ),
    ),
  );
});
