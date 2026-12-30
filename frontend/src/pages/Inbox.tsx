import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import { DueFields } from "@/components/DueEditor";
import { CalendarIcon } from "@/components/Icons";
import { useT } from "@/i18n";
import { dueInfo } from "@/lib/dates";
import {
  ITEMS_CHANGED,
  SPACES_CHANGED,
  useWindowEvents,
} from "@/lib/itemsEvents";
import { readLastSpace, writeLastSpace } from "@/lib/lastSpace";
import type { Item, ItemKind, Space } from "@/types";

const SORT_KINDS = ["task", "someday", "note"] as const;

export default function Inbox() {
  const t = useT();
  const [items, setItems] = useState<Item[] | null>(null);
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [lastSpaceId, setLastSpaceId] = useState<string | null>(readLastSpace);
  // Per-item space choice, if the user changed the select for that row.
  const [choice, setChoice] = useState<Record<string, string>>({});
  // Optional due date per row (only used when sorting as a task).
  const [due, setDue] = useState<
    Record<string, { date: string; time: string }>
  >({});
  const [dueOpenId, setDueOpenId] = useState<string | null>(null);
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
      setError(err instanceof Error ? err.message : t.common.actionFailed);
      loadItems(); // bring the item back
    }
  }

  function sort(item: Item, kind: Exclude<ItemKind, "inbox">) {
    const spaceId = spaceFor(item);
    if (!spaceId) return;
    writeLastSpace(spaceId);
    setLastSpaceId(spaceId);
    const d = kind === "task" ? due[item.id] : undefined;
    run(item, () =>
      api.items.update(item.id, {
        kind,
        spaceId,
        ...(d?.date ? { dueDate: d.date, dueTime: d.time || null } : {}),
      }),
    );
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
      setError(err instanceof Error ? err.message : t.common.saveFailed);
      loadItems();
    }
  }

  const count = items?.length ?? 0;

  return (
    <div className="page">
      <header className="page-header">
        <p className="eyebrow-plain">{t.inbox.heading}</p>
        <h1>
          {items === null
            ? t.inbox.heading
            : count === 0
              ? t.inbox.allSorted
              : t.inbox.toSort(count)}
        </h1>
        <p className="page-sub">{t.inbox.intro}</p>
      </header>

      {error && <p className="form-error">{error}</p>}

      {items !== null && count > 0 && spaces.length === 0 && (
        <p className="inbox-hint">{t.inbox.noSpaces}</p>
      )}

      <div className="notepad">
        {items === null ? (
          <p className="empty-hint">{t.common.loading}</p>
        ) : count === 0 ? (
          <div className="inbox-empty">
            <p className="inbox-empty-title">{t.inbox.emptyTitle}</p>
            <p className="empty-hint">{t.inbox.emptyHint}</p>
          </div>
        ) : (
          <ul className="inbox-list">
            {items.map((item) => {
              const spaceId = spaceFor(item);
              const space = spaces.find((s) => s.id === spaceId);
              const rowDue = due[item.id];
              const rowDueLabel = rowDue
                ? dueInfo(rowDue.date || null, rowDue.time || null)?.label
                : undefined;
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
                        aria-label={t.inbox.editTitle}
                      />
                    ) : (
                      <button
                        type="button"
                        className="inbox-title"
                        title={t.common.clickToEdit}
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
                        aria-label={t.inbox.chooseSpace}
                      >
                        {spaces.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    )}
                    <div className="inbox-buttons">
                      {SORT_KINDS.map((kind) => (
                        <button
                          key={kind}
                          type="button"
                          className={`sort-btn sort-btn-${kind}`}
                          disabled={!spaceId}
                          onClick={() => sort(item, kind)}
                        >
                          {t.kinds[kind]}
                          {kind === "task" && rowDueLabel && (
                            <span className="sort-btn-due">
                              {" "}
                              · {rowDueLabel}
                            </span>
                          )}
                        </button>
                      ))}
                      <button
                        type="button"
                        className={`sort-btn sort-btn-date${
                          dueOpenId === item.id || rowDueLabel ? " active" : ""
                        }`}
                        title={t.inbox.dateLabel}
                        aria-label={t.inbox.dateLabel}
                        aria-expanded={dueOpenId === item.id}
                        onClick={() =>
                          setDueOpenId((cur) =>
                            cur === item.id ? null : item.id,
                          )
                        }
                      >
                        <CalendarIcon />
                      </button>
                      <button
                        type="button"
                        className="sort-btn sort-btn-delete"
                        onClick={() => remove(item)}
                      >
                        {t.common.delete}
                      </button>
                    </div>
                  </div>
                  {dueOpenId === item.id && (
                    <div className="inbox-due">
                      <DueFields
                        date={rowDue?.date ?? ""}
                        time={rowDue?.time ?? ""}
                        onChange={(date, time) =>
                          setDue((prev) => ({
                            ...prev,
                            [item.id]: { date, time },
                          }))
                        }
                      />
                      <p className="inbox-due-hint">{t.inbox.dateHint}</p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {count === 0 && items !== null && (
        <p className="inbox-footer-link">
          <Link to="/">{t.common.toToday}</Link>
        </p>
      )}
    </div>
  );
}
