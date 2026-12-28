import { useState } from "react";
import type { Rec } from "../lib/schema";
import { useStore } from "../lib/store";
import { DAYS, MONTHS, addDays, fromISO, toISO, today } from "../lib/dates";
import { openRecord, startNew } from "../lib/ui";
import { Card, PageHead } from "../components/Page";

interface CalEntry {
  rec: Rec;
  kind: "task" | "maintenance" | "bill" | "event" | "project";
  date: string;
}

function entriesFor(records: Rec[]): CalEntry[] {
  const out: CalEntry[] = [];
  for (const r of records) {
    if (r.type === "task" && r.due && !r.done) out.push({ rec: r, kind: "task", date: String(r.due) });
    if (r.type === "maintenance" && r.nextDue) out.push({ rec: r, kind: "maintenance", date: String(r.nextDue) });
    if (r.type === "bill" && r.due && !r.paid) out.push({ rec: r, kind: "bill", date: String(r.due) });
    if (r.type === "event" && r.date) out.push({ rec: r, kind: "event", date: String(r.date) });
    if (r.type === "project" && r.date) out.push({ rec: r, kind: "project", date: String(r.date) });
  }
  return out;
}

/** Month grid. `filter` limits which records show (e.g. one life area). */
export function MonthCalendar({ records, defaults = {} }: { records: Rec[]; defaults?: Record<string, unknown> }) {
  const t = today();
  const [month, setMonth] = useState(() => t.slice(0, 7) + "-01");
  const first = fromISO(month);
  const start = addDays(month, -first.getDay());
  const days = Array.from({ length: 42 }, (_, i) => addDays(start, i));
  const trimmed = days[35].slice(0, 7) !== month.slice(0, 7) ? days.slice(0, 35) : days;
  const entries = entriesFor(records);
  const byDay = new Map<string, CalEntry[]>();
  for (const e of entries) byDay.set(e.date, [...(byDay.get(e.date) || []), e]);

  const shift = (n: number) => {
    const d = new Date(first.getFullYear(), first.getMonth() + n, 1);
    setMonth(toISO(d));
  };

  return (
    <Card
      title={`${MONTHS[first.getMonth()]} ${first.getFullYear()}`}
      right={
        <>
          <span className="small muted">Click a day to add an event</span>
          <button className="btn" onClick={() => shift(-1)}>
            ‹
          </button>
          <button className="btn" onClick={() => setMonth(t.slice(0, 7) + "-01")}>
            Today
          </button>
          <button className="btn" onClick={() => shift(1)}>
            ›
          </button>
        </>
      }
    >
      <div className="cal">
        {DAYS.map((d) => (
          <div key={d} className="cal-dow">
            {d}
          </div>
        ))}
        {trimmed.map((d) => {
          const list = byDay.get(d) || [];
          return (
            <div
              key={d}
              className={`cal-day ${d.slice(0, 7) !== month.slice(0, 7) ? "other" : ""} ${d === t ? "today" : ""}`}
              onClick={() => startNew("event", { date: d, ...defaults })}
            >
              <span className="num">{fromISO(d).getDate()}</span>
              {list.slice(0, 4).map((e) => (
                <button
                  key={e.kind + e.rec.id}
                  className={`cal-ev ${e.kind} ${e.kind !== "event" && e.kind !== "project" && d < t ? "overdue" : ""}`}
                  title={e.rec.title}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    openRecord(e.rec.id);
                  }}
                >
                  {e.kind === "maintenance" ? "🔧 " : e.kind === "bill" ? "💳 " : e.kind === "project" ? "🛠 " : e.kind === "task" ? "○ " : ""}
                  {e.rec.time ? `${String(e.rec.time)} ` : ""}
                  {e.rec.title}
                </button>
              ))}
              {list.length > 4 && <span className="small muted">+{list.length - 4} more</span>}
            </div>
          );
        })}
      </div>
      <div className="row wrap small muted" style={{ marginTop: 10, gap: 14 }}>
        <span><span className="cal-ev task" style={{ display: "inline", padding: "1px 6px" }}>○</span> Task</span>
        <span><span className="cal-ev maintenance" style={{ display: "inline", padding: "1px 6px" }}>🔧</span> Maintenance</span>
        <span><span className="cal-ev bill" style={{ display: "inline", padding: "1px 6px" }}>💳</span> Bill</span>
        <span><span className="cal-ev event" style={{ display: "inline", padding: "1px 6px" }}>●</span> Event</span>
        <span><span className="cal-ev project" style={{ display: "inline", padding: "1px 6px" }}>🛠</span> Project</span>
      </div>
    </Card>
  );
}

export function CalendarPage() {
  const records = useStore((s) => s.data.records);
  return (
    <div className="page">
      <PageHead eyebrow="Everything, by date" title="Calendar" desc="Tasks, maintenance, events and projects from every space." />
      <MonthCalendar records={records} />
    </div>
  );
}
