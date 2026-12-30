/** Remembers the space last used for sorting (shared by inbox and weekly review). */
const LAST_SPACE_KEY = "spacetodo.lastSpaceId";

export function readLastSpace(): string | null {
  try {
    return window.localStorage.getItem(LAST_SPACE_KEY);
  } catch {
    return null;
  }
}

export function writeLastSpace(id: string) {
  try {
    window.localStorage.setItem(LAST_SPACE_KEY, id);
  } catch {
    /* storage unavailable (private mode) – not important */
  }
}
