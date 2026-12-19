import { currentUser } from "@/lib/auth";
import { isAdminUser } from "@/lib/admin";
import { liveGiftReady } from "@/lib/gift-intents";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await currentUser();
  return Response.json(
    {
      user: user
        ? {
            name: user.name,
            username: user.username,
            verified: user.emailVerified,
            admin: isAdminUser(user),
          }
        : null,
      giftingLive: liveGiftReady(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
