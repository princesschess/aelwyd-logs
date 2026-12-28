import { COLLECTION_MODULES } from "../lib/schema";
import { toggleCollapsed, useStore } from "../lib/store";
import { agenda, areaOf, areas, indexRecords, inArea, roomHealth } from "../lib/queries";
import { go, startNew } from "../lib/ui";
import { today } from "../lib/dates";
import { PageHead } from "../components/Page";

function SectionHead({ label, count, collapsed, onToggle }: { label: string; count: number; collapsed: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={onToggle}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        width: "100%",
        background: "none",
        border: 0,
        padding: "8px 0 12px",
        cursor: "pointer",
        textAlign: "left",
        color: "var(--text)",
      }}
    >
      <span style={{ fontSize: 13, color: "var(--muted)", width: 14 }}>{collapsed ? "▸" : "▾"}</span>
      <h2 style={{ fontSize: 18 }}>{label}</h2>
      <span className="chip" style={{ marginLeft: 4 }}>
        {count}
      </span>
    </button>
  );
}

export function Spaces() {
  const records = useStore((s) => s.data.records);
  const settings = useStore((s) => s.data.settings);
  const collapsed = settings.collapsed || {};
  const hidden = new Set(settings.hiddenAreas || []);

  const idx = indexRecords(records);
  const t = today();
  const due = agenda(records).filter((e) => e.overdue || e.date === t);
  const rooms = records.filter((r) => r.type === "room").sort((a, b) => a.title.localeCompare(b.title));
  const visibleAreas = areas(records).filter((a) => !hidden.has(a.id));
  const visibleMods = COLLECTION_MODULES.filter((m) => !hidden.has(m.id));

  return (
    <div className="page">
      <PageHead
        eyebrow="Your spaces"
        title="Spaces"
        desc="Walk through your home, life areas, and personal collections. Click any heading to collapse it."
        right={
          <>
            <button className="btn" onClick={() => startNew("room", { areaId: "area_home" })}>
              + Room
            </button>
            <button className="btn" onClick={() => startNew("area", {})}>
              + Life area
            </button>
            <button className="btn" onClick={() => go({ page: "settings" })}>
              Show/hide
            </button>
          </>
        }
      />

      <SectionHead
        label="🏠 Rooms"
        count={rooms.length}
        collapsed={!!collapsed["spaces:rooms"]}
        onToggle={() => toggleCollapsed("spaces:rooms")}
      />
      {!collapsed["spaces:rooms"] && (
        <div className="space-grid" style={{ marginBottom: 24 }}>
          {rooms.map((r) => {
            const h = roomHealth(records, idx, r.id);
            const color = h.overdue.length ? "var(--danger)" : h.soon.length ? "var(--warn)" : "var(--ok)";
            return (
              <button
                key={r.id}
                className={`card space-tile ${h.overdue.length || h.soon.length ? "attention" : ""}`}
                onClick={() => go({ page: "space", areaId: "area_home", roomId: r.id })}
              >
                <span className="big">{String(r.icon || "🚪")}</span>
                <h3>{r.title}</h3>
                <span className="small muted">
                  {h.items} item{h.items === 1 ? "" : "s"}
                  {h.overdue.length ? ` · ${h.overdue.length} overdue` : h.soon.length ? ` · ${h.soon.length} due soon` : h.jobs.length ? " · all good" : ""}
                </span>
                <div className="meter">
                  <i style={{ width: `${Math.max(8, h.score * 100)}%`, background: color }} />
                </div>
              </button>
            );
          })}
        </div>
      )}

      <SectionHead
        label="🧭 Life areas"
        count={visibleAreas.length}
        collapsed={!!collapsed["spaces:areas"]}
        onToggle={() => toggleCollapsed("spaces:areas")}
      />
      {!collapsed["spaces:areas"] && (
        <div className="space-grid" style={{ marginBottom: 24 }}>
          {visibleAreas.map((a) => {
            const n = due.filter((e) => areaOf(e.rec, idx) === a.id).length;
            const count = inArea(records, idx, a.id).filter((r) => r.type !== "room").length;
            return (
              <button
                key={a.id}
                className={`card space-tile ${n ? "attention" : ""}`}
                onClick={() => go({ page: "space", areaId: a.id })}
              >
                <span className="big">{String(a.icon || "📁")}</span>
                <h3>{a.title}</h3>
                <span className="small muted">{String(a.description || "")}</span>
                <span className="small">
                  {count} record{count === 1 ? "" : "s"}
                  {n ? <span className="chip warn" style={{ marginLeft: 6 }}>{n} due</span> : null}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {visibleMods.length > 0 && (
        <>
          <SectionHead
            label="✨ Personal collections"
            count={visibleMods.length}
            collapsed={!!collapsed["spaces:collections"]}
            onToggle={() => toggleCollapsed("spaces:collections")}
          />
          {!collapsed["spaces:collections"] && (
            <div className="space-grid">
              {visibleMods.map((m) => {
                const count = records.filter((r) => r.type === m.type).length;
                return (
                  <button key={m.id} className="card space-tile" onClick={() => go({ page: "module", moduleId: m.id })}>
                    <span className="big">{m.icon}</span>
                    <h3>{m.label}</h3>
                    <span className="small muted">{m.desc}</span>
                    <span className="small">
                      {count} saved
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
