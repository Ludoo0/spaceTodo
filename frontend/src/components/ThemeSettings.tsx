import { useState } from "react";
import { useT } from "@/i18n";
import { readTheme, setTheme, type ThemeChoice } from "@/lib/theme";

const OPTIONS: ThemeChoice[] = ["system", "light", "dark"];

/** Light / dark / follow the system, stored per device. */
export default function ThemeSettings() {
  const t = useT();
  const [choice, setChoice] = useState<ThemeChoice>(readTheme);

  function pick(value: ThemeChoice) {
    setChoice(value);
    setTheme(value);
  }

  return (
    <section className="settings-section">
      <h2 className="section-title">{t.theme.title}</h2>
      <p className="settings-hint">{t.theme.hint}</p>
      <fieldset className="theme-switch">
        <legend className="visually-hidden">{t.theme.legend}</legend>
        {OPTIONS.map((value) => (
          <button
            key={value}
            type="button"
            className={`theme-option${choice === value ? " active" : ""}`}
            aria-pressed={choice === value}
            onClick={() => pick(value)}
          >
            {t.theme[value]}
          </button>
        ))}
      </fieldset>
    </section>
  );
}
