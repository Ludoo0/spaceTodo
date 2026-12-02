import { useEffect } from "react";

export const ITEMS_CHANGED = "items-changed";
export const SPACES_CHANGED = "spaces-changed";

/** Tell other views (sidebar badge, inbox, …) that items were created/updated/deleted. */
export function notifyItemsChanged() {
  window.dispatchEvent(new Event(ITEMS_CHANGED));
}

/** Tell other views that spaces were created/renamed/reordered/deleted. */
export function notifySpacesChanged() {
  window.dispatchEvent(new Event(SPACES_CHANGED));
}

/** Re-run `handler` whenever one of the given window events fires. */
export function useWindowEvents(names: string[], handler: () => void) {
  const key = names.join(",");
  useEffect(() => {
    const events = key.split(",");
    for (const name of events) window.addEventListener(name, handler);
    return () => {
      for (const name of events) window.removeEventListener(name, handler);
    };
  }, [key, handler]);
}
