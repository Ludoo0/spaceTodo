import { useEffect, useState } from "react";
import { api } from "@/api";
import {
  disablePush,
  enablePush,
  getPushState,
  type PushState,
} from "@/lib/push";

const isIos = /iPad|iPhone|iPod/.test(navigator.userAgent);

const HINTS: Record<Exclude<PushState, "on" | "off">, string> = {
  unsupported: isIos
    ? "Auf dem iPhone funktionieren Benachrichtigungen nur, wenn du SpaceTodo über „Teilen → Zum Home-Bildschirm“ installierst und von dort öffnest."
    : "Dieser Browser unterstützt keine Push-Benachrichtigungen.",
  disabled:
    "Push ist auf dem Server noch nicht eingerichtet (VAPID-Schlüssel fehlen in der .env).",
  denied:
    "Benachrichtigungen sind für diese Seite blockiert. Du kannst sie in den Browser-Einstellungen wieder erlauben.",
};

/** Turns push notifications on or off for this device. */
export default function PushSettings() {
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
      setMessage(
        err instanceof Error ? err.message : "Das hat nicht geklappt.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setMessage(null);
    try {
      const { delivered } = await api.push.test();
      setMessage(
        delivered > 0
          ? `Test gesendet an ${delivered} ${delivered === 1 ? "Gerät" : "Geräte"}.`
          : "Kein Gerät erreicht.",
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Test fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="push-settings" className="settings-section">
      <h2 className="section-title">Benachrichtigungen</h2>
      <p className="settings-hint">
        Erinnerungen für Aufgaben mit Uhrzeit und für deine wöchentliche
        Rückschau. Gilt für dieses Gerät; aktiviere es auf Handy und PC jeweils
        einmal.
      </p>

      {state === null && <p className="empty-hint">wird geprüft …</p>}

      {state !== null && state !== "on" && state !== "off" && (
        <p className="settings-hint">{HINTS[state]}</p>
      )}

      {(state === "on" || state === "off") && (
        <div className="settings-actions">
          {state === "on" ? (
            <>
              <span className="push-status">Aktiv auf diesem Gerät ✓</span>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={busy}
                onClick={sendTest}
              >
                Test senden
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                disabled={busy}
                onClick={() => run(disablePush)}
              >
                Ausschalten
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => run(enablePush)}
            >
              Benachrichtigungen aktivieren
            </button>
          )}
        </div>
      )}

      {message && <p className="settings-hint push-message">{message}</p>}
    </section>
  );
}
