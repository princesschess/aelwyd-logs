import { useRef, useState } from "react";
import { COLLECTION_MODULES, THEMES, TYPES, type SaraData, type ThemeId, type TodayLayout, type TypeId } from "../lib/schema";
import { addMany, applyLoad, flushSave, getState, replaceAll, toggleAreaHidden, updateSettings, useStore } from "../lib/store";
import { areas } from "../lib/queries";
import { sampleRecords } from "../lib/seed";
import { today } from "../lib/dates";
import { MOD, persistence } from "../lib/persist";
import { backupJSON, mergeData, notesToMarkdown, notesToText, toCSV, toICS } from "../lib/exports";
import { toast } from "../lib/ui";
import { Card, PageHead } from "../components/Page";

const SWATCH: Record<ThemeId, { light: string[]; dark: string[] }> = {
  space: { light: ["#e9e4fb", "#0891b2", "#6366f1"], dark: ["#1a1638", "#67e8f9", "#5b2a7a"] },
  apple: { light: ["#f5f5f7", "#0a84ff", "#34c759"], dark: ["#262628", "#0a84ff", "#30d158"] },
  cozy: { light: ["#fbf6ee", "#c96f4a", "#7f9c7a"], dark: ["#352b25", "#e08a63", "#9cbc96"] },
  pastel: { light: ["#f6f4ff", "#ff8fab", "#8b7cf6"], dark: ["#25213d", "#ff8fab", "#a99bff"] },
  sleek: { light: ["#fafafa", "#db2777", "#9333ea"], dark: ["#0d0d10", "#f472b6", "#c084fc"] },
  paper: { light: ["#fffefb", "#2f2f2c", "#b26b00"], dark: ["#1f1e1c", "#ebe8e0", "#e0a64a"] },
};

function ThemePicker({ mode, value }: { mode: "light" | "dark"; value: ThemeId }) {
  return (
    <div className="theme-grid">
      {THEMES.map((t) => {
        const [bg, a, b] = SWATCH[t.id][mode];
        return (
          <button key={t.id} className={`theme-card ${value === t.id ? "selected" : ""}`} onClick={() => updateSettings(mode === "light" ? { lightTheme: t.id } : { darkTheme: t.id })}>
            <div className="swatch" style={{ background: bg }}>
              <i style={{ background: a }} />
              <i style={{ background: b }} />
            </div>
            <div className="label">
              {t.name}
              <small>{t.like}</small>
            </div>
          </button>
        );
      })}
    </div>
  );
}

const CSV_TYPES: TypeId[] = [
  "item", "part", "maintenance", "bill", "task", "event", "project", "person", "log",
  "medication", "grocery", "goal", "habit", "vehicle", "pet", "document",
  "book", "plant", "recipe", "gift", "trip", "media",
];

export function SettingsPage() {
  const settings = useStore((s) => s.data.settings);
  const records = useStore((s) => s.data.records);
  const hidden = new Set(settings.hiddenAreas || []);
  const location = useStore((s) => s.location);
  const isDefaultFolder = useStore((s) => s.isDefaultFolder);
  const platform = useStore((s) => s.platform);
  const count = useStore((s) => s.data.records.length);
  const fileInput = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<"replace" | "merge">("merge");
  const [csvType, setCsvType] = useState<TypeId>("item");

  const saveExport = async (name: string, content: string, ext: string, okMsg: string) => {
    try {
      const saved = await persistence.saveFile(name, content, ext);
      if (saved) toast(okMsg);
    } catch (e) {
      toast(`Could not export: ${e}`);
    }
  };

  return (
    <div className="page">
      <PageHead eyebrow="Make it yours" title="Settings" />
      <div className="stack">
        <Card title="Appearance">
          <div className="seg" style={{ marginBottom: 18 }}>
            {(["system", "light", "dark"] as const).map((m) => (
              <button key={m} className={settings.appearance === m ? "on" : ""} onClick={() => updateSettings({ appearance: m })}>
                {m === "system" ? "Match my computer" : m === "light" ? "Always light" : "Always dark"}
              </button>
            ))}
          </div>
          <h3 style={{ fontSize: 14, margin: "0 0 10px" }}>☀️ Light mode theme</h3>
          <ThemePicker mode="light" value={settings.lightTheme} />
          <h3 style={{ fontSize: 14, margin: "20px 0 10px" }}>🌙 Dark mode theme</h3>
          <ThemePicker mode="dark" value={settings.darkTheme} />

          <h3 style={{ fontSize: 14, margin: "22px 0 8px" }}>☀️ Home (Today) screen layout</h3>
          <p className="muted small" style={{ margin: "0 0 10px" }}>
            Choose how your Today screen greets you. You can switch anytime.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 10 }}>
            {(
              [
                { id: "bento", name: "Hearth Bento", desc: "Stats, agenda, quick actions, and Right now cards" },
                { id: "briefing", name: "Morning Briefing", desc: "Calm centered focus with meals, reading & travel" },
                { id: "hub", name: "Quick-Launch Hub", desc: "Icon + count tiles for every space & collection" },
              ] as { id: TodayLayout; name: string; desc: string }[]
            ).map((opt) => {
              const selected = (settings.todayLayout || "bento") === opt.id;
              return (
                <button
                  key={opt.id}
                  className={`theme-card ${selected ? "selected" : ""}`}
                  style={{ textAlign: "left", padding: "12px 14px" }}
                  onClick={() => {
                    updateSettings({ todayLayout: opt.id });
                    toast(`Home screen set to ${opt.name}`);
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>{opt.name}</div>
                  <div className="small muted" style={{ lineHeight: 1.35 }}>{opt.desc}</div>
                </button>
              );
            })}
          </div>
        </Card>

        <Card title="Spaces & personal collections">
          <p className="muted small" style={{ marginTop: 0 }}>
            Turn off any section you don't use to keep the sidebar calm. Hiding a section never deletes its records.
          </p>
          <div className="grid-2" style={{ gap: 10 }}>
            {areas(records)
              .filter((a) => a.id !== "area_home")
              .map((a) => {
                const on = !hidden.has(a.id);
                return (
                  <label key={a.id} className="check-field" style={{ margin: 0, padding: "8px 10px", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", cursor: "pointer" }}>
                    <input type="checkbox" checked={on} onChange={() => toggleAreaHidden(a.id)} />
                    <span>{String(a.icon || "📁")} {a.title}</span>
                  </label>
                );
              })}
            {COLLECTION_MODULES.map((m) => {
              const on = !hidden.has(m.id);
              return (
                <label key={m.id} className="check-field" style={{ margin: 0, padding: "8px 10px", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)", cursor: "pointer" }}>
                  <input type="checkbox" checked={on} onChange={() => toggleAreaHidden(m.id)} />
                  <span>{m.icon} {m.label}</span>
                </label>
              );
            })}
          </div>
        </Card>

        <Card title="Your data & backups">
          <p style={{ marginTop: 0 }}>
            {persistence.kind === "file" ? (
              <>
                Saved on this computer in <code>{location}</code>. AI tools can read and edit this file, and The Aelwyd Logs reloads straight away when they do. Backups are kept in the <code>backups</code> folder beside it.
                {!isDefaultFolder && " (Custom folder — e.g. OneDrive, Dropbox, or iCloud Drive.)"}
              </>
            ) : (
              <>Running in a browser preview, so data is saved in this browser only. Open The Aelwyd Logs desktop app to save to a file.</>
            )}
          </p>
          <p className="muted small">{count} records</p>
          <div className="row wrap" style={{ marginBottom: 14 }}>
            {persistence.revealFolder && (
              <button className="btn" onClick={() => persistence.revealFolder!()}>
                {platform === "windows" ? "Show in Explorer" : "Show in Finder"}
              </button>
            )}
            {persistence.backupNow && (
              <button
                className="btn"
                onClick={async () => {
                  try {
                    await flushSave();
                    await persistence.backupNow!();
                    toast("Backup saved in backups/");
                  } catch (e) {
                    toast(`Backup failed: ${e}`);
                  }
                }}
              >
                Back up now
              </button>
            )}
            {persistence.chooseFolder && (
              <button
                className="btn"
                onClick={async () => {
                  try {
                    await flushSave();
                    const res = await persistence.chooseFolder!();
                    if (res) {
                      applyLoad(res);
                      toast("Data folder changed");
                    }
                  } catch (e) {
                    toast(`Could not change folder: ${e}`);
                  }
                }}
              >
                Change data folder…
              </button>
            )}
            {persistence.resetFolder && !isDefaultFolder && (
              <button
                className="btn"
                onClick={async () => {
                  await flushSave();
                  applyLoad(await persistence.resetFolder!());
                  toast("Switched back to default folder");
                }}
              >
                Use default folder
              </button>
            )}
          </div>

          <div className="row wrap">
            <button
              className="btn primary"
              onClick={() => saveExport(`aelwyd-data-${today()}.json`, backupJSON(getState().data), "json", "Backup exported")}
            >
              Export full backup (.json)
            </button>
            <div className="seg">
              <button className={importMode === "merge" ? "on" : ""} onClick={() => setImportMode("merge")}>
                Merge
              </button>
              <button className={importMode === "replace" ? "on" : ""} onClick={() => setImportMode("replace")}>
                Replace
              </button>
            </div>
            <button className="btn" onClick={() => fileInput.current?.click()}>
              Import backup…
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  const incoming = JSON.parse(await f.text()) as SaraData;
                  if (importMode === "merge") {
                    const res = mergeData(getState().data, incoming);
                    replaceAll(res.data);
                    toast(`Merged: ${res.added} added, ${res.updated} updated`);
                  } else if (confirm("Replace everything in The Aelwyd Logs with this backup? (Your current data is backed up automatically first.)")) {
                    replaceAll(incoming);
                    toast("Backup imported");
                  }
                } catch {
                  toast("That file isn't a valid Aelwyd/Sara backup");
                }
                e.target.value = "";
              }}
            />
          </div>
        </Card>

        <Card title="Export to other apps">
          <p className="muted" style={{ marginTop: 0 }}>
            Works with Outlook, Google Calendar, Apple Calendar, Excel, OneNote, Notion, and more — no account or internet required.
          </p>
          <div className="stack" style={{ gap: 12 }}>
            <div className="row wrap">
              <button
                className="btn"
                onClick={() => saveExport(`aelwyd-calendar-${today()}.ics`, toICS(getState().data.records), "ics", "Calendar exported (.ics)")}
              >
                📅 Export calendar (.ics)
              </button>
              <span className="small muted">Tasks, bills, maintenance & events → Outlook / Apple / Google Calendar</span>
            </div>
            <div className="row wrap">
              <select className="input" value={csvType} onChange={(e) => setCsvType(e.target.value as TypeId)} style={{ width: 200 }}>
                {CSV_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {TYPES[t].plural}
                  </option>
                ))}
              </select>
              <button
                className="btn"
                onClick={() => saveExport(`aelwyd-${csvType}-${today()}.csv`, toCSV(getState().data.records, csvType), "csv", "Spreadsheet exported (.csv)")}
              >
                📊 Export CSV
              </button>
              <span className="small muted">Opens in Excel, Numbers, or Google Sheets</span>
            </div>
            <div className="row wrap">
              <button
                className="btn"
                onClick={() => saveExport(`aelwyd-notes-${today()}.md`, notesToMarkdown(getState().data.records), "md", "Notes exported (.md)")}
              >
                📝 Export notes (.md)
              </button>
              <button
                className="btn"
                onClick={() => saveExport(`aelwyd-notes-${today()}.txt`, notesToText(getState().data.records), "txt", "Notes exported (.txt)")}
              >
                📄 Export notes (.txt)
              </button>
              <span className="small muted">Paste or import into OneNote, Notion, Obsidian, or Word</span>
            </div>
          </div>
        </Card>

        <Card title="Try it out">
          <p style={{ marginTop: 0 }} className="muted">
            Add a sample household (furnace with parts & maintenance, fridge, bills & subscriptions, tasks and events) to see how everything fits together. You can delete it all later.
          </p>
          <button
            className="btn"
            onClick={() => {
              addMany(sampleRecords(today()));
              toast("Sample household added");
            }}
          >
            Add sample data
          </button>
        </Card>

        <Card title="Keyboard shortcuts">
          <div className="props" style={{ marginBottom: 0 }}>
            <dt><kbd>{MOD}K</kbd></dt><dd>Quick add</dd>
            <dt><kbd>{MOD}1</kbd> – <kbd>{MOD}5</kbd></dt><dd>Today, Spaces, Calendar, Timeline, Collections</dd>
            <dt><kbd>{MOD}P</kbd></dt><dd>Print the current page or open record</dd>
            <dt><kbd>{MOD},</kbd></dt><dd>Settings</dd>
            <dt><kbd>Esc</kbd></dt><dd>Close panels</dd>
          </div>
        </Card>
      </div>
    </div>
  );
}
