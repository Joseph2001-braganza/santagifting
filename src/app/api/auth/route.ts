import { NextResponse } from "next/server";
import { z } from "zod";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { encrypt, hash, passwordHash, verifyPassword } from "@/lib/crypto";
import { ApiError, errorResponse, sameOrigin } from "@/lib/http";
import { sendVerification } from "@/lib/verification";
import { consumeRateLimit } from "@/lib/rate-limit";
import { readBody } from "@/lib/http";
import { isDev } from "@/lib/config";
const input = z.object({
  action: z.enum(["login", "signup", "demo", "logout", "resend"]),
  email: z.email().max(254).optional(),
  password: z.string().min(10).max(128).optional(),
  name: z.string().min(2).max(50).optional(),
  username: z
    .string()
    .regex(/^[a-z][a-z0-9_]{2,19}$/)
    .refine(
      (v) => !["api", "auth", "dashboard", "wish", "admin", "www"].includes(v),
    )
    .optional(),
});
export async function POST(req: Request) {
  try {
    sameOrigin(req);
    await consumeRateLimit(
      `auth:${req.headers.get("x-forwarded-for") || "local"}`,
      12,
    );
    await consumeRateLimit("auth-global", 120);
    const body = input.parse(JSON.parse(await readBody(req, 8192)));
    if (body.email)
      await consumeRateLimit(
        `auth-email:${hash(body.email.trim().toLowerCase())}`,
        8,
      );
    if (body.action === "logout") {
      const token = (await cookies()).get("sleigh_session")?.value;
      if (token)
        await db.session.deleteMany({ where: { tokenHash: hash(token) } });
      (await cookies()).delete("sleigh_session");
      return NextResponse.json({ ok: true });
    }
    if (body.action === "demo") {
      if (!isDev()) throw new ApiError(404, "Not found");
      const user = await db.user.findUniqueOrThrow({
        where: { username: "aarav" },
      });
      await createSession(user.id);
      return NextResponse.json({ username: user.username });
    }
    if (body.action === "resend") {
      if (!body.email) throw new ApiError(400, "Enter your email first.");
      const user = await db.user.findUnique({
        where: { emailHash: hash(body.email.trim().toLowerCase()) },
      });
      if (user && !user.emailVerified)
        await sendVerification(user.id, body.email.trim().toLowerCase());
      return NextResponse.json({ requiresVerification: true });
    }
    if (!body.email || !body.password)
      throw new ApiError(400, "Email and password are required.");
    const email = body.email.trim().toLowerCase();
    const existing = await db.user.findUnique({
      where: { emailHash: hash(email) },
    });
    if (body.action === "login") {
      if (!existing || !verifyPassword(body.password, existing.passwordHash))
        throw new ApiError(401, "Email or password is incorrect.");
      if (!existing.emailVerified)
        throw new ApiError(
          403,
          "Verify your inbox before signing in. Use the resend link below if needed.",
        );
      await createSession(existing.id);
      return NextResponse.json({ username: existing.username });
    }
    if (!body.name || !body.username)
      throw new ApiError(400, "Name and username are required.");
    if (
      existing ||
      (await db.user.findUnique({ where: { username: body.username } }))
    )
      throw new ApiError(409, "That email or handle is already registered.");
    if (!isDev() && (!process.env.RESEND_API_KEY || !process.env.FORWARD_FROM))
      throw new ApiError(
        503,
        "The post office is not configured for email yet.",
      );
    const user = await db.user.create({
      data: {
        name: body.name,
        username: body.username,
        emailVerified: isDev(),
        emailEncrypted: encrypt(email),
        emailHash: hash(email),
        passwordHash: passwordHash(body.password),
        avatar: body.name
          .split(" ")
          .map((s) => s[0])
          .join("")
          .slice(0, 2)
          .toUpperCase(),
        wishlist: { create: {} },
      },
    });
    if (!isDev()) {
      await sendVerification(user.id, email);
      return NextResponse.json({ requiresVerification: true });
    }
    await createSession(user.id);
    return NextResponse.json({ username: user.username });
  } catch (e) {
    return errorResponse(e);
  }
}
