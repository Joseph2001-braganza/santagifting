import type { Metadata } from "next";
import { Experience } from "@/components/experience";
import { browseWishes } from "@/lib/wishlist";
import { isDev } from "@/lib/config";
export const metadata: Metadata = {
  title: { absolute: "SleighMail — Whose Santa will you be?" },
  description:
    "Share your wishlist or help fulfill someone else’s wish with an Amazon.in e-gift card. Your gift email is delivered privately.",
  openGraph: { title: "Whose Santa will you be? · SleighMail" },
};
export const dynamic = "force-dynamic";
export default async function Home() {
  const browse = await browseWishes();
  const wishlist = browse.letters[0]?.wishlist || {
    id: "",
    username: "",
    name: "Santa",
    avatar: "",
    bio: "",
    updatedAt: new Date().toISOString(),
    items: [],
  };
  return <Experience initial={wishlist} initialBrowse={browse} dev={isDev()} />;
}
