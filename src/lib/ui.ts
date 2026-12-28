/** UI state that isn't saved to the data file: current page, open drawer, quick capture, toasts. */
import { useSyncExternalStore } from "react";
import type { TypeId } from "./schema";

export type Route =
  | { page: "today" }
  | { page: "spaces" }
  | { page: "space"; areaId: string; tab?: string; roomId?: string; itemId?: string; projectId?: string }
  | { page: "calendar" }
  | { page: "timeline" }
  | { page: "collections"; type?: TypeId; view?: string }
  | { page: "module"; moduleId: string }
  | { page: "settings" };

interface UIState {
  route: Route;
  openRecordId?: string;
  editing?: boolean;
  captureOpen: boolean;
  captureText?: string;
  toast?: string;
  /** For "add" modals opened from places like the calendar. */
  newRecord?: { type: TypeId; defaults: Record<string, unknown> };
  printJob?: PrintJob;
}

export type PrintJob =
  | { kind: "record"; id: string }
  | { kind: "collection"; type: TypeId; ids?: string[]; title?: string }
  | { kind: "inventory" };

let ui: UIState = { route: { page: "today" }, captureOpen: false };
const subs = new Set<() => void>();
const set = (p: Partial<UIState>) => {
  ui = { ...ui, ...p };
  subs.forEach((s) => s());
};

export function useUI<T>(sel: (u: UIState) => T): T {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => sel(ui),
  );
}

export const getUI = () => ui;
export const go = (route: Route) => set({ route });
export const openRecord = (id: string, editing = false) => set({ openRecordId: id, editing });
export const closeRecord = () => set({ openRecordId: undefined, editing: false });
export const setEditing = (editing: boolean) => set({ editing });
export const openCapture = (text?: string) => set({ captureOpen: true, captureText: text });
export const closeCapture = () => set({ captureOpen: false, captureText: undefined });
export const startNew = (type: TypeId, defaults: Record<string, unknown> = {}) => set({ newRecord: { type, defaults } });
export const closeNew = () => set({ newRecord: undefined });
export const printDoc = (job: PrintJob) => set({ printJob: job });
export const clearPrint = () => set({ printJob: undefined });

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(msg: string) {
  set({ toast: msg });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => set({ toast: undefined }), 2600);
}
