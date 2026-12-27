export function startOfToday(): Date {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function latest(a: Date, b: Date): Date {
  return a > b ? a : b;
}

/** YYYY-MM-DD in the phone's own timezone, as the API expects. */
export function toIsoDay(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** 25/12/2026 */
export function formatDay(date: Date): string {
  return toIsoDay(date).split("-").reverse().join("/");
}

/** Reads YYYY-MM-DD as midnight on this phone, or null if it isn't a date. */
export function parseIsoDay(value: string | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return toIsoDay(date) === value ? date : null;
}

/** 25 Dec */
export function formatShortDay(date: Date): string {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** Fri, 25 Dec */
export function formatWeekday(date: Date): string {
  return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}
