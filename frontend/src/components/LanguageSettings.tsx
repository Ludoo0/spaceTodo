import { useState } from "react";
import { api } from "@/api";
import { type Language, setLanguage, useLanguage, useT } from "@/i18n";

// Each language in its own words, so that everyone finds the way back
const OPTIONS: { value: Language; label: string }[] = [
  { value: "en", label: "English" },
  { value: "de", label: "Deutsch" },
];

/** Language of the app, stored in the account (push reminders use it too). */
export default function LanguageSettings() {
  const t = useT();
  const language = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function pick(value: Language) {
    if (value === language || busy) return;
    setBusy(true);
    setError(null);
    try {
      await api.settings.update({ language: value });
      setLanguage(value);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.saveFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="settings-section">
      <h2 className="section-title">{t.language.title}</h2>
      <p className="settings-hint">{t.language.hint}</p>
      <fieldset className="theme-switch">
        <legend className="visually-hidden">{t.language.title}</legend>
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            lang={o.value}
            className={`theme-option${language === o.value ? " active" : ""}`}
            aria-pressed={language === o.value}
            onClick={() => pick(o.value)}
          >
            {o.label}
          </button>
        ))}
      </fieldset>
      {error && <p className="form-error">{error}</p>}
    </section>
  );
}
