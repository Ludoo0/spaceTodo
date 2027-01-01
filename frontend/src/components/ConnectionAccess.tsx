import { useEffect, useState } from "react";
import { api } from "@/api";
import AccessEditor from "@/components/AccessEditor";
import { getT, useT } from "@/i18n";
import type { McpAccess, McpConnection, Space } from "@/types";

/** Changes what a connected assistant may access; applies once it is saved. */
export default function ConnectionAccess({
  connection,
  onSaved,
}: {
  connection: McpConnection;
  onSaved: (access: McpAccess) => void;
}) {
  const t = useT();
  const [spaces, setSpaces] = useState<Space[] | null>(null);
  const [access, setAccess] = useState(connection.access);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.spaces
      .list()
      .then(setSpaces)
      .catch((err) =>
        setError(err instanceof Error ? err.message : getT().common.loadFailed),
      );
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setStatus("saving");
    setError(null);
    try {
      const saved = await api.connections.setAccess(connection.id, access);
      setAccess(saved);
      setDirty(false);
      setStatus("saved");
      onSaved(saved);
    } catch (err) {
      setStatus("idle");
      setError(err instanceof Error ? err.message : t.common.saveFailed);
    }
  }

  return (
    <form className="mcp-access" onSubmit={save}>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {spaces === null ? (
        !error && <p className="empty-hint">{t.common.loading}</p>
      ) : (
        <>
          {connection.scope === "read" && (
            <p className="settings-hint">{t.access.readOnlyConnection}</p>
          )}
          <AccessEditor
            access={access}
            spaces={spaces}
            canWrite={connection.scope === "write"}
            disabled={status === "saving"}
            onChange={(next) => {
              setAccess(next);
              setDirty(true);
              setStatus("idle");
            }}
          />
          <div className="settings-actions">
            <span
              className={`quick-capture-status${status === "saved" ? " visible" : ""}`}
              aria-live="polite"
            >
              {status === "saved" ? t.settings.saved : ""}
            </span>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!dirty || status === "saving"}
            >
              {status === "saving" ? t.settings.saving : t.common.save}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
