import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/api";
import ConnectionSettings from "@/components/ConnectionSettings";
import LanguageSettings from "@/components/LanguageSettings";
import PushSettings from "@/components/PushSettings";
import ThemeSettings from "@/components/ThemeSettings";
import { getLocale, getT, useT } from "@/i18n";
import type { Settings as SettingsData } from "@/types";

// Displayed Monday first; values follow JS getDay() (0 = Sunday).
const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0];

function weekdayName(day: number): string {
  // 7 January 2024 was a Sunday
  return new Date(2024, 0, 7 + day).toLocaleDateString(getLocale(), {
    weekday: "long",
  });
}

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

function formatLastReview(value: string): string {
  return new Date(value).toLocaleString(getLocale(), {
    dateStyle: "full",
    timeStyle: "short",
  });
}

export default function Settings() {
  const t = useT();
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
        setError(err instanceof Error ? err.message : getT().common.loadFailed),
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
      setError(t.settings.saveFailed);
    }
  }

  return (
    <div className="page settings-page">
      <header className="page-header">
        <p className="eyebrow-plain">{t.settings.title}</p>
        <h1>{t.settings.title}</h1>
      </header>

      {error && <p className="form-error">{error}</p>}

      {settings === null ? (
        !error && (
          <div className="notepad">
            <p className="empty-hint">{t.common.loading}</p>
          </div>
        )
      ) : (
        <form className="settings-section" onSubmit={save}>
          <h2 className="section-title">{t.settings.reviewTitle}</h2>
          <p className="settings-hint">
            {t.settings.reviewHint(
              settings.lastReviewAt
                ? formatLastReview(settings.lastReviewAt)
                : t.settings.never,
            )}{" "}
            <Link to="/review" className="settings-link">
              {t.settings.startNow}
            </Link>
          </p>

          <div className="settings-grid">
            <label className="settings-field">
              <span>{t.settings.day}</span>
              <select
                className="settings-input"
                value={reviewDay}
                onChange={(e) => setReviewDay(Number(e.target.value))}
              >
                {WEEKDAYS.map((d) => (
                  <option key={d} value={d}>
                    {weekdayName(d)}
                  </option>
                ))}
              </select>
            </label>

            <label className="settings-field">
              <span>{t.settings.time}</span>
              <input
                className="settings-input"
                type="time"
                value={reviewTime}
                required
                onChange={(e) => setReviewTime(e.target.value)}
              />
            </label>

            <label className="settings-field settings-field-wide">
              <span>{t.settings.timezone}</span>
              <input
                className="settings-input"
                value={timezone}
                list={timeZones.length > 0 ? "timezone-list" : undefined}
                placeholder={t.settings.timezonePlaceholder}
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
              {t.settings.browserTimezone(browserTz)}{" "}
              <button
                type="button"
                className="link-btn"
                onClick={() => setTimezone(browserTz)}
              >
                {t.settings.useTimezone}
              </button>
            </p>
          )}

          <div className="settings-actions">
            <span
              className={`quick-capture-status${status === "saved" ? " visible" : ""}`}
              aria-live="polite"
            >
              {t.settings.saved}
            </span>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={!dirty || status === "saving"}
            >
              {status === "saving" ? t.settings.saving : t.common.save}
            </button>
          </div>
        </form>
      )}

      <LanguageSettings />

      <ThemeSettings />

      <PushSettings />

      <ConnectionSettings />
    </div>
  );
}
