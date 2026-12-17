import type { Metadata } from "next";
import { Experience } from "@/components/experience";
import { getWishlist } from "@/lib/wishlist";
import { isDev } from "@/lib/config";
export const metadata: Metadata = {
  title: { absolute: "SleighMail — Whose Santa will you be?" },
  description:
    "Share your wishlist or help fulfill someone else’s wish with an Amazon.in e-gift card. Your gift email is delivered privately.",
  openGraph: { title: "Whose Santa will you be? · SleighMail" },
};
export const dynamic = "force-dynamic";
export default async function Home() {
  const wishlist = await getWishlist("aarav");
  if (!wishlist)
    return (
      <main className="setup-message">
        <h1>The post office is almost ready.</h1>
        <p>
          Run <code>npm run setup</code> to bring your little wishes to life.
        </p>
      </main>
    );
  return <Experience initial={wishlist} dev={isDev()} />;
}
