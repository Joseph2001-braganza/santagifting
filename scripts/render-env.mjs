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
  if (
    env.RELAY_LIVE === "true" &&
    (!env.RESEND_API_KEY ||
      !env.FORWARD_FROM ||
      !env.RESEND_WEBHOOK_SECRET ||
      !env.RELAY_DOMAIN)
  )
    problems.push(
      "Live relay requires RESEND_API_KEY, FORWARD_FROM, RESEND_WEBHOOK_SECRET and RELAY_DOMAIN; leave RELAY_LIVE=false until inbound delivery is verified.",
    );
  if (env.RELAY_LIVE === "true") {
    if (!/^whsec_[A-Za-z0-9+/=]+$/.test(env.RESEND_WEBHOOK_SECRET || ""))
      problems.push(
        "RESEND_WEBHOOK_SECRET must be the provider's whsec_ signing secret.",
      );
    if (
      !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(
        env.RELAY_DOMAIN || "",
      )
    )
      problems.push(
        "RELAY_DOMAIN must be a receiving domain, without @ or a URL.",
      );
    const from = (env.FORWARD_FROM || "").toLowerCase();
    if (
      from.includes("@resend.dev") ||
      from.includes("your-verified-domain") ||
      !from.includes("@")
    )
      problems.push(
        "FORWARD_FROM must use your verified sending domain, not Resend's test sender.",
      );
  }
  if (problems.length) throw new Error(problems.join("\n"));
}
