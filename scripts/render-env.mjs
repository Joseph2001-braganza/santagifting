// Validate without printing secret values or database connection strings.
/** @param {Record<string, string | undefined>} env */
export function validateRenderEnv(env = process.env) {
  const problems = [];
  if (!/^postgres(?:ql)?:\/\//.test(env.DATABASE_URL || ""))
    problems.push("DATABASE_URL must be PostgreSQL.");
  try {
    const u = new URL(env.NEXT_PUBLIC_APP_URL || "");
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.pathname !== "/" ||
      u.search ||
      u.hash
    )
      throw new Error();
  } catch {
    problems.push(
      "NEXT_PUBLIC_APP_URL must be your HTTPS origin, without a path or query.",
    );
  }
  if (!/^[a-f0-9]{64}$/i.test(env.EMAIL_ENCRYPTION_KEY || ""))
    problems.push(
      "EMAIL_ENCRYPTION_KEY must be 64 hex characters (32 random bytes).",
    );
  if ((env.WEBHOOK_SECRET || "").length < 32)
    problems.push("WEBHOOK_SECRET must contain at least 32 characters.");
  if (env.NEXT_PUBLIC_DEV_MODE !== "false")
    problems.push("NEXT_PUBLIC_DEV_MODE must be false.");
  if (env.RELAY_LIVE === "true" && (!env.RESEND_API_KEY || !env.FORWARD_FROM))
    problems.push(
      "Live relay requires RESEND_API_KEY and FORWARD_FROM; leave RELAY_LIVE=false until inbound delivery is verified.",
    );
  if (problems.length) throw new Error(problems.join("\n"));
}
