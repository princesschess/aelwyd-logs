import type { Rec, TypeId } from "./schema";
import { addDays, daysBetween, today } from "./dates";

export type Index = Map<string, Rec>;

export function indexRecords(records: Rec[]): Index {
  return new Map(records.map((r) => [r.id, r]));
}

export function ofType(records: Rec[], type: TypeId): Rec[] {
  return records.filter((r) => r.type === type);
}

/** Which life area a record belongs to, following links (task → item → room → area). */
export function areaOf(r: Rec, idx: Index, depth = 0): string | undefined {
  if (r.type === "area") return r.id;
  if (r.areaId) return String(r.areaId);
  if (depth > 4) return undefined;
  for (const key of ["roomId", "itemId", "partId", "projectId"]) {
    const linked = r[key] ? idx.get(String(r[key])) : undefined;
    if (linked) {
      const a = areaOf(linked, idx, depth + 1);
      if (a) return a;
    }
  }
  return undefined;
}

export function roomOf(r: Rec, idx: Index): string | undefined {
  if (r.type === "room") return r.id;
  if (r.roomId) return String(r.roomId);
  const item = r.itemId ? idx.get(String(r.itemId)) : undefined;
  return item?.roomId ? String(item.roomId) : undefined;
}

export function inArea(records: Rec[], idx: Index, areaId: string, type?: TypeId): Rec[] {
  return records.filter((r) => (!type || r.type === type) && areaOf(r, idx) === areaId);
}

export function areas(records: Rec[]): Rec[] {
  return ofType(records, "area").sort((a, b) => Number(a.order ?? 99) - Number(b.order ?? 99) || a.title.localeCompare(b.title));
}

// ---------- agenda ----------

export type AgendaKind = "task" | "maintenance" | "bill" | "plant" | "event";

export interface AgendaEntry {
  key: string;
  date?: string;
  kind: AgendaKind;
  rec: Rec;
  overdue: boolean;
}

export function agenda(records: Rec[], opts: { from?: string; to?: string; includeUndated?: boolean } = {}): AgendaEntry[] {
  const t = today();
  const out: AgendaEntry[] = [];
  for (const r of records) {
    let date: string | undefined;
    let kind: AgendaKind;
    if (r.type === "task") {
      if (r.done) continue;
      date = r.due ? String(r.due) : undefined;
      kind = "task";
    } else if (r.type === "maintenance") {
      date = r.nextDue ? String(r.nextDue) : undefined;
      kind = "maintenance";
      if (!date) continue;
    } else if (r.type === "bill") {
      if (r.paid) continue;
      date = r.due ? String(r.due) : undefined;
      kind = "bill";
      if (!date) continue;
    } else if (r.type === "plant") {
      date = r.nextWatering ? String(r.nextWatering) : undefined;
      kind = "plant";
      if (!date) continue;
    } else if (r.type === "event") {
      date = r.date ? String(r.date) : undefined;
      kind = "event";
      if (!date) continue;
    } else continue;
    if (!date && !opts.includeUndated) continue;
    if (date && opts.from && date < opts.from && !(kind !== "event" && date < t)) continue;
    if (date && opts.to && date > opts.to) continue;
    out.push({ key: `${kind}:${r.id}`, date, kind, rec: r, overdue: !!date && date < t && kind !== "event" });
  }
  return out.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999") || String(a.rec.time || "").localeCompare(String(b.rec.time || "")));
}

export function dueStatus(date: string | undefined): "overdue" | "soon" | "ok" | "none" {
  if (!date) return "none";
  const d = daysBetween(today(), date);
  if (d < 0) return "overdue";
  if (d <= 14) return "soon";
  return "ok";
}

/** 0..1 "how cared-for is this room": share of maintenance that isn't overdue or due soon. */
export function roomHealth(records: Rec[], idx: Index, roomId: string) {
  const jobs = records.filter((r) => r.type === "maintenance" && roomOf(r, idx) === roomId);
  const overdue = jobs.filter((j) => dueStatus(j.nextDue as string) === "overdue");
  const soon = jobs.filter((j) => dueStatus(j.nextDue as string) === "soon");
  const items = records.filter((r) => r.type === "item" && r.roomId === roomId).length;
  const score = jobs.length ? (jobs.length - overdue.length - soon.length * 0.5) / jobs.length : 1;
  return { jobs, overdue, soon, items, score };
}

// ---------- connections ----------

const REF_KEYS = ["areaId", "roomId", "itemId", "partId", "projectId", "personId"];

/** Everything linked to or from a record, for the "Connected" panel. */
export function connections(r: Rec, records: Rec[], idx: Index) {
  const outgoing = REF_KEYS.map((k) => (r[k] ? idx.get(String(r[k])) : undefined)).filter((x): x is Rec => !!x);
  const incoming = records.filter((x) => x.id !== r.id && (REF_KEYS.some((k) => x[k] === r.id) || x.sourceId === r.id));
  return { outgoing, incoming };
}

/** Normalized monthly equivalent cost for a recurring bill. */
export function monthlyBillEstimate(r: Rec): number {
  const amt = Number(r.amount || 0);
  if (!amt || !r.repeatEvery || !r.repeatUnit) return 0;
  const n = Math.max(1, Number(r.repeatEvery));
  switch (String(r.repeatUnit)) {
    case "days":
      return (amt * 30.4375) / n;
    case "weeks":
      return (amt * 4.345) / n;
    case "months":
      return amt / n;
    case "years":
      return amt / (12 * n);
    default:
      return 0;
  }
}

export function isPartLow(r: Rec): boolean {
  if (r.type !== "part" || r.kind !== "consumable") return false;
  const qty = Number(r.quantityOnHand ?? 0);
  const min = r.reorderAt !== undefined ? Number(r.reorderAt) : 0;
  return qty <= min;
}

export function upcomingRange(days = 30) {
  const t = today();
  return { from: t, to: addDays(t, days) };
}

export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}
