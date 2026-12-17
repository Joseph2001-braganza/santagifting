import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  parseInr,
  sanitize,
  signPayload,
  verifySignature,
  processInbound,
  type Inbound,
  type EmailForwarder,
} from "../src/lib/email";
import { db } from "../src/lib/db";
import { encrypt, hash, opaqueCode, passwordHash } from "../src/lib/crypto";

test("amount parsing handles Indian grouping, HTML and rejects ambiguity", () => {
  assert.equal(parseInr("Gift card INR 1,20,000"), 120000);
  assert.equal(parseInr("<b>Rs. 500</b>"), 500);
  assert.equal(parseInr("&#8377; 250.00"), 250);
  assert.equal(parseInr("₹500 and INR 500"), 500);
  assert.throws(() => parseInr("INR 100 and INR 500"));
  assert.throws(() => parseInr("₹0"));
  assert.throws(() => parseInr("INR 12.50"));
});
test("gift claim codes, private email and links are redacted", () => {
  const result = sanitize(
    "<b>Thanks</b> ABCD-EFGHIJ-KLMN https://amazon.in/claim?code=ABCD a@example.com",
  );
  assert(!result.includes("ABCD"));
  assert(!result.includes("amazon"));
  assert(!result.includes("@"));
  assert(!result.includes("<b>"));
});
test("webhook signature requires authentic, fresh request bytes", () => {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const raw = '{"gift":500}';
  const sig = signPayload(raw, timestamp);
  assert.doesNotThrow(() => verifySignature(raw, timestamp, sig));
  assert.throws(() => verifySignature(raw + " ", timestamp, sig));
  assert.throws(() => verifySignature(raw, "1", sig));
  assert.throws(() => verifySignature(raw, "NaN", sig));
  assert.throws(() => verifySignature(raw, timestamp, null));
});
test("real relay transaction: spoof rejection, retry, lock, concurrent duplicates, bonus and sanitized metadata", async () => {
  const id = `test_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  const user = await db.user.create({
    data: {
      username: id,
      name: "Test Owner",
      emailVerified: true,
      emailEncrypted: encrypt(`${id}@example.com`),
      emailHash: hash(`${id}@example.com`),
      passwordHash: passwordHash("test-password-123"),
      wishlist: {
        create: {
          items: {
            create: {
              title: "Test Wish",
              category: "TEST",
              targetInr: 1000,
              note: "Test note",
              amazonUrl: "https://www.amazon.in/",
              imageUrl: "/images/keyboard.svg",
              relayCode: opaqueCode(),
            },
          },
        },
      },
    },
    include: { wishlist: { include: { items: true } } },
  });
  const item = user.wishlist!.items[0];
  const make = (amount: number): Inbound => ({
    messageId: randomUUID(),
    to: `gift-${item.relayCode}@${process.env.RELAY_DOMAIN || "gifts.sleighmail.in"}`,
    fromDomain: "gc.email.amazon.in",
    authentication: {
      spf: "pass",
      dkim: "pass",
      dmarc: "pass",
      dkimDomain: "gc.email.amazon.in",
    },
    text: `Amazon Gift Card INR ${amount}. Claim code ABCD-EFGHIJ-KLMN`,
    senderAlias: "Secret Santa",
    note: "Enjoy! ABCD-EFGHIJ-KLMN",
    subject: "Gift",
  });
  let forwards = 0;
  const forwarder: EmailForwarder = {
    async forward(input) {
      assert.equal(input.to, `${id}@example.com`);
      assert(input.email.text.includes("ABCD-EFGHIJ-KLMN"));
      forwards++;
    },
  };
  try {
    const spam = make(5000);
    spam.authentication.dkim = "fail";
    await assert.rejects(
      () => processInbound(spam, forwarder),
      /DKIM_VERIFICATION_FAILED/,
    );
    assert.equal(forwards, 0);
    assert.equal(
      (await db.wishlistItem.findUniqueOrThrow({ where: { id: item.id } }))
        .fundedInr,
      0,
    );
    const first = make(500);
    await processInbound(first, forwarder);
    await processInbound(first, forwarder);
    assert.equal(forwards, 1);
    await assert.rejects(() =>
      processInbound(make(500), {
        async forward() {
          throw new Error("provider outage");
        },
      }),
    );
    assert.equal(
      (await db.wishlistItem.findUniqueOrThrow({ where: { id: item.id } }))
        .fundedInr,
      500,
    );
    const finish = make(500);
    await Promise.all([
      processInbound(finish, forwarder),
      processInbound(finish, forwarder),
    ]);
    const funded = await db.wishlistItem.findUniqueOrThrow({
      where: { id: item.id },
    });
    assert.equal(funded.fundedInr, 1000);
    assert.equal(funded.state, "FUNDED_LOCKED");
    await processInbound(make(250), forwarder);
    const last = await db.wishlistItem.findUniqueOrThrow({
      where: { id: item.id },
      include: { contributions: true },
    });
    assert.equal(last.fundedInr, 1250);
    assert.equal(last.contributions.length, 3);
    assert(last.contributions.some((c) => c.overfunded));
    assert(
      last.contributions.every((c) => !JSON.stringify(c).includes("ABCD")),
    );
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
