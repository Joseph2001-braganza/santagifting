import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
if (!existsSync(".env")) {
  let env = readFileSync(".env.example", "utf8");
  for (const name of ["EMAIL_ENCRYPTION_KEY", "WEBHOOK_SECRET"])
    env = env.replace(
      `${name}=""`,
      `${name}="${randomBytes(32).toString("hex")}"`,
    );
  writeFileSync(".env", env, { mode: 0o600 });
}
if (
  !existsSync("prisma/dev.db") &&
  readFileSync(".env", "utf8").includes("file:./dev.db")
)
  writeFileSync("prisma/dev.db", "");
for (const args of [
  ["prisma", "generate"],
  ["prisma", "db", "push"],
])
  execFileSync("npx", args, { stdio: "inherit" });

execFileSync(process.execPath, ["--import", "tsx", "prisma/seed.ts"], {
  stdio: "inherit",
});
