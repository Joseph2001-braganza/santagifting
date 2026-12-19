import { requireUser } from "./auth";
import { ApiError } from "./http";
export function isAdminUser(
  user: { id: string; emailVerified: boolean } | null,
  ids = process.env.ADMIN_USER_IDS || "",
) {
  return (
    !!user?.emailVerified &&
    ids
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
      .includes(user.id)
  );
}
export async function requireAdmin() {
  const user = await requireUser();
  if (!isAdminUser(user)) throw new ApiError(403, "Access denied.");
  return user;
}
