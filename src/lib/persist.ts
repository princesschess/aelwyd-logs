/**
 * Where data is kept.
 *  - In the desktop app (Tauri, macOS or Windows): Documents/Aelwyd/aelwyd-data.json
 *    (or a folder the user picked) via native commands.
 *  - In a plain browser (development preview): localStorage.
 */

export type Platform = "macos" | "windows" | "linux" | "browser";

export interface LoadResult {
  content: string | null;
  location: string;
  folder?: string;
  platform: Platform;
  isDefaultFolder?: boolean;
  migratedFrom?: string;
}

export interface Persistence {
  kind: "file" | "browser";
  load(): Promise<LoadResult>;
  save(content: string): Promise<void>;
  /** Called when the data changes outside the app (e.g. an AI edited the file). */
  onExternalChange(cb: (content: string) => void): void;
  /** Save an export through a "Save as" dialog (or a download in the browser). Returns where it went, or null if cancelled. */
  saveFile(name: string, content: string, ext: string): Promise<string | null>;
  backupNow?(): Promise<string>;
  revealFolder?(): Promise<void>;
  chooseFolder?(): Promise<LoadResult | null>;
  resetFolder?(): Promise<LoadResult>;
  openFile?(path: string): Promise<void>;
  sendToNotes?(title: string, body: string): Promise<void>;
}

export const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

export function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "browser";
  if (!isTauri()) return "browser";
  const ua = navigator.userAgent;
  if (/Windows/i.test(ua)) return "windows";
  if (/Mac/i.test(ua)) return "macos";
  return "linux";
}

interface NativeInfo {
  path: string;
  folder: string;
  content: string | null;
  platform: Platform;
  isDefaultFolder: boolean;
  migratedFrom?: string;
}

const toResult = (i: NativeInfo): LoadResult => ({
  content: i.content,
  location: i.path,
  folder: i.folder,
  platform: i.platform,
  isDefaultFolder: i.isDefaultFolder,
  migratedFrom: i.migratedFrom,
});

async function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const core = await import("@tauri-apps/api/core");
  return core.invoke<T>(cmd, args);
}

function tauriPersistence(): Persistence {
  const mac = detectPlatform() === "macos";
  return {
    kind: "file",
    load: async () => toResult(await invoke<NativeInfo>("load_data")),
    save: (content) => invoke("save_data", { content }),
    onExternalChange(cb) {
      import("@tauri-apps/api/event").then(({ listen }) => listen<string>("data-changed", (e) => cb(e.payload)));
    },
    saveFile: (name, content, ext) => invoke<string | null>("save_file", { name, content, ext }),
    backupNow: () => invoke<string>("backup_now"),
    revealFolder: () => invoke("reveal_data_folder"),
    chooseFolder: async () => {
      const r = await invoke<NativeInfo | null>("choose_data_folder");
      return r ? toResult(r) : null;
    },
    resetFolder: async () => toResult(await invoke<NativeInfo>("reset_data_folder")),
    openFile: (path) => invoke("open_file", { path }),
    ...(mac ? { sendToNotes: (title: string, body: string) => invoke<void>("send_to_apple_notes", { title, body }) } : {}),
  };
}

const KEY = "aelwyd-data";

function browserPersistence(): Persistence {
  return {
    kind: "browser",
    async load() {
      return { content: localStorage.getItem(KEY), location: "this browser", platform: "browser" };
    },
    async save(content) {
      localStorage.setItem(KEY, content);
    },
    onExternalChange(cb) {
      window.addEventListener("storage", (e) => {
        if (e.key === KEY && e.newValue) cb(e.newValue);
      });
    },
    async saveFile(name, content) {
      const blob = new Blob([content], { type: "application/octet-stream" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return name;
    },
  };
}

export const persistence: Persistence = isTauri() ? tauriPersistence() : browserPersistence();

/** Shortcut key label: ⌘ on Mac, Ctrl elsewhere. */
export const MOD = typeof navigator !== "undefined" && /Mac/i.test(navigator.userAgent) ? "⌘" : "Ctrl+";
