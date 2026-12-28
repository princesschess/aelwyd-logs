import { useSyncExternalStore } from "react";
import type { Rec, SaraData, Settings, TypeId } from "./schema";
import { emptyData, newId, starterRecords } from "./seed";
import { persistence } from "./persist";
import { addInterval, today } from "./dates";

export type SaveStatus = "loading" | "saved" | "saving" | "error";

interface StoreState {
  data: SaraData;
  status: SaveStatus;
  error?: string;
  location: string;
  folder?: string;
  /** Bumped when data was reloaded from outside, so the UI can show a notice. */
  externalReloads: number;
}

let state: StoreState = { data: emptyData(), status: "loading", location: "", externalReloads: 0 };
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
    app: "sara",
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

export async function initStore() {
  try {
    const res = await persistence.load();
    let data: SaraData;
    if (res.content) {
      data = normalize(JSON.parse(res.content));
      setState({ data, status: "saved", location: res.location, folder: res.folder });
    } else {
      data = emptyData();
      setState({ data, location: res.location, folder: res.folder });
      scheduleSave();
    }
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

export const getState = () => state;

// ---------- actions ----------

export function addRecord(type: TypeId, fields: Partial<Rec>): Rec {
  const t = new Date().toISOString();
  const r: Rec = { ...fields, id: newId(type), type, title: (fields.title || "").trim(), createdAt: t, updatedAt: t };
  if (type === "maintenance") fillNextDue(r);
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

/** Marks a maintenance job done: logs it to the timeline and moves the next due date forward. */
export function markMaintenanceDone(id: string, date = today()) {
  const r = state.data.records.find((x) => x.id === id);
  if (!r) return;
  const next = addInterval(date, Number(r.repeatEvery || 1), String(r.repeatUnit || "months"));
  const updated: Rec = { ...r, lastDone: date, nextDue: next, updatedAt: new Date().toISOString() };
  commit([...state.data.records.map((x) => (x.id === id ? updated : x)), logEntry(`${r.title}: done`, r, date)]);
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

export function replaceAll(data: SaraData) {
  setState({ data: normalize(data) });
  scheduleSave();
}

export function addMany(records: Rec[]) {
  const ids = new Set(state.data.records.map((r) => r.id));
  commit([...state.data.records, ...records.filter((r) => !ids.has(r.id))]);
}
