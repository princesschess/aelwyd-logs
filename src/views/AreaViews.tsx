import { useState, type FormEvent } from "react";
import { GROCERY_AISLES, TYPES, type GoalMilestone, type PetVaccine, type PetWeight, type Rec, type TypeId } from "../lib/schema";
import { addRecord, toggleHabitDay, clearCheckedGroceries, updateRecord, useStore } from "../lib/store";
import { newId } from "../lib/seed";
import { DAYS, addDays, daysBetween, fromISO, prettyDate, today } from "../lib/dates";
import { indexRecords, inArea } from "../lib/queries";
import { go, openRecord, printDoc, startNew, toast } from "../lib/ui";
import { RecordForm, SummaryChips } from "../components/Fields";
import { RecordRow, whenClass } from "../components/Rows";
import { Card, PageHead } from "../components/Page";
import { MonthCalendar } from "./CalendarView";

interface TabItem {
  id: string;
  label: string;
}

function SpaceShell({
  areaId,
  eyebrow,
  title,
  desc,
  tabs,
  tab,
  children,
}: {
  areaId: string;
  eyebrow: string;
  title: string;
  desc: string;
  tabs: TabItem[];
  tab: string;
  children: React.ReactNode;
}) {
  const current = tabs.find((t) => t.id === tab) || tabs[0];
  return (
    <div className="page">
      <PageHead
        eyebrow={eyebrow}
        title={title}
        desc={desc}
        right={
          <button className="btn" onClick={() => openRecord(areaId)}>
            Edit space
          </button>
        }
      />
      <nav className="tabs">
        {tabs.map((t) => (
          <button key={t.id} className={`tab ${t.id === current.id ? "active" : ""}`} onClick={() => go({ page: "space", areaId, tab: t.id })}>
            {t.label}
          </button>
        ))}
      </nav>
      {children}
    </div>
  );
}

function SplitTab({
  type,
  areaId,
  list,
  addTitle,
  listTitle,
  hidden = ["areaId"],
  showAdvanced = false,
  extraDefaults = {},
  emptyText,
}: {
  type: TypeId;
  areaId: string;
  list: Rec[];
  addTitle?: string;
  listTitle?: string;
  hidden?: string[];
  showAdvanced?: boolean;
  extraDefaults?: Record<string, unknown>;
  emptyText?: string;
}) {
  const def = TYPES[type];
  return (
    <div className="split">
      <Card title={addTitle || `Add ${def.label.toLowerCase()}`}>
        <RecordForm
          type={type}
          hidden={hidden}
          showAdvanced={showAdvanced}
          initial={{ areaId, ...extraDefaults }}
          onSubmit={(f) => {
            addRecord(type, { ...f, areaId });
            toast(`${def.label} saved`);
          }}
        />
      </Card>
      <Card
        title={listTitle || `Saved ${def.plural.toLowerCase()}`}
        right={
          <>
            <span>{list.length} saved</span>
            {list.length > 0 && (
              <button className="btn small" onClick={() => printDoc({ kind: "collection", type, ids: list.map((r) => r.id), title: listTitle || def.plural })}>
                Print
              </button>
            )}
          </>
        }
      >
        {list.length === 0 ? (
          <p className="empty">{emptyText || `No ${def.plural.toLowerCase()} yet.`}</p>
        ) : (
          <div className="list">
            {list.map((r) => (
              <RecordRow key={r.id} rec={r} />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

// =========================================================================
// 1. Health & medical
// =========================================================================

const HEALTH_TABS: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "meds", label: "Medications" },
  { id: "appointments", label: "Appointments" },
  { id: "calendar", label: "Calendar" },
  { id: "care", label: "Care team" },
  { id: "notes", label: "Records & notes" },
  { id: "log", label: "Health log" },
];

export function HealthView({ areaId, tab = "overview" }: { areaId: string; tab?: string }) {
  const records = useStore((s) => s.data.records);
  const mine = inArea(records, indexRecords(records), areaId);
  const current = HEALTH_TABS.find((t) => t.id === tab) ? tab : "overview";
  const meds = mine.filter((r) => r.type === "medication");
  const activeMeds = meds.filter((m) => m.status !== "paused");
  const refillsSoon = activeMeds.filter((m) => m.refillDue && daysBetween(today(), String(m.refillDue)) <= 14);
  const appts = mine.filter((r) => r.type === "event").sort((a, b) => String(a.date || "9999").localeCompare(String(b.date || "9999")));
  const upcomingAppts = appts.filter((e) => !e.date || String(e.date) >= today());
  const logs = mine.filter((r) => r.type === "log").sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const setTab = (t: string) => go({ page: "space", areaId, tab: t });

  return (
    <SpaceShell areaId={areaId} eyebrow="Health workspace" title="🩺 Health & medical" desc="Medications, refills, appointments, care team, and health records." tabs={HEALTH_TABS} tab={current}>
      {current === "overview" && (
        <>
          <div className="stats">
            <button className="card stat" onClick={() => setTab("meds")}><b>{activeMeds.length}</b><span>Active medications</span></button>
            <button className="card stat" onClick={() => setTab("meds")}><b style={refillsSoon.length ? { color: "var(--warn)" } : undefined}>{refillsSoon.length}</b><span>Refills due soon</span></button>
            <button className="card stat" onClick={() => setTab("appointments")}><b>{upcomingAppts.length}</b><span>Upcoming appointments</span></button>
            <button className="card stat" onClick={() => setTab("log")}><b>{logs.length}</b><span>Logged visits</span></button>
          </div>
          <div className="grid-2">
            <Card title="Active medications" right={<button className="btn small" onClick={() => setTab("meds")}>All meds</button>}>
              {activeMeds.length === 0 ? <p className="empty">Add prescriptions, vitamins, or as-needed meds to track dosage and refills.</p> : <div className="list">{activeMeds.map((m) => <RecordRow key={m.id} rec={m} />)}</div>}
            </Card>
            <Card title="Upcoming appointments" right={<button className="btn small" onClick={() => setTab("appointments")}>View all</button>}>
              {upcomingAppts.length === 0 ? <p className="empty">No upcoming doctor, dental, or lab visits.</p> : <div className="list">{upcomingAppts.slice(0, 6).map((a) => <RecordRow key={a.id} rec={a} />)}</div>}
            </Card>
          </div>
        </>
      )}
      {current === "meds" && <SplitTab type="medication" areaId={areaId} list={meds} addTitle="Add medication" listTitle="Medications" />}
      {current === "appointments" && <SplitTab type="event" areaId={areaId} list={appts} addTitle="Add appointment" listTitle="Appointments" />}
      {current === "calendar" && <MonthCalendar records={mine} defaults={{ areaId }} />}
      {current === "care" && <SplitTab type="person" areaId={areaId} list={mine.filter((r) => r.type === "person")} addTitle="Add doctor or clinic" listTitle="Care team" />}
      {current === "notes" && <SplitTab type="note" areaId={areaId} list={mine.filter((r) => r.type === "note")} hidden={["areaId", "itemId"]} addTitle="Add health note" listTitle="Records & notes" />}
      {current === "log" && <SplitTab type="log" areaId={areaId} list={logs} hidden={["areaId", "itemId", "roomId"]} extraDefaults={{ date: today() }} addTitle="Log visit or symptom" listTitle="Health log" />}
    </SpaceShell>
  );
}

// =========================================================================
// 2. Meals & groceries
// =========================================================================

const MEALS_TABS: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "groceries", label: "Grocery list" },
  { id: "plan", label: "Meal plan" },
  { id: "recipes", label: "Recipes" },
  { id: "notes", label: "Notes" },
];

export function MealsView({ areaId, tab = "overview" }: { areaId: string; tab?: string }) {
  const records = useStore((s) => s.data.records);
  const mine = inArea(records, indexRecords(records), areaId);
  const current = MEALS_TABS.find((t) => t.id === tab) ? tab : "overview";
  const groceries = records.filter((r) => r.type === "grocery" && (!r.areaId || r.areaId === areaId));
  const needed = groceries.filter((g) => !g.checked);
  const checked = groceries.filter((g) => g.checked);
  const recipes = records.filter((r) => r.type === "recipe").sort((a, b) => a.title.localeCompare(b.title));
  const meals = mine.filter((r) => r.type === "event").sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  const setTab = (t: string) => go({ page: "space", areaId, tab: t });

  return (
    <SpaceShell areaId={areaId} eyebrow="Kitchen workspace" title="🥕 Meals & groceries" desc="Shopping list grouped by aisle, meal planning, and your saved recipes." tabs={MEALS_TABS} tab={current}>
      {current === "overview" && (
        <>
          <div className="stats">
            <button className="card stat" onClick={() => setTab("groceries")}><b>{needed.length}</b><span>To buy</span></button>
            <button className="card stat" onClick={() => setTab("groceries")}><b>{checked.length}</b><span>In cart</span></button>
            <button className="card stat" onClick={() => setTab("recipes")}><b>{recipes.length}</b><span>Saved recipes</span></button>
            <button className="card stat" onClick={() => setTab("plan")}><b>{meals.filter((m) => !m.date || String(m.date) >= today()).length}</b><span>Planned meals</span></button>
          </div>
          <div className="grid-2">
            <Card title="Shopping list" right={<button className="btn small" onClick={() => setTab("groceries")}>Open list</button>}>
              {needed.length === 0 ? <p className="empty">Your grocery list is empty.</p> : <GroceryRows items={needed.slice(0, 8)} />}
            </Card>
            <Card title="Upcoming meals" right={<button className="btn small" onClick={() => setTab("plan")}>Meal plan</button>}>
              {meals.length === 0 ? <p className="empty">Plan dinners for the week on the Meal plan tab.</p> : <div className="list">{meals.slice(0, 6).map((m) => <RecordRow key={m.id} rec={m} />)}</div>}
            </Card>
          </div>
        </>
      )}
      {current === "groceries" && <GroceryTab areaId={areaId} groceries={groceries} />}
      {current === "plan" && <SplitTab type="event" areaId={areaId} list={meals} addTitle="Plan a meal" listTitle="Meal plan" />}
      {current === "recipes" && (
        <Card title="Saved recipes" right={<button className="btn small primary" onClick={() => startNew("recipe", {})}>+ Recipe</button>}>
          {recipes.length === 0 ? (
            <p className="empty">No recipes saved yet. Add one here or in the Recipes collection.</p>
          ) : (
            <div className="list">
              {recipes.map((r) => <RecordRow key={r.id} rec={r} />)}
            </div>
          )}
        </Card>
      )}
      {current === "notes" && <SplitTab type="note" areaId={areaId} list={mine.filter((r) => r.type === "note")} hidden={["areaId", "itemId"]} />}
    </SpaceShell>
  );
}

function GroceryRows({ items }: { items: Rec[] }) {
  return (
    <div className="list">
      {items.map((g) => (
        <div className="list-row" key={g.id}>
          <button className={`check square ${g.checked ? "done" : ""}`} onClick={() => updateRecord(g.id, { checked: !g.checked })}>
            {g.checked ? "✓" : ""}
          </button>
          <div className="main-col">
            <div className="title" onClick={() => openRecord(g.id)} style={g.checked ? { textDecoration: "line-through", opacity: 0.55 } : undefined}>
              {g.title}
            </div>
            <div className="sub">
              {g.quantity ? <span className="chip">{String(g.quantity)}</span> : null}
              {g.store ? <span className="chip">{String(g.store)}</span> : null}
            </div>
          </div>
          {g.aisle ? <span className="chip">{String(g.aisle)}</span> : null}
        </div>
      ))}
    </div>
  );
}

function GroceryTab({ areaId, groceries }: { areaId: string; groceries: Rec[] }) {
  const checked = groceries.filter((g) => g.checked);
  const byAisle = new Map<string, Rec[]>();
  for (const aisle of GROCERY_AISLES) {
    const items = groceries.filter((g) => !g.checked && String(g.aisle || "Other") === aisle);
    if (items.length) byAisle.set(aisle, items);
  }
  return (
    <div className="split">
      <Card title="Add grocery item">
        <RecordForm type="grocery" hidden={["areaId"]} initial={{ areaId }} onSubmit={(f) => { addRecord("grocery", { ...f, areaId }); toast("Added to list"); }} />
      </Card>
      <Card
        title="Grocery list"
        right={
          <>
            {checked.length > 0 && (
              <button className="btn small" onClick={() => { clearCheckedGroceries(areaId); toast("Cleared checked items"); }}>
                Clear checked ({checked.length})
              </button>
            )}
            {groceries.length > 0 && (
              <button className="btn small" onClick={() => printDoc({ kind: "collection", type: "grocery", ids: groceries.filter((g) => !g.checked).map((g) => g.id), title: "Grocery list" })}>
                Print
              </button>
            )}
          </>
        }
      >
        {groceries.length === 0 ? (
          <p className="empty">Your list is empty. Add items on the left.</p>
        ) : (
          <>
            {[...byAisle.entries()].map(([aisle, items]) => (
              <div key={aisle}>
                <div className="group-label" style={{ marginTop: 10 }}>{aisle}</div>
                <GroceryRows items={items} />
              </div>
            ))}
            {checked.length > 0 && (
              <>
                <div className="group-label">In cart / bought</div>
                <GroceryRows items={checked} />
              </>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

// =========================================================================
// 3. Goals & habits
// =========================================================================

const GOALS_TABS: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "goals", label: "Goals" },
  { id: "habits", label: "Habits" },
  { id: "tasks", label: "Tasks" },
  { id: "notes", label: "Notes" },
  { id: "log", label: "History" },
];

export function GoalsView({ areaId, tab = "overview" }: { areaId: string; tab?: string }) {
  const records = useStore((s) => s.data.records);
  const mine = inArea(records, indexRecords(records), areaId);
  const current = GOALS_TABS.find((t) => t.id === tab) ? tab : "overview";
  const goals = mine.filter((r) => r.type === "goal");
  const habits = mine.filter((r) => r.type === "habit");
  const t = today();
  const doneToday = habits.filter((h) => h.lastDone === t).length;
  const bestStreak = habits.reduce((m, h) => Math.max(m, Number(h.streak || 0)), 0);
  const setTab = (x: string) => go({ page: "space", areaId, tab: x });

  return (
    <SpaceShell areaId={areaId} eyebrow="Personal growth" title="🎯 Goals & habits" desc="Track long-term goals with progress bars and daily habits with streaks." tabs={GOALS_TABS} tab={current}>
      {current === "overview" && (
        <>
          <div className="stats">
            <button className="card stat" onClick={() => setTab("goals")}><b>{goals.filter((g) => g.status === "active").length}</b><span>Active goals</span></button>
            <button className="card stat" onClick={() => setTab("habits")}><b>{doneToday} / {habits.length}</b><span>Habits done today</span></button>
            <button className="card stat" onClick={() => setTab("habits")}><b>{bestStreak}</b><span>Best streak</span></button>
            <button className="card stat" onClick={() => setTab("goals")}><b>{goals.filter((g) => g.status === "achieved").length}</b><span>Achieved</span></button>
          </div>
          <div className="grid-2">
            <Card title="Today's habits" right={<button className="btn small" onClick={() => setTab("habits")}>All habits</button>}>
              {habits.length === 0 ? <p className="empty">Add small daily or weekly habits to build streaks.</p> : <HabitRows habits={habits} />}
            </Card>
            <Card title="Active goals" right={<button className="btn small" onClick={() => setTab("goals")}>All goals</button>}>
              {goals.filter((g) => g.status === "active").length === 0 ? <p className="empty">Add a goal with a target date and progress bar.</p> : <GoalRows goals={goals.filter((g) => g.status === "active")} />}
            </Card>
          </div>
        </>
      )}
      {current === "goals" && (
        <div className="split">
          <Card title="Add goal">
            <RecordForm type="goal" hidden={["areaId"]} initial={{ areaId }} onSubmit={(f) => { addRecord("goal", { ...f, areaId }); toast("Goal added"); }} />
          </Card>
          <Card title="Saved goals" right={<span>{goals.length} saved</span>}>
            {goals.length === 0 ? <p className="empty">No goals yet.</p> : <GoalRows goals={goals} />}
          </Card>
        </div>
      )}
      {current === "habits" && (
        <div className="split">
          <Card title="Add habit">
            <RecordForm type="habit" hidden={["areaId"]} initial={{ areaId }} onSubmit={(f) => { addRecord("habit", { ...f, areaId }); toast("Habit added"); }} />
          </Card>
          <Card title="Habits" right={<span>{habits.length} saved</span>}>
            {habits.length === 0 ? <p className="empty">No habits yet.</p> : <HabitRows habits={habits} />}
          </Card>
        </div>
      )}
      {current === "tasks" && <SplitTab type="task" areaId={areaId} list={mine.filter((r) => r.type === "task")} />}
      {current === "notes" && <SplitTab type="note" areaId={areaId} list={mine.filter((r) => r.type === "note")} hidden={["areaId", "itemId"]} />}
      {current === "log" && <SplitTab type="log" areaId={areaId} list={mine.filter((r) => r.type === "log").sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))} hidden={["areaId", "itemId", "roomId"]} extraDefaults={{ date: t }} />}
    </SpaceShell>
  );
}

function GoalRows({ goals }: { goals: Rec[] }) {
  const [msText, setMsText] = useState<Record<string, string>>({});
  return (
    <div className="stack" style={{ gap: 16 }}>
      {goals.map((g) => {
        const milestones: GoalMilestone[] = Array.isArray(g.milestones) ? (g.milestones as GoalMilestone[]) : [];
        const doneMs = milestones.filter((m) => m.done).length;
        const pct = milestones.length ? Math.round((doneMs / milestones.length) * 100) : Math.min(100, Math.max(0, Number(g.progress || 0)));
        const addMs = (e: FormEvent) => {
          e.preventDefault();
          const txt = (msText[g.id] || "").trim();
          if (!txt) return;
          const next = [...milestones, { id: newId("ms"), title: txt, done: false }];
          updateRecord(g.id, { milestones: next, progress: Math.round((doneMs / next.length) * 100) });
          setMsText((p) => ({ ...p, [g.id]: "" }));
        };
        const toggleMs = (id: string) => {
          const next = milestones.map((m) => (m.id === id ? { ...m, done: !m.done } : m));
          const nDone = next.filter((m) => m.done).length;
          const nextPct = next.length ? Math.round((nDone / next.length) * 100) : 0;
          updateRecord(g.id, { milestones: next, progress: nextPct, ...(nextPct === 100 ? { status: "achieved" } : {}) });
        };
        return (
          <div key={g.id} style={{ paddingBottom: 12, borderBottom: "1px solid var(--border)" }}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
              <span className="title" style={{ cursor: "pointer", fontWeight: 600 }} onClick={() => openRecord(g.id)}>{g.title}</span>
              <span className="small" style={{ fontWeight: 600 }}>{pct}%</span>
            </div>
            <div className="meter"><i style={{ width: `${Math.max(2, pct)}%`, background: g.status === "achieved" ? "var(--ok)" : "var(--accent)" }} /></div>
            <div className="row wrap" style={{ gap: 6, marginTop: 6, marginBottom: milestones.length ? 6 : 4 }}>
              {g.status ? <span className={`chip ${g.status === "achieved" ? "ok" : ""}`}>{String(g.status)}</span> : null}
              {g.category ? <span className="chip">{String(g.category)}</span> : null}
              {g.targetDate ? <span className="chip">Target {prettyDate(String(g.targetDate))}</span> : null}
              {!milestones.length && (
                <span className="row" style={{ gap: 4, marginLeft: "auto" }}>
                  <button className="btn small" onClick={() => updateRecord(g.id, { progress: Math.max(0, pct - 10) })}>−10%</button>
                  <button className="btn small" onClick={() => updateRecord(g.id, { progress: Math.min(100, pct + 10) })}>+10%</button>
                </span>
              )}
            </div>
            {milestones.map((m) => (
              <div key={m.id} className="row" style={{ gap: 8, padding: "3px 0" }}>
                <button className={`check square ${m.done ? "done" : ""}`} style={{ width: 16, height: 16, fontSize: 11 }} onClick={() => toggleMs(m.id)}>
                  {m.done ? "✓" : ""}
                </button>
                <span className="small" style={m.done ? { textDecoration: "line-through", opacity: 0.55 } : undefined}>{m.title}</span>
              </div>
            ))}
            <form className="row" onSubmit={addMs} style={{ marginTop: 6, gap: 6 }}>
              <input className="input" style={{ padding: "5px 8px", fontSize: 12 }} placeholder="Add milestone…" value={msText[g.id] || ""} onChange={(e) => setMsText((p) => ({ ...p, [g.id]: e.target.value }))} />
              <button className="btn small" type="submit">+</button>
            </form>
          </div>
        );
      })}
    </div>
  );
}

function HabitRows({ habits }: { habits: Rec[] }) {
  const t = today();
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
  return (
    <div className="list">
      {habits.map((h) => {
        const doneSet = new Set<string>(Array.isArray(h.doneDates) ? (h.doneDates as string[]) : h.lastDone ? [String(h.lastDone)] : []);
        const hits = last7.filter((d) => doneSet.has(d)).length;
        const pct = Math.round((hits / 7) * 100);
        return (
          <div className="list-row" key={h.id} style={{ flexWrap: "wrap" }}>
            <div className="main-col" style={{ minWidth: 160 }}>
              <div className="title" onClick={() => openRecord(h.id)}>{h.title}</div>
              <div className="sub">
                {h.frequency ? <span className="chip">{String(h.frequency)}</span> : null}
                <span className="chip">{pct}% (7d)</span>
                <span className="chip accent">🔥 {Number(h.streak || 0)}</span>
              </div>
            </div>
            <div className="row" style={{ gap: 4 }}>
              {last7.map((d) => {
                const on = doneSet.has(d);
                const lbl = DAYS[fromISO(d).getDay()].slice(0, 1);
                return (
                  <button
                    key={d}
                    title={`${prettyDate(d)} (${d}) — click to toggle`}
                    onClick={() => toggleHabitDay(h.id, d)}
                    style={{
                      width: 26,
                      height: 28,
                      borderRadius: 6,
                      border: d === t ? "1.5px solid var(--accent)" : "1px solid var(--border)",
                      background: on ? "var(--ok)" : "var(--surface-2)",
                      color: on ? "#fff" : "var(--muted)",
                      fontSize: 11,
                      fontWeight: 600,
                      cursor: "pointer",
                      padding: 0,
                    }}
                  >
                    {on ? "✓" : lbl}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// =========================================================================
// 4. Vehicles
// =========================================================================

const VEHICLE_TABS: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "vehicles", label: "Vehicles" },
  { id: "upkeep", label: "Service & upkeep" },
  { id: "calendar", label: "Calendar" },
  { id: "people", label: "Shops & contacts" },
  { id: "log", label: "Service & fuel log" },
];

export function VehiclesView({ areaId, tab = "overview" }: { areaId: string; tab?: string }) {
  const records = useStore((s) => s.data.records);
  const mine = inArea(records, indexRecords(records), areaId);
  const current = VEHICLE_TABS.find((t) => t.id === tab) ? tab : "overview";
  const vehicles = mine.filter((r) => r.type === "vehicle");
  const upkeep = mine.filter((r) => r.type === "maintenance" || r.type === "task");
  const logs = mine.filter((r) => r.type === "log").sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const spent = logs.reduce((s, l) => s + Number(l.amount || 0), 0);
  const renewals = vehicles.filter((v) => (v.registrationDue && daysBetween(today(), String(v.registrationDue)) <= 45) || (v.inspectionDue && daysBetween(today(), String(v.inspectionDue)) <= 45)).length;
  const setTab = (t: string) => go({ page: "space", areaId, tab: t });

  return (
    <SpaceShell areaId={areaId} eyebrow="Garage workspace" title="🚗 Vehicles" desc="Mileage, registration, inspections, servicing, and fuel or repair spend." tabs={VEHICLE_TABS} tab={current}>
      {current === "overview" && (
        <>
          <div className="stats">
            <button className="card stat" onClick={() => setTab("vehicles")}><b>{vehicles.length}</b><span>Vehicles</span></button>
            <button className="card stat" onClick={() => setTab("upkeep")}><b>{upkeep.filter((u) => !u.done).length}</b><span>Upkeep items</span></button>
            <button className="card stat" onClick={() => setTab("vehicles")}><b style={renewals ? { color: "var(--warn)" } : undefined}>{renewals}</b><span>Renewals due soon</span></button>
            <button className="card stat" onClick={() => setTab("log")}><b>${spent.toLocaleString(undefined, { maximumFractionDigits: 0 })}</b><span>Logged spend</span></button>
          </div>
          <div className="grid-2">
            <Card title="Your vehicles" right={<button className="btn small" onClick={() => setTab("vehicles")}>Manage</button>}>
              {vehicles.length === 0 ? <p className="empty">Add a car, bike, or mower to track mileage, plates, VIN, and renewals.</p> : <div className="list">{vehicles.map((v) => <RecordRow key={v.id} rec={v} />)}</div>}
            </Card>
            <Card title="Recent service & fuel" right={<button className="btn small" onClick={() => setTab("log")}>Full log</button>}>
              {logs.length === 0 ? <p className="empty">Log oil changes, tires, repairs, or fuel here.</p> : <div className="list">{logs.slice(0, 6).map((l) => <RecordRow key={l.id} rec={l} />)}</div>}
            </Card>
          </div>
        </>
      )}
      {current === "vehicles" && <SplitTab type="vehicle" areaId={areaId} list={vehicles} addTitle="Add vehicle" listTitle="Saved vehicles" />}
      {current === "upkeep" && <SplitTab type="maintenance" areaId={areaId} list={mine.filter((r) => r.type === "maintenance")} hidden={["areaId", "itemId", "partId"]} showAdvanced={true} addTitle="Add service schedule (date or miles)" listTitle="Service & upkeep" />}
      {current === "calendar" && <MonthCalendar records={mine} defaults={{ areaId }} />}
      {current === "people" && <SplitTab type="person" areaId={areaId} list={mine.filter((r) => r.type === "person")} addTitle="Add mechanic / insurer" listTitle="Shops & contacts" />}
      {current === "log" && <FuelAndServiceTab areaId={areaId} vehicles={vehicles} logs={logs} />}
    </SpaceShell>
  );
}

function FuelAndServiceTab({ areaId, vehicles, logs }: { areaId: string; vehicles: Rec[]; logs: Rec[] }) {
  const [vehId, setVehId] = useState(vehicles[0]?.id || "");
  const [odo, setOdo] = useState("");
  const [gal, setGal] = useState("");
  const [cost, setCost] = useState("");
  const [date, setDate] = useState(today());

  // Compute average MPG from fuel logs that have odometer + gallons.
  const fuelLogs = logs
    .filter((l) => Number(l.odometer) > 0 && Number(l.gallons) > 0)
    .sort((a, b) => Number(a.odometer) - Number(b.odometer));
  const mpgReadings: number[] = [];
  for (let i = 1; i < fuelLogs.length; i++) {
    const miles = Number(fuelLogs[i].odometer) - Number(fuelLogs[i - 1].odometer);
    const g = Number(fuelLogs[i].gallons);
    if (miles > 0 && g > 0) mpgReadings.push(miles / g);
  }
  const avgMpg = mpgReadings.length ? mpgReadings.reduce((a, b) => a + b, 0) / mpgReadings.length : undefined;

  const logFillup = (e: FormEvent) => {
    e.preventDefault();
    if (!cost && !gal) return;
    const v = vehicles.find((x) => x.id === vehId);
    const odoNum = odo ? Number(odo) : undefined;
    addRecord("log", {
      title: `Fuel fill-up${v ? ` · ${v.title}` : ""}`,
      date: date || today(),
      amount: cost ? Number(cost) : undefined,
      odometer: odoNum,
      gallons: gal ? Number(gal) : undefined,
      vehicleId: v?.id,
      areaId,
      tags: ["fuel", "vehicle"],
    });
    if (v && odoNum && odoNum > Number(v.mileage || 0)) {
      updateRecord(v.id, { mileage: odoNum });
    }
    setOdo("");
    setGal("");
    setCost("");
    toast("Fill-up logged");
  };

  return (
    <div className="split">
      <div className="stack">
        <Card title="Quick fuel fill-up" right={avgMpg ? <span className="chip accent">{avgMpg.toFixed(1)} avg MPG</span> : undefined}>
          <form onSubmit={logFillup}>
            {vehicles.length > 0 && (
              <div className="field">
                <label>Vehicle</label>
                <select className="input" value={vehId} onChange={(e) => setVehId(e.target.value)}>
                  {vehicles.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
                </select>
              </div>
            )}
            <div className="field-row">
              <div className="field"><label>Odometer (mi)</label><input className="input" type="number" value={odo} onChange={(e) => setOdo(e.target.value)} placeholder="e.g. 42350" /></div>
              <div className="field"><label>Gallons</label><input className="input" type="number" step="0.01" value={gal} onChange={(e) => setGal(e.target.value)} placeholder="e.g. 12.4" /></div>
            </div>
            <div className="field-row">
              <div className="field"><label>Total cost ($)</label><input className="input" type="number" step="0.01" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="e.g. 41.20" /></div>
              <div className="field"><label>Date</label><input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
            </div>
            <button className="btn primary block" type="submit">Log fill-up</button>
          </form>
        </Card>
        <Card title="Log repair or service">
          <RecordForm type="log" hidden={["areaId", "itemId", "roomId"]} initial={{ areaId, date: today(), tags: ["vehicle", "service"] }} onSubmit={(f) => { addRecord("log", { ...f, areaId }); toast("Service logged"); }} />
        </Card>
      </div>
      <Card title="Service & fuel history" right={<span>{logs.length} entries</span>}>
        {logs.length === 0 ? (
          <p className="empty">Log fill-ups with odometer + gallons to automatically track average MPG and update vehicle mileage.</p>
        ) : (
          <div className="list">
            {logs.map((l) => (
              <div className="list-row" key={l.id}>
                <span className="kind-icon">{Array.isArray(l.tags) && l.tags.includes("fuel") ? "⛽" : "🔧"}</span>
                <div className="main-col">
                  <div className="title" onClick={() => openRecord(l.id)}>{l.title}</div>
                  <div className="sub">
                    {l.odometer ? <span className="chip">{Number(l.odometer).toLocaleString()} mi</span> : null}
                    {l.gallons ? <span className="chip">{String(l.gallons)} gal</span> : null}
                  </div>
                </div>
                {l.amount !== undefined ? <b>${Number(l.amount).toFixed(2)}</b> : null}
                <span className="when">{prettyDate(String(l.date || ""))}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

// =========================================================================
// 5. Pets
// =========================================================================

const PET_TABS: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "pets", label: "Pets" },
  { id: "care", label: "Meds & care" },
  { id: "visits", label: "Vet visits" },
  { id: "people", label: "Vets & contacts" },
  { id: "notes", label: "Notes" },
];

export function PetsView({ areaId, tab = "overview" }: { areaId: string; tab?: string }) {
  const records = useStore((s) => s.data.records);
  const mine = inArea(records, indexRecords(records), areaId);
  const current = PET_TABS.find((t) => t.id === tab) ? tab : "overview";
  const pets = mine.filter((r) => r.type === "pet");
  const care = mine.filter((r) => r.type === "task" && !r.done);
  const visits = mine.filter((r) => r.type === "event").sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  const logs = mine.filter((r) => r.type === "log");
  const spent = logs.reduce((s, l) => s + Number(l.amount || 0), 0);
  const setTab = (t: string) => go({ page: "space", areaId, tab: t });

  return (
    <SpaceShell areaId={areaId} eyebrow="Pet care" title="🐾 Pets" desc="Profiles, microchips, flea/heartworm meds, vet visits, and feeding notes." tabs={PET_TABS} tab={current}>
      {current === "overview" && (
        <>
          <div className="stats">
            <button className="card stat" onClick={() => setTab("pets")}><b>{pets.length}</b><span>Pets</span></button>
            <button className="card stat" onClick={() => setTab("care")}><b>{care.length}</b><span>Care & meds due</span></button>
            <button className="card stat" onClick={() => setTab("visits")}><b>{visits.filter((v) => !v.date || String(v.date) >= today()).length}</b><span>Upcoming vet visits</span></button>
            <button className="card stat" onClick={() => setTab("visits")}><b>${spent.toLocaleString(undefined, { maximumFractionDigits: 0 })}</b><span>Logged spend</span></button>
          </div>
          <div className="grid-2">
            <Card title="Your pets" right={<button className="btn small" onClick={() => setTab("pets")}>Manage</button>}>
              {pets.length === 0 ? <p className="empty">Add a pet profile with weight, microchip #, vet, and food info.</p> : <div className="list">{pets.map((p) => <RecordRow key={p.id} rec={p} />)}</div>}
            </Card>
            <Card title="Meds & care" right={<button className="btn small" onClick={() => setTab("care")}>All care</button>}>
              {care.length === 0 ? <p className="empty">No upcoming meds or grooming tasks.</p> : <div className="list">{care.map((c) => <RecordRow key={c.id} rec={c} />)}</div>}
            </Card>
          </div>
        </>
      )}
      {current === "pets" && <PetsProfileTab areaId={areaId} pets={pets} />}
      {current === "care" && <SplitTab type="task" areaId={areaId} list={mine.filter((r) => r.type === "task")} addTitle="Add med or care task" listTitle="Meds & care" />}
      {current === "visits" && <SplitTab type="event" areaId={areaId} list={visits} addTitle="Add vet visit" listTitle="Vet visits" />}
      {current === "people" && <SplitTab type="person" areaId={areaId} list={mine.filter((r) => r.type === "person")} addTitle="Add vet or groomer" listTitle="Vets & contacts" />}
      {current === "notes" && <SplitTab type="note" areaId={areaId} list={mine.filter((r) => r.type === "note")} hidden={["areaId", "itemId"]} />}
    </SpaceShell>
  );
}

function PetsProfileTab({ areaId, pets }: { areaId: string; pets: Rec[] }) {
  const [vName, setVName] = useState<Record<string, string>>({});
  const [vDue, setVDue] = useState<Record<string, string>>({});
  const [wVal, setWVal] = useState<Record<string, string>>({});

  return (
    <div className="split">
      <Card title="Add pet">
        <RecordForm type="pet" hidden={["areaId"]} initial={{ areaId }} onSubmit={(f) => { addRecord("pet", { ...f, areaId }); toast("Pet added"); }} />
      </Card>
      <div className="stack">
        {pets.length === 0 && (
          <Card title="Your pets">
            <p className="empty">Add a pet profile to track vaccines, weight history, microchip #, feeding schedule, and vet info.</p>
          </Card>
        )}
        {pets.map((p) => {
          const vaccines: PetVaccine[] = Array.isArray(p.vaccines) ? (p.vaccines as PetVaccine[]) : [];
          const weights: PetWeight[] = Array.isArray(p.weights) ? [...(p.weights as PetWeight[])].sort((a, b) => b.date.localeCompare(a.date)) : [];
          const addVaccine = (e: FormEvent) => {
            e.preventDefault();
            const name = (vName[p.id] || "").trim();
            if (!name) return;
            const next: PetVaccine = { id: newId("vac"), name, dateGiven: today(), nextDue: vDue[p.id] || undefined };
            updateRecord(p.id, { vaccines: [...vaccines, next] });
            setVName((x) => ({ ...x, [p.id]: "" }));
            setVDue((x) => ({ ...x, [p.id]: "" }));
            toast("Vaccine logged");
          };
          const addWeight = (e: FormEvent) => {
            e.preventDefault();
            const w = Number(wVal[p.id]);
            if (!w) return;
            updateRecord(p.id, { weight: `${w} lb`, weights: [...weights, { date: today(), weight: w }] });
            setWVal((x) => ({ ...x, [p.id]: "" }));
            toast("Weight logged");
          };
          return (
            <Card key={p.id} title={`🐾 ${p.title}`} right={<button className="btn small" onClick={() => openRecord(p.id, true)}>Edit</button>}>
              <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
                {p.species ? <span className="chip">{String(p.species)}</span> : null}
                {p.breed ? <span className="chip">{String(p.breed)}</span> : null}
                {p.weight ? <span className="chip accent">{String(p.weight)}</span> : null}
                {p.microchip ? <span className="chip">Chip #{String(p.microchip)}</span> : null}
                {p.feedingSchedule ? <span className="chip">🍽 {String(p.feedingSchedule)}</span> : null}
              </div>

              <div className="group-label" style={{ marginTop: 6 }}>Vaccines & boosters</div>
              {vaccines.length > 0 && (
                <div className="list" style={{ marginBottom: 6 }}>
                  {vaccines.map((v) => (
                    <div className="list-row" key={v.id} style={{ padding: "5px 2px" }}>
                      <div className="main-col small"><b>{v.name}</b>{v.dateGiven ? <span className="muted"> · given {prettyDate(v.dateGiven)}</span> : null}</div>
                      {v.nextDue && <span className={`when ${whenClass(v.nextDue)}`}>Due {prettyDate(v.nextDue)}</span>}
                      <button className="btn ghost small" onClick={() => updateRecord(p.id, { vaccines: vaccines.filter((x) => x.id !== v.id) })}>✕</button>
                    </div>
                  ))}
                </div>
              )}
              <form className="row wrap" onSubmit={addVaccine} style={{ gap: 6, marginBottom: 12 }}>
                <input className="input" style={{ flex: 1, minWidth: 130, padding: "5px 8px", fontSize: 12 }} placeholder="Vaccine (e.g. Rabies, DHPP)" value={vName[p.id] || ""} onChange={(e) => setVName((x) => ({ ...x, [p.id]: e.target.value }))} />
                <input className="input" type="date" style={{ width: 138, padding: "5px 8px", fontSize: 12 }} title="Next due date" value={vDue[p.id] || ""} onChange={(e) => setVDue((x) => ({ ...x, [p.id]: e.target.value }))} />
                <button className="btn small" type="submit">+ Add</button>
              </form>

              <div className="group-label">Weight log</div>
              <form className="row" onSubmit={addWeight} style={{ gap: 6, marginBottom: 6 }}>
                <input className="input" type="number" step="0.1" style={{ width: 120, padding: "5px 8px", fontSize: 12 }} placeholder="Weight (lb)" value={wVal[p.id] || ""} onChange={(e) => setWVal((x) => ({ ...x, [p.id]: e.target.value }))} />
                <button className="btn small" type="submit">Log today</button>
                {weights.length > 0 && <span className="small muted">Latest: {weights.slice(0, 4).map((w) => `${w.weight} (${prettyDate(w.date)})`).join(" · ")}</span>}
              </form>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

// =========================================================================
// 6. Documents & contacts
// =========================================================================

const DOC_TABS: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "documents", label: "Documents" },
  { id: "contacts", label: "All contacts" },
  { id: "calendar", label: "Expirations" },
  { id: "notes", label: "Notes" },
];

export function DocumentsView({ areaId, tab = "overview" }: { areaId: string; tab?: string }) {
  const records = useStore((s) => s.data.records);
  const mine = inArea(records, indexRecords(records), areaId);
  const current = DOC_TABS.find((t) => t.id === tab) ? tab : "overview";
  const docs = mine.filter((r) => r.type === "document").sort((a, b) => String(a.expiresAt || "9999").localeCompare(String(b.expiresAt || "9999")));
  const expiring = docs.filter((d) => d.expiresAt && daysBetween(today(), String(d.expiresAt)) <= 90);
  const allPeople = records.filter((r) => r.type === "person").sort((a, b) => a.title.localeCompare(b.title));
  const setTab = (t: string) => go({ page: "space", areaId, tab: t });

  return (
    <SpaceShell areaId={areaId} eyebrow="Archive & directory" title="🗂 Documents & contacts" desc="Where important papers live, renewal/expiration dates, and your full contact directory." tabs={DOC_TABS} tab={current}>
      {current === "overview" && (
        <>
          <div className="stats">
            <button className="card stat" onClick={() => setTab("documents")}><b>{docs.length}</b><span>Documents</span></button>
            <button className="card stat" onClick={() => setTab("documents")}><b style={expiring.length ? { color: "var(--warn)" } : undefined}>{expiring.length}</b><span>Expiring within 90 days</span></button>
            <button className="card stat" onClick={() => setTab("contacts")}><b>{allPeople.length}</b><span>People & contacts</span></button>
            <button className="card stat" onClick={() => setTab("notes")}><b>{mine.filter((r) => r.type === "note").length}</b><span>Notes</span></button>
          </div>
          <div className="grid-2">
            <Card title="Expiring soon" right={<button className="btn small" onClick={() => setTab("documents")}>All documents</button>}>
              {expiring.length === 0 ? (
                <p className="empty">No passports, policies, or documents expiring in the next 90 days.</p>
              ) : (
                <div className="list">
                  {expiring.map((d) => (
                    <div className="list-row" key={d.id}>
                      <span className="kind-icon">📄</span>
                      <div className="main-col">
                        <div className="title" onClick={() => openRecord(d.id)}>{d.title}</div>
                        <div className="sub"><SummaryChips rec={d} skip={["expiresAt"]} /></div>
                      </div>
                      <span className={`when ${whenClass(String(d.expiresAt))}`}>{prettyDate(String(d.expiresAt))}</span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
            <Card title="Directory preview" right={<button className="btn small" onClick={() => setTab("contacts")}>All contacts</button>}>
              {allPeople.length === 0 ? <p className="empty">Doctors, contractors, vets, and agents from every space show up here.</p> : <div className="list">{allPeople.slice(0, 6).map((p) => <RecordRow key={p.id} rec={p} />)}</div>}
            </Card>
          </div>
        </>
      )}
      {current === "documents" && <SplitTab type="document" areaId={areaId} list={docs} addTitle="Add document record" listTitle="Documents" />}
      {current === "contacts" && <SplitTab type="person" areaId={areaId} list={allPeople} addTitle="Add contact" listTitle="All contacts (every space)" />}
      {current === "calendar" && <MonthCalendar records={docs} defaults={{ areaId }} />}
      {current === "notes" && <SplitTab type="note" areaId={areaId} list={mine.filter((r) => r.type === "note")} hidden={["areaId", "itemId"]} />}
    </SpaceShell>
  );
}
