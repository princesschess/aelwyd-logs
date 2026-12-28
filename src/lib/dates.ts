/** Date helpers. Dates are stored as local "YYYY-MM-DD" strings. */

export function toISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function fromISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function today(): string {
  return toISO(new Date());
}

export function addDays(iso: string, n: number): string {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Adds a repeat interval. Month/year math clamps to the end of the month (Jan 31 + 1 month = Feb 28/29). */
export function addInterval(iso: string, every: number, unit: string): string {
  const n = Math.max(1, Math.floor(every || 1));
  const d = fromISO(iso);
  if (unit === "days") return addDays(iso, n);
  if (unit === "weeks") return addDays(iso, n * 7);
  const months = unit === "years" ? n * 12 : n;
  const target = new Date(d.getFullYear(), d.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(d.getDate(), lastDay));
  return toISO(target);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((fromISO(b).getTime() - fromISO(a).getTime()) / 86400000);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function prettyDate(iso: string | undefined, ref = today()): string {
  if (!iso) return "";
  const diff = daysBetween(ref, iso);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  const d = fromISO(iso);
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  if (diff > 1 && diff < 7) return `${DAYS[d.getDay()]} ${base}`;
  return d.getFullYear() === fromISO(ref).getFullYear() ? base : `${base}, ${d.getFullYear()}`;
}

export function longDate(iso: string): string {
  const d = fromISO(iso);
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export { MONTHS, DAYS };
