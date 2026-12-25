import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import { DueFields } from "@/components/DueEditor";
import { CalendarIcon } from "@/components/Icons";
import TodoList from "@/components/TodoList";
import { dueInfo } from "@/lib/dates";
import {
  ITEMS_CHANGED,
  SPACES_CHANGED,
  useWindowEvents,
} from "@/lib/itemsEvents";
import { isTypingTarget } from "@/lib/keyboard";
import { readLastSpace, writeLastSpace } from "@/lib/lastSpace";
import { ITEMS_RESTORED } from "@/lib/undoDelete";
import type { Item, ItemKind, Space } from "@/types";

type Step = "inbox" | "spaces" | "done";

const STEPS: { key: Step; label: string }[] = [
  { key: "inbox", label: "Eingang leeren" },
  { key: "spaces", label: "Spaces durchgehen" },
  { key: "done", label: "Fertig" },
];

/** Calls `handler` with the ids of items whose deletion was undone. */
function useRestoredItems(handler: (ids: string[]) => void) {
  useEffect(() => {
    const onRestored = (e: Event) =>
      handler((e as CustomEvent<string[]>).detail);
    window.addEventListener(ITEMS_RESTORED, onRestored);
    return () => window.removeEventListener(ITEMS_RESTORED, onRestored);
  }, [handler]);
}

export default function Review() {
  const [step, setStep] = useState<Step>("inbox");
  const [spaces, setSpaces] = useState<Space[] | null>(null);
  const [sorted, setSorted] = useState(0);
  const [deletedIds, setDeletedIds] = useState<Set<string>>(() => new Set());
  // Tasks ticked off during this review (kept visible until the next space).
  const [doneIds, setDoneIds] = useState<Set<string>>(() => new Set());

  const loadSpaces = useCallback(
    () =>
      api.spaces
        .list()
        .then(setSpaces)
        .catch(() => setSpaces((prev) => prev ?? [])),
    [],
  );
  useEffect(() => {
    loadSpaces();
  }, [loadSpaces]);
  useWindowEvents([SPACES_CHANGED], loadSpaces);

  useRestoredItems(
    useCallback(
      (ids) =>
        setDeletedIds(
          (prev) => new Set([...prev].filter((id) => !ids.includes(id))),
        ),
      [],
    ),
  );

  const stepIndex = STEPS.findIndex((s) => s.key === step);

  return (
    <div className="page review-page">
      <header className="page-header">
        <p className="eyebrow-plain">Rückschau</p>
        <h1>{STEPS[stepIndex].label}</h1>
        <ol className="review-steps" aria-label="Schritte">
          {STEPS.map((s, i) => (
            <li
              key={s.key}
              className={`review-step${i === stepIndex ? " active" : ""}${
                i < stepIndex ? " past" : ""
              }`}
              aria-current={i === stepIndex ? "step" : undefined}
            >
              <span className="review-step-num">{i + 1}</span>
              <span className="review-step-label">{s.label}</span>
            </li>
          ))}
        </ol>
      </header>

      {spaces === null ? (
        <div className="notepad">
          <p className="empty-hint">wird geladen …</p>
        </div>
      ) : step === "inbox" ? (
        <InboxStep
          spaces={spaces}
          onSorted={() => setSorted((n) => n + 1)}
          onDeleted={(item) =>
            setDeletedIds((prev) => new Set(prev).add(item.id))
          }
          onNext={() => setStep("spaces")}
        />
      ) : step === "spaces" ? (
        <SpacesStep
          spaces={spaces}
          doneIds={doneIds}
          onToggleDone={(item, done) =>
            setDoneIds((prev) => {
              const next = new Set(prev);
              if (done) next.add(item.id);
              else next.delete(item.id);
              return next;
            })
          }
          onBack={() => setStep("inbox")}
          onNext={() => setStep("done")}
        />
      ) : (
        <DoneStep
          sorted={sorted}
          deleted={deletedIds.size}
          done={doneIds.size}
        />
      )}
    </div>
  );
}

/* --- Step 1: Eingang leeren --- */

type SortKind = Exclude<ItemKind, "inbox">;

const SORT_ACTIONS: { kind: SortKind; label: string; key: string }[] = [
  { kind: "task", label: "Aufgabe", key: "a" },
  { kind: "someday", label: "Vielleicht", key: "v" },
  { kind: "note", label: "Notiz", key: "n" },
];

function InboxStep({
  spaces,
  onSorted,
  onDeleted,
  onNext,
}: {
  spaces: Space[];
  onSorted: () => void;
  onDeleted: (item: Item) => void;
  onNext: () => void;
}) {
  // Snapshot of the inbox at the start; we walk through it one by one.
  const [queue, setQueue] = useState<Item[] | null>(null);
  const [index, setIndex] = useState(0);
  const [pickedSpaceId, setPickedSpaceId] = useState<string | null>(
    readLastSpace,
  );
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [dateOpen, setDateOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.items
      .list({ kind: "inbox" })
      .then(setQueue)
      .catch(() => setQueue([]));
  }, []);

  // A restored item is still unsorted, so it comes up again at the end.
  useRestoredItems(
    useCallback(
      (ids) =>
        setQueue((prev) => {
          if (!prev) return prev;
          const restored = ids.flatMap(
            (id) => prev.find((item) => item.id === id) ?? [],
          );
          return [...prev, ...restored];
        }),
      [],
    ),
  );

  const spaceId =
    spaces.find((s) => s.id === pickedSpaceId)?.id ?? spaces[0]?.id ?? "";
  const current = queue?.[index] ?? null;
  const total = queue?.length ?? 0;

  const pickSpace = useCallback((id: string) => {
    setPickedSpaceId(id);
    writeLastSpace(id);
  }, []);

  const advance = useCallback(() => {
    setIndex((i) => i + 1);
    setDate("");
    setTime("");
    setDateOpen(false);
  }, []);

  const act = useCallback(
    async (action: SortKind | "delete" | "skip") => {
      if (!current || busy) return;
      if (action === "skip") {
        advance();
        return;
      }
      if (action !== "delete" && !spaceId) return;
      setBusy(true);
      setError(null);
      try {
        if (action === "delete") {
          await api.items.remove(current.id);
          onDeleted(current);
        } else {
          writeLastSpace(spaceId);
          await api.items.update(current.id, {
            kind: action,
            spaceId,
            ...(action === "task" && date
              ? { dueDate: date, dueTime: time || null }
              : {}),
          });
          onSorted();
        }
        advance();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Aktion fehlgeschlagen");
      } finally {
        setBusy(false);
      }
    },
    [current, busy, spaceId, date, time, advance, onSorted, onDeleted],
  );

  // Desktop shortcuts.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      const key = e.key.toLowerCase();
      const sortAction = SORT_ACTIONS.find((a) => a.key === key);
      if (sortAction) {
        e.preventDefault();
        act(sortAction.kind);
      } else if (key === "delete" || key === "backspace") {
        e.preventDefault();
        act("delete");
      } else if (key === "s") {
        e.preventDefault();
        act("skip");
      } else if (/^[1-9]$/.test(key)) {
        const space = spaces[Number(key) - 1];
        if (space) {
          e.preventDefault();
          pickSpace(space.id);
        }
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [act, spaces, pickSpace]);

  if (queue === null) {
    return (
      <div className="notepad">
        <p className="empty-hint">wird geladen …</p>
      </div>
    );
  }

  if (!current) {
    return (
      <div className="review-card review-card-calm">
        <p className="review-calm-title">
          {total === 0 ? "Dein Eingang ist leer." : "Eingang durchgesehen."}
        </p>
        <p className="empty-hint">
          Weiter geht’s mit einem kurzen Blick in jeden Space.
        </p>
        <div className="review-nav">
          <button type="button" className="btn btn-primary" onClick={onNext}>
            Weiter →
          </button>
        </div>
      </div>
    );
  }

  const space = spaces.find((s) => s.id === spaceId);
  const dueLabel = date ? dueInfo(date, time || null)?.label : undefined;

  return (
    <>
      <div
        className="review-card"
        style={
          space
            ? ({ "--space-color": space.color } as React.CSSProperties)
            : undefined
        }
      >
        <p className="review-progress">
          {index + 1} von {total}
        </p>
        <p className="review-item-title">{current.title}</p>

        {error && <p className="form-error">{error}</p>}

        {spaces.length === 0 ? (
          <p className="inbox-hint">
            Du hast noch keinen Space. Leg links in der Seitenleiste einen an,
            dann kannst du hier einsortieren.
          </p>
        ) : (
          <div className="review-spaces">
            {spaces.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === spaceId}
                className={`review-space-chip${s.id === spaceId ? " active" : ""}`}
                style={{ "--space-color": s.color } as React.CSSProperties}
                onClick={() => pickSpace(s.id)}
              >
                {i < 9 && <span className="review-space-num">{i + 1}</span>}
                {s.name}
              </button>
            ))}
          </div>
        )}

        <div className="review-date">
          <button
            type="button"
            className={`sort-btn sort-btn-date${dateOpen || date ? " active" : ""}`}
            aria-expanded={dateOpen}
            onClick={() => setDateOpen((o) => !o)}
          >
            <CalendarIcon /> {dueLabel ? dueLabel : "Datum (optional)"}
          </button>
          {dateOpen && (
            <DueFields
              date={date}
              time={time}
              onChange={(d, t) => {
                setDate(d);
                setTime(t);
              }}
            />
          )}
        </div>

        <div className="review-actions">
          {SORT_ACTIONS.map((a) => (
            <button
              key={a.kind}
              type="button"
              className={`sort-btn review-action sort-btn-${a.kind}`}
              disabled={!spaceId || busy}
              onClick={() => act(a.kind)}
            >
              {a.label}
              <kbd className="review-kbd">{a.key}</kbd>
            </button>
          ))}
          <button
            type="button"
            className="sort-btn review-action sort-btn-delete"
            disabled={busy}
            onClick={() => act("delete")}
          >
            Löschen
            <kbd className="review-kbd">Entf</kbd>
          </button>
          <button
            type="button"
            className="sort-btn review-action sort-btn-skip"
            disabled={busy}
            onClick={() => act("skip")}
          >
            Überspringen
            <kbd className="review-kbd">s</kbd>
          </button>
        </div>
      </div>

      <p className="review-shortcuts">
        Tasten: <kbd>1</kbd>–<kbd>9</kbd> Space · <kbd>a</kbd> Aufgabe ·{" "}
        <kbd>v</kbd> Vielleicht · <kbd>n</kbd> Notiz · <kbd>Entf</kbd> Löschen ·{" "}
        <kbd>s</kbd> Überspringen
      </p>
      <p className="review-skip-step">
        <button type="button" className="btn btn-ghost" onClick={onNext}>
          Eingang später – weiter zu den Spaces →
        </button>
      </p>
    </>
  );
}

/* --- Step 2: Spaces durchgehen --- */

function SpacesStep({
  spaces,
  doneIds,
  onToggleDone,
  onBack,
  onNext,
}: {
  spaces: Space[];
  doneIds: Set<string>;
  onToggleDone: (item: Item, done: boolean) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [items, setItems] = useState<Item[] | null>(null);
  const space = spaces[Math.min(index, spaces.length - 1)] as Space | undefined;
  const spaceId = space?.id;

  const load = useCallback(() => {
    if (!spaceId) return;
    api.items
      .list({ spaceId })
      .then(setItems)
      .catch(() => setItems((prev) => prev ?? []));
  }, [spaceId]);

  useEffect(() => {
    setItems(null);
    load();
  }, [load]);
  useWindowEvents([ITEMS_CHANGED], load);

  if (!space) {
    return (
      <div className="review-card review-card-calm">
        <p className="review-calm-title">Noch keine Spaces.</p>
        <div className="review-nav">
          <button type="button" className="btn btn-primary" onClick={onNext}>
            Weiter →
          </button>
        </div>
      </div>
    );
  }

  const tasks = (items ?? []).filter(
    (i) => i.kind === "task" && (!i.done || doneIds.has(i.id)),
  );
  const someday = (items ?? []).filter((i) => i.kind === "someday");
  const isLast = index >= spaces.length - 1;

  return (
    <div
      className="review-space"
      style={{ "--space-color": space.color } as React.CSSProperties}
    >
      <div className="review-space-head">
        <p className="review-progress">
          Space {index + 1} von {spaces.length}
        </p>
        <h2 className="review-space-name">
          <span className="space-dot" />
          {space.name}
        </h2>
      </div>

      {items === null ? (
        <div className="notepad">
          <p className="empty-hint">wird geladen …</p>
        </div>
      ) : (
        <>
          <section className="today-section">
            <h3 className="today-section-title">Offene Aufgaben</h3>
            <TodoList
              items={tasks}
              emptyLabel="Keine offenen Aufgaben."
              onToggleDone={(t) => {
                onToggleDone(t, !t.done);
                api.items.update(t.id, { done: !t.done });
              }}
              onTogglePriority={(t) =>
                api.items.update(t.id, { priority: !t.priority })
              }
              onSetDue={(t, dueDate, dueTime, recurrence) =>
                api.items.update(t.id, { dueDate, dueTime, recurrence })
              }
              onEdit={(t, changes) => api.items.update(t.id, changes)}
              onRemove={(t) => api.items.remove(t.id)}
            />
          </section>
          <section className="today-section">
            <h3 className="today-section-title">Vielleicht</h3>
            <TodoList
              items={someday}
              emptyLabel="Nichts auf der Vielleicht-Liste."
              onPromote={(t) => api.items.update(t.id, { kind: "task" })}
              onEdit={(t, changes) => api.items.update(t.id, changes)}
              onRemove={(t) => api.items.remove(t.id)}
            />
          </section>
        </>
      )}

      <div className="review-nav">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => (index === 0 ? onBack() : setIndex(index - 1))}
        >
          ← Zurück
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            if (isLast) onNext();
            else setIndex(index + 1);
          }}
        >
          {isLast ? "Abschließen →" : "Weiter →"}
        </button>
      </div>
    </div>
  );
}

/* --- Step 3: Fertig --- */

function DoneStep({
  sorted,
  deleted,
  done,
}: {
  sorted: number;
  deleted: number;
  done: number;
}) {
  const [status, setStatus] = useState<"saving" | "saved" | "error">("saving");
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    api.settings
      .completeReview()
      .then(() => setStatus("saved"))
      .catch(() => setStatus("error"));
  }, []);

  return (
    <div className="review-card review-card-calm">
      <p className="review-calm-title">
        Gut gemacht. Alles ist an seinem Platz.
      </p>
      <ul className="review-summary">
        <li>
          <strong>{sorted}</strong> {sorted === 1 ? "Eintrag" : "Einträge"}{" "}
          einsortiert
        </li>
        {deleted > 0 && (
          <li>
            <strong>{deleted}</strong> gelöscht
          </li>
        )}
        <li>
          <strong>{done}</strong> {done === 1 ? "Aufgabe" : "Aufgaben"} erledigt
        </li>
      </ul>
      {status === "error" && (
        <p className="form-error">
          Die Rückschau konnte nicht gespeichert werden.
        </p>
      )}
      <div className="review-nav review-nav-center">
        <Link to="/" className="btn btn-primary">
          Zu Heute →
        </Link>
      </div>
    </div>
  );
}
