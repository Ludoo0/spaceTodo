import { useEffect, useState } from "react";
import { api } from "@/api";
import AccessEditor from "@/components/AccessEditor";
import Logo from "@/components/Logo";
import { getT, useT } from "@/i18n";
import type {
  ConnectionRequest,
  McpAccess,
  McpScope,
  Space,
  User,
} from "@/types";

const SCOPES: McpScope[] = ["write", "read"];
const ALL_SPACES: McpAccess = {
  mode: "all",
  inbox: { read: false, write: false },
  spaces: [],
};

/** Consent page: an AI assistant asks for access to the user's account. */
export default function Connect({ user }: { user: User }) {
  const t = useT();
  const account = user.name || user.email;
  const token =
    new URLSearchParams(window.location.search).get("request") ?? "";
  const [request, setRequest] = useState<ConnectionRequest | null>(null);
  const [scope, setScope] = useState<McpScope>("read");
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [access, setAccess] = useState<McpAccess>(ALL_SPACES);
  const [status, setStatus] = useState<"open" | "busy" | "done">("open");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.connections.request(token), api.spaces.list()])
      .then(([r, s]) => {
        setRequest(r);
        setSpaces(s);
        // Never more than asked for, and by default not more than last time
        setScope(r.scope === "read" ? "read" : (r.previous?.scope ?? "write"));
        setAccess(r.previous?.access ?? ALL_SPACES);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : getT().common.loadFailed),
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
        access,
      });
      setStatus("done");
      window.location.assign(redirectTo);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.connect.failed);
      setStatus("open");
    }
  }

  return (
    <div className="login-screen">
      <main className="login-card">
        <Logo size={36} className="login-logo" />

        {error && <p className="form-error">{error}</p>}
        {!request && !error && <p>{t.common.loading}</p>}

        {request && status === "done" && <p>{t.connect.done}</p>}

        {request && status !== "done" && (
          <>
            <h1 className="connect-title">
              {t.connect.title(request.clientName)}
            </h1>
            <p className="connect-hint">
              {account && <>{t.connect.signedInAs(account)} </>}
              {t.connect.hint(request.redirectTarget)}
            </p>

            {request.previous && (
              <p className="connect-hint">{t.connect.previous}</p>
            )}

            <fieldset className="connect-scopes">
              <legend>{t.connect.permissions}</legend>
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
                  {t.scopes[s]}
                </label>
              ))}
            </fieldset>

            <AccessEditor
              access={access}
              spaces={spaces}
              canWrite={scope === "write"}
              disabled={status === "busy"}
              onChange={setAccess}
            />

            <div className="connect-actions">
              <button
                type="button"
                className="btn btn-primary btn-block"
                disabled={status === "busy"}
                onClick={() => decide(true)}
              >
                {t.connect.allow}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-block"
                disabled={status === "busy"}
                onClick={() => decide(false)}
              >
                {t.connect.deny}
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
