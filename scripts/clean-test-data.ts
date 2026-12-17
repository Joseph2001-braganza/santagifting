import "dotenv/config";
import { db } from "../src/lib/db";
// Removes only records explicitly created by our local browser QA session.
async function main() {
  await db.$transaction(async (tx) => {
    const rows = await tx.contribution.findMany({
      where: { senderAlias: "SleighMail QA" },
    });
    for (const row of rows) {
      await tx.contribution.delete({ where: { id: row.id } });
      await tx.messageReceipt.deleteMany({ where: { hash: row.receiptHash } });
    }
    await tx.wishlistItem.deleteMany({
      where: { title: "QA: a little test wish" },
    });
    const items = await tx.wishlistItem.findMany({
      where: { id: { in: rows.map((r) => r.itemId) } },
    });
    for (const item of items) {
      const total = await tx.contribution.aggregate({
        where: { itemId: item.id },
        _sum: { amountInr: true },
      });
      const fundedInr = total._sum.amountInr || 0;
      await tx.wishlistItem.update({
        where: { id: item.id },
        data: {
          fundedInr,
          state: fundedInr >= item.targetInr ? "FUNDED_LOCKED" : "ACTIVE",
        },
      });
    }
  });
}
main().finally(() => db.$disconnect());
