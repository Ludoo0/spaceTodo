import type { Request } from "express";

// Texts the server shows to users: push notifications and error messages.
// `de` must have the same keys as `en`, otherwise the typecheck fails.
// The MCP server is not translated: its readers are AI assistants.

export const LANGUAGES = ["en", "de"] as const;
export type Language = (typeof LANGUAGES)[number];

const en = {
  errors: {
    itemNotFound: "Item not found",
    spaceNotFound: "Space not found",
    spaceMissing: "Please choose a space",
    connectionNotFound: "Connection not found",
    requestExpired:
      "This request is invalid or has expired. Start the sign-in again in your assistant.",
    pushDisabled: "Push is not set up",
    csrf: "Invalid CSRF token. Please reload the page.",
    internal: "Internal server error",
    loginExpired: "Your sign-in has expired. Please sign in again.",
    tooManyRequests: "Too many requests. Please wait a moment and try again.",
    tooManyLogins:
      "Too many sign-in attempts. Please wait a moment and try again.",
  },
  push: {
    test: "Notifications are working.",
    reviewTitle: "Time for your weekly review",
    reviewInbox: (count: number) =>
      count === 0
        ? "Your inbox is empty. A quick look at your spaces is all it takes."
        : `${count} ${count === 1 ? "item is" : "items are"} waiting in your inbox.`,
  },
};

export type Messages = typeof en;
export type ErrorKey = keyof Messages["errors"];

const de: Messages = {
  errors: {
    itemNotFound: "Eintrag nicht gefunden",
    spaceNotFound: "Space nicht gefunden",
    spaceMissing: "Space fehlt",
    connectionNotFound: "Verbindung nicht gefunden",
    requestExpired:
      "Diese Anfrage ist ungültig oder abgelaufen. Starte die Anmeldung im Assistenten neu.",
    pushDisabled: "Push ist nicht eingerichtet",
    csrf: "Ungültiges CSRF-Token. Bitte Seite neu laden.",
    internal: "Interner Serverfehler",
    loginExpired: "Login-Session abgelaufen. Bitte erneut einloggen.",
    tooManyRequests:
      "Zu viele Anfragen. Bitte kurz warten und erneut versuchen.",
    tooManyLogins:
      "Zu viele Login-Versuche. Bitte kurz warten und erneut versuchen.",
  },
  push: {
    test: "Benachrichtigungen funktionieren.",
    reviewTitle: "Zeit für die Rückschau",
    reviewInbox: (count) =>
      count === 0
        ? "Dein Eingang ist leer. Ein kurzer Blick über deine Spaces genügt."
        : `${count} ${count === 1 ? "Eintrag wartet" : "Einträge warten"} im Eingang.`,
  },
};

export const messages: Record<Language, Messages> = { en, de };

/**
 * German if it is the preferred language of the request, otherwise English.
 * The app sends its own language as Accept-Language, so this matches the
 * interface; on the very first login it is the language of the browser.
 */
export function requestLanguage(req: Request): Language {
  return /^de\b/i.test(req.acceptsLanguages()[0] ?? "") ? "de" : "en";
}

export function requestMessages(req: Request): Messages {
  return messages[requestLanguage(req)];
}
