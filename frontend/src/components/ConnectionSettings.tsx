import { useCallback, useEffect, useState } from "react";
import { api } from "@/api";
import { getLocale, getT, useT } from "@/i18n";
import type { McpConnection } from "@/types";

function formatDate(value: string): string {
  return new Date(value).toLocaleDateString(getLocale(), {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function Snippet({ title, text }: { title: string; text: string }) {
  const t = useT().connections;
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
          {copied ? t.copied : t.copy}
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
  const t = useT();
  const [connections, setConnections] = useState<McpConnection[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mcpUrl = `${window.location.origin}/mcp`;

  const load = useCallback(() => {
    api.connections
      .list()
      .then(setConnections)
      .catch((err) =>
        setError(err instanceof Error ? err.message : getT().common.loadFailed),
      );
  }, []);

  useEffect(load, [load]);

  async function remove(connection: McpConnection) {
    if (!window.confirm(t.connections.confirmDisconnect(connection.name))) {
      return;
    }
    setError(null);
    try {
      await api.connections.remove(connection.id);
      load();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t.connections.disconnectFailed,
      );
    }
  }

  return (
    <section id="mcp" className="settings-section">
      <h2 className="section-title">{t.connections.title}</h2>
      <p className="settings-hint">{t.connections.hint}</p>

      <Snippet
        title="Claude Code"
        text={`claude mcp add --transport http --scope user spacetodo ${mcpUrl}`}
      />
      <Snippet title={t.connections.otherClients} text={mcpUrl} />

      {error && <p className="form-error">{error}</p>}

      {connections === null ? (
        !error && <p className="empty-hint">{t.common.loading}</p>
      ) : connections.length === 0 ? (
        <p className="settings-hint">{t.connections.none}</p>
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
                    {t.scopes[connection.scope]}
                  </span>
                </span>
                <span className="mcp-meta">
                  {t.connections.meta(
                    formatDate(connection.createdAt),
                    connection.lastUsedAt && formatDate(connection.lastUsedAt),
                  )}
                </span>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-small btn-danger-text"
                onClick={() => remove(connection)}
              >
                {t.connections.disconnect}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
