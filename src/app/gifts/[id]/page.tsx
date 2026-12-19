import { redirect, notFound } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { liveGiftReady } from "@/lib/gift-intents";
import { brand } from "@/lib/config";
import { Header, Footer } from "@/components/header";
import { GiftTracking } from "@/components/gift-tracking";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Private gift delivery",
  robots: { index: false, follow: false },
};
export default async function GiftDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await currentUser();
  if (!user?.emailVerified) redirect("/auth?mode=login&next=/gifts");
  const gift = await db.giftIntent.findFirst({
    where: { id: (await params).id, senderId: user.id },
    select: {
      id: true,
      status: true,
      amountInr: true,
      relayCode: true,
      item: {
        select: {
          title: true,
          wishlist: { select: { user: { select: { name: true } } } },
        },
      },
    },
  });
  if (!gift) notFound();
  return (
    <div className="santa-home">
      <Header festive />
      <main className="ledger-page" id="main-content">
        <p className="post-office-eyebrow">YOUR PRIVATE DELIVERY</p>
        <h1>{gift.item.title}</h1>
        <p className="ledger-intro">For {gift.item.wishlist.user.name}.</p>
        <GiftTracking
          initial={{
            id: gift.id,
            status: gift.status,
            amountInr: gift.amountInr,
            ...(liveGiftReady() && gift.status === "AWAITING_EMAIL"
              ? { email: `gift-${gift.relayCode}@${brand.relayDomain}` }
              : {}),
          }}
        />
      </main>
      <Footer festive />
    </div>
  );
}
