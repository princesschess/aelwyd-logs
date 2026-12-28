import { useRef } from "react";
import { THEMES, type SaraData, type ThemeId } from "../lib/schema";
import { addMany, getState, replaceAll, updateSettings, useStore } from "../lib/store";
import { sampleRecords } from "../lib/seed";
import { today } from "../lib/dates";
import { persistence } from "../lib/persist";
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

export function SettingsPage() {
  const settings = useStore((s) => s.data.settings);
  const location = useStore((s) => s.location);
  const count = useStore((s) => s.data.records.length);
  const fileInput = useRef<HTMLInputElement>(null);

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify(getState().data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `sara-data-${today()}.json`;
    a.click();
  };

  return (
    <div className="page">
      <PageHead eyebrow="Make it yours" title="Settings" />
      <div className="stack">
        <Card title="Appearance">
          <div className="seg" style={{ marginBottom: 18 }}>
            {(["system", "light", "dark"] as const).map((m) => (
              <button key={m} className={settings.appearance === m ? "on" : ""} onClick={() => updateSettings({ appearance: m })}>
                {m === "system" ? "Match my Mac" : m === "light" ? "Always light" : "Always dark"}
              </button>
            ))}
          </div>
          <h3 style={{ fontSize: 14, margin: "0 0 10px" }}>☀️ Light mode theme</h3>
          <ThemePicker mode="light" value={settings.lightTheme} />
          <h3 style={{ fontSize: 14, margin: "20px 0 10px" }}>🌙 Dark mode theme</h3>
          <ThemePicker mode="dark" value={settings.darkTheme} />
        </Card>

        <Card title="Your data">
          <p style={{ marginTop: 0 }}>
            {persistence.kind === "file" ? (
              <>
                Saved on this Mac in <code>{location}</code>. AI tools can read and edit this file, and Sara reloads straight away when they do. Backups are kept in the <code>backups</code> folder beside it.
              </>
            ) : (
              <>Running in a browser preview, so data is saved in this browser only. Open the Sara Mac app to save to a file.</>
            )}
          </p>
          <p className="muted small">{count} records</p>
          <div className="row wrap">
            {persistence.revealFolder && (
              <button className="btn" onClick={() => persistence.revealFolder!()}>
                Show in Finder
              </button>
            )}
            <button className="btn" onClick={exportJSON}>
              Export backup (.json)
            </button>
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
                  const data = JSON.parse(await f.text()) as SaraData;
                  if (confirm("Replace everything in Sara with this backup? (Your current data is backed up automatically first.)")) {
                    replaceAll(data);
                    toast("Backup imported");
                  }
                } catch {
                  toast("That file isn't a Sara backup");
                }
                e.target.value = "";
              }}
            />
          </div>
        </Card>

        <Card title="Try it out">
          <p style={{ marginTop: 0 }} className="muted">
            Add a sample household (furnace, fridge, maintenance schedule, a few tasks and events) to see how everything fits together. You can delete it all later.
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
            <dt><kbd>⌘K</kbd></dt><dd>Quick add</dd>
            <dt><kbd>⌘1</kbd> – <kbd>⌘5</kbd></dt><dd>Today, Spaces, Calendar, Timeline, Collections</dd>
            <dt><kbd>⌘P</kbd></dt><dd>Print the current page or open record</dd>
            <dt><kbd>⌘,</kbd></dt><dd>Settings</dd>
            <dt><kbd>Esc</kbd></dt><dd>Close panels</dd>
          </div>
        </Card>
      </div>
    </div>
  );
}
