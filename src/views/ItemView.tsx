import { TYPES, type Rec } from "../lib/schema";
import { markMaintenanceDone, updateRecord, useStore } from "../lib/store";
import { daysBetween, prettyDate, today } from "../lib/dates";
import { indexRecords, isPartLow } from "../lib/queries";
import { repeatText } from "../lib/format";
import { go, openRecord, printDoc, startNew, toast } from "../lib/ui";
import { Card, PageHead } from "../components/Page";
import { whenClass } from "../components/Rows";

const KIND_LABELS: Record<string, string> = {
  replace: "Replace",
  clean: "Clean",
  inspect: "Inspect",
  service: "Service",
  test: "Test",
  flush: "Flush",
  lubricate: "Lubricate",
  other: "Other",
};

const money = (v: unknown) =>
  v === undefined || v === null || v === "" ? "" : Number(v).toLocaleString(undefined, { style: "currency", currency: "USD" });

/** Full detail page for a household item (e.g. Furnace): specs, parts & supplies, maintenance by kind, and history. */
export function ItemView({ itemId, areaId }: { itemId: string; areaId: string }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const item = idx.get(itemId);
  if (!item) return <p className="empty">Item not found.</p>;

  const room = item.roomId ? idx.get(String(item.roomId)) : undefined;
  const parts = records.filter((r) => r.type === "part" && r.itemId === itemId).sort((a, b) => a.title.localeCompare(b.title));
  const consumables = parts.filter((p) => p.kind !== "component");
  const components = parts.filter((p) => p.kind === "component");

  const maint = records
    .filter((r) => r.type === "maintenance" && r.itemId === itemId)
    .sort((a, b) => String(a.nextDue || "9999").localeCompare(String(b.nextDue || "9999")));
  const maintByKind = new Map<string, Rec[]>();
  for (const m of maint) {
    const k = String(m.kind || "other");
    maintByKind.set(k, [...(maintByKind.get(k) || []), m]);
  }

  const tasks = records.filter((r) => r.type === "task" && r.itemId === itemId && !r.done);
  const history = records
    .filter((r) => r.type === "log" && r.itemId === itemId)
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || b.createdAt.localeCompare(a.createdAt));
  const notes = records.filter((r) => r.type === "note" && r.itemId === itemId);
  const spent = history.reduce((sum, h) => sum + Number(h.amount || 0), 0);

  const lowParts = consumables.filter(isPartLow);
  const overdueMaint = maint.filter((m) => m.nextDue && daysBetween(today(), String(m.nextDue)) < 0);

  const adjustQty = (part: Rec, delta: number) => {
    const next = Math.max(0, Number(part.quantityOnHand || 0) + delta);
    updateRecord(part.id, { quantityOnHand: next });
  };

  return (
    <div className="page">
      <PageHead
        eyebrow={item.category ? String(item.category) : "Household item"}
        title={`📦 ${item.title}`}
        desc={
          <span className="row wrap" style={{ gap: 6 }}>
            <button className="chip accent" onClick={() => go({ page: "space", areaId, tab: "inventory" })}>
              ← Inventory
            </button>
            {room && (
              <button className="chip" onClick={() => go({ page: "space", areaId, roomId: room.id })}>
                {String(room.icon || "🚪")} {room.title}
              </button>
            )}
            {item.brand ? <span className="chip">{String(item.brand)}</span> : null}
            {item.model ? <span className="chip">Model {String(item.model)}</span> : null}
            {overdueMaint.length > 0 && <span className="chip danger">{overdueMaint.length} maintenance overdue</span>}
            {lowParts.length > 0 && <span className="chip warn">{lowParts.length} low stock</span>}
          </span>
        }
        right={
          <>
            <button className="btn" onClick={() => printDoc({ kind: "record", id: itemId })}>
              Print
            </button>
            <button className="btn" onClick={() => openRecord(itemId, true)}>
              Edit item
            </button>
          </>
        }
      />

      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{parts.length}</b>
          <span>Parts & supplies</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{maint.length}</b>
          <span>Maintenance jobs</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{tasks.length}</b>
          <span>Open tasks</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{spent ? money(spent) : "$0"}</b>
          <span>Logged spend</span>
        </div>
      </div>

      <div className="split" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 16 }}>
        <Card
          title="Parts & supplies"
          right={
            <button className="btn small primary" onClick={() => startNew("part", { itemId, areaId })}>
              + Part / supply
            </button>
          }
        >
          {parts.length === 0 ? (
            <p className="empty">Track filters, batteries, belts, or internal components used by this item.</p>
          ) : (
            <>
              {consumables.length > 0 && (
                <>
                  <div className="group-label" style={{ marginTop: 4 }}>Consumables & spares</div>
                  <div className="list">
                    {consumables.map((p) => {
                      const low = isPartLow(p);
                      return (
                        <div className="list-row" key={p.id}>
                          <span className="kind-icon">🧴</span>
                          <div className="main-col">
                            <div className="title" onClick={() => openRecord(p.id)}>
                              {p.title}
                            </div>
                            <div className="sub">
                              {p.size ? <span className="chip">{String(p.size)}</span> : null}
                              {p.partNumber ? <span className="chip">#{String(p.partNumber)}</span> : null}
                              {p.unitCost !== undefined ? <span className="chip">{money(p.unitCost)}</span> : null}
                              {p.supplier ? <span className="chip">{String(p.supplier)}</span> : null}
                              {low && <span className="chip danger">Low stock</span>}
                            </div>
                          </div>
                          <div className="row" style={{ gap: 4 }}>
                            <button className="btn small" onClick={() => adjustQty(p, -1)} title="Use one">
                              −
                            </button>
                            <span style={{ minWidth: 28, textAlign: "center", fontWeight: 600 }}>{Number(p.quantityOnHand || 0)}</span>
                            <button className="btn small" onClick={() => adjustQty(p, 1)} title="Add one">
                              +
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
              {components.length > 0 && (
                <>
                  <div className="group-label">Internal components</div>
                  <div className="list">
                    {components.map((p) => (
                      <div className="list-row" key={p.id}>
                        <span className="kind-icon">⚙️</span>
                        <div className="main-col">
                          <div className="title" onClick={() => openRecord(p.id)}>
                            {p.title}
                          </div>
                          <div className="sub">
                            {p.partNumber ? <span className="chip">#{String(p.partNumber)}</span> : null}
                            {p.installedDate ? <span className="chip">Installed {prettyDate(String(p.installedDate))}</span> : null}
                            {p.status ? (
                              <span className={`chip ${p.status === "operational" ? "ok" : p.status === "worn" ? "warn" : ""}`}>{String(p.status)}</span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </Card>

        <Card
          title="Maintenance schedule"
          right={
            <button className="btn small primary" onClick={() => startNew("maintenance", { itemId, areaId })}>
              + Maintenance
            </button>
          }
        >
          {maint.length === 0 ? (
            <p className="empty">No recurring jobs yet. Add filter swaps, cleanings, annual tune-ups, or seasonal checks.</p>
          ) : (
            [...maintByKind.entries()].map(([kind, jobs]) => (
              <div key={kind}>
                <div className="group-label" style={{ marginTop: 8 }}>
                  {KIND_LABELS[kind] || kind}
                </div>
                <div className="list">
                  {jobs.map((m) => {
                    const part = m.partId ? idx.get(String(m.partId)) : undefined;
                    const person = m.personId ? idx.get(String(m.personId)) : undefined;
                    return (
                      <div className="list-row" key={m.id}>
                        <button
                          className="check square"
                          title="Mark done today"
                          onClick={() => {
                            const { partLow } = markMaintenanceDone(m.id);
                            toast(partLow ? `Logged! Low stock: ${partLow}` : `${m.title} logged. Next due updated`);
                          }}
                        />
                        <div className="main-col">
                          <div className="title" onClick={() => openRecord(m.id)}>
                            {m.title}
                          </div>
                          <div className="sub">
                            <span className="chip">↻ {repeatText(m.repeatEvery, m.repeatUnit)}</span>
                            {m.performedBy ? <span className="chip">{String(m.performedBy)}</span> : null}
                            {m.season && m.season !== "all year" ? <span className="chip">{String(m.season)}</span> : null}
                            {part && (
                              <button className="chip accent" onClick={() => openRecord(part.id)}>
                                🧩 {part.title}
                              </button>
                            )}
                            {person && (
                              <button className="chip" onClick={() => openRecord(person.id)}>
                                👷 {person.title}
                              </button>
                            )}
                            {m.estimatedCost !== undefined ? <span className="chip">~{money(m.estimatedCost)}</span> : null}
                          </div>
                        </div>
                        <span className={`when ${whenClass(String(m.nextDue || ""))}`}>{prettyDate(String(m.nextDue || ""))}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </Card>
      </div>

      <div className="split" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <Card title="Specs & details">
          <dl className="props" style={{ marginBottom: 0 }}>
            {TYPES.item.fields
              .filter((f) => item[f.key] !== undefined && item[f.key] !== "")
              .map((f) => (
                <div key={f.key} style={{ display: "contents" }}>
                  <dt>{f.label}</dt>
                  <dd>
                    {f.kind === "ref" ? (
                      idx.get(String(item[f.key]))?.title || ""
                    ) : f.kind === "url" ? (
                      <a href={String(item[f.key])} target="_blank" rel="noreferrer">
                        {String(item[f.key])}
                      </a>
                    ) : f.kind === "money" ? (
                      money(item[f.key])
                    ) : f.kind === "date" ? (
                      prettyDate(String(item[f.key]))
                    ) : (
                      String(item[f.key])
                    )}
                  </dd>
                </div>
              ))}
          </dl>
          {notes.length > 0 && (
            <>
              <div className="group-label">Notes</div>
              <div className="list">
                {notes.map((n) => (
                  <div className="list-row" key={n.id}>
                    <div className="main-col">
                      <div className="title" onClick={() => openRecord(n.id)}>
                        {n.title}
                      </div>
                      {n.body ? <div className="small muted">{String(n.body).slice(0, 120)}</div> : null}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>

        <Card
          title="Service & upkeep history"
          right={
            <button className="btn small" onClick={() => startNew("log", { itemId, areaId, date: today() })}>
              + Log entry
            </button>
          }
        >
          {history.length === 0 ? (
            <p className="empty">Completed maintenance and repairs for this item will appear here.</p>
          ) : (
            <div className="list">
              {history.map((h) => (
                <div className="list-row" key={h.id}>
                  <span className="kind-icon">🕘</span>
                  <div className="main-col">
                    <div className="title" onClick={() => openRecord(h.id)}>
                      {h.title}
                    </div>
                    {h.notes ? <div className="small muted">{String(h.notes)}</div> : null}
                  </div>
                  {h.amount !== undefined ? <span className="chip">{money(h.amount)}</span> : null}
                  <span className="when">{prettyDate(String(h.date || ""))}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
