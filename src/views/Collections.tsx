import { useState } from "react";
import { TYPES, TYPE_ORDER, type Rec, type TypeId } from "../lib/schema";
import { useStore } from "../lib/store";
import { go, openRecord, printDoc, startNew } from "../lib/ui";
import { FieldValue } from "../components/Fields";
import { Card, PageHead } from "../components/Page";
import { MonthCalendar } from "./CalendarView";

type View = "table" | "board" | "cards" | "calendar";

/** Every type of record, viewable as a table, board, cards or calendar (Notion-style). */
export function Collections({ type = "item", view = "table" }: { type?: TypeId; view?: string }) {
  const records = useStore((s) => s.data.records);
  const [q, setQ] = useState("");
  const def = TYPES[type];
  const v = (view as View) || "table";
  const views: View[] = ["table", "board", "cards", ...(def.dateField ? (["calendar"] as View[]) : [])];
  const list = records
    .filter((r) => r.type === type)
    .filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.title.localeCompare(b.title));
  const cols = def.fields.filter((f) => !f.advanced && f.kind !== "longtext").slice(0, 6);

  return (
    <div className="page">
      <PageHead
        eyebrow="All your records"
        title="Collections"
        desc="Every kind of thing in The Aelwyd Logs, in one place. Switch between table, board, cards and calendar."
        right={
          <>
            <button className="btn" onClick={() => printDoc({ kind: "collection", type, ids: list.map((r) => r.id), title: def.plural })}>
              Print
            </button>
            <button className="btn primary" onClick={() => startNew(type, {})}>
              + New {def.label.toLowerCase()}
            </button>
          </>
        }
      />
      <div className="row wrap" style={{ marginBottom: 14, gap: 6 }}>
        {TYPE_ORDER.map((t) => (
          <button key={t} className={`tab ${t === type ? "active" : ""}`} onClick={() => go({ page: "collections", type: t, view: v === "calendar" && !TYPES[t].dateField ? "table" : v })}>
            {TYPES[t].icon} {TYPES[t].plural} <span className="muted small">{records.filter((r) => r.type === t).length}</span>
          </button>
        ))}
      </div>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="seg">
          {views.map((x) => (
            <button key={x} className={x === v ? "on" : ""} onClick={() => go({ page: "collections", type, view: x })}>
              {x[0].toUpperCase() + x.slice(1)}
            </button>
          ))}
        </div>
        <input className="input" placeholder={`Search ${def.plural.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 300, marginLeft: "auto" }} />
      </div>

      {v === "table" && (
        <Card>
          {list.length === 0 ? (
            <p className="empty">No {def.plural.toLowerCase()} yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>{def.titleLabel}</th>
                    {cols.map((c) => (
                      <th key={c.key}>{c.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.map((r) => (
                    <tr key={r.id} onClick={() => openRecord(r.id)}>
                      <td>
                        {r.icon ? `${String(r.icon)} ` : ""}
                        <b style={{ fontWeight: 500 }}>{r.title}</b>
                      </td>
                      {cols.map((c) => (
                        <td key={c.key} onClick={(e) => c.kind === "ref" && e.stopPropagation()}>
                          <FieldValue field={c} value={r[c.key]} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {v === "board" && <Board list={list} type={type} />}

      {v === "cards" && (
        <div className="cards-grid">
          {list.map((r) => (
            <div key={r.id} className="card" onClick={() => openRecord(r.id)}>
              <div style={{ fontSize: 22 }}>{String(r.icon || def.icon)}</div>
              <h3 style={{ fontSize: 15, margin: "6px 0" }}>{r.title}</h3>
              {cols.slice(0, 4).map((c) =>
                r[c.key] !== undefined && r[c.key] !== "" ? (
                  <div key={c.key} className="small" style={{ marginTop: 3 }}>
                    <span className="muted">{c.label}: </span>
                    <FieldValue field={c} value={r[c.key]} />
                  </div>
                ) : null,
              )}
            </div>
          ))}
          {list.length === 0 && <p className="empty">No {def.plural.toLowerCase()} yet.</p>}
        </div>
      )}

      {v === "calendar" && <MonthCalendar records={list} />}
    </div>
  );
}

function Board({ list, type }: { list: Rec[]; type: TypeId }) {
  const records = useStore((s) => s.data.records);
  const def = TYPES[type];
  const key = def.boardBy || "areaId";
  const field = def.fields.find((f) => f.key === key);
  const groups = new Map<string, Rec[]>();
  for (const o of field?.options || []) groups.set(o, []);
  for (const r of list) {
    const k = r[key] === undefined || r[key] === "" ? "(none)" : String(r[key]);
    groups.set(k, [...(groups.get(k) || []), r]);
  }
  const label = (k: string) => (field?.kind === "ref" ? records.find((r) => r.id === k)?.title || k : k);
  return (
    <div className="board">
      {[...groups.entries()].map(([k, rs]) => (
        <div key={k} className="board-col">
          <h3>
            {label(k)} · {rs.length}
          </h3>
          {rs.map((r) => (
            <div key={r.id} className="card board-card" onClick={() => openRecord(r.id)}>
              {r.title}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
