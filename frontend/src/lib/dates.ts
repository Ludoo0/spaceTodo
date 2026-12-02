const WEEKDAYS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const MONTHS = [
  "Jan",
  "Feb",
  "Mär",
  "Apr",
  "Mai",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Okt",
  "Nov",
  "Dez",
];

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

/** Human label for a due date, e.g. "heute 14:00", "morgen", "Mo, 8. Dez". */
export function dueInfo(
  dueDate: string | null,
  dueTime: string | null,
  today: string = localDateString(),
): DueInfo | null {
  if (!dueDate) return null;
  const diff = daysBetween(today, dueDate);
  let label: string;
  if (diff === 0) label = "heute";
  else if (diff === 1) label = "morgen";
  else if (diff === -1) label = "gestern";
  else {
    const d = parseLocalDate(dueDate);
    label = `${WEEKDAYS[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
    if (d.getFullYear() !== parseLocalDate(today).getFullYear()) {
      label += ` ${d.getFullYear()}`;
    }
  }
  if (dueTime) label += ` ${dueTime}`;
  return { label, overdue: diff < 0, isToday: diff === 0 };
}

/** Long German date, e.g. "Mittwoch, 2. Dezember". */
export function formatLongDate(d: Date): string {
  return d.toLocaleDateString("de-DE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
