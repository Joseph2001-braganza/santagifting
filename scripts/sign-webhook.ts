// Trusted-provider adapter signing helper. Never run this in the browser.
import "dotenv/config";
import { signPayload } from "../src/lib/email";
export function signedEnvelope(payload: unknown) {
  const body = JSON.stringify(payload);
  const timestamp = Math.floor(Date.now() / 1000).toString();
  return {
    body,
    headers: {
      "Content-Type": "application/json",
      "x-sleigh-timestamp": timestamp,
      "x-sleigh-signature": signPayload(body, timestamp),
    },
  };
}
