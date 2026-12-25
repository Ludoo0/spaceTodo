import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "@/api";
import { dueInfo } from "@/lib/dates";
import { ITEMS_CHANGED, useWindowEvents } from "@/lib/itemsEvents";
import type { Item, ItemKind } from "@/types";

const DEBOUNCE_MS = 200;

const KIND_LABELS: Record<ItemKind, string> = {
  inbox: "Eingang",
  task: "Aufgabe",
  someday: "Vielleicht",
  note: "Notiz",
};

/** The page that shows the item. */
function itemPath(item: Item): string {
  if (item.kind === "inbox") return "/inbox";
  const tab = { task: "", someday: "?tab=someday", note: "?tab=notes" };
  return `/space/${item.spaceId}${tab[item.kind]}`;
}

function describe(item: Item): string {
  return [
    KIND_LABELS[item.kind],
    item.done ? "erledigt" : dueInfo(item.dueDate, item.dueTime)?.label,
  ]
    .filter(Boolean)
    .join(" · ");
}

export default function Search() {
  // The search runs with the text in the URL, so "back" returns to the results.
  // The input has its own state: the router applies URL changes with a delay,
  // which would swallow letters while typing fast.
  const [params, setParams] = useSearchParams();
  const query = params.get("q") ?? "";
  const [text, setText] = useState(query);
  const written = useRef(query);

  // URL changed by a link, not by typing (e.g. "Suche" in the sidebar)
  useEffect(() => {
    if (query === written.current) return;
    written.current = query;
    setText(query);
  }, [query]);

  useEffect(() => {
    const next = text.trim();
    if (next === written.current) return;
    const timer = window.setTimeout(() => {
      written.current = next;
      setParams(next ? { q: next } : {}, { replace: true });
    }, DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [text, setParams]);

  const [result, setResult] = useState<{
    items: Item[];
    hasMore: boolean;
  } | null>(null);
  const [error, setError] = useState(false);
  const latest = useRef(0);

  const load = useCallback(() => {
    // Answers may arrive out of order; only the latest request counts
    const id = ++latest.current;
    if (!query) {
      setResult(null);
      setError(false);
      return;
    }
    api.items
      .search(query)
      .then((next) => {
        if (id !== latest.current) return;
        setResult(next);
        setError(false);
      })
      .catch(() => {
        if (id === latest.current) setError(true);
      });
  }, [query]);

  useEffect(load, [load]);

  useWindowEvents([ITEMS_CHANGED], load);

  return (
    <div className="page">
      <header className="page-header">
        <p className="eyebrow-plain">Suche</p>
        <h1>Alles durchsuchen</h1>
      </header>

      <input
        type="search"
        className="capture-input search-input"
        // biome-ignore lint/a11y/noAutofocus: search page exists to type immediately
        autoFocus
        value={text}
        maxLength={200}
        onChange={(e) => setText(e.target.value)}
        placeholder="Aufgaben, Notizen, Eingang …"
        aria-label="Suchbegriff"
        enterKeyHint="search"
        autoComplete="off"
      />

      {error && <p className="form-error">Suche fehlgeschlagen</p>}

      <div aria-live="polite">
        {query && result?.items.length === 0 && (
          <p className="empty-hint">Nichts gefunden.</p>
        )}
        {result?.hasMore && (
          <p className="empty-hint">
            Es gibt noch mehr Treffer. Gib mehr ein, um sie einzugrenzen.
          </p>
        )}
      </div>

      {result && result.items.length > 0 && (
        <ul className="search-results">
          {result.items.map((item) => (
            <li key={item.id}>
              <Link
                to={itemPath(item)}
                className={`search-result${item.done ? " done" : ""}`}
              >
                <span className="search-result-text">
                  <span className="search-result-title">{item.title}</span>
                  {item.body && (
                    <span className="search-result-body">{item.body}</span>
                  )}
                  <span className="search-result-kind">{describe(item)}</span>
                </span>
                {item.space && (
                  <span
                    className="todo-space-tag"
                    style={
                      {
                        "--space-color": item.space.color,
                      } as React.CSSProperties
                    }
                  >
                    {item.space.name}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
