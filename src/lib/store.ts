import { useSyncExternalStore } from "react";
import type { Rec, SaraData, Settings, TypeId } from "./schema";
import { emptyData, newId, starterRecords } from "./seed";
import { persistence, type LoadResult, type Platform, detectPlatform } from "./persist";
import { addInterval, today } from "./dates";

export type SaveStatus = "loading" | "saved" | "saving" | "error";

interface StoreState {
  data: SaraData;
  status: SaveStatus;
  error?: string;
  location: string;
  folder?: string;
  platform: Platform;
  isDefaultFolder?: boolean;
  migratedFrom?: string;
  /** Bumped when data was reloaded from outside, so the UI can show a notice. */
  externalReloads: number;
}

let state: StoreState = { data: emptyData(), status: "loading", location: "", externalReloads: 0, platform: detectPlatform() };
const listeners = new Set<() => void>();
let saveTimer: ReturnType<typeof setTimeout> | undefined;

function emit() {
  for (const l of listeners) l();
}

function setState(patch: Partial<StoreState>) {
  state = { ...state, ...patch };
  emit();
}

/** Accepts anything that looks like Sara data and fills in missing parts, so hand/AI edits are forgiving. */
export function normalize(raw: unknown): SaraData {
  const base = emptyData();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<SaraData>;
  const records = Array.isArray(r.records)
    ? r.records
        .filter((x): x is Rec => !!x && typeof x === "object" && typeof (x as Rec).type === "string")
        .map((x) => ({
          ...x,
          id: x.id || newId(x.type),
          title: x.title ?? "",
          createdAt: x.createdAt || new Date().toISOString(),
          updatedAt: x.updatedAt || new Date().toISOString(),
        }))
    : base.records;
  // Make sure the Home area always exists.
  if (!records.some((x) => x.id === "area_home")) {
    records.unshift(...starterRecords().filter((x) => x.id === "area_home"));
  }
  return {
    app: "aelwyd",
    schemaVersion: 1,
    updatedAt: r.updatedAt || base.updatedAt,
    settings: { ...base.settings, ...(r.settings || {}) },
    records,
  };
}

function scheduleSave() {
  setState({ status: "saving" });
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await persistence.save(JSON.stringify(state.data, null, 2));
      setState({ status: "saved", error: undefined });
    } catch (e) {
      setState({ status: "error", error: String(e) });
    }
  }, 300);
}

function commit(records: Rec[], settings = state.data.settings) {
  setState({ data: { ...state.data, records, settings, updatedAt: new Date().toISOString() } });
  scheduleSave();
}

/** Applies a load result (startup, or after switching data folders). */
export function applyLoad(res: LoadResult) {
  const meta = { location: res.location, folder: res.folder, platform: res.platform, isDefaultFolder: res.isDefaultFolder, migratedFrom: res.migratedFrom };
  if (res.content) {
    setState({ data: normalize(JSON.parse(res.content)), status: "saved", ...meta });
  } else {
    setState({ data: emptyData(), ...meta });
    scheduleSave();
  }
}

export async function initStore() {
  try {
    applyLoad(await persistence.load());
  } catch (e) {
    setState({ status: "error", error: `Could not load data: ${e}` });
  }
  persistence.onExternalChange((content) => {
    try {
      const data = normalize(JSON.parse(content));
      setState({ data, externalReloads: state.externalReloads + 1 });
    } catch {
      /* ignore half-written edits */
    }
  });
}

export function useStore<T>(select: (s: StoreState) => T): T {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => select(state),
  );
}

/** Writes any pending change immediately (used before switching folders or backing up). */
export async function flushSave() {
  clearTimeout(saveTimer);
  await persistence.save(JSON.stringify(state.data, null, 2));
  setState({ status: "saved" });
}

export const getState = () => state;

// ---------- actions ----------

export function addRecord(type: TypeId, fields: Partial<Rec>): Rec {
  const t = new Date().toISOString();
  const r: Rec = { ...fields, id: newId(type), type, title: (fields.title || "").trim(), createdAt: t, updatedAt: t };
  if (type === "maintenance") fillNextDue(r);
  if (type === "plant") fillNextWatering(r);
  commit([...state.data.records, r]);
  return r;
}

export function updateRecord(id: string, patch: Partial<Rec>) {
  commit(
    state.data.records.map((r) => {
      if (r.id !== id) return r;
      const next: Rec = { ...r, ...patch, id: r.id, type: r.type, updatedAt: new Date().toISOString() };
      // Recompute next due when the schedule changed but the user didn't set a date themselves.
      if (r.type === "maintenance" && !("nextDue" in patch) && ("lastDone" in patch || "repeatEvery" in patch || "repeatUnit" in patch)) {
        next.nextDue = undefined;
        fillNextDue(next);
      }
      if (r.type === "plant" && !("nextWatering" in patch) && ("lastWatered" in patch || "waterEveryDays" in patch)) {
        next.nextWatering = undefined;
        fillNextWatering(next);
      }
      return next;
    }),
  );
}

export function deleteRecord(id: string) {
  // Unlink anything pointing at the deleted record rather than leaving dangling ids.
  commit(
    state.data.records
      .filter((r) => r.id !== id)
      .map((r) => {
        const keys = Object.keys(r).filter((k) => k.endsWith("Id") && r[k] === id);
        if (!keys.length) return r;
        const copy = { ...r };
        for (const k of keys) delete copy[k];
        return copy;
      }),
  );
}

function fillNextDue(r: Rec) {
  if (!r.nextDue && r.lastDone && r.repeatEvery) {
    r.nextDue = addInterval(String(r.lastDone), Number(r.repeatEvery), String(r.repeatUnit || "months"));
  }
}

function fillNextWatering(r: Rec) {
  if (!r.nextWatering && r.lastWatered && r.waterEveryDays) {
    r.nextWatering = addInterval(String(r.lastWatered), Number(r.waterEveryDays), "days");
  }
}

/** Waters a plant today: logs it and rolls nextWatering forward. */
export function waterPlant(id: string, date = today()) {
  const r = state.data.records.find((x) => x.id === id);
  if (!r) return;
  const days = Math.max(1, Number(r.waterEveryDays || 7));
  const updated: Rec = { ...r, lastWatered: date, nextWatering: addInterval(date, days, "days"), updatedAt: new Date().toISOString() };
  const log = logEntry(`Watered ${r.title}`, r, date);
  log.tags = ["plant"];
  commit([...state.data.records.map((x) => (x.id === id ? updated : x)), log]);
}

/** Logs plant fertilization today. */
export function fertilizePlant(id: string, date = today()) {
  const r = state.data.records.find((x) => x.id === id);
  if (!r) return;
  const updated: Rec = { ...r, lastFertilized: date, updatedAt: new Date().toISOString() };
  const log = logEntry(`Fertilized ${r.title}`, r, date);
  log.tags = ["plant", "fertilize"];
  commit([...state.data.records.map((x) => (x.id === id ? updated : x)), log]);
}

function logEntry(title: string, from: Rec, date: string): Rec {
  const t = new Date().toISOString();
  return {
    id: newId("log"),
    type: "log",
    title,
    createdAt: t,
    updatedAt: t,
    date,
    sourceId: from.id,
    ...(from.type === "item" ? { itemId: from.id } : from.itemId ? { itemId: from.itemId } : {}),
    ...(from.roomId ? { roomId: from.roomId } : {}),
    ...(from.areaId ? { areaId: from.areaId } : {}),
  };
}

/** Marks a maintenance job done: logs it to the timeline, rolls nextDue forward, and uses 1 linked consumable part if any. */
export function markMaintenanceDone(
  id: string,
  date = today(),
  opts: { amount?: number; notes?: string; usePart?: boolean } = {},
): { partLow?: string } {
  const r = state.data.records.find((x) => x.id === id);
  if (!r) return {};
  const next = addInterval(date, Number(r.repeatEvery || 1), String(r.repeatUnit || "months"));
  const updated: Rec = { ...r, lastDone: date, nextDue: next, updatedAt: new Date().toISOString() };
  const log = logEntry(`${r.title}: done`, r, date);
  if (opts.amount !== undefined) log.amount = opts.amount;
  else if (r.estimatedCost !== undefined) log.amount = Number(r.estimatedCost);
  if (r.kind) log.tags = [String(r.kind)];
  if (opts.notes) log.notes = opts.notes;

  let partLow: string | undefined;
  const records = state.data.records.map((x) => {
    if (x.id === id) return updated;
    if (opts.usePart !== false && r.partId && x.id === r.partId && x.kind === "consumable") {
      const qty = Math.max(0, Number(x.quantityOnHand || 0) - 1);
      const reorder = x.reorderAt !== undefined ? Number(x.reorderAt) : 1;
      if (qty <= reorder) partLow = `${x.title} (${qty} left)`;
      return { ...x, quantityOnHand: qty, updatedAt: new Date().toISOString() };
    }
    return x;
  });
  commit([...records, log]);
  return { partLow };
}

/** Marks a bill paid: logs the payment and advances the next due date (or closes it if one-time). */
export function markBillPaid(id: string, date = today(), amount?: number) {
  const r = state.data.records.find((x) => x.id === id);
  if (!r) return;
  const paidAmt = amount !== undefined ? amount : r.amount !== undefined ? Number(r.amount) : undefined;
  const log = logEntry(`Paid: ${r.title}`, r, date);
  if (paidAmt !== undefined) log.amount = paidAmt;
  log.tags = ["bill", ...(r.category ? [String(r.category).toLowerCase()] : [])];
  let updated: Rec;
  if (r.repeatEvery && r.repeatUnit) {
    const from = String(r.due || date);
    updated = { ...r, lastPaid: date, due: addInterval(from, Number(r.repeatEvery), String(r.repeatUnit)), updatedAt: new Date().toISOString() };
  } else {
    updated = { ...r, lastPaid: date, paid: true, paidAt: date, updatedAt: new Date().toISOString() };
  }
  commit([...state.data.records.map((x) => (x.id === id ? updated : x)), log]);
}

export function reopenBill(id: string) {
  updateRecord(id, { paid: false, paidAt: undefined });
}

/** Checks off a habit for today: increments streak and logs it. */
export function checkHabit(id: string, date = today()) {
  toggleHabitDay(id, date);
}

/** Toggles a specific day (YYYY-MM-DD) in a habit's completion history and recalculates its streak. */
export function toggleHabitDay(id: string, date: string) {
  const r = state.data.records.find((x) => x.id === id);
  if (!r) return;
  const prev = new Set<string>(Array.isArray(r.doneDates) ? (r.doneDates as string[]) : r.lastDone ? [String(r.lastDone)] : []);
  const adding = !prev.has(date);
  if (adding) prev.add(date);
  else prev.delete(date);
  const doneDates = [...prev].sort();
  // Count consecutive days ending at today (or yesterday if today isn't checked yet).
  const t = today();
  let cursor = t;
  if (!prev.has(t)) {
    const d = new Date(t + "T12:00:00");
    d.setDate(d.getDate() - 1);
    cursor = d.toISOString().slice(0, 10);
  }
  let streak = 0;
  while (prev.has(cursor)) {
    streak++;
    const d = new Date(cursor + "T12:00:00");
    d.setDate(d.getDate() - 1);
    cursor = d.toISOString().slice(0, 10);
  }
  const lastDone = doneDates[doneDates.length - 1];
  const updated: Rec = { ...r, doneDates, lastDone, streak, updatedAt: new Date().toISOString() };
  const extra = adding && date === t ? [logEntry(r.title, r, date)] : [];
  if (extra[0]) extra[0].tags = ["habit"];
  commit([...state.data.records.map((x) => (x.id === id ? updated : x)), ...extra]);
}

/** Removes all checked grocery items. */
export function clearCheckedGroceries(areaId = "area_meals") {
  commit(state.data.records.filter((r) => !(r.type === "grocery" && r.checked && (!r.areaId || r.areaId === areaId))));
}

function guessAisle(line: string): string {
  const s = line.toLowerCase();
  if (/\b(apple|banana|onion|garlic|tomato|potato|carrot|celery|pepper|lettuce|spinach|kale|broccoli|avocado|lemon|lime|berry|herb|cilantro|parsley|basil|mushroom|cucumber|zucchini|squash|ginger|produce)\b/.test(s)) return "Produce";
  if (/\b(milk|cream|butter|cheese|yogurt|egg|sour cream|mozzarella|parmesan|cheddar|feta)\b/.test(s)) return "Dairy & eggs";
  if (/\b(chicken|beef|pork|steak|bacon|sausage|turkey|salmon|shrimp|fish|ham|lamb|tuna|meat)\b/.test(s)) return "Meat & seafood";
  if (/\b(bread|bun|roll|bagel|tortilla|pita|muffin|croissant|loaf)\b/.test(s)) return "Bakery";
  if (/\b(frozen|ice cream|peas|corn|waffle)\b/.test(s)) return "Frozen";
  if (/\b(coffee|tea|juice|soda|water|wine|beer|sparkling)\b/.test(s)) return "Drinks";
  if (/\b(soap|detergent|towel|trash bag|foil|wrap|sponge|tissue|paper)\b/.test(s)) return "Household";
  return "Pantry";
}

/** Sends newline-separated ingredients from one or more recipes onto the grocery list, skipping unchecked duplicates. */
export function sendIngredientsToGroceries(recipes: Rec[], areaId = "area_meals"): number {
  const existing = new Set(
    state.data.records
      .filter((r) => r.type === "grocery" && !r.checked)
      .map((r) => r.title.trim().toLowerCase()),
  );
  const t = new Date().toISOString();
  const toAdd: Rec[] = [];
  for (const recipe of recipes) {
    const lines = String(recipe.ingredients || "")
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*•\d.)\s]+/, "").trim())
      .filter(Boolean);
    for (const line of lines) {
      const key = line.toLowerCase();
      if (existing.has(key)) continue;
      existing.add(key);
      toAdd.push({
        id: newId("grocery"),
        type: "grocery",
        title: line,
        aisle: guessAisle(line),
        checked: false,
        areaId,
        createdAt: t,
        updatedAt: t,
      });
    }
  }
  if (toAdd.length) commit([...state.data.records, ...toAdd]);
  return toAdd.length;
}

/** Completes a task. Repeating tasks roll forward to their next date instead of closing. */
export function completeTask(id: string, date = today()) {
  const r = state.data.records.find((x) => x.id === id);
  if (!r) return;
  const log = logEntry(r.title, r, date);
  let updated: Rec;
  if (r.repeatEvery && r.repeatUnit) {
    const from = String(r.due || date);
    updated = { ...r, due: addInterval(from, Number(r.repeatEvery), String(r.repeatUnit)), updatedAt: new Date().toISOString() };
  } else {
    updated = { ...r, done: true, doneAt: date, updatedAt: new Date().toISOString() };
  }
  commit([...state.data.records.map((x) => (x.id === id ? updated : x)), log]);
}

export function reopenTask(id: string) {
  updateRecord(id, { done: false, doneAt: undefined });
}

export function updateSettings(patch: Partial<Settings>) {
  commit(state.data.records, { ...state.data.settings, ...patch });
}

export function toggleCollapsed(key: string) {
  const prev = state.data.settings.collapsed || {};
  updateSettings({ collapsed: { ...prev, [key]: !prev[key] } });
}

export function toggleAreaHidden(areaId: string) {
  if (areaId === "area_home") return; // Home is always enabled
  const set = new Set(state.data.settings.hiddenAreas || []);
  if (set.has(areaId)) set.delete(areaId);
  else set.add(areaId);
  updateSettings({ hiddenAreas: [...set] });
}

export function replaceAll(data: SaraData) {
  setState({ data: normalize(data) });
  scheduleSave();
}

export function addMany(records: Rec[]) {
  const ids = new Set(state.data.records.map((r) => r.id));
  commit([...state.data.records, ...records.filter((r) => !ids.has(r.id))]);
}
