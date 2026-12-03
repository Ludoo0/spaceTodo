import { useState } from "react";
import { readTheme, setTheme, type ThemeChoice } from "@/lib/theme";

const OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: "system", label: "Wie System" },
  { value: "light", label: "Hell" },
  { value: "dark", label: "Dunkel" },
];

/** Light / dark / follow the system, stored per device. */
export default function ThemeSettings() {
  const [choice, setChoice] = useState<ThemeChoice>(readTheme);

  function pick(value: ThemeChoice) {
    setChoice(value);
    setTheme(value);
  }

  return (
    <section className="settings-section">
      <h2 className="section-title">Darstellung</h2>
      <p className="settings-hint">Gilt für dieses Gerät.</p>
      <fieldset className="theme-switch">
        <legend className="visually-hidden">Farbschema</legend>
        {OPTIONS.map((o) => (
          <button
            key={o.value}
            type="button"
            className={`theme-option${choice === o.value ? " active" : ""}`}
            aria-pressed={choice === o.value}
            onClick={() => pick(o.value)}
          >
            {o.label}
          </button>
        ))}
      </fieldset>
    </section>
  );
}
