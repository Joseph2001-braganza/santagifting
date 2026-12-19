import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { db } from "./db";
import { hash } from "./crypto";
import { ApiError } from "./http";
export async function currentUser() {
  const token = (await cookies()).get("sleigh_session")?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hash(token) },
    include: { user: true },
  });
  return session && session.expiresAt > new Date() ? session.user : null;
}
export async function requireUser() {
  const user = await currentUser();
  if (!user) throw new ApiError(401, "Please sign in.");
  if (!user.emailVerified)
    throw new ApiError(403, "Verify your email before continuing.");
  return user;
}
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      userId,
      tokenHash: hash(token),
      expiresAt: new Date(Date.now() + 7 * 86400000),
    },
  });
  (await cookies()).set("sleigh_session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 86400,
  });
}
