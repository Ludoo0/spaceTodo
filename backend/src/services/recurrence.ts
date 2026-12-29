// Recurring tasks: when a task with a rule is ticked off, the next one is
// created with the next due date. Dates are plain "YYYY-MM-DD" strings.

/** Fixed rules, or a custom interval such as "3-months" (every 3 months). */
export type Recurrence =
  | "daily"
  | "weekdays"
  | "weekly"
  | "monthly"
  | `${number}-${"days" | "weeks" | "months" | "years"}`;

/** Matches every valid rule; custom intervals go from 1 to 999. */
export const RECURRENCE_PATTERN =
  /^(daily|weekdays|weekly|monthly|[1-9]\d{0,2}-(days|weeks|months|years))$/;

const DAY_MS = 24 * 60 * 60 * 1000;

/** Today's date "YYYY-MM-DD" in the given IANA time zone. */
export function localDate(timeZone: string, at = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(at);
  } catch {
    return at.toISOString().slice(0, 10);
  }
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** Same day of month, clamped to the month's last day (31 Jan → 28/29 Feb). */
function addMonths(date: string, months: number, dayOfMonth: number): string {
  const [y = 1970, m = 1] = date.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
  ).getUTCDate();
  first.setUTCDate(Math.min(dayOfMonth, lastDay));
  return first.toISOString().slice(0, 10);
}

function step(rule: Recurrence, date: string, dayOfMonth: number): string {
  switch (rule) {
    case "daily":
      return addDays(date, 1);
    case "weekly":
      return addDays(date, 7);
    case "monthly":
      return addMonths(date, 1, dayOfMonth);
    case "weekdays": {
      let next = addDays(date, 1);
      // 0 = Sunday, 6 = Saturday
      while ([0, 6].includes(new Date(`${next}T00:00:00Z`).getUTCDay())) {
        next = addDays(next, 1);
      }
      return next;
    }
  }
  const [count = "1", unit] = rule.split("-");
  const n = Number(count);
  switch (unit) {
    case "days":
      return addDays(date, n);
    case "weeks":
      return addDays(date, n * 7);
    case "months":
      return addMonths(date, n, dayOfMonth);
    case "years":
      return addMonths(date, n * 12, dayOfMonth);
    default:
      throw new Error(`Unknown recurrence: ${rule}`);
  }
}

/**
 * The next due date after `dueDate` that lies after `today`. Missed
 * occurrences are skipped, so a daily task ticked off late is due tomorrow,
 * not on a day that has already passed.
 */
export function nextDueDate(
  rule: Recurrence,
  dueDate: string,
  today: string,
): string {
  const dayOfMonth = Number(dueDate.slice(8, 10));
  let next = step(rule, dueDate, dayOfMonth);
  for (let guard = 0; next <= today && guard < 5000; guard++) {
    next = step(rule, next, dayOfMonth);
  }
  return next;
}
