import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";
import { itemInput } from "../src/lib/validation";
import { wishMonth, wishAmountStatus } from "../src/lib/wish-policy";
import { createMonthlyWish } from "../src/lib/create-wish";
const input = {
  title: "Coffee filter",
  category: "Coffee",
  imageUrl: "https://example.com/filter.jpg",
  targetInr: 5000,
  note: "For my morning coffee",
  amazonUrl: "https://www.amazon.in/dp/example",
};
test("wish prices reject over-limit, negative and fractional amounts", () => {
  assert.equal(itemInput.safeParse(input).success, true);
  for (const targetInr of [5001, 0, -1, 1.5])
    assert.equal(itemInput.safeParse({ ...input, targetInr }).success, false);
  assert.match(wishAmountStatus(5001), /5,000/);
});
test("monthly quota switches at midnight in India, including year rollover", () => {
  assert.equal(wishMonth(new Date("2026-12-31T18:29:59Z")).key, "2026-12");
  const month = wishMonth(new Date("2026-12-31T18:30:00Z"));
  assert.equal(month.key, "2027-01");
  assert.equal(month.start.toISOString(), "2026-12-31T18:30:00.000Z");
  assert.equal(month.end.toISOString(), "2027-01-31T18:30:00.000Z");
});
test("quota survives duplicate requests, permits a new month, and respects existing wishes", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sleigh-quota-"));
  const url = `file:${join(dir, "test.db")}`;
  writeFileSync(join(dir, "test.db"), "");
  execFileSync("node_modules/.bin/prisma", ["db", "push", "--skip-generate"], {
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
  const client = new PrismaClient({ datasources: { db: { url } } });
  try {
    const owner = await client.user.create({
      data: {
        username: "quota",
        name: "Quota",
        emailEncrypted: "test",
        emailHash: "test",
        passwordHash: "test",
        wishlist: { create: {} },
      },
      include: { wishlist: true },
    });
    const id = owner.wishlist!.id;
    const now = new Date();
    const results = await Promise.allSettled([
      createMonthlyWish(client, id, input, now),
      createMonthlyWish(client, id, input, now),
    ]);
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
    assert.equal(await client.wishlistItem.count(), 1);
    await assert.rejects(
      createMonthlyWish(client, id, input, now),
      /One wish per month/,
    );
    await client.wishlist.update({
      where: { id },
      data: { lastWishMonth: null },
    });
    await assert.rejects(
      createMonthlyWish(client, id, input, now),
      /One wish per month/,
    );
    const next = new Date(wishMonth(now).end.getTime() + 1000);
    await createMonthlyWish(client, id, input, next);
    assert.equal(await client.wishlistItem.count(), 2);
  } finally {
    await client.$disconnect();
    rmSync(dir, { recursive: true, force: true });
  }
});
