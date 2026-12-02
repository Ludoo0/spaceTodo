import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import TodoList from "@/components/TodoList";
import { ITEMS_CHANGED, useWindowEvents } from "@/lib/itemsEvents";
import type { Item } from "@/types";

export default function Home() {
  const [items, setItems] = useState<Item[]>([]);
  const [inboxCount, setInboxCount] = useState(0);

  const load = useCallback(() => {
    api.items
      .priority()
      .then(setItems)
      .catch(() => {});
    api.items
      .list({ kind: "inbox" })
      .then((list) => setInboxCount(list.length))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useWindowEvents([ITEMS_CHANGED], load);

  return (
    <div className="page">
      <header className="page-header">
        <p className="eyebrow-plain">Übersicht</p>
        <h1>Was heute wichtig ist</h1>
        <p className="page-sub">
          Alle Aufgaben, die du in deinen Spaces mit einem Stern markiert hast,
          laufen hier zusammen.
        </p>
      </header>

      {inboxCount > 0 && (
        <Link to="/inbox" className="inbox-banner">
          <span className="inbox-banner-count">{inboxCount}</span>
          <span>
            {inboxCount === 1 ? "Eintrag" : "Einträge"} im Eingang &ndash; jetzt
            sortieren →
          </span>
        </Link>
      )}

      <TodoList
        items={items}
        showSpaceTag
        emptyLabel="Noch keine priorisierten Aufgaben. Markiere in einem Space eine Aufgabe mit ★, damit sie hier erscheint."
        onToggleDone={(t) => api.items.update(t.id, { done: !t.done })}
        onTogglePriority={(t) =>
          api.items.update(t.id, { priority: !t.priority })
        }
        onRemove={(t) => api.items.remove(t.id)}
      />
    </div>
  );
}
