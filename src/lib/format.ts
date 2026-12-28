/** "every month", "every 3 months" */
export function repeatText(every: unknown, unit: unknown): string {
  const n = Number(every || 1);
  const u = String(unit || "months");
  return n === 1 ? `every ${u.replace(/s$/, "")}` : `every ${n} ${u}`;
}
