import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { money } from "@/lib/config";
import { giftStatusLabel } from "@/lib/gift-status";
import { Header, Footer } from "@/components/header";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Gifts you’re sending",
  robots: { index: false, follow: false },
};
export default async function SentGifts() {
  const user = await currentUser();
  if (!user?.emailVerified) redirect("/auth?mode=login&next=/gifts");
  const gifts = await db.giftIntent.findMany({
    where: { senderId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      status: true,
      amountInr: true,
      createdAt: true,
      item: {
        select: {
          id: true,
          title: true,
          wishlist: {
            select: { user: { select: { name: true, username: true } } },
          },
        },
      },
    },
  });
  return (
    <div className="santa-home">
      <Header festive />
      <main className="ledger-page" id="main-content">
        <p className="post-office-eyebrow">YOUR OUTGOING POST</p>
        <h1>Gifts you’re sending.</h1>
        <p className="ledger-intro">
          Creating a gift or opening Amazon doesn’t change a wish’s progress. We
          wait for a verified gift email.
        </p>
        <div className="sent-gift-list">
          {gifts.map((gift) => (
            <article key={gift.id}>
              <div>
                <h2>{gift.item.title}</h2>
                <p>
                  For {gift.item.wishlist.user.name} · {money(gift.amountInr)}
                </p>
                <span className="ledger-status">
                  {giftStatusLabel[gift.status]}
                </span>
              </div>
              <Link href={`/gifts/${gift.id}`}>Delivery details →</Link>
            </article>
          ))}
        </div>
        {!gifts.length && (
          <p className="ledger-empty">
            Your outgoing tray is empty.{" "}
            <Link href="/#wishlists">Find someone’s wish →</Link>
          </p>
        )}
        <Link href="/dashboard">Back to my dashboard</Link>
      </main>
      <Footer festive />
    </div>
  );
}
