import { getLocale, getT } from "@/i18n";

/** Time zone of the browser, e.g. "Europe/Berlin"; empty if unknown. */
export function browserTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
  } catch {
    return "";
  }
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

/** "YYYY-MM-DD" in the browser's local time zone (toISOString would be UTC). */
export function localDateString(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Parse "YYYY-MM-DD" as a local date (midnight). */
export function parseLocalDate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/** Shift a "YYYY-MM-DD" string by whole days. */
export function addDays(value: string, days: number): string {
  const d = parseLocalDate(value);
  d.setDate(d.getDate() + days);
  return localDateString(d);
}

/** Next Monday after `today` (never today itself). */
export function nextMonday(today: string = localDateString()): string {
  const day = parseLocalDate(today).getDay();
  const diff = (8 - day) % 7 || 7;
  return addDays(today, diff);
}

/** Whole days between two "YYYY-MM-DD" strings (b - a). */
export function daysBetween(a: string, b: string): number {
  const ms = parseLocalDate(b).getTime() - parseLocalDate(a).getTime();
  return Math.round(ms / 86_400_000);
}

export interface DueInfo {
  label: string;
  overdue: boolean;
  isToday: boolean;
}

/** "HH:MM" in the style of the locale, e.g. "14:00" or "2:00 PM". */
function formatTime(time: string): string {
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(getLocale(), {
    timeStyle: "short",
  });
}

/** Human label for a due date, e.g. "today 2:00 PM", "tomorrow", "Tue, Dec 8". */
export function dueInfo(
  dueDate: string | null,
  dueTime: string | null,
  today: string = localDateString(),
): DueInfo | null {
  if (!dueDate) return null;
  const diff = daysBetween(today, dueDate);
  const t = getT().due;
  let label: string;
  if (diff === 0) label = t.today;
  else if (diff === 1) label = t.tomorrow;
  else if (diff === -1) label = t.yesterday;
  else {
    const d = parseLocalDate(dueDate);
    const sameYear = d.getFullYear() === parseLocalDate(today).getFullYear();
    label = t.shortDate(d, !sameYear);
  }
  if (dueTime) label += ` ${formatTime(dueTime)}`;
  return { label, overdue: diff < 0, isToday: diff === 0 };
}

/** Long date, e.g. "Wednesday, December 2". */
export function formatLongDate(d: Date): string {
  return d.toLocaleDateString(getLocale(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
