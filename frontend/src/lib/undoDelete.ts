import { useSyncExternalStore } from "react";
import { notifyItemsChanged } from "@/lib/itemsEvents";

// Deleting an item hides it right away, but the request is only sent once the
// time for undoing is over. Undoing therefore needs no server support and
// brings the item back unchanged. If the browser dies in between, the item is
// simply still there.

const UNDO_MS = 8000;
const ERROR_MS = 5000;

/** Sends the delete request; `leaving` when the page is being closed. */
type Send = (id: string, leaving: boolean) => Promise<unknown>;

export type DeleteStatus =
  | { type: "idle" }
  | { type: "undoable"; count: number }
  | { type: "failed" };

/** Fired with the restored ids after "Rückgängig" */
export const ITEMS_RESTORED = "items-restored";

// Deleted ids stay hidden for good, so that a slow list request that was
// answered before the deletion cannot bring them back.
const hidden = new Set<string>();
const waiting = new Map<string, Send>();
const listeners = new Set<() => void>();
let status: DeleteStatus = { type: "idle" };
let timer: number | undefined;

function setStatus(next: DeleteStatus) {
  status = next;
  for (const listener of listeners) listener();
}

export function isDeleted(id: string): boolean {
  return hidden.has(id);
}

/** Hides an item and deletes it after a few seconds, together with others. */
export function deleteLater(id: string, send: Send) {
  hidden.add(id);
  waiting.set(id, send);
  window.clearTimeout(timer);
  timer = window.setTimeout(() => flushDeletes(), UNDO_MS);
  setStatus({ type: "undoable", count: waiting.size });
  notifyItemsChanged();
}

export function undoDelete() {
  window.clearTimeout(timer);
  const ids = [...waiting.keys()];
  waiting.clear();
  for (const id of ids) hidden.delete(id);
  setStatus({ type: "idle" });
  window.dispatchEvent(new CustomEvent(ITEMS_RESTORED, { detail: ids }));
  notifyItemsChanged();
}

/** Sends all waiting deletions now. */
export async function flushDeletes(leaving = false) {
  window.clearTimeout(timer);
  const batch = [...waiting];
  waiting.clear();
  setStatus({ type: "idle" });

  const failed: string[] = [];
  await Promise.all(
    batch.map(([id, send]) => send(id, leaving).catch(() => failed.push(id))),
  );
  if (failed.length === 0) return;

  for (const id of failed) hidden.delete(id);
  notifyItemsChanged();
  // Don't replace the undo button of a newer deletion
  if (waiting.size > 0) return;
  setStatus({ type: "failed" });
  timer = window.setTimeout(() => setStatus({ type: "idle" }), ERROR_MS);
}

window.addEventListener("pagehide", () => flushDeletes(true));

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useDeleteStatus(): DeleteStatus {
  return useSyncExternalStore(subscribe, () => status);
}
