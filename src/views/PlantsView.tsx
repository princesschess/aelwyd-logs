import { useState } from "react";
import { type Rec } from "../lib/schema";
import { fertilizePlant, useStore, waterPlant } from "../lib/store";
import { daysBetween, prettyDate, today } from "../lib/dates";
import { indexRecords } from "../lib/queries";
import { openRecord, printDoc, startNew, toast } from "../lib/ui";
import { Card, PageHead } from "../components/Page";
import { whenClass } from "../components/Rows";

const TABS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "plants", label: "My plants" },
  { id: "care", label: "Care schedule" },
  { id: "journal", label: "Harvests & journal" },
  { id: "expenses", label: "Expenses" },
];

const money = (v: number) => v.toLocaleString(undefined, { style: "currency", currency: "USD" });

function yearProgress(iso: string) {
  const y = Number(iso.slice(0, 4));
  const start = new Date(y, 0, 1).getTime();
  const end = new Date(y + 1, 0, 1).getTime();
  const cur = new Date(iso + "T12:00:00").getTime();
  return Math.min(100, Math.max(0, Math.round(((cur - start) / (end - start)) * 100)));
}

/** GardenOS-inspired Plants & garden workspace: dashboard-first, quick actions, care schedule, journal & expenses. */
export function PlantsView() {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const [tab, setTab] = useState("dashboard");
  const [q, setQ] = useState("");
  const [healthFilter, setHealthFilter] = useState("all");

  const t = today();
  const plants = records.filter((r) => r.type === "plant").sort((a, b) => String(a.nextWatering || "9999").localeCompare(String(b.nextWatering || "9999")));
  const plantLogs = records
    .filter((r) => r.type === "log" && Array.isArray(r.tags) && r.tags.some((tg) => ["plant", "garden", "harvest", "fertilize"].includes(String(tg).toLowerCase())))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || b.createdAt.localeCompare(a.createdAt));

  const expenseLogs = plantLogs.filter((l) => Number(l.amount) > 0);
  const totalSpend = expenseLogs.reduce((s, l) => s + Number(l.amount || 0), 0);
  const activeDays = new Set(plantLogs.map((l) => String(l.date || "")).filter(Boolean)).size;
  const dueWater = plants.filter((p) => p.nextWatering && daysBetween(t, String(p.nextWatering)) <= 0);
  const needCare = plants.filter((p) => p.health === "needs care" || p.health === "pest issue");
  const yrPct = yearProgress(t);
  const harvestCount = plantLogs.filter((l) => Array.isArray(l.tags) && l.tags.includes("harvest")).length;

  const quickActions = (
    <div className="row wrap" style={{ gap: 8 }}>
      <button className="btn primary small" onClick={() => startNew("plant", {})}>+ Add plant</button>
      <button className="btn small" onClick={() => startNew("log", { date: t, tags: ["plant", "harvest"], title: "Harvested " })}>+ Log harvest</button>
      <button className="btn small" onClick={() => startNew("log", { date: t, tags: ["plant", "journal"] })}>+ Care journal</button>
      <button className="btn small" onClick={() => startNew("log", { date: t, tags: ["plant", "expense"] })}>+ Log expense</button>
    </div>
  );

  return (
    <div className="page">
      <PageHead
        eyebrow="Garden & houseplants"
        title="🪴 Plants & garden"
        desc="Watering & fertilizing care, seasonal progress, harvests, journal notes, and expenses."
        right={
          <button className="btn primary" onClick={() => startNew("plant", {})}>
            + Add plant
          </button>
        }
      />

      <nav className="tabs">
        {TABS.map((x) => (
          <button key={x.id} className={`tab ${x.id === tab ? "active" : ""}`} onClick={() => setTab(x.id)}>
            {x.label}
          </button>
        ))}
      </nav>

      {tab === "dashboard" && (
        <div className="stack">
          <div className="stats">
            <button className="card stat" onClick={() => setTab("plants")}><b>{plants.length}</b><span>Total plants</span></button>
            <button className="card stat" onClick={() => setTab("care")}><b style={dueWater.length ? { color: "var(--warn)" } : undefined}>{dueWater.length}</b><span>Due for water</span></button>
            <button className="card stat" onClick={() => setTab("journal")}><b>{harvestCount}</b><span>Harvests logged</span></button>
            <button className="card stat" onClick={() => setTab("expenses")}><b>{money(totalSpend)}</b><span>Garden spend</span></button>
          </div>

          <Card title="Season overview">
            <div className="stack" style={{ gap: 14 }}>
              <div>
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 5 }}>
                  <span className="small" style={{ fontWeight: 600 }}>Calendar year progress</span>
                  <span className="small muted">{yrPct}%</span>
                </div>
                <div className="meter" style={{ height: 8 }}><i style={{ width: `${Math.max(2, yrPct)}%`, background: "var(--ok)" }} /></div>
              </div>
              <div>
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 5 }}>
                  <span className="small" style={{ fontWeight: 600 }}>Active garden days logged</span>
                  <span className="small muted">{activeDays} day{activeDays === 1 ? "" : "s"} · {needCare.length} plant{needCare.length === 1 ? "" : "s"} need attention</span>
                </div>
                <div className="meter" style={{ height: 8 }}><i style={{ width: `${Math.min(100, Math.max(2, activeDays * 4))}%`, background: "var(--accent)" }} /></div>
              </div>
            </div>
          </Card>

          <Card title="Quick actions">{quickActions}</Card>

          <div className="grid-2">
            <Card title="Due for water" right={<button className="btn small" onClick={() => setTab("care")}>Full schedule</button>}>
              {dueWater.length === 0 ? (
                <p className="empty">Every plant is happy and watered. 🌿</p>
              ) : (
                <div className="list">
                  {dueWater.slice(0, 6).map((p) => (
                    <div className="list-row" key={p.id}>
                      <button className="check square" title="Water today" onClick={() => { waterPlant(p.id); toast(`Watered ${p.title}`); }} />
                      <div className="main-col title" onClick={() => openRecord(p.id)}>{p.title}</div>
                      <span className={`when ${whenClass(String(p.nextWatering))}`}>{prettyDate(String(p.nextWatering))}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card title="Recent activity" right={<button className="btn small" onClick={() => setTab("journal")}>All entries</button>}>
              {plantLogs.length === 0 ? (
                <p className="empty">Waterings, harvests, fertilizing, and care notes will appear here.</p>
              ) : (
                <div className="list">
                  {plantLogs.slice(0, 6).map((l) => (
                    <div className="list-row" key={l.id}>
                      <span className="kind-icon">{Array.isArray(l.tags) && l.tags.includes("harvest") ? "🍅" : Array.isArray(l.tags) && l.tags.includes("fertilize") ? "🧪" : "🌱"}</span>
                      <div className="main-col title" onClick={() => openRecord(l.id)}>{l.title}</div>
                      {Number(l.amount) > 0 && <span className="chip">{money(Number(l.amount))}</span>}
                      <span className="when">{prettyDate(String(l.date || ""))}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === "plants" && (
        <>
          <div className="row wrap" style={{ marginBottom: 14, gap: 8 }}>
            <input className="input" placeholder="Search plants, light, pot type…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 200, maxWidth: 360 }} />
            <select className="input" value={healthFilter} onChange={(e) => setHealthFilter(e.target.value)} style={{ width: 160 }}>
              <option value="all">All health</option>
              <option value="thriving">Thriving</option>
              <option value="ok">OK</option>
              <option value="needs care">Needs care</option>
              <option value="pest issue">Pest issue</option>
            </select>
            {plants.length > 0 && (
              <button className="btn small" style={{ marginLeft: "auto" }} onClick={() => printDoc({ kind: "collection", type: "plant", ids: plants.map((p) => p.id), title: "Plants & garden" })}>
                Print
              </button>
            )}
          </div>
          {plants.length === 0 ? (
            <Card>
              <div style={{ textAlign: "center", padding: "36px 16px" }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>🪴</div>
                <h2 style={{ fontSize: 20, marginBottom: 6 }}>Start your plant shelf</h2>
                <p className="muted" style={{ maxWidth: 420, margin: "0 auto 16px" }}>
                  Track watering intervals, fertilizing, light needs, pot types, and health notes for every houseplant or garden bed.
                </p>
                <button className="btn primary" onClick={() => startNew("plant", {})}>+ Add your first plant</button>
              </div>
            </Card>
          ) : (
            <div className="cards-grid">
              {plants
                .filter((p) => healthFilter === "all" || String(p.health || "ok") === healthFilter)
                .filter((p) => !q || JSON.stringify(p).toLowerCase().includes(q.toLowerCase()))
                .map((p) => {
                  const room = p.roomId ? idx.get(String(p.roomId)) : undefined;
                  return (
                    <div key={p.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
                        <div style={{ fontWeight: 700, fontSize: 16, cursor: "pointer" }} onClick={() => openRecord(p.id)}>
                          🪴 {p.title}
                        </div>
                        {p.health ? (
                          <span className={`chip ${p.health === "thriving" ? "ok" : p.health === "pest issue" ? "danger" : p.health === "needs care" ? "warn" : ""}`}>
                            {String(p.health)}
                          </span>
                        ) : null}
                      </div>
                      <div className="row wrap" style={{ gap: 5 }}>
                        {room && <span className="chip">{String(room.icon || "🚪")} {room.title}</span>}
                        {p.light ? <span className="chip">☀️ {String(p.light)}</span> : null}
                        {p.potType ? <span className="chip">{String(p.potType)}</span> : null}
                        {p.waterEveryDays ? <span className="chip">Every {String(p.waterEveryDays)}d</span> : null}
                      </div>
                      {p.nextWatering ? (
                        <div className={`small ${whenClass(String(p.nextWatering))}`}>
                          Next water: {prettyDate(String(p.nextWatering))}
                        </div>
                      ) : null}
                      <div className="row" style={{ gap: 6, marginTop: "auto", paddingTop: 4 }}>
                        <button className="btn small primary" onClick={() => { waterPlant(p.id); toast(`Watered ${p.title}`); }}>
                          💧 Water
                        </button>
                        <button className="btn small" onClick={() => { fertilizePlant(p.id); toast(`Fertilized ${p.title}`); }}>
                          🧪 Fertilize
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          )}
        </>
      )}

      {tab === "care" && (
        <Card title="Watering schedule" right={<button className="btn small primary" onClick={() => startNew("plant", {})}>+ Add plant</button>}>
          {plants.length === 0 ? (
            <p className="empty">Add plants with a watering interval to build your schedule.</p>
          ) : (
            <div className="list">
              {plants.map((p) => (
                <div className="list-row" key={p.id}>
                  <button className="check square" title="Water today" onClick={() => { waterPlant(p.id); toast(`Watered ${p.title}`); }} />
                  <div className="main-col">
                    <div className="title" onClick={() => openRecord(p.id)}>{p.title}</div>
                    <div className="sub">
                      {p.waterEveryDays ? <span className="chip">Every {String(p.waterEveryDays)} days</span> : null}
                      {p.lastWatered ? <span className="chip">Last watered {prettyDate(String(p.lastWatered))}</span> : null}
                      {p.lastFertilized ? <span className="chip">Fertilized {prettyDate(String(p.lastFertilized))}</span> : null}
                    </div>
                  </div>
                  <button className="btn small" onClick={() => { fertilizePlant(p.id); toast(`Fertilized ${p.title}`); }}>🧪 Fertilize</button>
                  {p.nextWatering ? <span className={`when ${whenClass(String(p.nextWatering))}`}>{prettyDate(String(p.nextWatering))}</span> : null}
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "journal" && (
        <Card
          title="Harvests & care journal"
          right={
            <div className="row" style={{ gap: 6 }}>
              <button className="btn small" onClick={() => startNew("log", { date: t, tags: ["plant", "harvest"], title: "Harvested " })}>+ Log harvest</button>
              <button className="btn small primary" onClick={() => startNew("log", { date: t, tags: ["plant", "journal"] })}>+ Journal entry</button>
            </div>
          }
        >
          {plantLogs.length === 0 ? (
            <p className="empty">Log new leaves, repotting, pest sightings, or harvests here.</p>
          ) : (
            <div className="list">
              {plantLogs.map((l) => (
                <div className="list-row" key={l.id}>
                  <span className="kind-icon">{Array.isArray(l.tags) && l.tags.includes("harvest") ? "🍅" : Array.isArray(l.tags) && l.tags.includes("fertilize") ? "🧪" : "🌱"}</span>
                  <div className="main-col">
                    <div className="title" onClick={() => openRecord(l.id)}>{l.title}</div>
                    <div className="sub">
                      {(Array.isArray(l.tags) ? l.tags : []).map((tg) => <span key={String(tg)} className="chip">#{String(tg)}</span>)}
                    </div>
                  </div>
                  {Number(l.amount) > 0 && <b>{money(Number(l.amount))}</b>}
                  <span className="when">{prettyDate(String(l.date || ""))}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === "expenses" && (
        <Card
          title="Garden & plant expenses"
          right={
            <div className="row" style={{ gap: 8 }}>
              <span className="muted small">{money(totalSpend)} total</span>
              <button className="btn small primary" onClick={() => startNew("log", { date: t, tags: ["plant", "expense"] })}>+ Log expense</button>
            </div>
          }
        >
          {expenseLogs.length === 0 ? (
            <p className="empty">Track spending on seeds, soil, pots, tools, and fertilizer here.</p>
          ) : (
            <div className="list">
              {expenseLogs.map((l: Rec) => (
                <div className="list-row" key={l.id}>
                  <span className="kind-icon">💵</span>
                  <div className="main-col title" onClick={() => openRecord(l.id)}>{l.title}</div>
                  <b>{money(Number(l.amount || 0))}</b>
                  <span className="when">{prettyDate(String(l.date || ""))}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
