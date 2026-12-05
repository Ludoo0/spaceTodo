import { useState } from "react";
import { CloseIcon, PencilIcon } from "@/components/Icons";
import ItemLink from "@/components/ItemLink";
import type { Item } from "@/types";

interface Props {
  notes: Item[];
  onAdd: (title: string) => void;
  onSave: (note: Item, data: { title: string; body: string | null }) => void;
  onRemove: (note: Item) => void;
}

export default function NoteList({ notes, onAdd, onSave, onRemove }: Props) {
  const [draft, setDraft] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editBody, setEditBody] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim()) return;
    onAdd(draft.trim());
    setDraft("");
  }

  function startEdit(note: Item) {
    setEditingId(note.id);
    setEditTitle(note.title);
    setEditBody(note.body ?? "");
  }

  function save(e: React.FormEvent, note: Item) {
    e.preventDefault();
    const title = editTitle.trim();
    if (!title) return;
    const body = editBody.trim() ? editBody : null;
    setEditingId(null);
    if (title !== note.title || body !== note.body) {
      onSave(note, { title, body });
    }
  }

  return (
    <div className="notepad">
      <form className="todo-add-row" onSubmit={submit}>
        <input
          placeholder="Neue Notiz …"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="btn btn-small">
          Hinzufügen
        </button>
      </form>

      {notes.length === 0 && (
        <p className="empty-hint">Noch keine Notizen in diesem Space.</p>
      )}

      <ul className="note-list">
        {notes.map((note) =>
          editingId === note.id ? (
            <li key={note.id} className="note-row editing">
              <form className="note-edit-form" onSubmit={(e) => save(e, note)}>
                <input
                  className="note-edit-title"
                  // biome-ignore lint/a11y/noAutofocus: entering edit mode
                  autoFocus
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  aria-label="Titel"
                />
                <textarea
                  className="note-edit-body"
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                  placeholder="Details, Gedanken, Links …"
                  rows={6}
                  aria-label="Inhalt"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                      e.currentTarget.form?.requestSubmit();
                    }
                    if (e.key === "Escape") setEditingId(null);
                  }}
                />
                <div className="note-edit-actions">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setEditingId(null)}
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    className="btn btn-small"
                    disabled={!editTitle.trim()}
                  >
                    Speichern
                  </button>
                </div>
              </form>
            </li>
          ) : (
            <li key={note.id} className="note-row">
              <button
                type="button"
                className="note-content"
                title="Bearbeiten"
                onClick={() => startEdit(note)}
              >
                <span className="note-title">{note.title}</span>
                {note.body && <span className="note-body">{note.body}</span>}
              </button>
              <div className="note-row-actions">
                <ItemLink link={note.link} />
                <button
                  type="button"
                  className="note-edit-btn"
                  title="Bearbeiten"
                  aria-label="Bearbeiten"
                  onClick={() => startEdit(note)}
                >
                  <PencilIcon />
                </button>
                <button
                  type="button"
                  className="todo-remove"
                  title="löschen"
                  aria-label="löschen"
                  onClick={() => onRemove(note)}
                >
                  <CloseIcon />
                </button>
              </div>
            </li>
          ),
        )}
      </ul>
    </div>
  );
}
