import { getT } from "@/i18n";
import type { FixedRecurrence, Recurrence, RecurrenceUnit } from "@/types";

export const MAX_INTERVAL = 999;

/** Splits "3-months" into its parts; null for the fixed rules. */
export function parseInterval(
  rule: Recurrence | null,
): { count: number; unit: RecurrenceUnit } | null {
  const [count, unit] = rule?.split("-") ?? [];
  if (!unit) return null;
  return { count: Number(count), unit: unit as RecurrenceUnit };
}

export function recurrenceLabel(rule: Recurrence): string {
  const t = getT().repeat;
  const interval = parseInterval(rule);
  if (!interval) return t.fixed[rule as FixedRecurrence];
  const { count, unit } = interval;
  return count === 1 ? t.single[unit] : t.everyN(count, t.units(count)[unit]);
}
