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

test("image work serializes decoding and releases the slot after errors", async () => {
  const { ImageWorkGate, ImageBusyError } =
    await import("../src/lib/image-work");
  const gate = new ImageWorkGate(1);
  let release!: () => void;
  const first = gate.run(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  let secondStarted = false;
  const second = gate.run(async () => {
    secondStarted = true;
    throw new Error("bad image");
  });
  await assert.rejects(
    gate.run(async () => {}),
    ImageBusyError,
  );
  assert.equal(secondStarted, false);
  assert.deepEqual(gate.stats(), { active: 1, queued: 1 });
  const rejected = assert.rejects(second, /bad image/);
  release();
  await first;
  await rejected;
  assert.equal(await gate.run(async () => "recovered"), "recovered");
  assert.deepEqual(gate.stats(), { active: 0, queued: 0 });
});

test("image cache shares in-flight work, enforces byte budgets, and retries failures", async () => {
  const { ImageBufferCache } = await import("../src/lib/image-work");
  const cache = new ImageBufferCache(6, 2);
  let calls = 0;
  const load = async () => {
    calls++;
    return Buffer.from("test");
  };
  await Promise.all(Array.from({ length: 12 }, () => cache.get("same", load)));
  assert.equal(calls, 1);
  assert.equal(cache.stats().coalesced, 11);
  await cache.get("same", load);
  assert.equal(calls, 1);
  await cache.get("new", load);
  assert.equal(cache.stats().entries, 1);
  assert.equal(cache.stats().bytes, 4);
  await cache.get("too-large", async () => Buffer.alloc(20));
  assert.equal(cache.stats().bytes, 4);
  await assert.rejects(
    cache.get("failure", async () => {
      throw new Error("retry me");
    }),
    /retry me/,
  );
  await cache.get("failure", load);
  assert.equal(cache.stats().pending, 0);
  assert.equal(cache.stats().bytes, 4);
});

test("image queues expire rather than retain requests forever", async () => {
  const { ImageWorkGate, ImageBusyError } =
    await import("../src/lib/image-work");
  const gate = new ImageWorkGate(1, 10);
  let release!: () => void;
  const first = gate.run(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  await assert.rejects(
    gate.run(async () => "must not run"),
    ImageBusyError,
  );
  assert.deepEqual(gate.stats(), { active: 1, queued: 0 });
  release();
  await first;
  assert.deepEqual(gate.stats(), { active: 0, queued: 0 });
});
