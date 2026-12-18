import { execFileSync } from "node:child_process";
import { validateRenderEnv } from "./render-env.mjs";
try {
  validateRenderEnv();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
execFileSync("npm", ["run", "build"], { stdio: "inherit" });
