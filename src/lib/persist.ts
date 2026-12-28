/**
 * Where data is kept.
 *  - In the Mac app (Tauri): ~/Documents/Sara/sara-data.json via native commands.
 *  - In a plain browser (development): localStorage.
 */

export interface LoadResult {
  content: string | null;
  location: string;
  folder?: string;
}

export interface Persistence {
  kind: "file" | "browser";
  load(): Promise<LoadResult>;
  save(content: string): Promise<void>;
  /** Called when the data changes outside the app (e.g. an AI edited the file). */
  onExternalChange(cb: (content: string) => void): void;
  revealFolder?(): Promise<void>;
  sendToNotes?(title: string, body: string): Promise<void>;
}

export const isTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

function tauriPersistence(): Persistence {
  return {
    kind: "file",
    async load() {
      const { invoke } = await import("@tauri-apps/api/core");
      const info = await invoke<{ path: string; folder: string; content: string | null }>("load_data");
      return { content: info.content, location: info.path, folder: info.folder };
    },
    async save(content) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("save_data", { content });
    },
    onExternalChange(cb) {
      import("@tauri-apps/api/event").then(({ listen }) => listen<string>("data-changed", (e) => cb(e.payload)));
    },
    async revealFolder() {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("reveal_data_folder");
    },
    async sendToNotes(title, body) {
      const { invoke } = await import("@tauri-apps/api/core");
      await invoke("send_to_apple_notes", { title, body });
    },
  };
}

const KEY = "sara-data";

function browserPersistence(): Persistence {
  return {
    kind: "browser",
    async load() {
      return { content: localStorage.getItem(KEY), location: "this browser" };
    },
    async save(content) {
      localStorage.setItem(KEY, content);
    },
    onExternalChange(cb) {
      window.addEventListener("storage", (e) => {
        if (e.key === KEY && e.newValue) cb(e.newValue);
      });
    },
  };
}

export const persistence: Persistence = isTauri() ? tauriPersistence() : browserPersistence();
