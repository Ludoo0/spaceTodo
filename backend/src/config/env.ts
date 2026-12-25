import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url().refine(
    (value) => {
      const url = new URL(value);
      return url.protocol === "postgresql:" || url.protocol === "postgres:";
    },
    { message: "Invalid PostgreSQL connection URL" },
  ),
  SESSION_SECRET: z.string(),
  // "true"/"false" (z.coerce.boolean would read the string "false" as true)
  COOKIE_SECURE: z.stringbool().optional().default(false),
  // Number of reverse proxies in front of the backend, including the bundled
  // nginx. Too low: all visitors share one IP address and thus the rate limits.
  // Too high: clients can fake their address with X-Forwarded-For.
  TRUST_PROXY: z
    .string()
    .regex(/^\d$/, "Expected a number from 0 to 9")
    .default("1")
    .transform(Number),
  FRONTEND_URL: z.url(),
  // http(s) URL; internal host names such as "keycloak:8080" or localhost are allowed
  OIDC_ISSUER_URL: z.url({ protocol: /^https?$/ }),
  OIDC_CLIENT_ID: z.string(),
  OIDC_CLIENT_SECRET: z.string(),
  OIDC_REDIRECT_URI: z.url(),
  OIDC_SCOPES: z.string().optional().default("openid profile email"),
  PORT: z.coerce.number().optional().default(4000),
  // Web Push (optional): generate with `bunx web-push generate-vapid-keys`
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional().default("mailto:admin@localhost"),
});

export const env = envSchema.parse(process.env);
