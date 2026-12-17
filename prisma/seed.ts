import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { encrypt, hash, opaqueCode, passwordHash } from "../src/lib/crypto";
const db = new PrismaClient();
async function main() {
  if (await db.user.findUnique({ where: { username: "aarav" } })) {
    await db.user.update({
      where: { username: "aarav" },
      data: { emailVerified: true },
    });
    return;
  }
  const user = await db.user.create({
    data: {
      username: "aarav",
      name: "Aarav Mehta",
      avatar: "AM",
      emailVerified: true,
      emailEncrypted: encrypt("aarav@example.com"),
      emailHash: hash("aarav@example.com"),
      passwordHash: passwordHash(randomBytes(32).toString("hex")),
      bio: "Designer, coffee person & professional tab hoarder. A few things that would make my everyday a little brighter.",
      wishlist: { create: {} },
    },
    include: { wishlist: true },
  });
  const items = [
    {
      id: "keyboard",
      title: "A little more click, a little more joy.",
      category: "THE DESK UPGRADE",
      imageUrl: "/images/keyboard.svg",
      targetInr: 4999,
      note: "For the late-night ideas and the one-more-tab kind of days. I’ve had my eye on this little mechanical beauty.",
      amazonUrl: "https://www.amazon.in/s?k=mechanical+keyboard",
      funded: [750, 500, 500],
      names: ["a fellow tab hoarder", "Secret Santa", "@designwithriya"],
      messages: [
        "May every keystroke spark a good idea. ✨",
        "For all those late-night projects!",
        "A little something for your desk. Happy holidays!",
      ],
    },
    {
      id: "coffee",
      title: "Slow mornings, better coffee.",
      category: "THE MORNING RITUAL",
      imageUrl: "/images/coffee.svg",
      targetInr: 1850,
      note: "A proper South Indian filter coffee kit. Because the best ideas usually start with a very good cup.",
      amazonUrl: "https://www.amazon.in/s?k=filter+coffee+kit",
      funded: [500, 250],
      names: ["@coffeefirst", "Secret Santa"],
      messages: ["Here’s to slow mornings ☕", "Make one for me someday!"],
    },
    {
      id: "headphones",
      title: "My own little quiet corner.",
      category: "THE FOCUS ESSENTIAL",
      imageUrl: "/images/headphones.svg",
      targetInr: 19990,
      note: "Noise-cancelling headphones for deep work, long walks, and getting lost in a really good album.",
      amazonUrl: "https://www.amazon.in/s?k=Sony+WH-1000XM5",
      funded: [2000, 1500, 1000],
      names: ["@soundsgood", "Secret Santa", "a friend"],
      messages: [
        "A soundtrack for your next chapter.",
        "Enjoy the quiet!",
        "For your focus playlist.",
      ],
    },
    {
      id: "shoes",
      title: "One step closer to that 10K.",
      category: "THE NEXT ADVENTURE",
      imageUrl: "/images/shoes.svg",
      targetInr: 6499,
      note: "Finally making good on that running resolution. These will get plenty of sunrise kilometres.",
      amazonUrl: "https://www.amazon.in/s?k=running+shoes",
      funded: [2500, 2000, 1999, 250],
      names: [
        "the running club",
        "Secret Santa",
        "@earlybird",
        "one more friend",
      ],
      messages: [
        "See you at the starting line!",
        "You’ve got this.",
        "For all the sunrise miles.",
        "A little bonus for some good socks.",
      ],
    },
  ];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const sum = item.funded.reduce((a, b) => a + b, 0);
    await db.wishlistItem.create({
      data: {
        id: item.id,
        wishlistId: user.wishlist!.id,
        title: item.title,
        category: item.category,
        imageUrl: item.imageUrl,
        targetInr: item.targetInr,
        fundedInr: sum,
        note: item.note,
        amazonUrl: item.amazonUrl,
        relayCode: opaqueCode(),
        state: sum >= item.targetInr ? "FUNDED_LOCKED" : "ACTIVE",
        createdAt: new Date(Date.UTC(2026, 11, 1, i)),
        contributions: {
          create: item.funded.map((amountInr, j) => ({
            amountInr,
            senderAlias: item.names[j],
            message: item.messages[j],
            receiptHash: hash(`seed-${i}-${j}`),
            forwarded: true,
            overfunded:
              item.funded.slice(0, j).reduce((a, b) => a + b, 0) >=
              item.targetInr,
            receivedAt: new Date(Date.UTC(2026, 11, 15, j + 6)),
          })),
        },
      },
    });
  }
}
main().finally(() => db.$disconnect());
