import { useEffect, useState } from "react";
import { COLLECTION_MODULES } from "./lib/schema";
import { toggleCollapsed, updateSettings, useStore } from "./lib/store";
import { agenda, areaOf, areas, indexRecords } from "./lib/queries";
import { today } from "./lib/dates";
import { closeCapture, closeNew, closeRecord, getUI, go, openCapture, printDoc, toast, useUI, type Route } from "./lib/ui";
import { MOD, persistence } from "./lib/persist";
import { Today } from "./views/Today";
import { Spaces } from "./views/Spaces";
import { SpaceView } from "./views/SpaceView";
import { CalendarPage } from "./views/CalendarView";
import { Timeline } from "./views/Timeline";
import { Collections } from "./views/Collections";
import { ModuleView } from "./views/ModuleView";
import { SettingsPage } from "./views/Settings";
import { RecordDrawer, NewRecordModal } from "./components/RecordDrawer";
import { QuickCapture } from "./components/QuickCapture";
import { PrintRoot } from "./components/Print";

function useTheme() {
  const settings = useStore((s) => s.data.settings);
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const fn = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", fn);
    return () => mq.removeEventListener("change", fn);
  }, []);
  const mode = settings.appearance === "system" ? (systemDark ? "dark" : "light") : settings.appearance;
  const theme = mode === "dark" ? settings.darkTheme : settings.lightTheme;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.mode = mode;
    document.documentElement.style.colorScheme = mode;
  }, [theme, mode]);
  return mode;
}

const NAV: { route: Route; label: string; icon: string; key: string }[] = [
  { route: { page: "today" }, label: "Today", icon: "☀️", key: "1" },
  { route: { page: "spaces" }, label: "Spaces", icon: "🧭", key: "2" },
  { route: { page: "calendar" }, label: "Calendar", icon: "📅", key: "3" },
  { route: { page: "timeline" }, label: "Timeline", icon: "🕘", key: "4" },
  { route: { page: "collections" }, label: "Collections", icon: "🗃", key: "5" },
];

export default function App() {
  const mode = useTheme();
  const route = useUI((u) => u.route);
  const toastMsg = useUI((u) => u.toast);
  const records = useStore((s) => s.data.records);
  const status = useStore((s) => s.status);
  const error = useStore((s) => s.error);
  const reloads = useStore((s) => s.externalReloads);
  const migratedFrom = useStore((s) => s.migratedFrom);
  const appearance = useStore((s) => s.data.settings.appearance);
  const hidden = new Set(useStore((s) => s.data.settings.hiddenAreas) || []);
  const collapsed = useStore((s) => s.data.settings.collapsed) || {};

  useEffect(() => {
    if (reloads > 0) toast("Updated from the data file (edited outside The Aelwyd Logs)");
  }, [reloads]);

  useEffect(() => {
    if (migratedFrom) toast("Copied your Sara data into The Aelwyd Logs");
  }, [migratedFrom]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openCapture();
      } else if ((e.metaKey || e.ctrlKey) && e.key === ",") {
        e.preventDefault();
        go({ page: "settings" });
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        printCurrent();
      } else if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
        e.preventDefault();
        toggleCollapsed("sidebar:hidden");
      } else if ((e.metaKey || e.ctrlKey) && /^[1-5]$/.test(e.key)) {
        e.preventDefault();
        go(NAV[Number(e.key) - 1].route);
      } else if (e.key === "Escape") {
        closeCapture();
        closeNew();
        closeRecord();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const idx = indexRecords(records);
  const t = today();
  const due = agenda(records).filter((e) => e.overdue || e.date === t);

  const sidebarHidden = Boolean(collapsed["sidebar:hidden"]);
  const statusText =
    status === "loading" ? "Loading…" : status === "saving" ? "Saving…" : status === "error" ? "Couldn't save" : persistence.kind === "file" ? "Saved on this device" : "Saved in browser";

  return (
    <>
      <div className={`app ${sidebarHidden ? "sidebar-hidden" : ""}`}>
        <aside className="sidebar">
          <div className="brand" data-tauri-drag-region>
            <img className="brand-mark" src="/icon.png" alt="" style={{ objectFit: "cover", padding: 0 }} /> The Aelwyd Logs
          </div>
          {NAV.map((n) => (
            <button key={n.label} className={`nav-item ${route.page === n.route.page ? "active" : ""}`} onClick={() => go(n.route)} title={`${MOD}${n.key}`}>
              <span className="emoji">{n.icon}</span>
              {n.label}
              {n.route.page === "today" && due.length > 0 && <span className="badge warn">{due.length}</span>}
            </button>
          ))}
          <button
            className="nav-label"
            style={{ background: "none", border: 0, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}
            onClick={() => toggleCollapsed("sidebar:spaces")}
          >
            <span>Spaces</span>
            <span>{collapsed["sidebar:spaces"] ? "▸" : "▾"}</span>
          </button>
          {!collapsed["sidebar:spaces"] &&
            areas(records)
              .filter((a) => !hidden.has(a.id))
              .map((a) => {
                const n = due.filter((e) => areaOf(e.rec, idx) === a.id).length;
                const active = route.page === "space" && route.areaId === a.id;
                return (
                  <button key={a.id} className={`nav-item ${active ? "active" : ""}`} onClick={() => go({ page: "space", areaId: a.id })}>
                    <span className="emoji">{String(a.icon || "📁")}</span>
                    <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.id === "area_home" ? "Home Manager" : a.title}</span>
                    {n > 0 && <span className="badge warn">{n}</span>}
                  </button>
                );
              })}
          {COLLECTION_MODULES.some((m) => !hidden.has(m.id)) && (
            <>
              <button
                className="nav-label"
                style={{ background: "none", border: 0, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}
                onClick={() => toggleCollapsed("sidebar:collections")}
              >
                <span>Collections</span>
                <span>{collapsed["sidebar:collections"] ? "▸" : "▾"}</span>
              </button>
              {!collapsed["sidebar:collections"] &&
                COLLECTION_MODULES.filter((m) => !hidden.has(m.id)).map((m) => {
                  const active = route.page === "module" && route.moduleId === m.id;
                  const count = records.filter((r) => r.type === m.type).length;
                  return (
                    <button key={m.id} className={`nav-item ${active ? "active" : ""}`} onClick={() => go({ page: "module", moduleId: m.id })}>
                      <span className="emoji">{m.icon}</span>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.label}</span>
                      {count > 0 && <span className="badge">{count}</span>}
                    </button>
                  );
                })}
            </>
          )}
          <div className="nav-spacer" />
          <button className={`nav-item ${route.page === "settings" ? "active" : ""}`} onClick={() => go({ page: "settings" })}>
            <span className="emoji">⚙️</span> Settings
          </button>
        </aside>

        <div className="main">
          <div className="topbar" data-tauri-drag-region>
            <button
              className="icon-btn"
              title={`${sidebarHidden ? "Show" : "Hide"} sidebar (${MOD}\\)`}
              onClick={() => toggleCollapsed("sidebar:hidden")}
            >
              {sidebarHidden ? "☰" : "◧"}
            </button>
            <button className="quick-btn" onClick={() => openCapture()}>
              <span>＋</span> Quick add… <kbd>{MOD}K</kbd>
            </button>
            <span className="status-pill" title={error || ""}>
              <span className={`status-dot ${status === "saving" ? "saving" : status === "error" ? "error" : ""}`} />
              {statusText}
            </span>
            <ModeToggle mode={mode} appearance={appearance} />
          </div>
          <main className="content">
            {route.page === "today" && <Today />}
            {route.page === "spaces" && <Spaces />}
            {route.page === "space" && <SpaceView key={route.areaId + (route.roomId || "") + (route.itemId || "") + (route.projectId || "")} areaId={route.areaId} tab={route.tab} roomId={route.roomId} itemId={route.itemId} projectId={route.projectId} />}
            {route.page === "calendar" && <CalendarPage />}
            {route.page === "timeline" && <Timeline />}
            {route.page === "collections" && <Collections type={route.type} view={route.view} />}
            {route.page === "module" && <ModuleView key={route.moduleId} moduleId={route.moduleId} />}
            {route.page === "settings" && <SettingsPage />}
          </main>
        </div>
      </div>
      <RecordDrawer />
      <NewRecordModal />
      <QuickCapture />
      <PrintRoot />
      {toastMsg && <div className="toast">{toastMsg}</div>}
    </>
  );
}

function ModeToggle({ mode, appearance }: { mode: string; appearance: string }) {
  return (
    <button
      className="icon-btn"
      title={`Appearance: ${appearance}. Click to switch`}
      onClick={() => updateSettings({ appearance: mode === "dark" ? "light" : "dark" })}
    >
      {mode === "dark" ? "🌙" : "☀️"}
    </button>
  );
}

/** ⌘P: print whatever makes sense for the current screen. */
function printCurrent() {
  const u = getUI();
  if (u.openRecordId) return printDoc({ kind: "record", id: u.openRecordId });
  const r = u.route;
  if (r.page === "collections") return printDoc({ kind: "collection", type: r.type || "item" });
  if (r.page === "space" && r.areaId === "area_home" && (!r.tab || r.tab === "inventory" || r.tab === "overview")) return printDoc({ kind: "inventory" });
  if (r.page === "space" && r.tab === "notes") return printDoc({ kind: "collection", type: "note", title: "Notes" });
  if (r.page === "space" && r.tab === "maintenance") return printDoc({ kind: "collection", type: "maintenance" });
  if (r.page === "space" && r.tab === "tasks") return printDoc({ kind: "collection", type: "task" });
  printDoc({ kind: "inventory" });
}
