import "dotenv/config";
import { db } from "../src/lib/db";
async function main() {
  const username = process.argv[2]?.toLowerCase();
  try {
    if (!username || !/^[a-z][a-z0-9_]{2,19}$/.test(username))
      throw new Error("Usage: npm run admin:lookup -- registered_username");
    const user = await db.user.findUnique({
      where: { username },
      select: { id: true, username: true, emailVerified: true },
    });
    if (!user)
      throw new Error(
        "Account not found. Register and verify the intended administrator first.",
      );
    if (!user.emailVerified)
      throw new Error(
        "Verify this account's inbox before assigning admin access.",
      );
    console.log(
      `Verified account: @${user.username}\nSet ADMIN_USER_IDS=${user.id} in this deployment's private environment settings.\nConfirm this is the intended account before granting access. Never use a local account ID for a different production database.`,
    );
  } catch (e) {
    console.error(
      e instanceof Error ? e.message : "Could not look up account.",
    );
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}
void main();
