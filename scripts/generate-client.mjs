import "dotenv/config";
import { execFileSync } from "node:child_process";
const schema = process.env.DATABASE_URL?.startsWith("postgres")
  ? "prisma/schema.postgresql.prisma"
  : "prisma/schema.prisma";
execFileSync("npx", ["prisma", "generate", "--schema", schema], {
  stdio: "inherit",
});
