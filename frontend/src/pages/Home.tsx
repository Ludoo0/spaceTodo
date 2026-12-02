import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import TodoList from "@/components/TodoList";
import { formatLongDate, localDateString } from "@/lib/dates";
import { ITEMS_CHANGED, useWindowEvents } from "@/lib/itemsEvents";
import type { Item, Settings } from "@/types";

const REVIEW_INTERVAL_DAYS = 7;

function reviewHint(settings: Settings | null): string | null {
  if (!settings) return null;
  if (!settings.lastReviewAt) return "Noch keine Rückschau gemacht";
  const days = Math.floor(
    (Date.now() - new Date(settings.lastReviewAt).getTime()) / 86_400_000,
  );
  if (days < REVIEW_INTERVAL_DAYS) return null;
  return `Letzte Rückschau vor ${days} Tagen`;
}

const listHandlers = {
  onToggleDone: (t: Item) => api.items.update(t.id, { done: !t.done }),
  onTogglePriority: (t: Item) =>
    api.items.update(t.id, { priority: !t.priority }),
  onSetDue: (t: Item, dueDate: string | null, dueTime: string | null) =>
    api.items.update(t.id, { dueDate, dueTime }),
  onRemove: (t: Item) => api.items.remove(t.id),
};

export default function Home() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [inboxCount, setInboxCount] = useState(0);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [today, setToday] = useState(localDateString);

  const load = useCallback(() => {
    const date = localDateString();
    setToday(date);
    api.items
      .today(date)
      .then(setItems)
      .catch(() => setItems((prev) => prev ?? []));
    api.items
      .list({ kind: "inbox" })
      .then((list) => setInboxCount(list.length))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    api.settings
      .get()
      .then(setSettings)
      .catch(() => {});
  }, [load]);

  useWindowEvents([ITEMS_CHANGED], load);

  const list = items ?? [];
  const overdue = list.filter((i) => i.dueDate && i.dueDate < today);
  const dueToday = list.filter((i) => i.dueDate === today);
  const important = list.filter(
    (i) => i.priority && (!i.dueDate || i.dueDate > today),
  );
  const hint = reviewHint(settings);

  return (
    <div className="page">
      <header className="page-header">
        <p className="eyebrow-plain">Heute</p>
        <h1>{formatLongDate(new Date())}</h1>
        <p className="page-sub">
          Was heute ansteht, was liegen geblieben ist und was du mit ★ markiert
          hast.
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

      {hint && (
        <Link to="/review" className="review-banner">
          <span className="review-banner-icon" aria-hidden="true">
            ↻
          </span>
          <span>{hint} &ndash; jetzt starten →</span>
        </Link>
      )}

      {items === null ? (
        <div className="notepad">
          <p className="empty-hint">wird geladen …</p>
        </div>
      ) : list.length === 0 ? (
        <div className="notepad">
          <div className="inbox-empty">
            <p className="inbox-empty-title">Heute ist nichts fällig.</p>
            <p className="empty-hint">
              Gib Aufgaben ein Datum (📅) oder markiere sie mit ★, damit sie
              hier erscheinen.
            </p>
          </div>
        </div>
      ) : (
        <>
          {overdue.length > 0 && (
            <section className="today-section today-overdue">
              <h2 className="today-section-title">
                Überfällig <span className="tab-count">{overdue.length}</span>
              </h2>
              <TodoList items={overdue} showSpaceTag {...listHandlers} />
            </section>
          )}
          <section className="today-section">
            <h2 className="today-section-title">
              Heute
              {dueToday.length > 0 && (
                <span className="tab-count">{dueToday.length}</span>
              )}
            </h2>
            <TodoList
              items={dueToday}
              showSpaceTag
              emptyLabel="Für heute ist nichts terminiert."
              {...listHandlers}
            />
          </section>
          {important.length > 0 && (
            <section className="today-section">
              <h2 className="today-section-title">
                Wichtig <span className="tab-count">{important.length}</span>
              </h2>
              <TodoList items={important} showSpaceTag {...listHandlers} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
