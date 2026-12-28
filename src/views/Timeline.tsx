import { useState } from "react";
import type { Rec } from "../lib/schema";
import { useStore } from "../lib/store";
import { longDate, today } from "../lib/dates";
import { areaOf, areas, indexRecords } from "../lib/queries";
import { openCapture, openRecord } from "../lib/ui";
import { Card, PageHead } from "../components/Page";

/** One running log of life: completed tasks, maintenance, projects, and anything jotted down. */
export function Timeline() {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const [q, setQ] = useState("");
  const [area, setArea] = useState("");
  const [jot, setJot] = useState("");

  const entries = records
    .filter((r) => (r.type === "log" || (r.type === "project" && r.status === "done")) && r.date)
    .filter((r) => !area || areaOf(r, idx) === area)
    .filter((r) => matches(r, q, idx))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.createdAt.localeCompare(a.createdAt));

  const byDay = new Map<string, Rec[]>();
  for (const e of entries) byDay.set(String(e.date), [...(byDay.get(String(e.date)) || []), e]);
  const total = entries.reduce((s, e) => s + Number(e.amount || e.cost || 0), 0);

  return (
    <div className="page">
      <PageHead eyebrow="What happened" title="Timeline" desc="Everything you finish is logged here automatically. Jot anything else down as it happens." />
      <Card>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault();
            if (jot.trim()) openCapture(/^\w+:/.test(jot) ? jot : `log: ${jot}`);
            setJot("");
          }}
        >
          <input className="input" placeholder="✍️  What happened? e.g. Fixed leaky faucet #kitchen $12" value={jot} onChange={(e) => setJot(e.target.value)} />
          <button className="btn primary">Add</button>
        </form>
        <div className="row" style={{ marginTop: 12 }}>
          <input className="input" placeholder="Filter… (text or #tag)" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
          <select className="input" value={area} onChange={(e) => setArea(e.target.value)} style={{ maxWidth: 240 }}>
            <option value="">All spaces</option>
            {areas(records).map((a) => (
              <option key={a.id} value={a.id}>
                {String(a.icon)} {a.title}
              </option>
            ))}
          </select>
          <span className="muted small" style={{ marginLeft: "auto" }}>
            {entries.length} entries{total ? ` · ${total.toLocaleString(undefined, { style: "currency", currency: "USD" })} spent` : ""}
          </span>
        </div>

        {entries.length === 0 && <p className="empty" style={{ marginTop: 20 }}>Nothing here yet. Completed tasks and maintenance will appear automatically.</p>}
        {[...byDay.entries()].map(([day, list]) => (
          <div key={day}>
            <div className="tl-day">{day === today() ? "Today" : longDate(day)}</div>
            {list.map((r) => {
              const linked = [r.itemId, r.roomId].map((id) => (id ? idx.get(String(id)) : undefined)).filter(Boolean) as Rec[];
              return (
                <div className="tl-entry" key={r.id}>
                  <div>
                    <span className="title" style={{ cursor: "pointer" }} onClick={() => openRecord(r.id)}>
                      {r.type === "project" ? "🛠 " : ""}
                      {r.title}
                    </span>
                    <div className="row wrap" style={{ gap: 5, marginTop: 4 }}>
                      {linked.map((l) => (
                        <button key={l.id} className="chip accent" onClick={() => openRecord(l.id)}>
                          {String(l.icon || (l.type === "item" ? "📦" : "🚪"))} {l.title}
                        </button>
                      ))}
                      {(Array.isArray(r.tags) ? r.tags : []).map((t) => (
                        <button key={String(t)} className="chip" onClick={() => setQ(`#${t}`)}>
                          #{String(t)}
                        </button>
                      ))}
                    </div>
                  </div>
                  {Number(r.amount || r.cost) ? <span className="amount">${Number(r.amount || r.cost).toLocaleString()}</span> : null}
                </div>
              );
            })}
          </div>
        ))}
      </Card>
    </div>
  );
}

function matches(r: Rec, q: string, idx: Map<string, Rec>) {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  if (s.startsWith("#")) {
    const tag = s.slice(1);
    const tags = (Array.isArray(r.tags) ? r.tags : []).map((t) => String(t).toLowerCase());
    const linked = [r.itemId, r.roomId].map((id) => idx.get(String(id))?.title.toLowerCase() || "");
    return tags.includes(tag) || linked.some((l) => l.replace(/\s/g, "").includes(tag));
  }
  return JSON.stringify(r).toLowerCase().includes(s);
}
