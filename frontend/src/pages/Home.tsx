import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import type { TaskChanges } from "@/components/TaskEditor";
import TodoList from "@/components/TodoList";
import { type Messages, useT } from "@/i18n";
import { formatLongDate, localDateString } from "@/lib/dates";
import { ITEMS_CHANGED, useWindowEvents } from "@/lib/itemsEvents";
import type { Item, Recurrence, Settings } from "@/types";

const REVIEW_INTERVAL_DAYS = 7;

function reviewHint(
  settings: Settings | null,
  t: Messages["home"],
): string | null {
  if (!settings) return null;
  if (!settings.lastReviewAt) return t.neverReviewed;
  const days = Math.floor(
    (Date.now() - new Date(settings.lastReviewAt).getTime()) / 86_400_000,
  );
  if (days < REVIEW_INTERVAL_DAYS) return null;
  return t.lastReview(days);
}

const listHandlers = {
  onToggleDone: (t: Item) => api.items.update(t.id, { done: !t.done }),
  onTogglePriority: (t: Item) =>
    api.items.update(t.id, { priority: !t.priority }),
  onSetDue: (
    t: Item,
    dueDate: string | null,
    dueTime: string | null,
    recurrence: Recurrence | null,
  ) => api.items.update(t.id, { dueDate, dueTime, recurrence }),
  onEdit: (t: Item, changes: TaskChanges) => api.items.update(t.id, changes),
  onRemove: (t: Item) => api.items.remove(t.id),
};

export default function Home() {
  const { home: t, common } = useT();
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
  const hint = reviewHint(settings, t);
  const now = new Date();

  return (
    <div className="page">
      <header className="page-header">
        <p className="eyebrow-plain">{formatLongDate(now)}</p>
        <h1>
          {t.greeting(now.getHours())}
          {list.length > 0 && (
            <span className="page-title-soft"> {t.summary(list.length)}</span>
          )}
        </h1>
      </header>

      {inboxCount > 0 && (
        <Link to="/inbox" className="inbox-banner">
          <strong>{t.inboxCount(inboxCount)}</strong>
          <span>{t.inboxWaiting(inboxCount)}</span>
        </Link>
      )}

      {hint && (
        <Link to="/review" className="review-banner">
          <strong>{hint}</strong>
          <span>{t.startReview}</span>
        </Link>
      )}

      {items === null ? (
        <div className="notepad">
          <p className="empty-hint">{common.loading}</p>
        </div>
      ) : list.length === 0 ? (
        <div className="notepad">
          <div className="inbox-empty">
            <p className="inbox-empty-title">{t.emptyTitle}</p>
            <p className="empty-hint">{t.emptyHint}</p>
          </div>
        </div>
      ) : (
        <>
          {overdue.length > 0 && (
            <section className="today-section today-overdue">
              <h2 className="today-section-title">
                {t.overdue} <span className="tab-count">{overdue.length}</span>
              </h2>
              <TodoList items={overdue} showSpaceTag {...listHandlers} />
            </section>
          )}
          <section className="today-section">
            <h2 className="today-section-title">
              {t.today}
              {dueToday.length > 0 && (
                <span className="tab-count">{dueToday.length}</span>
              )}
            </h2>
            <TodoList
              items={dueToday}
              showSpaceTag
              emptyLabel={t.nothingToday}
              {...listHandlers}
            />
          </section>
          {important.length > 0 && (
            <section className="today-section">
              <h2 className="today-section-title">
                {t.important}{" "}
                <span className="tab-count">{important.length}</span>
              </h2>
              <TodoList items={important} showSpaceTag {...listHandlers} />
            </section>
          )}
        </>
      )}
    </div>
  );
}
