import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import {
  ITEMS_CHANGED,
  SPACES_CHANGED,
  useWindowEvents,
} from "@/lib/itemsEvents";
import type { Item, ItemKind, Space } from "@/types";

const LAST_SPACE_KEY = "spacetodo.lastSpaceId";

function readLastSpace(): string | null {
  try {
    return window.localStorage.getItem(LAST_SPACE_KEY);
  } catch {
    return null;
  }
}

function writeLastSpace(id: string) {
  try {
    window.localStorage.setItem(LAST_SPACE_KEY, id);
  } catch {
    /* storage unavailable (private mode) – not important */
  }
}

const SORT_ACTIONS: { kind: Exclude<ItemKind, "inbox">; label: string }[] = [
  { kind: "task", label: "Aufgabe" },
  { kind: "someday", label: "Vielleicht" },
  { kind: "note", label: "Notiz" },
];

export default function Inbox() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [lastSpaceId, setLastSpaceId] = useState<string | null>(readLastSpace);
  // Per-item space choice, if the user changed the select for that row.
  const [choice, setChoice] = useState<Record<string, string>>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  // Items currently being sorted/deleted: keep them hidden even if a reload
  // races with the pending request.
  const pending = useRef(new Set<string>());

  const loadItems = useCallback(
    () =>
      api.items
        .list({ kind: "inbox" })
        .then((list) =>
          setItems(list.filter((i) => !pending.current.has(i.id))),
        )
        .catch(() => setItems((prev) => prev ?? [])),
    [],
  );
  const loadSpaces = useCallback(
    () =>
      api.spaces
        .list()
        .then(setSpaces)
        .catch(() => {}),
    [],
  );

  useEffect(() => {
    loadItems();
    loadSpaces();
  }, [loadItems, loadSpaces]);

  useWindowEvents([ITEMS_CHANGED], loadItems);
  useWindowEvents([SPACES_CHANGED], loadSpaces);

  const defaultSpaceId =
    spaces.find((s) => s.id === lastSpaceId)?.id ?? spaces[0]?.id ?? "";

  function spaceFor(item: Item) {
    const picked = choice[item.id];
    return picked && spaces.some((s) => s.id === picked)
      ? picked
      : defaultSpaceId;
  }

  function pickSpace(item: Item, spaceId: string) {
    setChoice((prev) => ({ ...prev, [item.id]: spaceId }));
    setLastSpaceId(spaceId);
    writeLastSpace(spaceId);
  }

  async function run(item: Item, action: () => Promise<unknown>) {
    setError(null);
    pending.current.add(item.id);
    setItems((prev) => prev?.filter((i) => i.id !== item.id) ?? prev);
    try {
      await action();
      pending.current.delete(item.id);
    } catch (err) {
      pending.current.delete(item.id);
      setError(err instanceof Error ? err.message : "Aktion fehlgeschlagen");
      loadItems(); // bring the item back
    }
  }

  function sort(item: Item, kind: Exclude<ItemKind, "inbox">) {
    const spaceId = spaceFor(item);
    if (!spaceId) return;
    writeLastSpace(spaceId);
    setLastSpaceId(spaceId);
    run(item, () => api.items.update(item.id, { kind, spaceId }));
  }

  function remove(item: Item) {
    run(item, () => api.items.remove(item.id));
  }

  function startEdit(item: Item) {
    setEditingId(item.id);
    setEditValue(item.title);
  }

  async function commitEdit(item: Item) {
    const title = editValue.trim();
    setEditingId(null);
    if (!title || title === item.title) return;
    setItems(
      (prev) =>
        prev?.map((i) => (i.id === item.id ? { ...i, title } : i)) ?? prev,
    );
    try {
      await api.items.update(item.id, { title });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Speichern fehlgeschlagen");
      loadItems();
    }
  }

  const count = items?.length ?? 0;

  return (
    <div className="page">
      <header className="page-header">
        <p className="eyebrow-plain">Eingang</p>
        <h1>
          {items === null
            ? "Eingang"
            : count === 0
              ? "Alles sortiert"
              : `${count} ${count === 1 ? "Eintrag" : "Einträge"} zum Sortieren`}
        </h1>
        <p className="page-sub">
          Alles, was du schnell erfasst hast, landet hier. Gib jedem Eintrag
          einen Platz &mdash; oder lösch ihn.
        </p>
      </header>

      {error && <p className="form-error">{error}</p>}

      {items !== null && count > 0 && spaces.length === 0 && (
        <p className="inbox-hint">
          Du hast noch keinen Space. Leg links in der Seitenleiste einen an
          (z.&nbsp;B. „Job“ oder „Haushalt“), dann kannst du hier einsortieren.
        </p>
      )}

      <div className="notepad">
        {items === null ? (
          <p className="empty-hint">wird geladen …</p>
        ) : count === 0 ? (
          <div className="inbox-empty">
            <p className="inbox-empty-title">Eingang leer – alles sortiert.</p>
            <p className="empty-hint">
              Neue Gedanken kannst du jederzeit oben eintippen (Taste{" "}
              <kbd>n</kbd>).
            </p>
          </div>
        ) : (
          <ul className="inbox-list">
            {items.map((item) => {
              const spaceId = spaceFor(item);
              const space = spaces.find((s) => s.id === spaceId);
              return (
                <li
                  key={item.id}
                  className="inbox-row"
                  style={
                    space
                      ? ({
                          "--space-color": space.color,
                        } as React.CSSProperties)
                      : undefined
                  }
                >
                  <div className="inbox-title-wrap">
                    {editingId === item.id ? (
                      <input
                        className="inline-edit-input"
                        // biome-ignore lint/a11y/noAutofocus: entering inline edit mode
                        autoFocus
                        value={editValue}
                        onChange={(e) => setEditValue(e.target.value)}
                        onBlur={() => commitEdit(item)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                          if (e.key === "Escape") setEditingId(null);
                        }}
                        aria-label="Titel bearbeiten"
                      />
                    ) : (
                      <button
                        type="button"
                        className="inbox-title"
                        title="Klicken zum Bearbeiten"
                        onClick={() => startEdit(item)}
                      >
                        {item.title}
                      </button>
                    )}
                  </div>

                  <div className="inbox-actions">
                    {spaces.length > 0 && (
                      <select
                        className="inbox-space-select"
                        value={spaceId}
                        onChange={(e) => pickSpace(item, e.target.value)}
                        aria-label="Space wählen"
                      >
                        {spaces.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="inbox-buttons">
                      {SORT_ACTIONS.map((a) => (
                        <button
                          key={a.kind}
                          type="button"
                          className={`sort-btn sort-btn-${a.kind}`}
                          disabled={!spaceId}
                          onClick={() => sort(item, a.kind)}
                        >
                          {a.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        className="sort-btn sort-btn-delete"
                        onClick={() => remove(item)}
                      >
                        Löschen
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {count === 0 && items !== null && (
        <p className="inbox-footer-link">
          <Link to="/">Zur Übersicht →</Link>
        </p>
      )}
    </div>
  );
}
