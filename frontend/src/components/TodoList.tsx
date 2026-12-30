import { useState } from "react";
import DueEditor from "@/components/DueEditor";
import { CalendarIcon, CheckIcon, CloseIcon } from "@/components/Icons";
import ItemLink from "@/components/ItemLink";
import TaskEditor, { type TaskChanges } from "@/components/TaskEditor";
import { useT } from "@/i18n";
import { dueInfo, localDateString } from "@/lib/dates";
import { recurrenceLabel } from "@/lib/recurrence";
import type { Item, Recurrence } from "@/types";

interface Props {
  items: Item[];
  onAdd?: (title: string) => void;
  /** Without this the done-checkbox is hidden (e.g. for "maybe" items). */
  onToggleDone?: (item: Item) => void;
  /** Without this the priority star is hidden. */
  onTogglePriority?: (item: Item) => void;
  /** Optional "→ Task" action (used for "maybe" items). */
  onPromote?: (item: Item) => void;
  /** Enables the 📅 due date editor. */
  onSetDue?: (
    item: Item,
    dueDate: string | null,
    dueTime: string | null,
    recurrence: Recurrence | null,
  ) => void;
  /** Makes the title clickable to edit title, link and space. */
  onEdit?: (item: Item, changes: TaskChanges) => Promise<unknown>;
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
  onSetDue,
  onEdit,
  onRemove,
  showSpaceTag,
  emptyLabel,
  addPlaceholder,
}: Props) {
  const text = useT();
  const [draft, setDraft] = useState("");
  const [dueEditId, setDueEditId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  const today = localDateString();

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
            placeholder={addPlaceholder || text.tasks.placeholder}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <button type="submit" className="btn btn-small">
            {text.common.add}
          </button>
        </form>
      )}

      {items.length === 0 && (
        <p className="empty-hint">{emptyLabel || text.tasks.empty}</p>
      )}

      <ul className="todo-list">
        {items.map((t) => {
          const due = dueInfo(t.dueDate, t.dueTime, today);
          const dueClass = `todo-due${due?.overdue && !t.done ? " overdue" : ""}${
            due?.isToday && !t.done ? " today" : ""
          }`;
          const repeatMark = t.recurrence && (
            <span
              className="todo-repeat"
              title={text.tasks.repeats(recurrenceLabel(t.recurrence))}
            >
              {" "}
              ↻
            </span>
          );
          return (
            <li key={t.id} className={`todo-row${t.done ? " done" : ""}`}>
              {onToggleDone && (
                <button
                  type="button"
                  className="todo-check"
                  aria-label={text.tasks.toggleDone}
                  aria-pressed={t.done}
                  onClick={() => onToggleDone(t)}
                >
                  {t.done && <CheckIcon size={14} />}
                </button>
              )}
              {onEdit ? (
                <button
                  type="button"
                  className="todo-title"
                  title={text.common.clickToEdit}
                  aria-expanded={editId === t.id}
                  onClick={() => {
                    setDueEditId(null);
                    setEditId((cur) => (cur === t.id ? null : t.id));
                  }}
                >
                  {t.title}
                </button>
              ) : (
                <span className="todo-title">{t.title}</span>
              )}
              <ItemLink link={t.link} />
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
              {onSetDue ? (
                <button
                  type="button"
                  className={due ? dueClass : "todo-due-add"}
                  title={due ? text.tasks.changeDue : text.tasks.setDue}
                  aria-label={due ? undefined : text.tasks.setDue}
                  aria-expanded={dueEditId === t.id}
                  onClick={() => {
                    setEditId(null);
                    setDueEditId((cur) => (cur === t.id ? null : t.id));
                  }}
                >
                  {due ? due.label : <CalendarIcon />}
                  {repeatMark}
                </button>
              ) : (
                due && (
                  <span className={dueClass}>
                    {due.label}
                    {repeatMark}
                  </span>
                )
              )}
              {onPromote && (
                <button
                  type="button"
                  className="todo-promote"
                  title={text.tasks.promoteHint}
                  onClick={() => onPromote(t)}
                >
                  {text.tasks.promote}
                </button>
              )}
              {onTogglePriority && (
                <button
                  type="button"
                  className={`todo-star${t.priority ? " active" : ""}`}
                  title={text.tasks.togglePriority}
                  onClick={() => onTogglePriority(t)}
                >
                  ★
                </button>
              )}
              <button
                type="button"
                className="todo-remove"
                title={text.common.delete}
                aria-label={text.common.delete}
                onClick={() => onRemove(t)}
              >
                <CloseIcon />
              </button>
              {onEdit && editId === t.id && (
                <TaskEditor
                  item={t}
                  onSave={(changes) => onEdit(t, changes)}
                  onClose={() => setEditId(null)}
                />
              )}
              {onSetDue && dueEditId === t.id && (
                <DueEditor
                  dueDate={t.dueDate}
                  dueTime={t.dueTime}
                  recurrence={t.recurrence}
                  onSave={(d, time, repeat) => onSetDue(t, d, time, repeat)}
                  onClose={() => setDueEditId(null)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
