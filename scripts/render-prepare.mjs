import { execFileSync } from "node:child_process";
import { validateRenderEnv } from "./render-env.mjs";
try {
  validateRenderEnv();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
// Never db push / reset a deployed database. Apply committed PostgreSQL migrations.
execFileSync(
  "npx",
  [
    "prisma",
    "migrate",
    "deploy",
    "--schema",
    "prisma/schema.postgresql.prisma",
  ],
  { stdio: "inherit" },
);
// Idempotent seed provides the existing homepage; no local users/data are uploaded.
execFileSync(process.execPath, ["--import", "tsx", "prisma/seed.ts"], {
  stdio: "inherit",
});
