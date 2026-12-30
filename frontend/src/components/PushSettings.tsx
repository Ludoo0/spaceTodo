import { useEffect, useState } from "react";
import { api } from "@/api";
import { type Messages, useT } from "@/i18n";
import {
  disablePush,
  enablePush,
  getPushState,
  type PushState,
} from "@/lib/push";

const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);

/** Why push cannot be turned on; null when it can. */
function hint(state: PushState, t: Messages["push"]): string | null {
  switch (state) {
    case "unsupported":
      return isIos ? t.unsupportedIos : t.unsupported;
    case "disabled":
      return t.disabled;
    case "denied":
      return t.denied;
    default:
      return null;
  }
}

/** Turns push notifications on or off for this device. */
export default function PushSettings() {
  const t = useT().push;
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    getPushState()
      .then(setState)
      .catch(() => setState("unsupported"));
  }, []);

  async function run(action: () => Promise<PushState>) {
    setBusy(true);
    setMessage(null);
    try {
      setState(await action());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t.failed);
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setMessage(null);
    try {
      const { delivered } = await api.push.test();
      setMessage(delivered > 0 ? t.testSent(delivered) : t.testNobody);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : t.testFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="push-settings" className="settings-section">
      <h2 className="section-title">{t.title}</h2>
      <p className="settings-hint">{t.hint}</p>

      {state === null && <p className="empty-hint">{t.checking}</p>}

      {state !== null && state !== "on" && state !== "off" && (
        <p className="settings-hint">{hint(state, t)}</p>
      )}

      {(state === "on" || state === "off") && (
        <div className="settings-actions">
          {state === "on" ? (
            <>
              <span className="push-status">{t.active}</span>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={busy}
                onClick={sendTest}
              >
                {t.sendTest}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={busy}
                onClick={() => run(disablePush)}
              >
                {t.turnOff}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => run(enablePush)}
            >
              {t.turnOn}
            </button>
          )}
        </div>
      )}

      {message && <p className="settings-hint push-message">{message}</p>}
    </section>
  );
}
