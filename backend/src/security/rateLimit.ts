import type { Request } from "express";
import rateLimit from "express-rate-limit";
import { requestMessages } from "@/i18n.ts";

// General API limiter. Keyed by logged-in user where possible (falls back to IP
// for unauthenticated requests) so one heavy user can't starve others behind
// the same NAT/reverse proxy, and so legitimate rapid-fire actions (e.g. typing
// into a sticky note, which autosaves on every keystroke) don't get blocked.
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 6000,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.session?.userId || req.ip || "anonymous",
  message: (req: Request) => ({
    error: requestMessages(req).errors.tooManyRequests,
  }),
});

// Stricter limiter for the OIDC login/callback endpoints to slow down
// automated abuse of the authentication flow.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: (req: Request) => ({
    error: requestMessages(req).errors.tooManyLogins,
  }),
});
