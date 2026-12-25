import { useCallback, useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { api } from "@/api";
import NoteList from "@/components/NoteList";
import TodoList from "@/components/TodoList";
import {
  ITEMS_CHANGED,
  SPACES_CHANGED,
  useWindowEvents,
} from "@/lib/itemsEvents";
import type { Item, Space } from "@/types";

const TABS = [
  { key: "tasks", kind: "task", label: "Aufgaben" },
  { key: "someday", kind: "someday", label: "Vielleicht" },
  { key: "notes", kind: "note", label: "Notizen" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

function isTabKey(value: string | null): value is TabKey {
  return TABS.some((t) => t.key === value);
}

export default function SpacePage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const [space, setSpace] = useState<Space | null>(null);
  const [items, setItems] = useState<Item[]>([]);

  const tabParam = searchParams.get("tab");
  const tab: TabKey = isTabKey(tabParam) ? tabParam : "tasks";

  const loadSpace = useCallback(() => {
    if (!id) return;
    api.spaces
      .list()
      .then((spaces) => setSpace(spaces.find((s) => s.id === id) || null))
      .catch(() => {});
  }, [id]);

  // One request for all kinds; split client-side (keeps server ordering).
  const loadItems = useCallback(() => {
    if (!id) return;
    api.items
      .list({ spaceId: id })
      .then(setItems)
      .catch(() => {});
  }, [id]);

  useEffect(() => {
    setItems([]);
    loadSpace();
    loadItems();
  }, [loadSpace, loadItems]);

  useWindowEvents([ITEMS_CHANGED], loadItems);
  useWindowEvents([SPACES_CHANGED], loadSpace);

  if (!id) return null;

  const tasks = items.filter((i) => i.kind === "task");
  const someday = items.filter((i) => i.kind === "someday");
  const notes = items.filter((i) => i.kind === "note");
  const counts: Record<TabKey, number> = {
    tasks: tasks.filter((t) => !t.done).length,
    someday: someday.length,
    notes: notes.length,
  };

  function selectTab(key: TabKey) {
    const next = new URLSearchParams(searchParams);
    if (key === "tasks") next.delete("tab");
    else next.set("tab", key);
    setSearchParams(next, { replace: true });
  }

  return (
    <div
      className="page"
      style={{ "--space-color": space?.color } as React.CSSProperties}
    >
      <header className="page-header">
        <p className="eyebrow-plain">Space</p>
        <h1>{space?.name || "…"}</h1>
      </header>

      <div className="tabs" role="tablist" aria-label="Bereiche im Space">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={`tab${tab === t.key ? " active" : ""}`}
            onClick={() => selectTab(t.key)}
          >
            {t.label}
            {counts[t.key] > 0 && (
              <span className="tab-count">{counts[t.key]}</span>
            )}
          </button>
        ))}
      </div>

      <section className="space-section" role="tabpanel">
        {tab === "tasks" && (
          <TodoList
            items={tasks}
            addPlaceholder="Neue Aufgabe …"
            onAdd={(title) =>
              api.items.create({ title, kind: "task", spaceId: id })
            }
            onToggleDone={(t) => api.items.update(t.id, { done: !t.done })}
            onTogglePriority={(t) =>
              api.items.update(t.id, { priority: !t.priority })
            }
            onSetDue={(t, dueDate, dueTime, recurrence) =>
              api.items.update(t.id, { dueDate, dueTime, recurrence })
            }
            onEdit={(t, changes) => api.items.update(t.id, changes)}
            onRemove={(t) => api.items.remove(t.id)}
            emptyLabel="Noch keine Aufgaben in diesem Space."
          />
        )}

        {tab === "someday" && (
          <TodoList
            items={someday}
            addPlaceholder="Irgendwann mal …"
            onAdd={(title) =>
              api.items.create({ title, kind: "someday", spaceId: id })
            }
            onPromote={(t) => api.items.update(t.id, { kind: "task" })}
            onEdit={(t, changes) => api.items.update(t.id, changes)}
            onRemove={(t) => api.items.remove(t.id)}
            emptyLabel="Nichts auf der Vielleicht-Liste. Ideen für später kannst du hier parken."
          />
        )}

        {tab === "notes" && (
          <NoteList
            notes={notes}
            onAdd={(title) =>
              api.items.create({ title, kind: "note", spaceId: id })
            }
            onSave={(note, data) => api.items.update(note.id, data)}
            onRemove={(note) => api.items.remove(note.id)}
          />
        )}
      </section>
    </div>
  );
}
