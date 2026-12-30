import "express-session";

declare module "express-session" {
  interface SessionData {
    userId?: string;
    oidc?: {
      code_verifier: string;
      state: string;
      nonce: string;
      /** Path to open after the login, only ever the consent page */
      returnTo?: string;
      /** Time zone of the browser, for new accounts */
      timezone?: string;
    };
  }
}
