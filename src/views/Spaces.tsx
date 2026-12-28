import { useStore } from "../lib/store";
import { agenda, areaOf, areas, indexRecords, inArea, roomHealth } from "../lib/queries";
import { go, startNew } from "../lib/ui";
import { today } from "../lib/dates";
import { PageHead } from "../components/Page";

export function Spaces() {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const t = today();
  const due = agenda(records).filter((e) => e.overdue || e.date === t);
  const rooms = records.filter((r) => r.type === "room").sort((a, b) => a.title.localeCompare(b.title));

  return (
    <div className="page">
      <PageHead
        eyebrow="Your spaces"
        title="Spaces"
        desc="Walk through your home and your life. Each space holds its own items, tasks and history."
        right={
          <>
            <button className="btn" onClick={() => startNew("room", { areaId: "area_home" })}>
              + Room
            </button>
            <button className="btn" onClick={() => startNew("area", {})}>
              + Life area
            </button>
          </>
        }
      />

      <h2 style={{ fontSize: 18, margin: "4px 0 12px" }}>🏠 Rooms</h2>
      <div className="space-grid" style={{ marginBottom: 30 }}>
        {rooms.map((r) => {
          const h = roomHealth(records, idx, r.id);
          const color = h.overdue.length ? "var(--danger)" : h.soon.length ? "var(--warn)" : "var(--ok)";
          return (
            <button key={r.id} className={`card space-tile ${h.overdue.length || h.soon.length ? "attention" : ""}`} onClick={() => go({ page: "space", areaId: "area_home", roomId: r.id })}>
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

      <h2 style={{ fontSize: 18, margin: "4px 0 12px" }}>🧭 Life areas</h2>
      <div className="space-grid">
        {areas(records).map((a) => {
          const n = due.filter((e) => areaOf(e.rec, idx) === a.id).length;
          const count = inArea(records, idx, a.id).filter((r) => r.type !== "room").length;
          return (
            <button key={a.id} className={`card space-tile ${n ? "attention" : ""}`} onClick={() => go({ page: "space", areaId: a.id })}>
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
    </div>
  );
}
