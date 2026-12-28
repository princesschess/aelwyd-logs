import { TYPES, type Rec } from "../lib/schema";
import { completeTask, markMaintenanceDone, reopenTask, useStore } from "../lib/store";
import { daysBetween, prettyDate, today } from "../lib/dates";
import { areaOf, indexRecords, type AgendaEntry } from "../lib/queries";
import { openRecord, toast } from "../lib/ui";
import { SummaryChips } from "./Fields";
import { repeatText } from "../lib/format";

export function whenClass(date?: string) {
  if (!date) return "";
  const d = daysBetween(today(), date);
  return d < 0 ? "overdue" : d <= 7 ? "soon" : "";
}

function whenText(date?: string) {
  if (!date) return "";
  const d = daysBetween(today(), date);
  if (d < 0) return `${-d} day${d === -1 ? "" : "s"} overdue`;
  return prettyDate(date);
}

/** Done button that does the right thing per type. */
export function DoneButton({ rec }: { rec: Rec }) {
  if (rec.type === "task") {
    return (
      <button
        className={`check ${rec.done ? "done" : ""}`}
        title={rec.done ? "Mark not done" : "Mark done"}
        onClick={() => {
          if (rec.done) reopenTask(rec.id);
          else {
            completeTask(rec.id);
            toast(rec.repeatEvery ? `Done. Next one scheduled` : `Done. Added to your timeline`);
          }
        }}
      >
        {rec.done ? "✓" : ""}
      </button>
    );
  }
  if (rec.type === "maintenance") {
    return (
      <button
        className="check square"
        title="Mark done today"
        onClick={() => {
          markMaintenanceDone(rec.id);
          toast(`${rec.title} logged. Next due date updated`);
        }}
      />
    );
  }
  return null;
}

export function AgendaList({ entries, showArea = true }: { entries: AgendaEntry[]; showArea?: boolean }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  return (
    <div className="list">
      {entries.map((e) => {
        const area = showArea ? idx.get(areaOf(e.rec, idx) || "") : undefined;
        return (
          <div className="list-row" key={e.key}>
            {e.kind === "event" ? <span className="kind-icon">📅</span> : <DoneButton rec={e.rec} />}
            <div className="main-col">
              <div className="title" onClick={() => openRecord(e.rec.id)}>
                {e.kind === "maintenance" && "🔧 "}
                {e.rec.title}
                {e.rec.time ? <span className="muted"> · {String(e.rec.time)}</span> : null}
              </div>
              <div className="sub">
                {area && area.id !== "area_home" && (
                  <span className="chip">
                    {String(area.icon)} {area.title}
                  </span>
                )}
                {e.rec.itemId ? <ItemChip id={String(e.rec.itemId)} /> : null}
                {e.rec.priority === "high" && <span className="chip danger">High priority</span>}
                {e.rec.repeatEvery ? <span className="chip">↻ {repeatText(e.rec.repeatEvery, e.rec.repeatUnit)}</span> : null}
              </div>
            </div>
            <span className={`when ${whenClass(e.date)}`}>{whenText(e.date)}</span>
          </div>
        );
      })}
    </div>
  );
}

function ItemChip({ id }: { id: string }) {
  const r = useStore((s) => s.data.records.find((x) => x.id === id));
  if (!r) return null;
  return (
    <button className="chip accent" onClick={() => openRecord(r.id)}>
      📦 {r.title}
    </button>
  );
}

/** Generic row for any record type. */
export function RecordRow({ rec, skip }: { rec: Rec; skip?: string[] }) {
  const def = TYPES[rec.type];
  const date = rec.type === "maintenance" ? (rec.nextDue as string) : rec.type === "task" && !rec.done ? (rec.due as string) : undefined;
  return (
    <div className="list-row">
      {rec.type === "task" || rec.type === "maintenance" ? <DoneButton rec={rec} /> : <span className="kind-icon">{String(rec.icon || def.icon)}</span>}
      <div className="main-col">
        <div className="title" onClick={() => openRecord(rec.id)} style={rec.done ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>
          {rec.title || <span className="muted">(untitled)</span>}
        </div>
        <div className="sub">
          <SummaryChips rec={rec} skip={["due", "nextDue", ...(skip || [])]} />
          {rec.type === "note" && rec.body ? <span className="small muted">{String(rec.body).slice(0, 90)}</span> : null}
        </div>
      </div>
      {date && <span className={`when ${whenClass(date)}`}>{whenText(date)}</span>}
    </div>
  );
}
