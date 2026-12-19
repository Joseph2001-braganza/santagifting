import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID, generateKeyPairSync } from "node:crypto";
import { Webhook } from "svix";
import { dkimSign } from "mailauth/lib/dkim/sign";
import { dkimVerify } from "mailauth/lib/dkim/verify";
import {
  verifyResendEvent,
  verifyAmazonOriginal,
} from "../src/lib/resend-inbound";
import { giftIntentInput } from "../src/lib/gift-intents";
import { safeReturnPath } from "../src/lib/return-path";
import { isAdminUser } from "../src/lib/admin";
import { giftFingerprint } from "../src/lib/email";
import { readBody } from "../src/lib/http";

test("sender cannot inject ownership, status, relay or extra fields into a gift", () => {
  const input = {
    itemId: "coffee",
    amountInr: 500,
    anonymous: true,
    requestKey: randomUUID(),
  };
  assert(giftIntentInput.safeParse(input).success);
  for (const extra of [
    { senderId: "admin" },
    { status: "DELIVERED" },
    { relayCode: "mine" },
    { verifiedAt: new Date() },
  ])
    assert(!giftIntentInput.safeParse({ ...input, ...extra }).success);
  for (const amountInr of [0, -1, 1.5, 5001])
    assert(!giftIntentInput.safeParse({ ...input, amountInr }).success);
});
test("admin permission depends on verified immutable account ID, never handle or client input", () => {
  assert(isAdminUser({ id: "trusted", emailVerified: true }, "trusted"));
  assert(!isAdminUser({ id: "trusted", emailVerified: false }, "trusted"));
  assert(!isAdminUser({ id: "other", emailVerified: true }, "trusted"));
  assert(!isAdminUser({ id: "trusted", emailVerified: true }, ""));
  assert(!isAdminUser(null, "trusted"));
});
test("auth return links cannot redirect to another website", () => {
  for (const url of [
    "https://evil.example/",
    "//evil.example/",
    "javascript:alert(1)",
    "/admin?role=admin",
  ])
    assert.equal(safeReturnPath(url), "/dashboard");
  assert.equal(
    safeReturnPath("/wish/coffee?gift=coffee"),
    "/wish/coffee?gift=coffee",
  );
});
test("Resend signature uses raw bytes and rejects changed or unsigned notifications", () => {
  const secret = `whsec_${randomBytes(32).toString("base64")}`;
  const wh = new Webhook(secret);
  const id = `msg_${randomUUID()}`;
  const now = new Date();
  const raw = JSON.stringify({
    type: "email.received",
    data: { email_id: randomUUID() },
  });
  const headers = new Headers({
    "svix-id": id,
    "svix-timestamp": String(Math.floor(now.getTime() / 1000)),
    "svix-signature": wh.sign(id, now, raw),
  });
  assert.equal(
    (verifyResendEvent(raw, headers, secret) as { type: string }).type,
    "email.received",
  );
  assert.throws(() => verifyResendEvent(raw + " ", headers, secret));
  assert.throws(() => verifyResendEvent(raw, new Headers(), secret));
});
test("card fingerprint requires one explicit claim code and never returns it", () => {
  assert.throws(() => giftFingerprint("Amazon gift card INR 500"));
  assert.throws(() =>
    giftFingerprint("Claim code ABCD-AAAAAA-KLMN. Claim code ABCD-BBBBBB-KLMN"),
  );
  const fp = giftFingerprint("Claim code ABCD-EFGHIJ-KLMN");
  assert.equal(fp.length, 64);
  assert(!fp.includes("ABCD"));
});
test("request bodies are bounded even without Content-Length", async () => {
  const r = new Request("http://localhost/", {
    method: "POST",
    body: "x".repeat(100),
  });
  await assert.rejects(readBody(r, 50), /PAYLOAD_TOO_LARGE/);
});
test("email authentication library verifies original signed content using a known test key", async () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const key = publicKey
    .export({ type: "spki", format: "der" })
    .toString("base64");
  const raw =
    "From: Amazon <gift@example.test>\r\nTo: gift-test@relay.test\r\nSubject: Gift\r\nMessage-ID: <test@example.test>\r\nDate: Sat, 19 Dec 2026 10:00:00 +0000\r\n\r\nAmazon gift card INR 500. Claim code ABCD-EFGHIJ-KLMN\r\n";
  const signed = await dkimSign(raw, {
    headerList: ["from", "to", "subject", "message-id", "date"],
    signatureData: [
      {
        signingDomain: "example.test",
        selector: "test",
        privateKey: privateKey
          .export({ type: "pkcs8", format: "pem" })
          .toString(),
      },
    ],
  });
  assert.equal(signed.errors.length, 0);
  const result = await dkimVerify(signed.signatures + raw, {
    strict: true,
    resolver: async () => [[`v=DKIM1; k=rsa; p=${key}`]],
  });
  assert(result.results.some((r) => r.status.result === "pass"));
  const before = process.env.ALLOWED_AMAZON_DOMAINS;
  process.env.ALLOWED_AMAZON_DOMAINS = "example.test";
  const verify: typeof dkimVerify = (value, options) =>
    dkimVerify(value, {
      ...options,
      resolver: async () => [[`v=DKIM1; k=rsa; p=${key}`]],
    });
  try {
    const original = Buffer.from(signed.signatures + raw);
    assert.equal(
      await verifyAmazonOriginal(
        original,
        "gift-test@relay.test",
        "<test@example.test>",
        verify,
      ),
      "example.test",
    );
    await assert.rejects(
      verifyAmazonOriginal(
        original,
        "gift-other@relay.test",
        "<test@example.test>",
        verify,
      ),
      /ENVELOPE_MISMATCH/,
    );
    await assert.rejects(
      verifyAmazonOriginal(
        Buffer.from(signed.signatures + raw.replace("INR 500", "INR 900")),
        "gift-test@relay.test",
        "<test@example.test>",
        verify,
      ),
      /AUTHENTICATION_FAILED/,
    );
  } finally {
    if (before === undefined) delete process.env.ALLOWED_AMAZON_DOMAINS;
    else process.env.ALLOWED_AMAZON_DOMAINS = before;
  }
});
