import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import ConnectionSettings from "@/components/ConnectionSettings";
import PushSettings from "@/components/PushSettings";
import ThemeSettings from "@/components/ThemeSettings";
import type { Settings as SettingsData } from "@/types";

// Displayed Monday first; values follow JS getDay() (0 = Sonntag).
const WEEKDAYS = [
  { value: 1, label: "Montag" },
  { value: 2, label: "Dienstag" },
  { value: 3, label: "Mittwoch" },
  { value: 4, label: "Donnerstag" },
  { value: 5, label: "Freitag" },
  { value: 6, label: "Samstag" },
  { value: 0, label: "Sonntag" },
];

function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

function supportedTimeZones(): string[] {
  const intl = Intl as typeof Intl & {
    supportedValuesOf?: (key: "timeZone") => string[];
  };
  try {
    return intl.supportedValuesOf?.("timeZone") ?? [];
  } catch {
    return [];
  }
}

function formatLastReview(value: string | null): string {
  if (!value) return "noch nie";
  return new Date(value).toLocaleString("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function Settings() {
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [reviewDay, setReviewDay] = useState(0);
  const [reviewTime, setReviewTime] = useState("18:00");
  const [timezone, setTimezone] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  const browserTz = useMemo(browserTimeZone, []);
  const timeZones = useMemo(supportedTimeZones, []);

  const apply = useCallback((s: SettingsData) => {
    setSettings(s);
    setReviewDay(s.reviewDay);
    setReviewTime(s.reviewTime);
    setTimezone(s.timezone);
  }, []);

  useEffect(() => {
    api.settings
      .get()
      .then(apply)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Laden fehlgeschlagen"),
      );
  }, [apply]);

  useEffect(() => {
    if (status !== "saved") return;
    const timer = window.setTimeout(() => setStatus("idle"), 1800);
    return () => window.clearTimeout(timer);
  }, [status]);

  const dirty =
    settings !== null &&
    (reviewDay !== settings.reviewDay ||
      reviewTime !== settings.reviewTime ||
      timezone.trim() !== settings.timezone);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!settings || !dirty) return;
    setStatus("saving");
    setError(null);
    try {
      const next = await api.settings.update({
        reviewDay,
        reviewTime,
        timezone: timezone.trim(),
      });
      apply(next);
      setStatus("saved");
    } catch {
      setStatus("idle");
      setError("Speichern fehlgeschlagen – ist die Zeitzone gültig?");
    }
  }

  return (
    <div className="page settings-page">
      <header className="page-header">
        <p className="eyebrow-plain">Einstellungen</p>
        <h1>Einstellungen</h1>
      </header>

      {error && <p className="form-error">{error}</p>}

      {settings === null ? (
        !error && (
          <div className="notepad">
            <p className="empty-hint">wird geladen …</p>
          </div>
        )
      ) : (
        <form className="settings-section" onSubmit={save}>
          <h2 className="section-title">Wöchentliche Rückschau</h2>
          <p className="settings-hint">
            Wann möchtest du deine Woche durchgehen? Letzte Rückschau:{" "}
            <strong>{formatLastReview(settings.lastReviewAt)}</strong>.{" "}
            <Link to="/review" className="settings-link">
              Jetzt starten →
            </Link>
          </p>

          <div className="settings-grid">
            <label className="settings-field">
              <span>Tag</span>
              <select
                className="settings-input"
                value={reviewDay}
                onChange={(e) => setReviewDay(Number(e.target.value))}
              >
                {WEEKDAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="settings-field">
              <span>Uhrzeit</span>
              <input
                className="settings-input"
                type="time"
                value={reviewTime}
                required
                onChange={(e) => setReviewTime(e.target.value)}
              />
            </label>

            <label className="settings-field settings-field-wide">
              <span>Zeitzone</span>
              <input
                className="settings-input"
                value={timezone}
                list={timeZones.length > 0 ? "timezone-list" : undefined}
                placeholder="z. B. Europe/Berlin"
                required
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setTimezone(e.target.value)}
              />
              {timeZones.length > 0 && (
                <datalist id="timezone-list">
                  {timeZones.map((tz) => (
                    <option key={tz} value={tz} />
                  ))}
                </datalist>
              )}
            </label>
          </div>

          {browserTz && browserTz !== timezone.trim() && (
            <p className="settings-hint">
              Dein Browser meldet <strong>{browserTz}</strong>.{" "}
              <button
                type="button"
                className="link-btn"
                onClick={() => setTimezone(browserTz)}
              >
                übernehmen
              </button>
            </p>
          )}

          <div className="settings-actions">
            <span
              className={`quick-capture-status${status === "saved" ? " visible" : ""}`}
              aria-live="polite"
            >
              Gespeichert ✓
            </span>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!dirty || status === "saving"}
            >
              {status === "saving" ? "Speichert …" : "Speichern"}
            </button>
          </div>
        </form>
      )}

      <ThemeSettings />

      <PushSettings />

      <ConnectionSettings />
    </div>
  );
}
