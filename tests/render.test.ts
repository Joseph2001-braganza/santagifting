import { test } from "node:test";
import assert from "node:assert/strict";
import { validateRenderEnv } from "../scripts/render-env.mjs";
const valid = {
  DATABASE_URL: "postgresql://user:password@db/app",
  NEXT_PUBLIC_APP_URL: "https://example.onrender.com",
  EMAIL_ENCRYPTION_KEY: "a".repeat(64),
  WEBHOOK_SECRET: "b".repeat(32),
  NEXT_PUBLIC_DEV_MODE: "false",
  RELAY_LIVE: "false",
};
test("Render configuration permits a launch with live gifting disabled", () => {
  assert.doesNotThrow(() => validateRenderEnv(valid));
});
test("Render rejects ephemeral SQLite and malformed encryption keys", () => {
  assert.throws(
    () => validateRenderEnv({ ...valid, DATABASE_URL: "file:./dev.db" }),
    /PostgreSQL/,
  );
  assert.throws(
    () =>
      validateRenderEnv({
        ...valid,
        EMAIL_ENCRYPTION_KEY: "base64-is-not-hex",
      }),
    /64 hex/,
  );
});
test("Render requires an HTTPS origin and disables the development simulator", () => {
  for (const url of [
    "http://localhost:3000",
    "https://example.com/path",
    "https://example.com?token=abc",
  ])
    assert.throws(
      () => validateRenderEnv({ ...valid, NEXT_PUBLIC_APP_URL: url }),
      /HTTPS origin/,
    );
  assert.throws(
    () => validateRenderEnv({ ...valid, NEXT_PUBLIC_DEV_MODE: "true" }),
    /must be false/,
  );
});
test("Render live relay cannot enable without outgoing mail configuration", () => {
  assert.throws(
    () => validateRenderEnv({ ...valid, RELAY_LIVE: "true" }),
    /Live relay requires/,
  );
});
