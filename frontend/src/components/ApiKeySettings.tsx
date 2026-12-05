import { useCallback, useEffect, useState } from "react";
import { api } from "@/api";
import type { ApiKey, ApiKeyScope, CreatedApiKey } from "@/types";

const EXPIRY_OPTIONS: { value: number | null; label: string }[] = [
  { value: 90, label: "90 Tage" },
  { value: 30, label: "30 Tage" },
  { value: 365, label: "1 Jahr" },
  { value: null, label: "Nie" },
];

const SCOPE_LABEL: Record<ApiKeyScope, string> = {
  read: "Nur lesen",
  write: "Lesen und ändern",
};

function formatDate(value: string | null, fallback: string): string {
  if (!value) return fallback;
  return new Date(value).toLocaleDateString("de-DE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function isExpired(key: ApiKey): boolean {
  return key.expiresAt !== null && new Date(key.expiresAt) <= new Date();
}

function CopyButton({
  text,
  label = "Kopieren",
}: {
  text: string;
  label?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked: the text stays selectable */
    }
  }

  return (
    <button type="button" className="btn btn-ghost btn-small" onClick={copy}>
      {copied ? "Kopiert ✓" : label}
    </button>
  );
}

function Snippet({ title, text }: { title: string; text: string }) {
  return (
    <div className="api-key-snippet">
      <div className="api-key-snippet-head">
        <span>{title}</span>
        <CopyButton text={text} />
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  );
}

/** Personal API keys for connecting AI assistants via MCP. */
export default function ApiKeySettings() {
  const [keys, setKeys] = useState<ApiKey[] | null>(null);
  const [name, setName] = useState("");
  const [scope, setScope] = useState<ApiKeyScope>("write");
  const [expiresInDays, setExpiresInDays] = useState<number | null>(90);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedApiKey | null>(null);

  const mcpUrl = `${window.location.origin}/mcp`;

  const load = useCallback(() => {
    api.apiKeys
      .list()
      .then(setKeys)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Laden fehlgeschlagen"),
      );
  }, []);

  useEffect(load, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const key = await api.apiKeys.create({
        name: name.trim(),
        scope,
        expiresInDays,
      });
      setCreated(key);
      setName("");
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Anlegen fehlgeschlagen");
    } finally {
      setBusy(false);
    }
  }

  async function remove(key: ApiKey) {
    if (
      !window.confirm(
        `API-Key „${key.name}“ löschen? Programme, die ihn nutzen, verlieren sofort den Zugriff.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await api.apiKeys.remove(key.id);
      if (created?.id === key.id) setCreated(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Löschen fehlgeschlagen");
    }
  }

  return (
    <section id="api-keys" className="settings-section">
      <h2 className="section-title">KI-Assistenten (MCP)</h2>
      <p className="settings-hint">
        Mit einem API-Key kann ein KI-Assistent wie Claude deine Spaces und
        Einträge lesen und, wenn du es erlaubst, Aufgaben anlegen, abhaken und
        die Inbox sortieren. Adresse des MCP-Servers:{" "}
        <strong className="api-key-url">{mcpUrl}</strong>
      </p>

      {error && <p className="form-error">{error}</p>}

      {created && (
        <div className="api-key-created" role="status">
          <p className="api-key-created-title">
            Neuer Key „{created.name}“. Kopiere ihn jetzt: Er wird nur dieses
            eine Mal angezeigt.
          </p>
          <div className="api-key-secret">
            <code>{created.key}</code>
            <CopyButton text={created.key} />
          </div>

          <Snippet
            title="Claude Code"
            text={`claude mcp add --transport http --scope user spacetodo ${mcpUrl} --header "Authorization: Bearer ${created.key}"`}
          />
          <Snippet
            title="Andere MCP-Clients (Streamable HTTP)"
            text={`URL:    ${mcpUrl}\nHeader: Authorization: Bearer ${created.key}`}
          />

          <div className="settings-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setCreated(null)}
            >
              Fertig
            </button>
          </div>
        </div>
      )}

      {keys === null ? (
        !error && <p className="empty-hint">wird geladen …</p>
      ) : keys.length === 0 ? (
        <p className="settings-hint">Noch keine API-Keys angelegt.</p>
      ) : (
        <ul className="api-key-list">
          {keys.map((key) => (
            <li key={key.id} className="api-key-row">
              <div className="api-key-info">
                <span className="api-key-name">
                  {key.name}
                  <span
                    className={`api-key-badge${key.scope === "read" ? " read" : ""}`}
                  >
                    {SCOPE_LABEL[key.scope]}
                  </span>
                  {isExpired(key) && (
                    <span className="api-key-badge expired">abgelaufen</span>
                  )}
                </span>
                <span className="api-key-meta">
                  <code>{key.prefix}…</code> · erstellt{" "}
                  {formatDate(key.createdAt, "")} · zuletzt benutzt{" "}
                  {formatDate(key.lastUsedAt, "nie")} · läuft ab{" "}
                  {formatDate(key.expiresAt, "nie")}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-small btn-danger-text"
                onClick={() => remove(key)}
              >
                Löschen
              </button>
            </li>
          ))}
        </ul>
      )}

      <form className="api-key-form" onSubmit={create}>
        <div className="settings-grid">
          <label className="settings-field settings-field-wide">
            <span>Name</span>
            <input
              className="settings-input"
              value={name}
              maxLength={100}
              placeholder="z. B. Claude Code am Laptop"
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className="settings-field">
            <span>Rechte</span>
            <select
              className="settings-input"
              value={scope}
              onChange={(e) => setScope(e.target.value as ApiKeyScope)}
            >
              <option value="write">{SCOPE_LABEL.write}</option>
              <option value="read">{SCOPE_LABEL.read}</option>
            </select>
          </label>

          <label className="settings-field">
            <span>Gültig</span>
            <select
              className="settings-input"
              value={expiresInDays === null ? "" : String(expiresInDays)}
              onChange={(e) =>
                setExpiresInDays(e.target.value ? Number(e.target.value) : null)
              }
            >
              {EXPIRY_OPTIONS.map((o) => (
                <option key={o.label} value={o.value === null ? "" : o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="settings-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={busy || !name.trim()}
          >
            {busy ? "Wird angelegt …" : "API-Key anlegen"}
          </button>
        </div>
      </form>
    </section>
  );
}
