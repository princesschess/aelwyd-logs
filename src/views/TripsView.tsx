import { useState, type FormEvent } from "react";
import {
  TRIP_STATUSES,
  type Rec,
  type TripExpense,
  type TripPackingItem,
  type TripPlace,
  type TripStop,
} from "../lib/schema";
import { updateRecord, useStore } from "../lib/store";
import { newId } from "../lib/seed";
import { daysBetween, prettyDate, today } from "../lib/dates";
import { openRecord, printDoc, startNew, toast } from "../lib/ui";
import { Card, PageHead } from "../components/Page";

const TABS = [
  { id: "itinerary", label: "Itinerary" },
  { id: "places", label: "Places to visit" },
  { id: "packing", label: "Packing list" },
  { id: "budget", label: "Budget" },
];

const STOP_KINDS = [
  { id: "flight", label: "Flight", icon: "✈️" },
  { id: "hotel", label: "Hotel / stay", icon: "🏨" },
  { id: "food", label: "Food & drink", icon: "🍽" },
  { id: "activity", label: "Activity", icon: "🎟" },
  { id: "place", label: "Sight / place", icon: "📍" },
  { id: "transit", label: "Transit / drive", icon: "🚗" },
];

const PLACE_CATS = ["See & do", "Food & drink", "Stay", "Shopping", "Day trip", "Other"];
const PACK_CATS = ["Documents", "Clothes", "Toiletries", "Tech", "Gear", "Other"];
const EXPENSE_CATS = ["Flights & transit", "Lodging", "Food & drink", "Activities", "Shopping", "Other"];

const ESSENTIALS: { name: string; category: string }[] = [
  { name: "ID / Passport", category: "Documents" },
  { name: "Phone charger & cable", category: "Tech" },
  { name: "Medications", category: "Toiletries" },
  { name: "Toothbrush & toiletries", category: "Toiletries" },
  { name: "Comfortable walking shoes", category: "Clothes" },
  { name: "Reusable water bottle", category: "Gear" },
];

const money = (v: number) => v.toLocaleString(undefined, { style: "currency", currency: "USD" });
const stopIcon = (kind?: string) => STOP_KINDS.find((k) => k.id === kind)?.icon || "📍";

function getStops(trip: Rec): TripStop[] {
  return Array.isArray(trip.itinerary) ? (trip.itinerary as TripStop[]) : [];
}
function getPlaces(trip: Rec): TripPlace[] {
  return Array.isArray(trip.places) ? (trip.places as TripPlace[]) : [];
}
function getPacking(trip: Rec): TripPackingItem[] {
  return Array.isArray(trip.packingList) ? (trip.packingList as TripPackingItem[]) : [];
}
function getExpenses(trip: Rec): TripExpense[] {
  return Array.isArray(trip.expenses) ? (trip.expenses as TripExpense[]) : [];
}

function tripCountdown(start?: string, end?: string, status?: string): string | null {
  if (!start || status === "visited") return null;
  const t = today();
  const d = daysBetween(t, start);
  if (d > 0) return `In ${d} day${d === 1 ? "" : "s"}`;
  if (d === 0) return "Starts today!";
  if (end && daysBetween(t, end) >= 0) return "Happening now";
  return null;
}

/** Wanderlog-inspired Travel & places hub + tabbed Trip workspace. */
export function TripsView() {
  const records = useStore((s) => s.data.records);
  const trips = records.filter((r) => r.type === "trip");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [q, setQ] = useState("");

  const selected = selectedId ? trips.find((t) => t.id === selectedId) : undefined;
  if (selected) {
    return <TripWorkspace trip={selected} onBack={() => setSelectedId(null)} />;
  }

  const upcoming = trips.filter((t) => t.status === "planning" || t.status === "booked");
  const wishlist = trips.filter((t) => !t.status || t.status === "wishlist");
  const visited = trips.filter((t) => t.status === "visited");

  const filtered = trips
    .filter((t) => {
      if (statusFilter === "all") return true;
      if (statusFilter === "upcoming") return t.status === "planning" || t.status === "booked";
      return String(t.status || "wishlist") === statusFilter;
    })
    .filter((t) => !q || JSON.stringify(t).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      const aStart = String(a.startDate || "9999-99-99");
      const bStart = String(b.startDate || "9999-99-99");
      if (aStart !== bStart) return aStart.localeCompare(bStart);
      return a.title.localeCompare(b.title);
    });

  return (
    <div className="page">
      <PageHead
        eyebrow="Personal collection"
        title="✈️ Travel & places"
        desc="Plan day-by-day itineraries, save places to visit, pack by checklist, and track trip budgets."
        right={
          <>
            {trips.length > 0 && (
              <button
                className="btn small"
                onClick={() => printDoc({ kind: "collection", type: "trip", ids: filtered.map((t) => t.id), title: "Travel & places" })}
              >
                Print list
              </button>
            )}
            <button className="btn primary" onClick={() => startNew("trip", { status: "planning" })}>
              + New trip
            </button>
          </>
        }
      />

      <div className="stats">
        <div className="card stat" onClick={() => setStatusFilter("all")}>
          <b>{trips.length}</b>
          <span>Total trips & places</span>
        </div>
        <div className="card stat" onClick={() => setStatusFilter("upcoming")}>
          <b>{upcoming.length}</b>
          <span>Upcoming</span>
        </div>
        <div className="card stat" onClick={() => setStatusFilter("wishlist")}>
          <b>{wishlist.length}</b>
          <span>Wishlist</span>
        </div>
        <div className="card stat" onClick={() => setStatusFilter("visited")}>
          <b>{visited.length}</b>
          <span>Visited</span>
        </div>
      </div>

      {trips.length === 0 ? (
        <Card>
          <div style={{ textAlign: "center", padding: "36px 16px" }}>
            <div style={{ fontSize: 40, marginBottom: 8 }}>✈️</div>
            <h2 style={{ fontSize: 20, marginBottom: 6 }}>Where to next?</h2>
            <p className="muted" style={{ maxWidth: 440, margin: "0 auto 16px" }}>
              Create a trip or save a dream destination — organize your itinerary day by day, keep a list of places to visit, check off packing essentials, and watch your budget.
            </p>
            <button className="btn primary" onClick={() => startNew("trip", { status: "planning" })}>
              + Plan your first trip
            </button>
          </div>
        </Card>
      ) : (
        <>
          <div className="row wrap" style={{ marginBottom: 14, gap: 8 }}>
            <input
              className="input"
              placeholder="Search destinations, regions, stops…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              style={{ flex: 1, minWidth: 200, maxWidth: 340 }}
            />
            <div className="row wrap" style={{ gap: 6 }}>
              {["all", "upcoming", "wishlist", "planning", "booked", "visited"].map((s) => (
                <button
                  key={s}
                  className={`chip ${statusFilter === s ? "accent" : ""}`}
                  style={{ border: 0, cursor: "pointer", padding: "5px 11px", fontSize: 12 }}
                  onClick={() => setStatusFilter(s)}
                >
                  {s[0].toUpperCase() + s.slice(1)}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <Card>
              <p className="empty">No trips match this filter.</p>
            </Card>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(290px, 1fr))", gap: 14 }}>
              {filtered.map((trip) => {
                const stops = getStops(trip);
                const places = getPlaces(trip);
                const packing = getPacking(trip);
                const packed = packing.filter((p) => p.packed).length;
                const expenses = getExpenses(trip);
                const spent =
                  stops.reduce((s, x) => s + Number(x.cost || 0), 0) +
                  expenses.reduce((s, x) => s + Number(x.amount || 0), 0);
                const budget = Number(trip.budget || 0);
                const status = String(trip.status || "wishlist");
                const countdown = tripCountdown(
                  trip.startDate ? String(trip.startDate) : undefined,
                  trip.endDate ? String(trip.endDate) : undefined,
                  status,
                );
                return (
                  <button
                    key={trip.id}
                    className="card"
                    onClick={() => setSelectedId(trip.id)}
                    style={{
                      textAlign: "left",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: 10,
                      border: "1px solid var(--border)",
                      padding: 16,
                    }}
                  >
                    <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                      <div>
                        <div style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25 }}>{trip.title}</div>
                        {trip.region ? <div className="small muted" style={{ marginTop: 2 }}>{String(trip.region)}</div> : null}
                      </div>
                      <span className={`chip ${status === "booked" ? "accent" : status === "visited" ? "ok" : status === "planning" ? "warn" : ""}`}>
                        {status}
                      </span>
                    </div>

                    {(trip.startDate || countdown) && (
                      <div className="row wrap" style={{ gap: 6 }}>
                        {trip.startDate ? (
                          <span className="small muted">
                            📅 {prettyDate(String(trip.startDate))}
                            {trip.endDate ? ` – ${prettyDate(String(trip.endDate))}` : ""}
                          </span>
                        ) : null}
                        {countdown ? <span className="chip accent">{countdown}</span> : null}
                      </div>
                    )}

                    <div className="row wrap" style={{ gap: 5 }}>
                      <span className="chip">{stops.length} stop{stops.length === 1 ? "" : "s"}</span>
                      {places.length > 0 && <span className="chip">{places.length} saved place{places.length === 1 ? "" : "s"}</span>}
                      {packing.length > 0 && (
                        <span className={`chip ${packed === packing.length ? "ok" : ""}`}>
                          {packed}/{packing.length} packed
                        </span>
                      )}
                      {budget > 0 && (
                        <span className={`chip ${spent > budget ? "danger" : ""}`}>
                          {spent > 0 ? `${money(spent)} / ${money(budget)}` : `${money(budget)} budget`}
                        </span>
                      )}
                    </div>

                    {trip.notes ? (
                      <div className="small muted" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {String(trip.notes)}
                      </div>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ---------- Single Trip Workspace ----------

function TripWorkspace({ trip, onBack }: { trip: Rec; onBack: () => void }) {
  const [tab, setTab] = useState("itinerary");
  const status = String(trip.status || "wishlist");
  const stops = getStops(trip);
  const places = getPlaces(trip);
  const packing = getPacking(trip);
  const packed = packing.filter((p) => p.packed).length;
  const countdown = tripCountdown(
    trip.startDate ? String(trip.startDate) : undefined,
    trip.endDate ? String(trip.endDate) : undefined,
    status,
  );

  return (
    <div className="page">
      <PageHead
        eyebrow={
          <button className="chip accent" style={{ border: 0, cursor: "pointer" }} onClick={onBack}>
            ← All trips
          </button>
        }
        title={`✈️ ${trip.title}`}
        desc={[
          trip.region ? String(trip.region) : "",
          trip.startDate
            ? `${prettyDate(String(trip.startDate))}${trip.endDate ? ` – ${prettyDate(String(trip.endDate))}` : ""}`
            : "",
          countdown || "",
        ]
          .filter(Boolean)
          .join(" · ") || "Plan your itinerary, saved places, packing list, and budget."}
        right={
          <div className="row wrap" style={{ gap: 6 }}>
            <select
              className="input"
              style={{ width: 120, padding: "5px 8px", fontSize: 12 }}
              value={status}
              onChange={(e) => {
                updateRecord(trip.id, { status: e.target.value });
                toast(`Marked ${e.target.value}`);
              }}
            >
              {TRIP_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
            <button
              className="btn small"
              onClick={() => printDoc({ kind: "collection", type: "trip", ids: [trip.id], title: trip.title })}
            >
              Print
            </button>
            <button className="btn small" onClick={() => openRecord(trip.id, true)}>
              Edit details
            </button>
          </div>
        }
      />

      <nav className="tabs">
        {TABS.map((t) => {
          const count =
            t.id === "itinerary"
              ? stops.length
              : t.id === "places"
                ? places.length
                : t.id === "packing"
                  ? `${packed}/${packing.length}`
                  : null;
          return (
            <button key={t.id} className={`tab ${t.id === tab ? "active" : ""}`} onClick={() => setTab(t.id)}>
              {t.label}
              {count !== null && count !== 0 && count !== "0/0" ? (
                <span className="small muted" style={{ marginLeft: 6 }}>
                  {count}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {tab === "itinerary" && <ItineraryTab trip={trip} />}
      {tab === "places" && <PlacesTab trip={trip} />}
      {tab === "packing" && <PackingTab trip={trip} />}
      {tab === "budget" && <BudgetTab trip={trip} />}
    </div>
  );
}

// ---------- Itinerary tab (day-by-day + route summary) ----------

function ItineraryTab({ trip }: { trip: Rec }) {
  const stops = getStops(trip);
  const [day, setDay] = useState("Day 1");
  const [time, setTime] = useState("");
  const [kind, setKind] = useState("place");
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [conf, setConf] = useState("");
  const [cost, setCost] = useState("");

  const addStop = (e: FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const next: TripStop = {
      id: newId("it"),
      day: day.trim() || undefined,
      time: time.trim() || undefined,
      kind,
      title: cleanTitle,
      location: location.trim() || undefined,
      confirmation: conf.trim() || undefined,
      cost: cost ? Number(cost) : undefined,
    };
    updateRecord(trip.id, { itinerary: [...stops, next] });
    setTitle("");
    setLocation("");
    setConf("");
    setCost("");
    setTime("");
    toast("Added to itinerary");
  };

  const moveStop = (id: string, dir: -1 | 1) => {
    const idx = stops.findIndex((s) => s.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= stops.length) return;
    const copy = [...stops];
    [copy[idx], copy[target]] = [copy[target], copy[idx]];
    updateRecord(trip.id, { itinerary: copy });
  };

  const removeStop = (id: string) => {
    updateRecord(trip.id, { itinerary: stops.filter((s) => s.id !== id) });
  };

  // Preserve order of appearance for day groups, placing unscheduled last.
  const dayOrder: string[] = [];
  for (const s of stops) {
    const key = s.day?.trim() || "Unscheduled";
    if (!dayOrder.includes(key)) dayOrder.push(key);
  }

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1.8fr) minmax(240px, 1fr)", gap: 16, alignItems: "start" }}>
      <div className="stack">
        <Card title="Add itinerary stop">
          <form onSubmit={addStop} className="stack" style={{ gap: 8 }}>
            <div className="row wrap" style={{ gap: 8 }}>
              <input
                className="input"
                placeholder="Day (e.g. Day 1, Dec 12)"
                value={day}
                onChange={(e) => setDay(e.target.value)}
                style={{ width: 150 }}
              />
              <input
                className="input"
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                style={{ width: 115 }}
              />
              <select className="input" value={kind} onChange={(e) => setKind(e.target.value)} style={{ width: 150 }}>
                {STOP_KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.icon} {k.label}
                  </option>
                ))}
              </select>
              <input
                className="input"
                placeholder="Flight, hotel, museum, dinner…"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                style={{ flex: 1, minWidth: 180 }}
              />
            </div>
            <div className="row wrap" style={{ gap: 8 }}>
              <input
                className="input"
                placeholder="Location / address (optional)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                style={{ flex: 1.5, minWidth: 150 }}
              />
              <input
                className="input"
                placeholder="Conf # (optional)"
                value={conf}
                onChange={(e) => setConf(e.target.value)}
                style={{ flex: 1, minWidth: 110 }}
              />
              <input
                className="input"
                type="number"
                step="0.01"
                placeholder="Cost $"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                style={{ width: 100 }}
              />
              <button className="btn primary small" type="submit">
                + Add stop
              </button>
            </div>
          </form>
        </Card>

        {stops.length === 0 ? (
          <Card>
            <p className="empty">No stops yet. Add flights, stays, meals, and sights above to build your day-by-day plan.</p>
          </Card>
        ) : (
          dayOrder.map((d) => {
            const list = stops.filter((s) => (s.day?.trim() || "Unscheduled") === d);
            return (
              <Card key={d} title={d} right={`${list.length} stop${list.length === 1 ? "" : "s"}`}>
                <div className="list">
                  {list.map((s) => {
                    const globalIdx = stops.findIndex((x) => x.id === s.id);
                    return (
                      <div className="list-row" key={s.id} style={{ alignItems: "flex-start" }}>
                        <span className="kind-icon" style={{ marginTop: 2 }}>{stopIcon(s.kind)}</span>
                        <div className="main-col">
                          <div style={{ fontWeight: 600 }}>
                            {s.time ? <span className="muted" style={{ marginRight: 6, fontWeight: 500 }}>{s.time}</span> : null}
                            {s.title}
                          </div>
                          <div className="row wrap" style={{ gap: 5, marginTop: 4 }}>
                            {s.location ? <span className="chip">📍 {s.location}</span> : null}
                            {s.confirmation ? <span className="chip">Conf #{s.confirmation}</span> : null}
                            {s.cost ? <span className="chip accent">{money(Number(s.cost))}</span> : null}
                          </div>
                          {s.notes ? <div className="small muted" style={{ marginTop: 4 }}>{s.notes}</div> : null}
                        </div>
                        <div className="row" style={{ gap: 2 }}>
                          <button className="btn ghost small" disabled={globalIdx === 0} title="Move up" onClick={() => moveStop(s.id, -1)}>↑</button>
                          <button className="btn ghost small" disabled={globalIdx === stops.length - 1} title="Move down" onClick={() => moveStop(s.id, 1)}>↓</button>
                          <button className="btn ghost small" title="Remove" onClick={() => removeStop(s.id)}>✕</button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Offline route overview & trip notes (inspired by Wanderlog's right-hand pane) */}
      <div className="stack">
        <Card title="Route overview" right={`${dayOrder.length} day${dayOrder.length === 1 ? "" : "s"}`}>
          {dayOrder.length === 0 ? (
            <p className="small muted">Your ordered stop sequence will appear here as you add stops.</p>
          ) : (
            <div className="stack" style={{ gap: 12 }}>
              {dayOrder.map((d) => {
                const list = stops.filter((s) => (s.day?.trim() || "Unscheduled") === d);
                return (
                  <div key={d}>
                    <div className="group-label" style={{ marginTop: 0 }}>{d}</div>
                    <ol style={{ margin: "4px 0 0", paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
                      {list.map((s) => (
                        <li key={s.id} className="small">
                          <span>{stopIcon(s.kind)} {s.title}</span>
                          {s.location ? <span className="muted"> — {s.location}</span> : null}
                        </li>
                      ))}
                    </ol>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card title="Trip notes">
          {trip.notes ? (
            <p className="small" style={{ whiteSpace: "pre-wrap", margin: 0 }}>{String(trip.notes)}</p>
          ) : (
            <p className="small muted" style={{ margin: 0 }}>
              Click <b>Edit details</b> above to jot down travel notes, neighborhood tips, or weather info.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}

// ---------- Places to visit tab ----------

function PlacesTab({ trip }: { trip: Rec }) {
  const places = getPlaces(trip);
  const stops = getStops(trip);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(PLACE_CATS[0]);
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");

  const addPlace = (e: FormEvent) => {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) return;
    const next: TripPlace = {
      id: newId("pl"),
      name: clean,
      category,
      location: location.trim() || undefined,
      notes: notes.trim() || undefined,
      visited: false,
    };
    updateRecord(trip.id, { places: [...places, next] });
    setName("");
    setLocation("");
    setNotes("");
    toast("Saved place");
  };

  const moveToItinerary = (p: TripPlace) => {
    const kind =
      p.category === "Food & drink" ? "food" : p.category === "Stay" ? "hotel" : p.category === "Day trip" ? "activity" : "place";
    const stop: TripStop = {
      id: newId("it"),
      day: "Unscheduled",
      kind,
      title: p.name,
      location: p.location,
      notes: p.notes,
    };
    updateRecord(trip.id, { itinerary: [...stops, stop] });
    toast(`Added "${p.name}" to itinerary`);
  };

  return (
    <div className="stack">
      <Card title="Save a place to visit">
        <form onSubmit={addPlace} className="row wrap" style={{ gap: 8 }}>
          <input
            className="input"
            placeholder="Cafe, museum, viewpoint, shop…"
            value={name}
            onChange={(e) => setName(e.target.value)}
            style={{ flex: 1.5, minWidth: 180 }}
          />
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} style={{ width: 145 }}>
            {PLACE_CATS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Neighborhood / area"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            style={{ flex: 1, minWidth: 140 }}
          />
          <input
            className="input"
            placeholder="Note (optional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            style={{ flex: 1, minWidth: 140 }}
          />
          <button className="btn primary small" type="submit">+ Save</button>
        </form>
      </Card>

      {places.length === 0 ? (
        <Card>
          <p className="empty">Keep a bucket list of restaurants, sights, and rainy-day backup spots here — then move any of them straight to your itinerary.</p>
        </Card>
      ) : (
        PLACE_CATS.map((cat) => {
          const list = places.filter((p) => (p.category || "Other") === cat);
          if (!list.length) return null;
          return (
            <Card key={cat} title={cat} right={`${list.length}`}>
              <div className="list">
                {list.map((p) => (
                  <div className="list-row" key={p.id}>
                    <button
                      className={`check square ${p.visited ? "done" : ""}`}
                      onClick={() =>
                        updateRecord(trip.id, {
                          places: places.map((x) => (x.id === p.id ? { ...x, visited: !x.visited } : x)),
                        })
                      }
                    >
                      {p.visited ? "✓" : ""}
                    </button>
                    <div className="main-col">
                      <div style={{ fontWeight: 600, ...(p.visited ? { textDecoration: "line-through", opacity: 0.55 } : {}) }}>
                        {p.name}
                      </div>
                      <div className="small muted">
                        {[p.location, p.notes].filter(Boolean).join(" · ") || "Saved idea"}
                      </div>
                    </div>
                    <button className="btn small" onClick={() => moveToItinerary(p)}>→ Itinerary</button>
                    <button
                      className="btn ghost small"
                      onClick={() => updateRecord(trip.id, { places: places.filter((x) => x.id !== p.id) })}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}

// ---------- Packing list tab ----------

function PackingTab({ trip }: { trip: Rec }) {
  const packing = getPacking(trip);
  const packed = packing.filter((p) => p.packed).length;
  const pct = packing.length ? Math.round((packed / packing.length) * 100) : 0;
  const [text, setText] = useState("");
  const [category, setCategory] = useState("Clothes");

  const addItem = (e: FormEvent) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    updateRecord(trip.id, {
      packingList: [...packing, { id: newId("pk"), name: clean, packed: false, category }],
    });
    setText("");
  };

  const addEssentials = () => {
    const existing = new Set(packing.map((p) => p.name.toLowerCase()));
    const toAdd = ESSENTIALS.filter((e) => !existing.has(e.name.toLowerCase())).map((e) => ({
      id: newId("pk"),
      name: e.name,
      packed: false,
      category: e.category,
    }));
    if (!toAdd.length) {
      toast("Essentials are already on your list");
      return;
    }
    updateRecord(trip.id, { packingList: [...packing, ...toAdd] });
    toast(`Added ${toAdd.length} essential item${toAdd.length === 1 ? "" : "s"}`);
  };

  const cats = [...new Set([...PACK_CATS, ...packing.map((p) => p.category || "Other")])];

  return (
    <div className="stack">
      <Card
        title={`Packing progress · ${packed}/${packing.length}`}
        right={
          <button className="btn small" onClick={addEssentials}>
            + Add essentials
          </button>
        }
      >
        <div className="row" style={{ gap: 10, marginBottom: 12 }}>
          <div className="meter" style={{ flex: 1, marginTop: 0 }}>
            <i style={{ width: `${pct}%`, background: pct === 100 && packing.length ? "var(--ok)" : "var(--accent)" }} />
          </div>
          <span className="small muted" style={{ minWidth: 42, textAlign: "right" }}>{pct}%</span>
        </div>
        <form onSubmit={addItem} className="row wrap" style={{ gap: 8 }}>
          <input
            className="input"
            placeholder="Add packing item (e.g. Rain jacket, adapter)…"
            value={text}
            onChange={(e) => setText(e.target.value)}
            style={{ flex: 1, minWidth: 200 }}
          />
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} style={{ width: 140 }}>
            {PACK_CATS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button className="btn primary small" type="submit">+ Add</button>
        </form>
      </Card>

      {packing.length === 0 ? (
        <Card>
          <p className="empty">Your packing list is empty. Add items above or click <b>+ Add essentials</b> to start fast.</p>
        </Card>
      ) : (
        cats.map((cat) => {
          const list = packing.filter((p) => (p.category || "Other") === cat);
          if (!list.length) return null;
          return (
            <Card key={cat} title={cat} right={`${list.filter((p) => p.packed).length}/${list.length}`}>
              <div className="list">
                {list.map((pk) => (
                  <div className="list-row" key={pk.id} style={{ padding: "5px 2px" }}>
                    <button
                      className={`check square ${pk.packed ? "done" : ""}`}
                      onClick={() =>
                        updateRecord(trip.id, {
                          packingList: packing.map((x) => (x.id === pk.id ? { ...x, packed: !x.packed } : x)),
                        })
                      }
                    >
                      {pk.packed ? "✓" : ""}
                    </button>
                    <span className="main-col" style={pk.packed ? { textDecoration: "line-through", opacity: 0.55 } : undefined}>
                      {pk.name}
                    </span>
                    <button
                      className="btn ghost small"
                      onClick={() => updateRecord(trip.id, { packingList: packing.filter((x) => x.id !== pk.id) })}
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}

// ---------- Budget & expenses tab ----------

function BudgetTab({ trip }: { trip: Rec }) {
  const stops = getStops(trip);
  const expenses = getExpenses(trip);
  const budget = Number(trip.budget || 0);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState(EXPENSE_CATS[0]);
  const [date, setDate] = useState(today());

  const stopTotal = stops.reduce((s, x) => s + Number(x.cost || 0), 0);
  const expenseTotal = expenses.reduce((s, x) => s + Number(x.amount || 0), 0);
  const totalSpent = stopTotal + expenseTotal;
  const pct = budget > 0 ? Math.min(100, Math.round((totalSpent / budget) * 100)) : 0;

  const byCategory = new Map<string, number>();
  for (const s of stops) {
    if (!s.cost) continue;
    const cat =
      s.kind === "flight" || s.kind === "transit"
        ? "Flights & transit"
        : s.kind === "hotel"
          ? "Lodging"
          : s.kind === "food"
            ? "Food & drink"
            : "Activities";
    byCategory.set(cat, (byCategory.get(cat) || 0) + Number(s.cost));
  }
  for (const ex of expenses) {
    const cat = ex.category || "Other";
    byCategory.set(cat, (byCategory.get(cat) || 0) + Number(ex.amount || 0));
  }

  const addExpense = (e: FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    const amt = Number(amount);
    if (!clean || !amt) return;
    updateRecord(trip.id, {
      expenses: [...expenses, { id: newId("ex"), title: clean, amount: amt, category, date: date || undefined }],
    });
    setTitle("");
    setAmount("");
    toast("Expense logged");
  };

  return (
    <div className="stack">
      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{budget ? money(budget) : "—"}</b>
          <span>Trip budget</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{money(totalSpent)}</b>
          <span>Spent / booked</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{budget ? money(budget - totalSpent) : "—"}</b>
          <span>{budget && totalSpent > budget ? "Over budget" : "Remaining"}</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{expenses.length + stops.filter((s) => s.cost).length}</b>
          <span>Cost items</span>
        </div>
      </div>

      {budget > 0 && (
        <Card title="Budget progress" right={`${pct}%`}>
          <div className="meter" style={{ marginTop: 0 }}>
            <i style={{ width: `${pct}%`, background: totalSpent > budget ? "var(--danger)" : "var(--accent)" }} />
          </div>
        </Card>
      )}

      {byCategory.size > 0 && (
        <Card title="Spending by category">
          <div className="stack" style={{ gap: 10 }}>
            {[...byCategory.entries()]
              .sort((a, b) => b[1] - a[1])
              .map(([cat, amt]) => {
                const share = totalSpent > 0 ? Math.round((amt / totalSpent) * 100) : 0;
                return (
                  <div key={cat}>
                    <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                      <span className="small" style={{ fontWeight: 600 }}>{cat}</span>
                      <span className="small muted">{money(amt)} ({share}%)</span>
                    </div>
                    <div className="meter" style={{ marginTop: 0 }}>
                      <i style={{ width: `${share}%`, background: "var(--c2)" }} />
                    </div>
                  </div>
                );
              })}
          </div>
        </Card>
      )}

      <Card title="Log an expense">
        <form onSubmit={addExpense} className="row wrap" style={{ gap: 8 }}>
          <input
            className="input"
            placeholder="Dinner, train ticket, museum pass…"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            style={{ flex: 1.5, minWidth: 180 }}
          />
          <input
            className="input"
            type="number"
            step="0.01"
            placeholder="Amount $"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            style={{ width: 110 }}
          />
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} style={{ width: 155 }}>
            {EXPENSE_CATS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ width: 140 }} />
          <button className="btn primary small" type="submit">+ Add</button>
        </form>
      </Card>

      {expenses.length > 0 && (
        <Card title="Logged expenses" right={`${expenses.length}`}>
          <div className="list">
            {expenses.map((ex) => (
              <div className="list-row" key={ex.id}>
                <div className="main-col">
                  <div style={{ fontWeight: 600 }}>{ex.title}</div>
                  <div className="small muted">
                    {[ex.category, ex.date ? prettyDate(ex.date) : ""].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <span className="chip accent">{money(Number(ex.amount || 0))}</span>
                <button
                  className="btn ghost small"
                  onClick={() => updateRecord(trip.id, { expenses: expenses.filter((x) => x.id !== ex.id) })}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
