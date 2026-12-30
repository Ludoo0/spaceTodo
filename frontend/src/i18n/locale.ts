export const LANGUAGES = ["en", "de"] as const;
export type Language = (typeof LANGUAGES)[number];

/**
 * Locale for dates and times: the regional variant the browser asks for (e.g.
 * "en-GB" instead of "en-US"), as long as it is in the language of the app.
 */
export function localeFor(language: Language): string {
  return (
    navigator.languages.find((l) => l.toLowerCase().startsWith(language)) ??
    (language === "de" ? "de-DE" : "en-US")
  );
}
