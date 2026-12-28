import { useState } from "react";
import { useStore } from "../lib/store";
import { addDays, longDate, prettyDate, today } from "../lib/dates";
import { agenda, areaOf, areas, indexRecords, roomHealth } from "../lib/queries";
import { go, openCapture, openRecord } from "../lib/ui";
import { AgendaList } from "../components/Rows";
import { Card, PageHead } from "../components/Page";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function Today() {
  const records = useStore((s) => s.data.records);
  const [showAnytime, setShowAnytime] = useState(false);
  const t = today();
  const all = agenda(records, { includeUndated: true });
  const overdue = all.filter((e) => e.overdue);
  const dueToday = all.filter((e) => e.date === t);
  const upcoming = all.filter((e) => e.date && e.date > t && e.date <= addDays(t, 14));
  const anytime = all.filter((e) => !e.date);

  const byDay = new Map<string, typeof upcoming>();
  for (const e of upcoming) byDay.set(e.date!, [...(byDay.get(e.date!) || []), e]);

  const idx = indexRecords(records);
  const recent = records
    .filter((r) => r.type === "log")
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const attention = areas(records)
    .map((a) => ({ a, n: all.filter((e) => (e.overdue || e.date === t) && areaOf(e.rec, idx) === a.id).length }))
    .filter((x) => x.n > 0);
  const rooms = records.filter((r) => r.type === "room").map((r) => ({ r, h: roomHealth(records, idx, r.id) })).filter((x) => x.h.overdue.length || x.h.soon.length);

  return (
    <div className="page">
      <PageHead
        eyebrow={longDate(t)}
        title={`${greeting()}, Sara`}
        desc={overdue.length + dueToday.length === 0 ? "Nothing urgent today. Enjoy it." : `${overdue.length + dueToday.length} thing${overdue.length + dueToday.length === 1 ? "" : "s"} need${overdue.length + dueToday.length === 1 ? "s" : ""} attention today.`}
        right={
          <button className="btn primary" onClick={() => openCapture()}>
            + Quick add
          </button>
        }
      />
      <div className="split" style={{ gridTemplateColumns: "1fr 340px" }}>
        <Card title="Today" right={<span>{dueToday.length + overdue.length} to do</span>}>
          {overdue.length > 0 && (
            <>
              <div className="group-label danger">Overdue</div>
              <AgendaList entries={overdue} />
            </>
          )}
          {dueToday.length > 0 ? (
            <>
              {overdue.length > 0 && <div className="group-label">Today</div>}
              <AgendaList entries={dueToday} />
            </>
          ) : (
            overdue.length === 0 && <p className="empty">You're all caught up. ✨</p>
          )}

          <div className="group-label" style={{ marginTop: 26 }}>
            Upcoming · next 2 weeks
          </div>
          {byDay.size === 0 && <p className="empty">Nothing scheduled.</p>}
          {[...byDay.entries()].map(([day, list]) => (
            <div key={day}>
              <div className="small muted" style={{ marginTop: 10, fontWeight: 600 }}>
                {prettyDate(day)}
              </div>
              <AgendaList entries={list} />
            </div>
          ))}

          {anytime.length > 0 && (
            <>
              <button className="btn ghost small" style={{ marginTop: 18 }} onClick={() => setShowAnytime(!showAnytime)}>
                {showAnytime ? "▾" : "▸"} Anytime ({anytime.length} without a date)
              </button>
              {showAnytime && <AgendaList entries={anytime} />}
            </>
          )}
        </Card>

        <div className="stack">
          <Card title="Needs attention">
            {attention.length === 0 && rooms.length === 0 && <p className="empty">Every space is in good shape.</p>}
            <div className="list">
              {attention.map(({ a, n }) => (
                <div className="list-row" key={a.id}>
                  <span className="kind-icon">{String(a.icon)}</span>
                  <div className="main-col title" onClick={() => go({ page: "space", areaId: a.id })}>
                    {a.title}
                  </div>
                  <span className="chip warn">{n} due</span>
                </div>
              ))}
              {rooms.map(({ r, h }) => (
                <div className="list-row" key={r.id}>
                  <span className="kind-icon">{String(r.icon)}</span>
                  <div className="main-col title" onClick={() => go({ page: "space", areaId: "area_home", roomId: r.id })}>
                    {r.title}
                  </div>
                  <span className={`chip ${h.overdue.length ? "danger" : "warn"}`}>
                    {h.overdue.length ? `${h.overdue.length} overdue` : `${h.soon.length} soon`}
                  </span>
                </div>
              ))}
            </div>
          </Card>
          <Card title="Recently" right={<button className="btn small" onClick={() => go({ page: "timeline" })}>Timeline</button>}>
            {recent.length === 0 && <p className="empty">Things you finish will show up here.</p>}
            <div className="list">
              {recent.map((r) => (
                <div className="list-row" key={r.id}>
                  <div className="main-col title" onClick={() => openRecord(r.id)}>
                    {r.title}
                  </div>
                  <span className="when">{prettyDate(String(r.date || ""))}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
