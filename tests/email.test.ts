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
  giftFingerprint,
  type Inbound,
  type EmailForwarder,
} from "../src/lib/email";
import { db } from "../src/lib/db";
import { createGiftIntent } from "../src/lib/gift-intents";
import { giftIntentInput } from "../src/lib/gift-intents";
import { notifySenderDelivered } from "../src/lib/sender-notification";
import { browseWishes, getWishlist } from "../src/lib/wishlist";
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
test("Amazon Pay card value is distinct from footer limits", () => {
  assert.equal(
    parseInr(
      "You’ve received a ₹15.00 Amazon Pay Gift Card. Terms: maximum INR 10,000.",
    ),
    15,
  );
  assert.equal(
    parseInr(
      "You've received a <b>&#8377;15.00</b> Amazon Pay Gift Card. INR 500 limit.",
    ),
    15,
  );
  assert.throws(() =>
    parseInr(
      "You've received a ₹15.00 Amazon Pay Gift Card. You've received a ₹20.00 Amazon Pay Gift Card.",
    ),
  );
  assert.throws(() =>
    parseInr("You've received a ₹15.50 Amazon Pay Gift Card. INR 500 limit."),
  );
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
test("verified sender mapping, amount checking, duplicate cards and delivery retries", async () => {
  const id = `test_${randomUUID().replaceAll("-", "").slice(0, 12)}`;
  const owner = await db.user.create({
    data: {
      username: id,
      name: "Private Recipient",
      emailVerified: true,
      emailEncrypted: encrypt(`${id}@example.com`),
      emailHash: hash(`${id}@example.com`),
      passwordHash: passwordHash("test-password-123"),
      wishlist: {
        create: {
          items: {
            create: {
              title: "Test wish",
              category: "TEST",
              targetInr: 1000,
              note: "Test",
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
  const sender = await db.user.create({
    data: {
      username: `s_${id}`,
      name: "Private Sender",
      emailVerified: true,
      emailEncrypted: encrypt(`s_${id}@example.com`),
      emailHash: hash(`s_${id}@example.com`),
      passwordHash: passwordHash("test-password-123"),
    },
  });
  const item = owner.wishlist!.items[0];
  const input = () =>
    giftIntentInput.parse({
      itemId: item.id,
      amountInr: 500,
      anonymous: true,
      publicNote: "Enjoy! <script>bad</script>",
      requestKey: randomUUID(),
    });
  const make = (
    relayCode: string,
    amount = 500,
    code = `${opaqueCode().slice(0, 4)}-${opaqueCode().slice(0, 6)}-${opaqueCode().slice(0, 4)}`,
  ): Inbound => ({
    messageId: randomUUID(),
    to: `gift-${relayCode}@${process.env.RELAY_DOMAIN || "gifts.sleighmail.in"}`,
    fromDomain: "gc.email.amazon.in",
    authentication: {
      spf: "pass",
      dkim: "pass",
      dmarc: "pass",
      dkimDomain: "gc.email.amazon.in",
    },
    text: `Amazon.in Gift Card INR ${amount}. Claim code ${code.toUpperCase()}`,
    senderAlias: "Do not publish this identity",
    note: "Do not publish this private email note",
    subject: "Gift",
  });
  let forwards = 0;
  const forwarder: EmailForwarder = {
    async forward(value) {
      assert.equal(value.to, `${id}@example.com`);
      assert.match(
        `${value.email.text} ${value.email.html || ""}`,
        /Claim code/,
      );
      forwards++;
      return { id: randomUUID() };
    },
  };
  try {
    await assert.rejects(
      createGiftIntent({ ...sender, emailVerified: false }, input()),
      /Verify your email/,
    );
    await assert.rejects(createGiftIntent(owner, input()), /someone else/);
    await assert.rejects(
      createGiftIntent(sender, { ...input(), itemId: "coffee' OR 1=1 --" }),
      /Wish not found/,
    );
    const firstInput = { ...input(), amountInr: 250 };
    const [first, repeated] = await Promise.all([
      createGiftIntent(sender, firstInput),
      createGiftIntent(sender, firstInput),
    ]);
    assert.equal(first.id, repeated.id);
    const second = await createGiftIntent(sender, input());
    assert.notEqual(first.relayCode, second.relayCode);
    assert(first.relayCode.length >= 32);
    assert.equal(
      (await db.wishlistItem.findUniqueOrThrow({ where: { id: item.id } }))
        .fundedInr,
      0,
    );
    const spam = make(first.relayCode);
    spam.authentication.dkim = "fail";
    await assert.rejects(
      processInbound(spam, forwarder),
      /DKIM_VERIFICATION_FAILED/,
    );
    const receipt = make(first.relayCode);
    receipt.html = `<p>You’ve received a ₹500.00 Amazon Pay Gift Card.</p><p>${receipt.text}</p><p>Terms limit: INR 10,000</p>`;
    receipt.text = "Please view this email in an HTML-capable email client.";
    await processInbound(receipt, forwarder);
    await processInbound(receipt, forwarder);
    assert.equal(forwards, 1);
    assert.equal(
      (await db.wishlistItem.findUniqueOrThrow({ where: { id: item.id } }))
        .fundedInr,
      500,
    );
    const forwarded = await db.giftIntent.findUniqueOrThrow({
      where: { id: first.id },
    });
    assert.equal(forwarded.status, "FORWARDED");
    assert.equal(forwarded.amountInr, 250);
    assert.equal(forwarded.observedAmountInr, 500);
    assert(forwarded.verifiedAt);
    assert(forwarded.forwardedAt);
    const replay = {
      ...receipt,
      messageId: randomUUID(),
      to: `gift-${second.relayCode}@${process.env.RELAY_DOMAIN || "gifts.sleighmail.in"}`,
    };
    await assert.rejects(
      processInbound(replay, forwarder),
      /GIFT_ALREADY_RECORDED/,
    );
    const finish = make(second.relayCode);
    await assert.rejects(
      processInbound(finish, {
        async forward() {
          throw new Error("provider outage");
        },
      }),
      /EMAIL_FORWARD_FAILED/,
    );
    assert.equal(
      (await db.wishlistItem.findUniqueOrThrow({ where: { id: item.id } }))
        .fundedInr,
      500,
    );
    // Concurrent retries count the intent once; the provider receives a stable idempotency key.
    const keys = new Set<string>();
    const retryForwarder: EmailForwarder = {
      async forward(value) {
        keys.add(value.idempotencyKey);
        return { id: "provider-second" };
      },
    };
    await Promise.all([
      processInbound(finish, retryForwarder),
      processInbound(finish, retryForwarder),
    ]);
    assert.equal(keys.size, 1);
    const funded = await db.wishlistItem.findUniqueOrThrow({
      where: { id: item.id },
      include: { contributions: true },
    });
    assert.equal(funded.fundedInr, 1000);
    assert.equal(funded.state, "FUNDED_LOCKED");
    assert.equal(funded.contributions.length, 2);
    assert(funded.contributions.every((c) => c.senderAlias === "Secret Santa"));
    assert(funded.contributions.every((c) => !c.message.includes("<script>")));
    await db.wishlistItem.createMany({
      data: Array.from({ length: 7 }, (_, index) => ({
        wishlistId: owner.wishlist!.id,
        title: `Page test ${index}`,
        category: "TEST",
        targetInr: 10,
        note: "Test",
        amazonUrl: "https://www.amazon.in/",
        imageUrl: "/images/keyboard.svg",
        relayCode: opaqueCode(),
        updatedAt: new Date(Date.now() + 60000 + index),
      })),
    });
    const firstPage = await browseWishes("open", 1);
    const secondPage = await browseWishes("open", 2);
    assert.equal(firstPage.letters.length, 6);
    assert(
      firstPage.letters.every(
        (letter) => letter.item.state === "ACTIVE" && !letter.item.manualLocked,
      ),
    );
    assert(
      !secondPage.letters.some((letter) =>
        firstPage.letters.some((first) => first.item.id === letter.item.id),
      ),
    );
    assert.equal(firstPage.letters[0].item.title, "Page test 6");
    const browse = await browseWishes("granted");
    assert(browse.letters.length <= 6);
    const browseJson = JSON.stringify(browse);
    assert(!browseJson.includes(owner.emailEncrypted));
    assert(!browseJson.includes(first.relayCode));
    const oldKey = process.env.RESEND_API_KEY;
    const oldFrom = process.env.FORWARD_FROM;
    process.env.RESEND_API_KEY = "test-key";
    process.env.FORWARD_FROM = "gifts@example.com";
    let notices = 0;
    const mockSend: typeof fetch = async (_url, init) => {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.to, `s_${id}@example.com`);
      assert(!body.text.includes("Claim code"));
      assert(!body.text.includes(`${id}@example.com`));
      notices++;
      return Response.json({ id: "notice" });
    };
    try {
      await notifySenderDelivered("provider-second", mockSend);
      assert.equal(notices, 0);
      await db.giftIntent.update({
        where: { id: second.id },
        data: { deliveredAt: new Date() },
      });
      await assert.rejects(
        notifySenderDelivered(
          "provider-second",
          async () => new Response(null, { status: 503 }),
        ),
        /SENDER_NOTIFICATION_FAILED/,
      );
      await notifySenderDelivered("provider-second", mockSend);
      await notifySenderDelivered("provider-second", mockSend);
      assert.equal(notices, 1);
    } finally {
      if (oldKey === undefined) delete process.env.RESEND_API_KEY;
      else process.env.RESEND_API_KEY = oldKey;
      if (oldFrom === undefined) delete process.env.FORWARD_FROM;
      else process.env.FORWARD_FROM = oldFrom;
    }
    const publicWish = JSON.stringify(await getWishlist(id));
    for (const secret of [
      sender.id,
      sender.username,
      sender.name,
      first.relayCode,
      first.id,
      sender.emailEncrypted,
      "Do not publish",
      "Claim code",
    ]) {
      assert(!publicWish.includes(secret), `public data exposed private field`);
    }
    assert.equal(
      giftFingerprint("Claim code ABCD-EFGHIJ-KLMN"),
      giftFingerprint("claim code ABCDEFGHIJKLMN"),
    );
  } finally {
    await db.giftIntent.deleteMany({ where: { senderId: sender.id } });
    await db.user.deleteMany({ where: { id: { in: [owner.id, sender.id] } } });
    await db.$disconnect();
  }
});

test("explicit gift formats support entities and labels while unknown or conflicting values are rejected", () => {
  for (const body of [
    "You've received a Rs. 15.00 Amazon Pay Gift Card",
    "You&rsquo;ve received a &#x20b9;15.00 Amazon Pay Gift Card",
    "Amazon.in Gift Card worth INR 15",
    "Gift Card Value: ₹15.00",
    "Amount of your Amazon Pay Gift Card: INR 15",
  ])
    assert.equal(parseInr(body + ". Terms: INR 10,000 maximum", true), 15);
  assert.throws(() =>
    parseInr("Gift Card Value: ₹15. Gift Card Amount: INR 20", true),
  );
  assert.throws(() => parseInr("Terms: INR 15 maximum", true));
  assert.throws(() => parseInr("Gift Card Amount: INR 1,2,3", true));
  assert.throws(() => parseInr("Gift Card Amount: ₹15.50", true));
});

test("verified-notification failures are retained as safe admin diagnostics", async () => {
  const { processResendNotification } =
    await import("../src/lib/resend-inbound");
  const { ApiError } = await import("../src/lib/http");
  const id = randomUUID();
  const messageHash = hash(id);
  const event = { type: "email.received", data: { email_id: id } };
  try {
    await assert.rejects(
      processResendNotification(event, async () => {
        throw new ApiError(422, "UNSUPPORTED_GIFT_FORMAT");
      }),
      /UNSUPPORTED_GIFT_FORMAT/,
    );
    await assert.rejects(
      processResendNotification(event, async () => {
        throw new Error("private email and claim code must not be logged");
      }),
      /private email/,
    );
    const rows = await db.rejectedEmailLog.findMany({
      where: { messageHash },
      orderBy: { receivedAt: "asc" },
    });
    assert.equal(rows.length, 2);
    assert(rows.some((row) => row.reason === "UNSUPPORTED_GIFT_FORMAT"));
    assert(rows.some((row) => row.reason === "EMAIL_PROCESSING_FAILED"));
    assert(!JSON.stringify(rows).includes("private email"));
  } finally {
    await db.rejectedEmailLog.deleteMany({ where: { messageHash } });
    await db.$disconnect();
  }
});
