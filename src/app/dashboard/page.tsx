import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getWishlist } from "@/lib/wishlist";
import { Experience } from "@/components/experience";
import { isDev } from "@/lib/config";
export const dynamic = "force-dynamic";
export default async function Dashboard() {
  const user = await currentUser();
  if (!user?.emailVerified) redirect("/auth?mode=login");
  const w = await getWishlist(user.username);
  if (!w) redirect("/auth");
  return <Experience initial={w} mode="dashboard" owner dev={isDev()} />;
}
