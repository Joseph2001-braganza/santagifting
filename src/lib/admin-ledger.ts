import { decrypt } from "./crypto";
import { z } from "zod";
import { db } from "./db";
import { requireAdmin } from "./admin";
import { consumeRateLimit } from "./rate-limit";
export const giftStatuses = [
  "AWAITING_EMAIL",
  "FORWARDING",
  "FORWARDED",
  "DELIVERED",
  "DELIVERY_FAILED",
  "NEEDS_REVIEW",
] as const;
export async function adminLedger(query: {
  status?: string;
  after?: string;
  archived?: string;
}) {
  const admin = await requireAdmin();
  await consumeRateLimit(`admin-ledger:${admin.id}`, 60);
  const input = z
    .object({
      status: z.enum(giftStatuses).optional(),
      after: z.string().max(100).optional(),
      archived: z.enum(["true"]).optional(),
    })
    .parse(query);
  const records = await db.giftIntent.findMany({
    where: {
      ...(input.status ? { status: input.status } : {}),
      archivedAt: input.archived ? { not: null } : null,
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 51,
    ...(input.after ? { cursor: { id: input.after }, skip: 1 } : {}),
    select: {
      id: true,
      amountInr: true,
      observedAmountInr: true,
      archivedAt: true,
      updatedAt: true,
      anonymous: true,
      status: true,
      failureCode: true,
      createdAt: true,
      verifiedAt: true,
      forwardedAt: true,
      deliveredAt: true,
      sender: {
        select: { id: true, username: true, name: true, emailEncrypted: true },
      },
      item: {
        select: {
          id: true,
          title: true,
          wishlist: {
            select: {
              user: {
                select: {
                  id: true,
                  name: true,
                  username: true,
                  emailEncrypted: true,
                },
              },
            },
          },
        },
      },
      contribution: { select: { amountInr: true } },
    },
  });
  // Decrypt only after requireAdmin; never return ciphertext or key material.
  const rows = records.map((record) => {
    const { emailEncrypted: senderCipher, ...sender } = record.sender;
    const { emailEncrypted: recipientCipher, ...recipient } =
      record.item.wishlist.user;
    return {
      ...record,
      sender: { ...sender, email: decrypt(senderCipher) },
      item: {
        ...record.item,
        wishlist: {
          ...record.item.wishlist,
          user: { ...recipient, email: decrypt(recipientCipher) },
        },
      },
    };
  });
  const [total, waiting, review, forwarded, received] = await Promise.all([
    db.giftIntent.count(),
    db.giftIntent.count({ where: { status: "AWAITING_EMAIL" } }),
    db.giftIntent.count({
      where: { status: { in: ["NEEDS_REVIEW", "DELIVERY_FAILED"] } },
    }),
    db.giftIntent.count({ where: { forwardedAt: { not: null } } }),
    db.contribution.aggregate({
      where: { giftIntentId: { not: null } },
      _sum: { amountInr: true },
    }),
  ]);
  await db.adminAudit.create({
    data: { actorId: admin.id, action: "GIFT_LEDGER_READ" },
  });
  const failures = await db.rejectedEmailLog.findMany({
    orderBy: { receivedAt: "desc" },
    take: 30,
    select: { id: true, messageHash: true, reason: true, receivedAt: true },
  });
  return {
    failures,
    rows: rows.slice(0, 50),
    next: rows.length > 50 ? rows[49].id : null,
    stats: {
      total,
      waiting,
      review,
      forwarded,
      receivedInr: received._sum.amountInr || 0,
    },
  };
}
