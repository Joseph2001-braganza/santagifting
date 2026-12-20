import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { encrypt, hash, opaqueCode } from "../src/lib/crypto";
import {
  changeAdminGift,
  notifyGiftMismatch,
  adminGiftChange,
} from "../src/lib/admin-gift-actions";
test("admin correction is audited, cannot credit money, cannot edit processing gifts; archive is reversible", async () => {
  const tag = randomUUID().slice(0, 8);
  const user = await db.user.create({
    data: {
      username: `qa_admin_${tag}`,
      name: "QA sender",
      emailVerified: true,
      emailHash: hash(tag),
      emailEncrypted: encrypt("sender@example.invalid"),
      passwordHash: "unused",
      wishlist: {
        create: {
          items: {
            create: {
              title: "Test wish",
              category: "TEST",
              note: "QA",
              imageUrl: "/images/coffee.svg",
              amazonUrl: "https://www.amazon.in/",
              targetInr: 1000,
              relayCode: opaqueCode(),
            },
          },
        },
      },
    },
    include: { wishlist: { include: { items: true } } },
  });
  const item = user.wishlist!.items[0];
  const gift = await db.giftIntent.create({
    data: {
      senderId: user.id,
      itemId: item.id,
      relayCode: opaqueCode(),
      requestKey: randomUUID(),
      amountInr: 20,
      observedAmountInr: 15,
      failureCode: "GIFT_AMOUNT_MISMATCH",
      status: "NEEDS_REVIEW",
    },
  });
  const env = {
    key: process.env.RESEND_API_KEY,
    from: process.env.FORWARD_FROM,
  };
  try {
    const correction = (
      amountInr: number,
      updatedAt = gift.updatedAt.toISOString(),
    ) =>
      adminGiftChange.parse({
        action: "correct_amount",
        amountInr,
        reason: "Match verified Amazon email",
        updatedAt,
      });
    await assert.rejects(
      changeAdminGift(user.id, gift.id, correction(18)),
      /authenticated email/,
    );
    process.env.RESEND_API_KEY = "test-key";
    process.env.FORWARD_FROM = "QA <gifts@example.invalid>";
    let sent = 0;
    const fakeSend: typeof fetch = async (_url, options) => {
      sent++;
      const body = JSON.parse(options!.body as string);
      assert.deepEqual(body.to, ["sender@example.invalid"]);
      assert.match(body.text, /₹20/);
      assert.match(body.text, /₹15/);
      assert.match(body.text, /do not buy another card/i);
      return new Response(JSON.stringify({ id: "test" }), { status: 200 });
    };
    await notifyGiftMismatch(user.id, gift.id, fakeSend);
    assert.equal(sent, 1);
    await changeAdminGift(user.id, gift.id, correction(15));
    let updated = await db.giftIntent.findUniqueOrThrow({
      where: { id: gift.id },
    });
    assert.equal(updated.amountInr, 15);
    assert.equal(updated.status, "AWAITING_EMAIL");
    assert.equal(
      (await db.wishlistItem.findUniqueOrThrow({ where: { id: item.id } }))
        .fundedInr,
      0,
    );
    assert.equal(
      await db.contribution.count({ where: { giftIntentId: gift.id } }),
      0,
    );
    await assert.rejects(
      notifyGiftMismatch(user.id, gift.id, fakeSend),
      /verified amount mismatch/,
    );
    assert.equal(sent, 1);
    await assert.rejects(
      changeAdminGift(
        user.id,
        gift.id,
        correction(15, gift.updatedAt.toISOString()),
      ),
      /Refresh/,
    );
    for (const action of ["archive", "restore"] as const) {
      await changeAdminGift(
        user.id,
        gift.id,
        adminGiftChange.parse({
          action,
          reason: "QA view change",
          updatedAt: updated.updatedAt.toISOString(),
        }),
      );
      updated = await db.giftIntent.findUniqueOrThrow({
        where: { id: gift.id },
      });
      assert.equal(!!updated.archivedAt, action === "archive");
    }
    await db.giftIntent.update({
      where: { id: gift.id },
      data: { status: "FORWARDING", verifiedAt: new Date() },
    });
    updated = await db.giftIntent.findUniqueOrThrow({ where: { id: gift.id } });
    await assert.rejects(
      changeAdminGift(
        user.id,
        gift.id,
        correction(15, updated.updatedAt.toISOString()),
      ),
      /cannot be edited/,
    );
    assert((await db.adminAudit.count({ where: { actorId: user.id } })) >= 4);
  } finally {
    if (env.key === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = env.key;
    if (env.from === undefined) delete process.env.FORWARD_FROM;
    else process.env.FORWARD_FROM = env.from;
    await db.adminAudit.deleteMany({ where: { actorId: user.id } });
    await db.giftIntent.delete({ where: { id: gift.id } });
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
