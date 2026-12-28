import type { Rec, TypeId } from "../lib/schema";
import { TYPES } from "../lib/schema";
import { addRecord, useStore } from "../lib/store";
import { agenda, dueStatus, indexRecords, inArea, roomHealth, roomOf } from "../lib/queries";
import { prettyDate } from "../lib/dates";
import { go, openRecord, printDoc, startNew, toast } from "../lib/ui";
import { RecordForm } from "../components/Fields";
import { AgendaList, RecordRow } from "../components/Rows";
import { Card, PageHead } from "../components/Page";
import { MonthCalendar } from "./CalendarView";
import { ItemView } from "./ItemView";
import { ProjectView } from "./ProjectView";
import { FinancesView } from "./FinancesView";
import { DocumentsView, GoalsView, HealthView, PetsView, VehiclesView } from "./AreaViews";
import { MealsView } from "./MealsView";
import { isPartLow } from "../lib/queries";
import { useState } from "react";
import { PROJECT_STATUSES, type ProjectStep } from "../lib/schema";

interface TabDef {
  id: string;
  label: string;
  type?: TypeId;
}

const HOME_TABS: TabDef[] = [
  { id: "overview", label: "Overview" },
  { id: "inventory", label: "Inventory", type: "item" },
  { id: "parts", label: "Parts & supplies", type: "part" },
  { id: "maintenance", label: "Maintenance", type: "maintenance" },
  { id: "calendar", label: "Calendar" },
  { id: "tasks", label: "Tasks", type: "task" },
  { id: "notes", label: "Notes", type: "note" },
  { id: "history", label: "Projects & history", type: "project" },
];

const AREA_TABS: TabDef[] = [
  { id: "overview", label: "Overview" },
  { id: "tasks", label: "Tasks", type: "task" },
  { id: "events", label: "Events", type: "event" },
  { id: "calendar", label: "Calendar" },
  { id: "notes", label: "Notes", type: "note" },
  { id: "people", label: "People", type: "person" },
  { id: "history", label: "History", type: "log" },
];

export function SpaceView({ areaId, tab = "overview", roomId, itemId, projectId }: { areaId: string; tab?: string; roomId?: string; itemId?: string; projectId?: string }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const area = idx.get(areaId);
  if (!area) return <p className="empty">This space no longer exists.</p>;
  if (projectId) return <ProjectView projectId={projectId} areaId={areaId} />;
  if (itemId) return <ItemView itemId={itemId} areaId={areaId} />;
  if (roomId) return <RoomView roomId={roomId} />;
  if (areaId === "area_finances") return <FinancesView areaId={areaId} tab={tab} />;
  if (areaId === "area_health") return <HealthView areaId={areaId} tab={tab} />;
  if (areaId === "area_meals") return <MealsView areaId={areaId} tab={tab} />;
  if (areaId === "area_goals") return <GoalsView areaId={areaId} tab={tab} />;
  if (areaId === "area_vehicles") return <VehiclesView areaId={areaId} tab={tab} />;
  if (areaId === "area_pets") return <PetsView areaId={areaId} tab={tab} />;
  if (areaId === "area_documents") return <DocumentsView areaId={areaId} tab={tab} />;

  const isHome = areaId === "area_home";
  const tabs = isHome ? HOME_TABS : AREA_TABS;
  const mine = inArea(records, idx, areaId);
  const current = tabs.find((t) => t.id === tab) || tabs[0];
  const setTab = (id: string) => go({ page: "space", areaId, tab: id });

  return (
    <div className="page">
      <PageHead
        eyebrow={isHome ? "Household workspace" : "Life area"}
        title={isHome ? "Home Manager" : `${String(area.icon || "")} ${area.title}`}
        desc={isHome ? "Keep home records, plans, and notes together in this private local workspace." : String(area.description || "")}
        right={
          <button className="btn" onClick={() => openRecord(area.id)}>
            Edit space
          </button>
        }
      />
      <nav className="tabs">
        {tabs.map((t) => (
          <button key={t.id} className={`tab ${t.id === current.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      {current.id === "overview" && <Overview areaId={areaId} isHome={isHome} mine={mine} setTab={setTab} />}
      {current.id === "calendar" && <MonthCalendar records={mine} defaults={{ areaId }} />}
      {current.id === "history" && isHome && <ProjectsTab areaId={areaId} mine={mine} />}
      {current.type && !(current.id === "history" && isHome) && <TypeTab type={current.type} areaId={areaId} mine={mine} isHome={isHome} />}
    </div>
  );
}

function Overview({ areaId, isHome, mine, setTab }: { areaId: string; isHome: boolean; mine: Rec[]; setTab: (t: string) => void }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const upcoming = agenda(mine).filter((e) => e.date);
  const openTasks = mine.filter((r) => r.type === "task" && !r.done);
  const maint = mine.filter((r) => r.type === "maintenance" && r.nextDue);
  const items = mine.filter((r) => r.type === "item");
  const events = mine.filter((r) => r.type === "event" && dueStatus(String(r.date || "")) !== "overdue");
  const projects = mine.filter((r) => r.type === "project").sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const rooms = records.filter((r) => r.type === "room" && r.areaId === areaId);

  const stats = isHome
    ? [
        [items.length, "Items", "inventory"],
        [upcoming.length, "Coming up", "calendar"],
        [openTasks.length, "Open tasks", "tasks"],
        [maint.length, "Maintenance dates", "maintenance"],
      ]
    : [
        [openTasks.length, "Open tasks", "tasks"],
        [events.length, "Upcoming events", "events"],
        [mine.filter((r) => r.type === "note").length, "Notes", "notes"],
        [mine.filter((r) => r.type === "log").length, "History entries", "history"],
      ];

  return (
    <>
      <div className="stats">
        {stats.map(([n, label, tab]) => (
          <button key={String(label)} className="card stat" onClick={() => setTab(String(tab))}>
            <b>{n}</b>
            <span>{label}</span>
          </button>
        ))}
      </div>
      <div className="grid-2" style={{ marginBottom: 16 }}>
        {isHome ? (
          <Card title="Household inventory" right={<button className="btn" onClick={() => setTab("inventory")}>View inventory</button>}>
            {items.length === 0 ? (
              <p className="empty">Add appliances, systems, and other important household items.</p>
            ) : (
              <div className="list">
                {items.slice(0, 6).map((r) => (
                  <RecordRow key={r.id} rec={r} />
                ))}
              </div>
            )}
          </Card>
        ) : (
          <Card title="Open tasks" right={<button className="btn" onClick={() => setTab("tasks")}>All tasks</button>}>
            {openTasks.length === 0 ? <p className="empty">No open tasks.</p> : <AgendaList entries={agenda(openTasks, { includeUndated: true }).slice(0, 6)} showArea={false} />}
          </Card>
        )}
        <Card title="Coming up" right={isHome ? <button className="btn" onClick={() => setTab("maintenance")}>Maintenance schedule</button> : undefined}>
          {upcoming.length === 0 ? (
            <p className="empty">{isHome ? "Your home calendar and maintenance schedule are clear." : "Nothing scheduled."}</p>
          ) : (
            <AgendaList entries={upcoming.slice(0, 7)} showArea={false} />
          )}
        </Card>
      </div>
      {isHome && (
        <>
          <Card title="Rooms" right={<button className="btn" onClick={() => startNew("room", { areaId })}>+ Room</button>} className="">
            <div className="space-grid">
              {rooms.map((r) => {
                const h = roomHealth(records, idx, r.id);
                return (
                  <button key={r.id} className="card space-tile" style={{ padding: 14 }} onClick={() => go({ page: "space", areaId, roomId: r.id })}>
                    <span style={{ fontSize: 22 }}>{String(r.icon || "🚪")}</span>
                    <b>{r.title}</b>
                    <span className="small muted">
                      {h.items} items{h.overdue.length ? ` · ${h.overdue.length} overdue` : h.soon.length ? ` · ${h.soon.length} soon` : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
          <div style={{ height: 16 }} />
          <Card title="Home projects" right={<button className="btn" onClick={() => setTab("history")}>Home history</button>}>
            {projects.length === 0 ? (
              <p className="empty">Track painting, flooring, renovations, and other work here.</p>
            ) : (
              <div className="list">
                {projects.slice(0, 5).map((r) => (
                  <div className="list-row" key={r.id}>
                    <span className="kind-icon">🛠</span>
                    <div className="main-col title" onClick={() => go({ page: "space", areaId, projectId: r.id })}>
                      {r.title}
                    </div>
                    {r.status ? <span className="chip">{String(r.status)}</span> : null}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </>
  );
}

const ADD_TITLES: Partial<Record<TypeId, string>> = {
  item: "Add item",
  part: "Add part or supply",
  maintenance: "Add maintenance job",
  task: "Add task",
  note: "Add note",
  project: "Add home project",
  event: "Add event",
  person: "Add person",
  log: "Add history entry",
};

/** Dedicated Projects & history tab for Home Manager with list/board view, budgets & step progress. */
function ProjectsTab({ areaId, mine }: { areaId: string; mine: Rec[] }) {
  const [view, setView] = useState<"list" | "board">("list");
  const projects = mine.filter((r) => r.type === "project").sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
  const logs = mine.filter((r) => r.type === "log" && !r.projectId).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  const allLogs = mine.filter((r) => r.type === "log");

  const active = projects.filter((p) => p.status === "in progress").length;
  const planning = projects.filter((p) => p.status === "idea" || p.status === "planning").length;
  const done = projects.filter((p) => p.status === "done").length;
  const totalSpent = projects.reduce((sum, p) => {
    const exp = allLogs.filter((l) => l.projectId === p.id).reduce((s, l) => s + Number(l.amount || 0), 0);
    return sum + (exp > 0 ? exp : Number(p.cost || 0));
  }, 0);

  const projMeta = (p: Rec) => {
    const steps: ProjectStep[] = Array.isArray(p.steps) ? (p.steps as ProjectStep[]) : [];
    const doneSteps = steps.filter((s) => s.done).length;
    const exp = allLogs.filter((l) => l.projectId === p.id).reduce((s, l) => s + Number(l.amount || 0), 0);
    const spent = exp > 0 ? exp : Number(p.cost || 0);
    return { steps, doneSteps, spent };
  };

  return (
    <>
      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{active}</b>
          <span>In progress</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{planning}</b>
          <span>Ideas & planning</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{done}</b>
          <span>Completed</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{totalSpent ? `$${totalSpent.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : "$0"}</b>
          <span>Project spend</span>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 14 }}>
        <div className="seg">
          <button className={view === "list" ? "on" : ""} onClick={() => setView("list")}>
            List
          </button>
          <button className={view === "board" ? "on" : ""} onClick={() => setView("board")}>
            Board
          </button>
        </div>
        <button className="btn primary" style={{ marginLeft: "auto" }} onClick={() => startNew("project", { areaId })}>
          + New project
        </button>
      </div>

      {view === "board" ? (
        <div className="board" style={{ marginBottom: 20 }}>
          {PROJECT_STATUSES.map((st) => {
            const list = projects.filter((p) => String(p.status || "planning") === st);
            return (
              <div key={st} className="board-col">
                <h3>
                  {st} · {list.length}
                </h3>
                {list.map((p) => {
                  const { steps, doneSteps, spent } = projMeta(p);
                  return (
                    <div key={p.id} className="card board-card" onClick={() => go({ page: "space", areaId, projectId: p.id })}>
                      <div style={{ fontWeight: 600, marginBottom: 6 }}>{p.title}</div>
                      <div className="row wrap" style={{ gap: 4 }}>
                        {p.phase ? <span className="chip">{String(p.phase)}</span> : null}
                        {steps.length > 0 && <span className="chip">{doneSteps}/{steps.length} steps</span>}
                        {spent > 0 && <span className="chip accent">${spent.toLocaleString()}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="split" style={{ marginBottom: 20 }}>
          <Card title="Add home project">
            <RecordForm
              type="project"
              hidden={["areaId"]}
              initial={{ areaId }}
              onSubmit={(f) => {
                addRecord("project", { ...f, areaId });
                toast("Project created");
              }}
            />
          </Card>
          <Card
            title="Projects"
            right={
              <>
                <span>{projects.length} total</span>
                {projects.length > 0 && (
                  <button className="btn small" onClick={() => printDoc({ kind: "collection", type: "project", ids: projects.map((p) => p.id), title: "Home projects" })}>
                    Print
                  </button>
                )}
              </>
            }
          >
            {projects.length === 0 ? (
              <p className="empty">No projects yet. Track renovations, painting, repairs, budgets, steps, and quotes here.</p>
            ) : (
              <div className="list">
                {projects.map((p) => {
                  const { steps, doneSteps, spent } = projMeta(p);
                  const budget = Number(p.budget || 0);
                  return (
                    <div className="list-row" key={p.id}>
                      <span className="kind-icon">🛠</span>
                      <div className="main-col">
                        <div className="title" onClick={() => go({ page: "space", areaId, projectId: p.id })}>
                          {p.title}
                        </div>
                        <div className="sub">
                          {p.status ? <span className={`chip ${p.status === "done" ? "ok" : p.status === "in progress" ? "accent" : ""}`}>{String(p.status)}</span> : null}
                          {p.phase ? <span className="chip">{String(p.phase)}</span> : null}
                          {steps.length > 0 && <span className="chip">✓ {doneSteps}/{steps.length}</span>}
                          {budget > 0 && <span className="chip">${spent.toLocaleString()} / ${budget.toLocaleString()}</span>}
                          {!budget && spent > 0 && <span className="chip">${spent.toLocaleString()}</span>}
                        </div>
                      </div>
                      <button className="btn small" onClick={() => go({ page: "space", areaId, projectId: p.id })}>
                        Open
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {logs.length > 0 && (
        <Card title="Recent home history log" right={<span>{logs.length} entries</span>}>
          <div className="list">
            {logs.slice(0, 15).map((l) => (
              <div className="list-row" key={l.id}>
                <span className="kind-icon">🕘</span>
                <div className="main-col title" onClick={() => openRecord(l.id)}>
                  {l.title}
                </div>
                {l.amount !== undefined ? <span className="chip">${String(l.amount)}</span> : null}
                <span className="when">{prettyDate(String(l.date || ""))}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </>
  );
}

function TypeTab({ type, areaId, mine, isHome }: { type: TypeId; areaId: string; mine: Rec[]; isHome: boolean }) {
  const def = TYPES[type];
  let list = mine.filter((r) => r.type === type);
  // Home History shows projects plus everything logged in the timeline.
  const withLogs = type === "project" && isHome;
  if (withLogs) list = mine.filter((r) => r.type === "project" || r.type === "log");
  list = sortFor(type, list);
  const openTasks = type === "task" ? list.filter((r) => !r.done) : list;
  const doneTasks = type === "task" ? list.filter((r) => r.done) : [];
  const label = type === "project" ? "home history" : def.plural.toLowerCase();

  return (
    <div className="split">
      <Card title={ADD_TITLES[type] || `Add ${def.label.toLowerCase()}`}>
        <RecordForm
          type={type}
          hidden={["areaId"]}
          initial={{ areaId }}
          onSubmit={(f) => {
            addRecord(type, { ...f, areaId });
            toast(`${def.label} saved`);
          }}
        />
      </Card>
      <Card
        title={`Saved ${label}`}
        right={
          <>
            <span>{list.length} saved</span>
            {list.length > 0 && (
              <button
                className="btn small"
                onClick={() =>
                  type === "item" && isHome
                    ? printDoc({ kind: "inventory" })
                    : printDoc({ kind: "collection", type: withLogs ? "project" : type, ids: list.filter((r) => r.type === type).map((r) => r.id), title: withLogs ? "Home history" : def.plural })
                }
              >
                {type === "item" && isHome ? "Print inventory report" : "Print"}
              </button>
            )}
          </>
        }
      >
        {list.length === 0 ? (
          <p className="empty">No {label} yet. Add one here to start building your {isHome ? "household workspace" : "space"}.</p>
        ) : (
          <div className="list">
            {openTasks.map((r) =>
              type === "item" && isHome ? (
                <div className="list-row" key={r.id}>
                  <span className="kind-icon">📦</span>
                  <div className="main-col">
                    <div className="title" onClick={() => go({ page: "space", areaId, itemId: r.id })}>
                      {r.title}
                    </div>
                    <div className="sub">
                      {r.category ? <span className="chip">{String(r.category)}</span> : null}
                      {r.brand ? <span className="chip">{String(r.brand)}</span> : null}
                      {(() => {
                        const pCount = mine.filter((x) => x.type === "part" && x.itemId === r.id).length;
                        const lowCount = mine.filter((x) => x.type === "part" && x.itemId === r.id && isPartLow(x)).length;
                        const mCount = mine.filter((x) => x.type === "maintenance" && x.itemId === r.id).length;
                        return (
                          <>
                            {pCount > 0 && <span className="chip accent">🧩 {pCount} part{pCount === 1 ? "" : "s"}</span>}
                            {mCount > 0 && <span className="chip">🔧 {mCount} job{mCount === 1 ? "" : "s"}</span>}
                            {lowCount > 0 && <span className="chip danger">{lowCount} low stock</span>}
                          </>
                        );
                      })()}
                    </div>
                  </div>
                  <button className="btn small" onClick={() => go({ page: "space", areaId, itemId: r.id })}>
                    Open
                  </button>
                </div>
              ) : withLogs && r.type === "log" ? (
                <div className="list-row" key={r.id}>
                  <span className="kind-icon">🕘</span>
                  <div className="main-col">
                    <div className="title" onClick={() => openRecord(r.id)}>
                      {r.title}
                    </div>
                  </div>
                  {r.amount ? <span className="chip">${String(r.amount)}</span> : null}
                  <span className="when">{prettyDate(String(r.date || ""))}</span>
                </div>
              ) : (
                <RecordRow key={r.id} rec={r} />
              ),
            )}
            {doneTasks.length > 0 && (
              <>
                <div className="group-label">Done</div>
                {doneTasks.map((r) => (
                  <RecordRow key={r.id} rec={r} />
                ))}
              </>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}

function sortFor(type: TypeId, list: Rec[]): Rec[] {
  const by = (k: string, dir = 1) => (a: Rec, b: Rec) => dir * String(a[k] || "9999").localeCompare(String(b[k] || "9999"));
  if (type === "maintenance") return [...list].sort(by("nextDue"));
  if (type === "task") return [...list].sort(by("due"));
  if (type === "event") return [...list].sort(by("date"));
  if (type === "project" || type === "log") return [...list].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  return [...list].sort((a, b) => a.title.localeCompare(b.title));
}

/** One room: everything in it, its upkeep and its history. */
function RoomView({ roomId }: { roomId: string }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const room = idx.get(roomId);
  if (!room) return <p className="empty">Room not found.</p>;
  const inRoom = records.filter((r) => r.id !== roomId && roomOf(r, idx) === roomId);
  const items = sortFor("item", inRoom.filter((r) => r.type === "item"));
  const maint = sortFor("maintenance", inRoom.filter((r) => r.type === "maintenance"));
  const history = sortFor("project", inRoom.filter((r) => r.type === "project" || r.type === "log"));
  const tasks = inRoom.filter((r) => r.type === "task" && !r.done);
  const h = roomHealth(records, idx, roomId);

  return (
    <div className="page">
      <PageHead
        eyebrow="Room"
        title={`${String(room.icon || "🚪")} ${room.title}`}
        desc={
          <>
            <button className="chip accent" onClick={() => go({ page: "space", areaId: "area_home" })}>
              ← Home Manager
            </button>{" "}
            {h.overdue.length ? `${h.overdue.length} overdue` : h.soon.length ? `${h.soon.length} due soon` : "All good"}
          </>
        }
        right={
          <>
            <button className="btn" onClick={() => startNew("item", { roomId, areaId: "area_home" })}>+ Item</button>
            <button className="btn" onClick={() => startNew("project", { roomId, areaId: "area_home" })}>+ Project</button>
            <button className="btn" onClick={() => openRecord(roomId)}>Edit room</button>
          </>
        }
      />
      <div className="grid-2">
        <Card title="Items" right={<span>{items.length}</span>}>
          {items.length ? <div className="list">{items.map((r) => <RecordRow key={r.id} rec={r} skip={["roomId"]} />)}</div> : <p className="empty">No items in this room yet.</p>}
        </Card>
        <Card title="Upkeep" right={<span>{maint.length + tasks.length}</span>}>
          {maint.length + tasks.length ? (
            <div className="list">
              {[...maint, ...tasks].map((r) => (
                <RecordRow key={r.id} rec={r} />
              ))}
            </div>
          ) : (
            <p className="empty">No maintenance for items in this room.</p>
          )}
        </Card>
      </div>
      <div style={{ height: 16 }} />
      <Card title="History">
        {history.length ? <div className="list">{history.map((r) => <RecordRow key={r.id} rec={r} skip={["roomId"]} />)}</div> : <p className="empty">Projects and completed jobs in this room will show here.</p>}
      </Card>
    </div>
  );
}
