import { useEffect, useState } from "react";
import { api } from "@/api";
import Logo from "@/components/Logo";
import {
  type ConnectionRequest,
  type McpScope,
  SCOPE_LABEL,
  type User,
} from "@/types";

const SCOPES: McpScope[] = ["write", "read"];

/** Consent page: an AI assistant asks for access to the user's account. */
export default function Connect({ user }: { user: User }) {
  const account = user.name || user.email;
  const token =
    new URLSearchParams(window.location.search).get("request") ?? "";
  const [request, setRequest] = useState<ConnectionRequest | null>(null);
  const [scope, setScope] = useState<McpScope>("read");
  const [status, setStatus] = useState<"open" | "busy" | "done">("open");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api.connections
      .request(token)
      .then((r) => {
        setRequest(r);
        setScope(r.scope);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Laden fehlgeschlagen"),
      );
  }, [token]);

  async function decide(allow: boolean) {
    setStatus("busy");
    setError(null);
    try {
      const { redirectTo } = await api.connections.decide({
        request: token,
        allow,
        scope,
      });
      setStatus("done");
      window.location.assign(redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Das hat nicht geklappt");
      setStatus("open");
    }
  }

  return (
    <div className="login-screen">
      <main className="login-card">
        <Logo size={36} className="login-logo" />

        {error && <p className="form-error">{error}</p>}
        {!request && !error && <p>wird geladen …</p>}

        {request && status === "done" && (
          <p>Fertig. Du kannst dieses Fenster schließen.</p>
        )}

        {request && status !== "done" && (
          <>
            <h1 className="connect-title">
              „{request.clientName}“ möchte auf dein SpaceTodo zugreifen
            </h1>
            <p className="connect-hint">
              {account && (
                <>
                  Angemeldet als <strong>{account}</strong>.{" "}
                </>
              )}
              Danach geht es zurück zu <strong>{request.redirectTarget}</strong>
              . Erlaube das nur, wenn du die Anmeldung gerade selbst gestartet
              hast.
            </p>

            <fieldset className="connect-scopes">
              <legend>Rechte</legend>
              {SCOPES.filter(
                (s) => s === "read" || request.scope === "write",
              ).map((s) => (
                <label key={s}>
                  <input
                    type="radio"
                    name="scope"
                    checked={scope === s}
                    onChange={() => setScope(s)}
                  />
                  {SCOPE_LABEL[s]}
                </label>
              ))}
            </fieldset>

            <div className="connect-actions">
              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={status === "busy"}
                onClick={() => decide(true)}
              >
                Erlauben
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                disabled={status === "busy"}
                onClick={() => decide(false)}
              >
                Ablehnen
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
