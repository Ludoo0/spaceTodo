import { Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { generators, getOidcClient } from "@/auth";
import { User } from "@/config/db";
import { env } from "@/config/env";
import { requestLanguage, requestMessages } from "@/i18n.ts";
import { timezoneSchema } from "@/validation/schemas.ts";

const router = Router();

/** Only the consent page may be opened after a login (no open redirects). */
function safeReturnTo(value: unknown): string | undefined {
  return typeof value === "string" &&
    value.length <= 10_000 &&
    /^\/connect\?request=[\w.-]+$/.test(value)
    ? value
    : undefined;
}

router.get("/login", async (req, res, next) => {
  try {
    const client = await getOidcClient();
    const code_verifier = generators.codeVerifier();
    const code_challenge = generators.codeChallenge(code_verifier);
    const state = generators.state();
    const nonce = generators.nonce();

    req.session.oidc = {
      code_verifier,
      state,
      nonce,
      returnTo: safeReturnTo(req.query.returnTo),
      timezone: timezoneSchema.safeParse(req.query.timezone).data,
    };

    const url = client.authorizationUrl({
      scope: env.OIDC_SCOPES,
      state,
      nonce,
      code_challenge,
      code_challenge_method: "S256",
    });

    res.redirect(url);
  } catch (err) {
    next(err);
  }
});

router.get("/callback", async (req, res, next) => {
  try {
    const client = await getOidcClient();
    const pending = req.session.oidc;
    if (!pending) {
      return res.status(400).send(requestMessages(req).errors.loginExpired);
    }

    const params = client.callbackParams(req);
    const tokenSet = await client.callback(env.OIDC_REDIRECT_URI, params, {
      code_verifier: pending.code_verifier,
      state: pending.state,
      nonce: pending.nonce,
    });

    const userinfo = await client.userinfo(tokenSet);

    const [user] = await User.findOrCreate({
      where: { oidcSub: userinfo.sub as string },
      defaults: {
        id: uuidv4(),
        oidcSub: userinfo.sub as string,
        email: userinfo.email as string | undefined,
        name: ((userinfo.name as string) ?? userinfo.preferred_username) as
          | string
          | undefined,
        language: requestLanguage(req),
        ...(pending.timezone ? { timezone: pending.timezone } : {}),
      },
    });

    await user.update({
      email: userinfo.email as string | undefined,
      name: ((userinfo.name as string) ?? userinfo.preferred_username) as
        | string
        | undefined,
    });

    delete req.session.oidc;
    req.session.userId = user.id;

    res.redirect(
      pending.returnTo
        ? new URL(pending.returnTo, env.FRONTEND_URL).href
        : env.FRONTEND_URL,
    );
  } catch (err) {
    next(err);
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.clearCookie("spacetodo.sid");
    res.json({ ok: true });
  });
});

router.get("/me", async (req, res) => {
  if (!req.session.userId)
    return res.status(401).json({ error: "unauthenticated" });
  const user = await User.findByPk(req.session.userId);
  if (!user) return res.status(401).json({ error: "unauthenticated" });
  res.json({
    id: user.id,
    email: user.email,
    name: user.name,
    language: user.language,
  });
});

export default router;
