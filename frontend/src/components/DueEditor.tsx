import { useState } from "react";
import { addDays, localDateString, nextMonday } from "@/lib/dates";
import type { Recurrence } from "@/types";

export const RECURRENCE_LABELS: Record<Recurrence, string> = {
  daily: "Täglich",
  weekdays: "Werktags",
  weekly: "Wöchentlich",
  monthly: "Monatlich",
};

interface DueFieldsProps {
  date: string;
  time: string;
  onChange: (date: string, time: string) => void;
  /** Called when a preset is tapped; defaults to just setting the date. */
  onPreset?: (date: string) => void;
}

/** Presets + date + optional time inputs (controlled, no save button). */
export function DueFields({ date, time, onChange, onPreset }: DueFieldsProps) {
  const today = localDateString();
  const presets = [
    { label: "Heute", value: today },
    { label: "Morgen", value: addDays(today, 1) },
    { label: "Nächste Woche", value: nextMonday(today) },
  ];

  return (
    <div className="due-fields">
      <div className="due-presets">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            className={`due-preset${date === p.value ? " active" : ""}`}
            onClick={() =>
              onPreset ? onPreset(p.value) : onChange(p.value, time)
            }
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="due-inputs">
        <input
          type="date"
          className="due-input"
          value={date}
          onChange={(e) => onChange(e.target.value, e.target.value ? time : "")}
          aria-label="Datum"
        />
        <input
          type="time"
          className="due-input due-input-time"
          value={time}
          disabled={!date}
          onChange={(e) => onChange(date, e.target.value)}
          aria-label="Uhrzeit (optional)"
        />
      </div>
    </div>
  );
}

interface DueEditorProps {
  dueDate: string | null;
  dueTime: string | null;
  recurrence: Recurrence | null;
  onSave: (
    dueDate: string | null,
    dueTime: string | null,
    recurrence: Recurrence | null,
  ) => void;
  onClose: () => void;
}

/** Inline editor to set, change or clear a task's due date and time. */
export default function DueEditor({
  dueDate,
  dueTime,
  recurrence,
  onSave,
  onClose,
}: DueEditorProps) {
  const [date, setDate] = useState(dueDate ?? "");
  const [time, setTime] = useState(dueTime ?? "");
  const [repeat, setRepeat] = useState<Recurrence | "">(recurrence ?? "");

  function save(d: string, t: string) {
    onSave(d || null, d && t ? t : null, d && repeat ? repeat : null);
    onClose();
  }

  return (
    <form
      className="due-editor"
      onSubmit={(e) => {
        e.preventDefault();
        save(date, time);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <DueFields
        date={date}
        time={time}
        onChange={(d, t) => {
          setDate(d);
          setTime(t);
        }}
        onPreset={(d) => save(d, time)}
      />
      <select
        className="due-input due-repeat"
        value={repeat}
        disabled={!date}
        onChange={(e) => setRepeat(e.target.value as Recurrence | "")}
        aria-label="Wiederholen"
      >
        <option value="">Nicht wiederholen</option>
        {Object.entries(RECURRENCE_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      <div className="due-editor-actions">
        {dueDate && (
          <button
            type="button"
            className="btn btn-ghost btn-danger-text"
            onClick={() => save("", "")}
          >
            Entfernen
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Abbrechen
        </button>
        <button type="submit" className="btn btn-small">
          Speichern
        </button>
      </div>
    </form>
  );
}
