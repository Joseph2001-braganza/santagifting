import "dotenv/config";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db";
import { encrypt, hash, opaqueCode, passwordHash } from "../src/lib/crypto";
import { createGiftIntent, giftIntentInput } from "../src/lib/gift-intents";
const target = process.env.TEST_APP_URL;
// Explicit local-only integration test. Start the server with ADMIN_USER_IDS=qa_review_admin.
test(
  "HTTP access controls, private serialization and gift creation guards",
  { skip: !target },
  async () => {
    const url = new URL(target!);
    assert(["localhost", "127.0.0.1"].includes(url.hostname));
    const tag = randomUUID().replaceAll("-", "").slice(0, 8);
    const create = async (role: string, id?: string) =>
      db.user.create({
        data: {
          ...(id ? { id } : {}),
          username: `qa_${role}_${tag}`,
          name: `QA ${role}`,
          emailVerified: true,
          emailEncrypted: encrypt(`${role}-${tag}@example.invalid`),
          emailHash: hash(`${role}-${tag}@example.invalid`),
          passwordHash: passwordHash("Review-test-password-123"),
          wishlist: { create: {} },
        },
        include: { wishlist: true },
      });
    const admin = await create("admin", "qa_review_admin"),
      sender = await create("sender"),
      recipient = await create("owner"),
      other = await create("other");
    const cookie = async (id: string) => {
      const token = randomUUID();
      await db.session.create({
        data: {
          userId: id,
          tokenHash: hash(token),
          expiresAt: new Date(Date.now() + 3600000),
        },
      });
      return `sleigh_session=${token}`;
    };
    const adminCookie = await cookie(admin.id),
      senderCookie = await cookie(sender.id),
      otherCookie = await cookie(other.id);
    const item = await db.wishlistItem.create({
      data: {
        wishlistId: recipient.wishlist!.id,
        title: "QA private gift",
        category: "QA",
        targetInr: 1000,
        note: "Fictional test data",
        amazonUrl: "https://www.amazon.in/",
        imageUrl: "/images/coffee.svg",
        relayCode: opaqueCode(),
      },
    });
    const gift = await createGiftIntent(
      sender,
      giftIntentInput.parse({
        itemId: item.id,
        amountInr: 500,
        requestKey: randomUUID(),
      }),
    );
    const request = (
      path: string,
      cookie?: string,
      options: RequestInit = {},
    ) =>
      fetch(new URL(path, url), {
        redirect: "manual",
        ...options,
        headers: { ...(cookie ? { Cookie: cookie } : {}), ...options.headers },
      });
    try {
      const sharePath = `/api/share?username=${recipient.username}&itemId=${item.id}`;
      assert.equal((await request(sharePath)).status, 401);
      assert.equal((await request(sharePath, senderCookie)).status, 403);
      const recipientCookie = await cookie(recipient.id);
      const share = await request(sharePath, recipientCookie);
      assert.equal(share.status, 200);
      assert.equal((await share.json()).username, recipient.username);
      assert.equal(
        (
          await request(
            `/api/share?username=${sender.username}&itemId=${item.id}`,
            senderCookie,
          )
        ).status,
        404,
      );
      assert.equal((await request(`/api/items/${item.id}/relay`)).status, 401);
      assert.equal((await request("/api/admin/gifts")).status, 401);
      assert.equal(
        (await request("/api/admin/gifts", senderCookie)).status,
        403,
      );
      assert.equal(
        (await request(`/api/gifts/${gift.id}`, otherCookie)).status,
        404,
      );
      assert.equal(
        (await request(`/gifts/${gift.id}`, otherCookie)).status,
        404,
      );
      assert.equal(
        (await request(`/gifts/${gift.id}`, senderCookie)).status,
        200,
      );
      assert.equal(
        (
          await request(`/api/admin/gifts/${gift.id}`, senderCookie, {
            method: "PATCH",
            headers: { Origin: url.origin, "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "correct_amount",
              amountInr: 15,
              reason: "Not allowed",
              updatedAt: gift.updatedAt.toISOString(),
            }),
          })
        ).status,
        403,
      );
      assert.equal(
        (
          await request(`/api/admin/gifts/${gift.id}/notify`, senderCookie, {
            method: "POST",
            headers: { Origin: url.origin },
          })
        ).status,
        403,
      );
      const own = await request(`/api/gifts/${gift.id}`, senderCookie);
      assert.equal(own.status, 200);
      const ownData = await own.json();
      assert(!("relayCode" in ownData));
      assert(!("email" in ownData));
      const post = (body: unknown, cookie?: string, origin = url.origin) =>
        request("/api/gifts", cookie, {
          method: "POST",
          headers: { Origin: origin, "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
      const valid = {
        itemId: item.id,
        amountInr: 500,
        requestKey: randomUUID(),
      };
      assert.equal((await post(valid)).status, 401);
      assert.equal(
        (await post({ ...valid, senderId: other.id }, senderCookie)).status,
        400,
      );
      assert.equal(
        (await post({ ...valid, amountInr: 5001 }, senderCookie)).status,
        400,
      );
      assert.equal(
        (await post(valid, senderCookie, "https://untrusted.example")).status,
        403,
      );
      assert.equal(
        (await post({ ...valid, publicNote: "x".repeat(5000) }, senderCookie))
          .status,
        413,
      );
      assert.equal((await post(valid, senderCookie)).status, 503); // preview never issues a live address
      assert.equal(
        await db.giftIntent.count({ where: { senderId: sender.id } }),
        1,
      );
      const ledger = await request("/api/admin/gifts", adminCookie);
      assert.equal(ledger.status, 200);
      assert.match(ledger.headers.get("cache-control") || "", /no-store/);
      const records = await ledger.text();
      assert(records.includes(sender.username));
      assert(records.includes(recipient.username));
      assert(records.includes(`sender-${tag}@example.invalid`));
      assert(records.includes(`owner-${tag}@example.invalid`));
      for (const privateValue of [
        gift.relayCode,
        sender.emailEncrypted,
        recipient.emailEncrypted,
      ])
        assert(!records.includes(privateValue));
      assert.equal(
        (
          await request(
            "/api/admin/gifts?status=%27%20OR%201%3D1--",
            adminCookie,
          )
        ).status,
        400,
      );
      const html = await request("/admin", adminCookie);
      assert.equal(html.status, 200);
      assert((await html.text()).includes("The gift ledger."));
      const publicResponse = await request(
        `/api/wishlists/${recipient.username}`,
      );
      assert.equal(publicResponse.status, 200);
      const publicData = await publicResponse.text();
      assert(!publicData.includes(gift.relayCode));
      assert(!publicData.includes(sender.username));
      const forged = await request("/api/webhooks/resend", undefined, {
        method: "POST",
        body: JSON.stringify({
          type: "email.received",
          data: { email_id: randomUUID() },
        }),
      });
      assert([401, 503].includes(forged.status));
      assert.equal(
        (await db.wishlistItem.findUniqueOrThrow({ where: { id: item.id } }))
          .fundedInr,
        0,
      );
    } finally {
      await db.adminAudit.deleteMany({ where: { actorId: admin.id } });
      await db.giftIntent.deleteMany({ where: { itemId: item.id } });
      await db.user.deleteMany({
        where: { id: { in: [admin.id, sender.id, recipient.id, other.id] } },
      });
      await db.$disconnect();
    }
  },
);
