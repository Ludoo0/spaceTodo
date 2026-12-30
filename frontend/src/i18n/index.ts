import { useSyncExternalStore } from "react";
import { de } from "./de";
import { en, type Messages } from "./en";
import { LANGUAGES, type Language, localeFor } from "./locale";

// A small typed translation layer: `en` defines the keys, `de` must match them
// (checked by the typecheck). Components use `useT()`, other code `getT()`.
//
// The language is a setting of the account. This device remembers it, so that
// the login page and the start of the app already use it.

export type { Language, Messages };

const KEY = "spacetodo.language";
const MESSAGES: Record<Language, Messages> = { en, de };

function isLanguage(value: unknown): value is Language {
  return LANGUAGES.some((l) => l === value);
}

function initialLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (isLanguage(saved)) return saved;
  } catch {
    /* storage unavailable: use the browser's language */
  }
  return /^de\b/i.test(navigator.language) ? "de" : "en";
}

let language = initialLanguage();
const listeners = new Set<() => void>();

function applyToDocument() {
  document.documentElement.lang = language;
  document
    .querySelector('link[rel="manifest"]')
    ?.setAttribute(
      "href",
      language === "de" ? "/manifest.de.json" : "/manifest.json",
    );
}
applyToDocument();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLanguage(): Language {
  return language;
}

/** Switches the interface and remembers the language on this device. */
export function setLanguage(next: Language) {
  try {
    window.localStorage.setItem(KEY, next);
  } catch {
    /* storage unavailable: applies until reload */
  }
  if (next === language) return;
  language = next;
  applyToDocument();
  for (const listener of listeners) listener();
}

/** Locale for formatting dates and times in the current language. */
export function getLocale(): string {
  return localeFor(language);
}

export function getT(): Messages {
  return MESSAGES[language];
}

export function useLanguage(): Language {
  return useSyncExternalStore(subscribe, getLanguage);
}

/** The texts in the current language; re-renders when it changes. */
export function useT(): Messages {
  return MESSAGES[useLanguage()];
}
