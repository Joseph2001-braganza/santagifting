import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { hash } from "@/lib/crypto";
import { brand } from "@/lib/config";
import { createSession } from "@/lib/auth";
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!token || token.length > 100)
    return NextResponse.redirect(`${brand.url}/auth?verification=expired`);
  const record = await db.emailVerification.findUnique({
    where: { tokenHash: hash(token) },
  });
  if (!record || record.expiresAt < new Date())
    return NextResponse.redirect(`${brand.url}/auth?verification=expired`);
  const result = await db.emailVerification.deleteMany({
    where: { tokenHash: record.tokenHash },
  });
  if (!result.count)
    return NextResponse.redirect(`${brand.url}/auth?verification=expired`);
  await db.user.update({
    where: { id: record.userId },
    data: { emailVerified: true },
  });
  await createSession(record.userId);
  return NextResponse.redirect(`${brand.url}/dashboard`);
}
