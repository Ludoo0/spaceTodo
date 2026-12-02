import { useEffect, useRef, useState } from "react";
import { api } from "@/api";

/** True when the keyboard focus is somewhere the user is typing. */
function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export default function QuickCapture() {
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<"idle" | "saved" | "error">("idle");
  const inputRef = useRef<HTMLInputElement>(null);

  // Global shortcut: "n" focuses the capture field.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "n" || e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      e.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Hide the confirmation again after a moment.
  useEffect(() => {
    if (status !== "saved") return;
    const timer = window.setTimeout(() => setStatus("idle"), 1800);
    return () => window.clearTimeout(timer);
  }, [status]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const title = draft.trim();
    if (!title || saving) return;
    setSaving(true);
    try {
      await api.items.create({ title });
      setDraft("");
      setStatus("saved");
    } catch {
      setStatus("error");
    } finally {
      setSaving(false);
      inputRef.current?.focus();
    }
  }

  return (
    <form className="quick-capture" onSubmit={submit}>
      <span className="quick-capture-icon" aria-hidden="true">
        +
      </span>
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          if (status === "error") setStatus("idle");
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.blur();
        }}
        placeholder="Was geht dir durch den Kopf? (n)"
        aria-label="Schnell erfassen"
        enterKeyHint="done"
      />
      <span
        className={`quick-capture-status${status !== "idle" ? " visible" : ""}${
          status === "error" ? " error" : ""
        }`}
        aria-live="polite"
      >
        {status === "saved" && "Im Eingang ✓"}
        {status === "error" && "Fehler – nochmal?"}
      </span>
    </form>
  );
}
