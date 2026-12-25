import { useCallback, useEffect, useState } from "react";
import { api } from "@/api";
import type { McpConnection } from "@/types";
import { SCOPE_LABEL } from "@/types";

function formatDate(value: string | null, fallback: string): string {
  if (!value) return fallback;
  return new Date(value).toLocaleDateString("de-DE", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Snippet({ title, text }: { title: string; text: string }) {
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
    <div className="mcp-snippet">
      <div className="mcp-snippet-head">
        <span>{title}</span>
        <button
          type="button"
          className="btn btn-ghost btn-small"
          onClick={copy}
        >
          {copied ? "Kopiert ✓" : "Kopieren"}
        </button>
      </div>
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  );
}

/** AI assistants that are signed in to the MCP server. */
export default function ConnectionSettings() {
  const [connections, setConnections] = useState<McpConnection[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mcpUrl = `${window.location.origin}/mcp`;

  const load = useCallback(() => {
    api.connections
      .list()
      .then(setConnections)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Laden fehlgeschlagen"),
      );
  }, []);

  useEffect(load, [load]);

  async function remove(connection: McpConnection) {
    if (
      !window.confirm(
        `„${connection.name}“ trennen? Der Assistent verliert sofort den Zugriff und muss sich neu anmelden.`,
      )
    ) {
      return;
    }
    setError(null);
    try {
      await api.connections.remove(connection.id);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Trennen fehlgeschlagen");
    }
  }

  return (
    <section id="mcp" className="settings-section">
      <h2 className="section-title">KI-Assistenten (MCP)</h2>
      <p className="settings-hint">
        Ein KI-Assistent wie Claude kann deine Spaces und Einträge lesen und,
        wenn du es erlaubst, Aufgaben anlegen, abhaken und die Inbox sortieren.
        Füge den Server im Assistenten hinzu und melde dich dort an. In Claude
        Code geht das mit <strong>/mcp</strong>.
      </p>

      <Snippet
        title="Claude Code"
        text={`claude mcp add --transport http --scope user spacetodo ${mcpUrl}`}
      />
      <Snippet title="Andere MCP-Clients (Streamable HTTP)" text={mcpUrl} />

      {error && <p className="form-error">{error}</p>}

      {connections === null ? (
        !error && <p className="empty-hint">wird geladen …</p>
      ) : connections.length === 0 ? (
        <p className="settings-hint">Noch kein Assistent verbunden.</p>
      ) : (
        <ul className="mcp-list">
          {connections.map((connection) => (
            <li key={connection.id} className="mcp-row">
              <div className="mcp-info">
                <span className="mcp-name">
                  {connection.name}
                  <span
                    className={`mcp-badge${connection.scope === "read" ? " read" : ""}`}
                  >
                    {SCOPE_LABEL[connection.scope]}
                  </span>
                </span>
                <span className="mcp-meta">
                  verbunden seit {formatDate(connection.createdAt, "")} ·
                  zuletzt benutzt {formatDate(connection.lastUsedAt, "nie")}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-small btn-danger-text"
                onClick={() => remove(connection)}
              >
                Trennen
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
