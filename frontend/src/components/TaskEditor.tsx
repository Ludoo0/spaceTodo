import { useEffect, useState } from "react";
import { api, type ItemPatch } from "@/api";
import { isSafeLink } from "@/components/ItemLink";
import { useT } from "@/i18n";
import type { Item, Space } from "@/types";

export type TaskChanges = Pick<ItemPatch, "title" | "link" | "spaceId">;

interface Props {
  item: Item;
  onSave: (changes: TaskChanges) => Promise<unknown>;
  onClose: () => void;
}

/** Inline editor for a task's title, link and space. */
export default function TaskEditor({ item, onSave, onClose }: Props) {
  const t = useT();
  const [title, setTitle] = useState(item.title);
  const [link, setLink] = useState(item.link ?? "");
  const [spaceId, setSpaceId] = useState(item.spaceId ?? "");
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.spaces
      .list()
      .then(setSpaces)
      .catch(() => {});
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const newTitle = title.trim();
    const newLink = link.trim() || null;
    if (!newTitle || saving) return;
    if (newLink && newLink !== item.link && !isSafeLink(newLink)) {
      setError(t.tasks.linkInvalid);
      return;
    }

    // Only send what changed, so nothing else gets overwritten
    const changes: TaskChanges = {
      ...(newTitle !== item.title ? { title: newTitle } : {}),
      ...(newLink !== item.link ? { link: newLink } : {}),
      ...(spaceId !== (item.spaceId ?? "") ? { spaceId } : {}),
    };
    if (Object.keys(changes).length === 0) {
      onClose();
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave(changes);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.saveFailed);
      setSaving(false);
    }
  }

  return (
    <form
      className="task-editor"
      onSubmit={save}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <input
        className="note-edit-title"
        // biome-ignore lint/a11y/noAutofocus: entering edit mode
        autoFocus
        value={title}
        maxLength={2000}
        onChange={(e) => setTitle(e.target.value)}
        aria-label={t.common.title}
      />
      <input
        className="inline-edit-input"
        value={link}
        maxLength={2000}
        inputMode="url"
        autoComplete="off"
        spellCheck={false}
        placeholder={t.tasks.linkPlaceholder}
        onChange={(e) => setLink(e.target.value)}
        aria-label={t.tasks.linkLabel}
      />
      {spaces.length > 0 && (
        <select
          className="inbox-space-select"
          style={
            {
              "--space-color": spaces.find((s) => s.id === spaceId)?.color,
            } as React.CSSProperties
          }
          value={spaceId}
          onChange={(e) => setSpaceId(e.target.value)}
          aria-label={t.tasks.space}
        >
          {spaces.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="note-edit-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          {t.common.cancel}
        </button>
        <button
          type="submit"
          className="btn btn-small"
          disabled={!title.trim() || saving}
        >
          {t.common.save}
        </button>
      </div>
    </form>
  );
}
