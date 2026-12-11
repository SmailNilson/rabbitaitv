import type { UsageDay } from './api';

/** Days the Worker keeps (its usage.ts). */
export const USAGE_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

/** "YYYY-MM-DD" of `ms` in this browser's time zone. */
function localDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * The 90 calendar days ending today (or on the TV's latest day, when its time zone is
 * already tomorrow), oldest first, each with that day's usage or null.
 */
export function usageCalendar(days: UsageDay[], now: number): { d: string; day: UsageDay | null }[] {
  const byDay = new Map(days.map((u) => [u.d, u]));
  const today = localDate(now);
  const latest = days.length ? days[days.length - 1].d : today;
  const end = Date.parse(`${latest > today ? latest : today}T00:00:00Z`);
  const out: { d: string; day: UsageDay | null }[] = [];
  for (let i = USAGE_DAYS - 1; i >= 0; i--) {
    const d = new Date(end - i * DAY_MS).toISOString().slice(0, 10);
    out.push({ d, day: byDay.get(d) ?? null });
  }
  return out;
}

/** A day the app was used at all. */
export const isActive = (u: UsageDay): boolean => u.opens > 0 || u.openS > 0;

export function usageTotals(days: UsageDay[]): { activeDays: number; opens: number; openS: number; watchS: number } {
  const active = days.filter(isActive);
  return {
    activeDays: active.length,
    opens: active.reduce((n, u) => n + u.opens, 0),
    openS: active.reduce((n, u) => n + u.openS, 0),
    watchS: active.reduce((n, u) => n + u.watchS, 0),
  };
}
