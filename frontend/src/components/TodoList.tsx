import { useState } from "react";
import type { Item } from "@/types";

interface Props {
  items: Item[];
  onAdd?: (title: string) => void;
  /** Without this the done-checkbox is hidden (e.g. for "Vielleicht"). */
  onToggleDone?: (item: Item) => void;
  /** Without this the priority star is hidden. */
  onTogglePriority?: (item: Item) => void;
  /** Optional "→ Aufgabe" action (used for "Vielleicht" items). */
  onPromote?: (item: Item) => void;
  onRemove: (item: Item) => void;
  showSpaceTag?: boolean;
  emptyLabel?: string;
  addPlaceholder?: string;
}

export default function TodoList({
  items,
  onAdd,
  onToggleDone,
  onTogglePriority,
  onPromote,
  onRemove,
  showSpaceTag,
  emptyLabel,
  addPlaceholder,
}: Props) {
  const [draft, setDraft] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !onAdd) return;
    onAdd(draft.trim());
    setDraft("");
  }

  return (
    <div className="notepad">
      {onAdd && (
        <form className="todo-add-row" onSubmit={submit}>
          <input
            placeholder={addPlaceholder || "Neue Aufgabe …"}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="btn btn-small">
            Hinzufügen
          </button>
        </form>
      )}

      {items.length === 0 && (
        <p className="empty-hint">{emptyLabel || "Keine Aufgaben."}</p>
      )}

      <ul className="todo-list">
        {items.map((t) => (
          <li key={t.id} className={`todo-row${t.done ? " done" : ""}`}>
            {onToggleDone && (
              <button
                type="button"
                className="todo-check"
                aria-label="erledigt umschalten"
                onClick={() => onToggleDone(t)}
              >
                {t.done ? "✓" : ""}
              </button>
            )}
            <span className="todo-title">{t.title}</span>
            {showSpaceTag && t.space && (
              <span
                className="todo-space-tag"
                style={
                  { "--space-color": t.space.color } as React.CSSProperties
                }
              >
                {t.space.name}
              </span>
            )}
            {onPromote && (
              <button
                type="button"
                className="todo-promote"
                title="Zur Aufgabe machen"
                onClick={() => onPromote(t)}
              >
                → Aufgabe
              </button>
            )}
            {onTogglePriority && (
              <button
                type="button"
                className={`todo-star${t.priority ? " active" : ""}`}
                title="Priorität umschalten"
                onClick={() => onTogglePriority(t)}
              >
                ★
              </button>
            )}
            <button
              type="button"
              className="todo-remove"
              title="löschen"
              onClick={() => onRemove(t)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
