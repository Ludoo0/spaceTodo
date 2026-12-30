import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import { useT } from "@/i18n";
import type { Item } from "@/types";

export default function Capture() {
  const t = useT();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [captured, setCaptured] = useState<Item[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const title = draft.trim();
    if (!title || saving) return;
    setSaving(true);
    setError(null);
    try {
      const item = await api.items.create({ title });
      setCaptured((prev) => [item, ...prev]);
      setDraft("");
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.saveFailed);
    } finally {
      setSaving(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="page capture-page">
      <header className="page-header">
        <p className="eyebrow-plain">{t.capture.eyebrow}</p>
        <h1>{t.capture.title}</h1>
      </header>

      <form className="capture-form" onSubmit={submit}>
        <input
          ref={inputRef}
          className="capture-input"
          // biome-ignore lint/a11y/noAutofocus: capture page exists to type immediately
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t.capture.placeholder}
          aria-label={t.capture.label}
          enterKeyHint="send"
          autoComplete="off"
        />
        <button
          type="submit"
          className="btn btn-primary capture-submit"
          disabled={saving || !draft.trim()}
        >
          {saving ? "…" : t.capture.submit}
        </button>
      </form>
      {error && <p className="form-error">{error}</p>}

      {captured.length > 0 && (
        <section className="capture-recent">
          <h2 className="section-title">{t.capture.recent}</h2>
          <ul className="capture-recent-list">
            {captured.map((item) => (
              <li key={item.id}>
                <span className="capture-recent-check" aria-hidden="true">
                  ✓
                </span>
                {item.title}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link to="/inbox" className="capture-inbox-link">
        {t.capture.toInbox}
      </Link>
    </div>
  );
}
