import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "@/config/env";

// Small signed values ("<base64url JSON>.<HMAC>"). They let the server hand
// out client ids and pending sign-in requests without storing anything, so
// anonymous requests can never fill up the database.

function mac(purpose: string, payload: string): Buffer {
  return createHmac("sha256", env.SESSION_SECRET)
    .update(`spacetodo:${purpose}:${payload}`)
    .digest();
}

/** `purpose` keeps values of one kind from being accepted as another. */
export function sign(purpose: string, data: unknown): string {
  const payload = Buffer.from(JSON.stringify(data)).toString("base64url");
  return `${payload}.${mac(purpose, payload).toString("base64url")}`;
}

/** Returns the signed data, or null if the value is malformed or forged. */
export function unsign(purpose: string, value: string): unknown {
  const [payload, signature, ...rest] = value.split(".");
  if (!payload || !signature || rest.length > 0) return null;
  const given = Buffer.from(signature, "base64url");
  const expected = mac(purpose, payload);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}
