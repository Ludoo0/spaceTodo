import type { FixedRecurrence, Recurrence, RecurrenceUnit } from "@/types";

export const MAX_INTERVAL = 999;

export const FIXED_LABELS: Record<FixedRecurrence, string> = {
  daily: "Täglich",
  weekdays: "Werktags",
  weekly: "Wöchentlich",
  monthly: "Monatlich",
};

export const UNIT_LABELS: Record<RecurrenceUnit, string> = {
  days: "Tage",
  weeks: "Wochen",
  months: "Monate",
  years: "Jahre",
};

const SINGLE_LABELS: Record<RecurrenceUnit, string> = {
  days: "Täglich",
  weeks: "Wöchentlich",
  months: "Monatlich",
  years: "Jährlich",
};

/** Splits "3-months" into its parts; null for the fixed rules. */
export function parseInterval(
  rule: Recurrence | null,
): { count: number; unit: RecurrenceUnit } | null {
  const [count, unit] = rule?.split("-") ?? [];
  if (!unit) return null;
  return { count: Number(count), unit: unit as RecurrenceUnit };
}

export function recurrenceLabel(rule: Recurrence): string {
  const interval = parseInterval(rule);
  if (!interval) return FIXED_LABELS[rule as FixedRecurrence];
  const { count, unit } = interval;
  return count === 1
    ? SINGLE_LABELS[unit]
    : `Alle ${count} ${UNIT_LABELS[unit]}`;
}
