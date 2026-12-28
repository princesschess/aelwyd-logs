import { useState } from "react";
import { COLLECTION_MODULES, type Rec } from "../lib/schema";
import { useStore } from "../lib/store";
import { addDays, daysBetween, longDate, prettyDate, today } from "../lib/dates";
import { agenda, areaOf, areas, indexRecords, roomHealth, type AgendaEntry } from "../lib/queries";
import { go, openCapture, openRecord, startNew } from "../lib/ui";
import { AgendaList } from "../components/Rows";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

const money = (v: number) =>
  v.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: v % 1 === 0 ? 0 : 2 });

const tintBg = (color: string) => `color-mix(in srgb, ${color} 15%, transparent)`;
const TILE_COLORS = ["var(--c5)", "var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)", "var(--accent)"];

interface TodayData {
  t: string;
  records: Rec[];
  overdue: AgendaEntry[];
  dueToday: AgendaEntry[];
  byDay: Map<string, AgendaEntry[]>;
  anytime: AgendaEntry[];
  recent: Rec[];
  attention: { a: Rec; n: number }[];
  rooms: { r: Rec; h: ReturnType<typeof roomHealth> }[];
  billsSoon: Rec[];
  billsSoonTotal: number;
  habits: Rec[];
  habitsDoneToday: number;
  trips: Rec[];
  nextTrip?: Rec;
  tripCountdown: number | null;
  todaysMeals: Rec[];
  activeBook?: Rec;
  bookPct: number | null;
  plantsDue: Rec[];
  groceryCount: number;
  urgentCount: number;
  subText: string;
  hidden: Set<string>;
}

export function Today() {
  const records = useStore((s) => s.data.records);
  const layout = useStore((s) => s.data.settings.todayLayout || "bento");
  const hidden = new Set(useStore((s) => s.data.settings.hiddenAreas) || []);
  const [showAnytime, setShowAnytime] = useState(false);

  const t = today();
  const weekEnd = addDays(t, 7);
  const twoWeeks = addDays(t, 14);

  const all = agenda(records, { includeUndated: true });
  const overdue = all.filter((e) => e.overdue);
  const dueToday = all.filter((e) => e.date === t);
  const upcoming = all.filter((e) => e.date && e.date > t && e.date <= twoWeeks);
  const anytime = all.filter((e) => !e.date);

  const byDay = new Map<string, AgendaEntry[]>();
  for (const e of upcoming) byDay.set(e.date!, [...(byDay.get(e.date!) || []), e]);

  const idx = indexRecords(records);
  const recent = records
    .filter((r) => r.type === "log")
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5);

  const attention = areas(records)
    .map((a) => ({ a, n: all.filter((e) => (e.overdue || e.date === t) && areaOf(e.rec, idx) === a.id).length }))
    .filter((x) => x.n > 0);
  const rooms = records
    .filter((r) => r.type === "room")
    .map((r) => ({ r, h: roomHealth(records, idx, r.id) }))
    .filter((x) => x.h.overdue.length || x.h.soon.length);

  const billsSoon = records.filter((r) => r.type === "bill" && !r.paid && r.due && String(r.due) <= weekEnd);
  const billsSoonTotal = billsSoon.reduce((s, b) => s + Number(b.amount || 0), 0);

  const habits = records.filter((r) => r.type === "habit");
  const habitsDoneToday = habits.filter((h) => h.lastDone === t || (Array.isArray(h.history) && h.history.includes(t))).length;

  const trips = records
    .filter((r) => r.type === "trip" && (r.status === "planning" || r.status === "booked"))
    .sort((a, b) => String(a.startDate || "9999").localeCompare(String(b.startDate || "9999")));
  const nextTrip = trips[0];
  const tripCountdown = nextTrip && nextTrip.startDate ? daysBetween(t, String(nextTrip.startDate)) : null;

  const todaysMeals = records.filter((r) => r.type === "meal" && r.date === t);
  const activeBook = records.find((r) => r.type === "book" && r.status === "reading");
  const bookPages = Number(activeBook?.pages || 0);
  const bookCur = Number(activeBook?.currentPage || 0);
  const bookPct = bookPages > 0 ? Math.min(100, Math.round((bookCur / bookPages) * 100)) : null;

  const plantsDue = records.filter((r) => r.type === "plant" && r.nextWatering && String(r.nextWatering) <= t);
  const groceryCount = records.filter((r) => r.type === "grocery" && !r.checked).length;

  const urgentCount = overdue.length + dueToday.length;
  const subParts: string[] = [];
  if (urgentCount > 0) subParts.push(`${urgentCount} item${urgentCount === 1 ? "" : "s"} due today`);
  else subParts.push("Nothing urgent today");
  if (trips.length > 0) subParts.push(`${trips.length} trip${trips.length === 1 ? "" : "s"} in planning`);
  if (plantsDue.length > 0) subParts.push(`${plantsDue.length} plant${plantsDue.length === 1 ? "" : "s"} to water`);
  const subText = subParts.join(" · ") + (urgentCount === 0 ? " — enjoy the calm." : ".");

  const data: TodayData = {
    t,
    records,
    overdue,
    dueToday,
    byDay,
    anytime,
    recent,
    attention,
    rooms,
    billsSoon,
    billsSoonTotal,
    habits,
    habitsDoneToday,
    trips,
    nextTrip,
    tripCountdown,
    todaysMeals,
    activeBook,
    bookPct,
    plantsDue,
    groceryCount,
    urgentCount,
    subText,
    hidden,
  };

  if (layout === "briefing") return <BriefingLayout d={data} showAnytime={showAnytime} setShowAnytime={setShowAnytime} />;
  if (layout === "hub") return <HubLayout d={data} showAnytime={showAnytime} setShowAnytime={setShowAnytime} />;
  return <BentoLayout d={data} showAnytime={showAnytime} setShowAnytime={setShowAnytime} />;
}

// ---------- Shared agenda body ----------

function AgendaBody({
  d,
  showAnytime,
  setShowAnytime,
}: {
  d: TodayData;
  showAnytime: boolean;
  setShowAnytime: (v: boolean) => void;
}) {
  return (
    <>
      {d.overdue.length > 0 && (
        <>
          <div className="group-label danger" style={{ marginTop: 2 }}>Overdue</div>
          <AgendaList entries={d.overdue} />
        </>
      )}
      {d.dueToday.length > 0 ? (
        <>
          {d.overdue.length > 0 && <div className="group-label">Today</div>}
          <AgendaList entries={d.dueToday} />
        </>
      ) : (
        d.overdue.length === 0 && (
          <div className="today-calm-banner">
            <span style={{ fontSize: 15 }}>✨</span>
            <span>You're all caught up for today — take a breather or plan ahead.</span>
          </div>
        )
      )}

      <div className="group-label" style={{ marginTop: 6 }}>Upcoming · next 2 weeks</div>
      {d.byDay.size === 0 && (
        <p className="small muted" style={{ margin: "4px 0 0" }}>Nothing scheduled in the next 14 days.</p>
      )}
      {[...d.byDay.entries()].map(([day, list]) => (
        <div key={day}>
          <div className="small muted" style={{ marginTop: 8, fontWeight: 600 }}>{prettyDate(day)}</div>
          <AgendaList entries={list} />
        </div>
      ))}

      {d.anytime.length > 0 && (
        <>
          <button className="today-link-btn" style={{ marginTop: 10 }} onClick={() => setShowAnytime(!showAnytime)}>
            {showAnytime ? "▾" : "▸"} Anytime ({d.anytime.length} without a date)
          </button>
          {showAnytime && <AgendaList entries={d.anytime} />}
        </>
      )}
    </>
  );
}

// ---------- Option A: Hearth Bento Dashboard ----------

function BentoLayout({ d, showAnytime, setShowAnytime }: { d: TodayData; showAnytime: boolean; setShowAnytime: (v: boolean) => void }) {
  return (
    <div className="page today-page">
      <header className="today-header">
        <div>
          <div className="today-eyebrow">✦ {longDate(d.t)}</div>
          <h1 className="today-title">{greeting()}, Sara</h1>
          <p className="today-sub">{d.subText}</p>
        </div>
        <button className="today-cta" onClick={() => openCapture()}>+ Quick add</button>
      </header>

      <div className="today-stat-grid">
        <button className="today-stat" onClick={() => go({ page: "calendar" })}>
          <span className="today-icon-badge" style={{ background: tintBg(d.overdue.length > 0 ? "var(--danger)" : "var(--c5)") }}>
            {d.overdue.length > 0 ? "⏰" : "☀️"}
          </span>
          <div style={{ minWidth: 0 }}>
            <div className="today-stat-val" style={d.overdue.length > 0 ? { color: "var(--danger)" } : undefined}>{d.urgentCount}</div>
            <div className="today-stat-lbl">{d.overdue.length > 0 ? `${d.overdue.length} overdue` : "Due today"}</div>
          </div>
        </button>

        <button className="today-stat" onClick={() => go({ page: "space", areaId: "area_finances" })}>
          <span className="today-icon-badge" style={{ background: tintBg("var(--c1)") }}>💰</span>
          <div style={{ minWidth: 0 }}>
            <div className="today-stat-val">{d.billsSoonTotal > 0 ? money(d.billsSoonTotal) : d.billsSoon.length}</div>
            <div className="today-stat-lbl">Bills (7 days)</div>
          </div>
        </button>

        <button className="today-stat" onClick={() => go({ page: "space", areaId: "area_goals" })}>
          <span className="today-icon-badge" style={{ background: tintBg("var(--c2)") }}>🎯</span>
          <div style={{ minWidth: 0 }}>
            <div className="today-stat-val">{d.habits.length > 0 ? `${d.habitsDoneToday}/${d.habits.length}` : "—"}</div>
            <div className="today-stat-lbl">Habits today</div>
          </div>
        </button>

        <button className="today-stat" onClick={() => go({ page: "module", moduleId: "mod_travel" })}>
          <span className="today-icon-badge" style={{ background: tintBg("var(--c3)") }}>✈️</span>
          <div style={{ minWidth: 0 }}>
            <div className="today-stat-val">{d.trips.length}</div>
            <div className="today-stat-lbl">
              {d.tripCountdown !== null && d.tripCountdown >= 0
                ? d.tripCountdown === 0 ? "Starts today!" : `Next in ${d.tripCountdown}d`
                : "Upcoming trips"}
            </div>
          </div>
        </button>
      </div>

      <div className="today-bento">
        <div className="today-col">
          <section className="today-card">
            <div className="today-card-head">
              <h2>Today & upcoming</h2>
              <button className="today-link-btn" onClick={() => go({ page: "calendar" })}>Calendar →</button>
            </div>
            <AgendaBody d={d} showAnytime={showAnytime} setShowAnytime={setShowAnytime} />
          </section>

          <section className="today-card">
            <div className="today-card-head"><h2>Quick actions</h2></div>
            <div className="today-pill-row">
              <button className="today-pill" onClick={() => startNew("task", { due: d.t, areaId: "area_home" })}>+ Task</button>
              <button className="today-pill" onClick={() => startNew("bill", { due: d.t, areaId: "area_finances" })}>+ Bill</button>
              <button className="today-pill" onClick={() => startNew("log", { date: d.t })}>+ Log entry</button>
              <button className="today-pill" onClick={() => startNew("grocery", { areaId: "area_meals" })}>+ Grocery</button>
              <button className="today-pill" onClick={() => startNew("event", { date: d.t })}>+ Event</button>
              <button className="today-pill" onClick={() => startNew("trip", { status: "planning" })}>+ Trip</button>
            </div>
          </section>
        </div>

        <div className="today-col">
          <section className="today-card">
            <div className="today-card-head"><h2>Right now</h2></div>
            <button className="today-now-row" onClick={() => go({ page: "space", areaId: "area_meals" })}>
              <span className="today-icon-badge" style={{ background: tintBg("var(--c1)"), width: 30, height: 30, fontSize: 14 }}>🍽</span>
              <div className="main-col" style={{ minWidth: 0 }}>
                <div className="small" style={{ fontWeight: 700 }}>
                  {d.todaysMeals.length > 0 ? d.todaysMeals.map((m) => m.title).join(", ") : "Today's meals"}
                </div>
                <div className="small muted">
                  {d.todaysMeals.length > 0
                    ? `${d.todaysMeals.length} planned today`
                    : d.groceryCount > 0 ? `${d.groceryCount} on grocery list` : "Plan dinner or check groceries"}
                </div>
              </div>
              <span className="small muted">→</span>
            </button>

            <button className="today-now-row" onClick={() => go({ page: "module", moduleId: "mod_books" })}>
              <span className="today-icon-badge" style={{ background: tintBg("var(--c3)"), width: 30, height: 30, fontSize: 14 }}>📚</span>
              <div className="main-col" style={{ minWidth: 0 }}>
                <div className="small" style={{ fontWeight: 700 }}>{d.activeBook ? d.activeBook.title : "Reading"}</div>
                <div className="small muted">
                  {d.activeBook
                    ? [d.activeBook.author ? String(d.activeBook.author) : "", d.bookPct !== null ? `${d.bookPct}%` : "In progress"].filter(Boolean).join(" · ")
                    : "Start tracking a book"}
                </div>
                {d.bookPct !== null && (
                  <div className="meter" style={{ marginTop: 4 }}>
                    <i style={{ width: `${Math.max(2, d.bookPct)}%`, background: "var(--accent)" }} />
                  </div>
                )}
              </div>
              <span className="small muted">→</span>
            </button>

            <button className="today-now-row" onClick={() => go({ page: "module", moduleId: "mod_travel" })}>
              <span className="today-icon-badge" style={{ background: tintBg("var(--c5)"), width: 30, height: 30, fontSize: 14 }}>✈️</span>
              <div className="main-col" style={{ minWidth: 0 }}>
                <div className="small" style={{ fontWeight: 700 }}>{d.nextTrip ? d.nextTrip.title : "Travel & places"}</div>
                <div className="small muted">
                  {d.nextTrip
                    ? d.nextTrip.startDate ? prettyDate(String(d.nextTrip.startDate)) : `Status: ${String(d.nextTrip.status || "planning")}`
                    : "Save a trip or dream spot"}
                </div>
              </div>
              <span className="small muted">→</span>
            </button>

            {d.plantsDue.length > 0 && (
              <button className="today-now-row" onClick={() => go({ page: "module", moduleId: "mod_plants" })}>
                <span className="today-icon-badge" style={{ background: tintBg("var(--c2)"), width: 30, height: 30, fontSize: 14 }}>🪴</span>
                <div className="main-col">
                  <div className="small" style={{ fontWeight: 700 }}>Plants need water</div>
                  <div className="small muted">{d.plantsDue.length} due or overdue</div>
                </div>
                <span className="chip warn">{d.plantsDue.length}</span>
              </button>
            )}
          </section>

          <section className="today-card">
            <div className="today-card-head">
              <h2>Space pulse</h2>
              {d.attention.length === 0 && d.rooms.length === 0 && <span className="small muted">All good</span>}
            </div>
            {d.attention.length === 0 && d.rooms.length === 0 ? (
              <div className="today-pill-row">
                <button className="today-pill" onClick={() => go({ page: "space", areaId: "area_home" })}>🏠 Home</button>
                <button className="today-pill" onClick={() => go({ page: "space", areaId: "area_finances" })}>💰 Bills</button>
                <button className="today-pill" onClick={() => go({ page: "space", areaId: "area_meals" })}>🥕 Meals</button>
                <button className="today-pill" onClick={() => go({ page: "module", moduleId: "mod_plants" })}>🪴 Plants</button>
                <button className="today-pill" onClick={() => go({ page: "module", moduleId: "mod_media" })}>🎬 Media</button>
              </div>
            ) : (
              <div className="list">
                {d.attention.map(({ a, n }) => (
                  <div className="list-row" key={a.id} style={{ padding: "5px 2px" }}>
                    <span className="kind-icon">{String(a.icon)}</span>
                    <div className="main-col title small" onClick={() => go({ page: "space", areaId: a.id })}>{a.title}</div>
                    <span className="chip warn">{n} due</span>
                  </div>
                ))}
                {d.rooms.map(({ r, h }) => (
                  <div className="list-row" key={r.id} style={{ padding: "5px 2px" }}>
                    <span className="kind-icon">{String(r.icon)}</span>
                    <div className="main-col title small" onClick={() => go({ page: "space", areaId: "area_home", roomId: r.id })}>{r.title}</div>
                    <span className={`chip ${h.overdue.length ? "danger" : "warn"}`}>
                      {h.overdue.length ? `${h.overdue.length} overdue` : `${h.soon.length} soon`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="today-card">
            <div className="today-card-head">
              <h2>Recently</h2>
              <button className="today-link-btn" onClick={() => go({ page: "timeline" })}>Timeline →</button>
            </div>
            {d.recent.length === 0 ? (
              <p className="small muted" style={{ margin: 0 }}>Completed tasks, bills, and maintenance logs will appear here.</p>
            ) : (
              <div className="list">
                {d.recent.map((r) => (
                  <div className="list-row" key={r.id} style={{ padding: "4px 2px" }}>
                    <div className="main-col title small" onClick={() => openRecord(r.id)}>{r.title}</div>
                    <span className="when">{prettyDate(String(r.date || ""))}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

// ---------- Option B: Calm Morning Briefing ----------

function BriefingLayout({ d, showAnytime, setShowAnytime }: { d: TodayData; showAnytime: boolean; setShowAnytime: (v: boolean) => void }) {
  return (
    <div className="page today-page">
      <div className="today-briefing">
        <header className="today-briefing-hero">
          <div className="today-eyebrow">✦ {longDate(d.t)}</div>
          <h1 className="today-title" style={{ fontSize: 34, marginTop: 4 }}>{greeting()}, Sara</h1>
          <p className="today-sub" style={{ marginBottom: 16 }}>{d.subText}</p>
          <div className="today-pill-row" style={{ justifyContent: "center" }}>
            <button className="today-cta" onClick={() => openCapture()}>+ Quick add</button>
            <button className="today-pill" onClick={() => go({ page: "calendar" })}>📅 Calendar</button>
            <button className="today-pill" onClick={() => go({ page: "space", areaId: "area_meals" })}>🥕 Groceries</button>
            <button className="today-pill" onClick={() => go({ page: "space", areaId: "area_home" })}>🏠 Home</button>
          </div>
        </header>

        <div className="today-col">
          <section className="today-card">
            <div className="today-card-head">
              <h2>Coming up</h2>
              <span className="small muted">{d.urgentCount} today</span>
            </div>
            <AgendaBody d={d} showAnytime={showAnytime} setShowAnytime={setShowAnytime} />
          </section>

          <div className="today-briefing-cards">
            <button className="today-card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => go({ page: "space", areaId: "area_meals" })}>
              <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                <span className="today-icon-badge" style={{ background: tintBg("var(--c1)"), width: 28, height: 28, fontSize: 13 }}>🍽</span>
                <b className="small">Meals</b>
              </div>
              <div className="small muted">
                {d.todaysMeals.length > 0
                  ? d.todaysMeals.map((m) => m.title).join(", ")
                  : d.groceryCount > 0
                    ? `${d.groceryCount} grocery item${d.groceryCount === 1 ? "" : "s"} waiting.`
                    : "Dinner not planned yet."}
              </div>
            </button>

            <button className="today-card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => go({ page: "module", moduleId: "mod_books" })}>
              <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                <span className="today-icon-badge" style={{ background: tintBg("var(--c3)"), width: 28, height: 28, fontSize: 13 }}>📚</span>
                <b className="small">Reading</b>
              </div>
              <div className="small muted">
                {d.activeBook ? `${d.activeBook.title}${d.bookPct !== null ? ` · ${d.bookPct}%` : ""}` : "Track a book you're reading."}
              </div>
            </button>

            <button className="today-card" style={{ textAlign: "left", cursor: "pointer" }} onClick={() => go({ page: "module", moduleId: "mod_travel" })}>
              <div className="row" style={{ gap: 8, marginBottom: 6 }}>
                <span className="today-icon-badge" style={{ background: tintBg("var(--c5)"), width: 28, height: 28, fontSize: 13 }}>✈️</span>
                <b className="small">Travel</b>
              </div>
              <div className="small muted">{d.nextTrip ? d.nextTrip.title : "No upcoming trips yet."}</div>
            </button>
          </div>

          {d.recent.length > 0 && (
            <section className="today-card">
              <div className="today-card-head">
                <h2>Recent notes & logs</h2>
                <button className="today-link-btn" onClick={() => go({ page: "timeline" })}>Timeline →</button>
              </div>
              <div className="list">
                {d.recent.map((r) => (
                  <div className="list-row" key={r.id} style={{ padding: "4px 2px" }}>
                    <div className="main-col title small" onClick={() => openRecord(r.id)}>{r.title}</div>
                    <span className="when">{prettyDate(String(r.date || ""))}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Option C: Quick-Launch Hub ----------

function HubLayout({ d, showAnytime, setShowAnytime }: { d: TodayData; showAnytime: boolean; setShowAnytime: (v: boolean) => void }) {
  const spaceTiles = areas(d.records)
    .filter((a) => a.id === "area_home" || !d.hidden.has(a.id))
    .map((a) => {
      let count = 0;
      if (a.id === "area_home") count = d.records.filter((r) => r.type === "item" || r.type === "maintenance" || r.type === "project").length;
      else if (a.id === "area_finances") count = d.records.filter((r) => r.type === "bill" && !r.paid).length;
      else if (a.id === "area_health") count = d.records.filter((r) => r.type === "medication").length;
      else if (a.id === "area_meals") count = d.groceryCount + d.todaysMeals.length;
      else if (a.id === "area_goals") count = d.habits.length;
      else if (a.id === "area_vehicles") count = d.records.filter((r) => r.type === "vehicle").length;
      else if (a.id === "area_pets") count = d.records.filter((r) => r.type === "pet").length;
      else if (a.id === "area_documents") count = d.records.filter((r) => r.type === "document").length;
      return {
        id: a.id,
        icon: String(a.icon || "📁"),
        label: a.title,
        count: a.id === "area_goals" && d.habits.length > 0 ? `${d.habitsDoneToday}/${d.habits.length}` : String(count),
        onClick: () => go({ page: "space", areaId: a.id }),
      };
    });

  const collectionTiles = COLLECTION_MODULES.filter((m) => !d.hidden.has(m.id)).map((m) => ({
    id: m.id,
    icon: m.icon,
    label: m.label,
    count: String(d.records.filter((r) => r.type === m.type).length),
    onClick: () => go({ page: "module", moduleId: m.id }),
  }));

  const allTiles = [...spaceTiles, ...collectionTiles];

  return (
    <div className="page today-page">
      <header className="today-header">
        <div>
          <div className="today-eyebrow">✦ {longDate(d.t)}</div>
          <h1 className="today-title">{greeting()}, Sara</h1>
          <p className="today-sub">{d.subText}</p>
        </div>
        <button className="today-cta" onClick={() => openCapture()}>+ Quick add</button>
      </header>

      <div className="today-hub-grid">
        {allTiles.map((tile, i) => (
          <button key={tile.id} className="today-hub-tile" onClick={tile.onClick}>
            <div className="row" style={{ gap: 10, minWidth: 0 }}>
              <span className="today-icon-badge" style={{ background: tintBg(TILE_COLORS[i % TILE_COLORS.length]), width: 32, height: 32, fontSize: 15 }}>
                {tile.icon}
              </span>
              <span className="small" style={{ fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {tile.label}
              </span>
            </div>
            <span className="today-hub-count">{tile.count}</span>
          </button>
        ))}
      </div>

      <div className="today-bento">
        <section className="today-card">
          <div className="today-card-head">
            <h2>Upcoming · 14 days</h2>
            <button className="today-link-btn" onClick={() => go({ page: "calendar" })}>Calendar →</button>
          </div>
          <AgendaBody d={d} showAnytime={showAnytime} setShowAnytime={setShowAnytime} />
        </section>

        <section className="today-card">
          <div className="today-card-head">
            <h2>Recent activity</h2>
            <button className="today-link-btn" onClick={() => go({ page: "timeline" })}>Timeline →</button>
          </div>
          {d.recent.length === 0 ? (
            <p className="small muted" style={{ margin: 0 }}>Things you complete will show up here.</p>
          ) : (
            <div className="list">
              {d.recent.map((r) => (
                <div className="list-row" key={r.id} style={{ padding: "4px 2px" }}>
                  <div className="main-col title small" onClick={() => openRecord(r.id)}>{r.title}</div>
                  <span className="when">{prettyDate(String(r.date || ""))}</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
