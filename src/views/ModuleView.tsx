import { useState, type FormEvent } from "react";
import {
  COLLECTION_MODULES,
  GIFT_STATUSES,
  TYPES,
  type Rec,
  type TripPackingItem,
  type TripStop,
} from "../lib/schema";
import { addRecord, fertilizePlant, sendIngredientsToGroceries, updateRecord, useStore, waterPlant } from "../lib/store";
import { newId } from "../lib/seed";
import { daysBetween, prettyDate, today } from "../lib/dates";
import { openRecord, printDoc, startNew, toast } from "../lib/ui";
import { RecordForm, SummaryChips } from "../components/Fields";
import { Card, PageHead } from "../components/Page";
import { whenClass } from "../components/Rows";
import { BooksView } from "./BooksView";
import { PlantsView } from "./PlantsView";

/** Dedicated screens for personal collections: Books, Plants, Recipes, Gifts, Travel, Media. */
export function ModuleView({ moduleId }: { moduleId: string }) {
  const mod = COLLECTION_MODULES.find((m) => m.id === moduleId);
  const records = useStore((s) => s.data.records);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [view, setView] = useState<"list" | "board">("list");

  if (!mod) return <p className="empty">Module not found.</p>;
  if (mod.type === "book") return <BooksView />;
  if (mod.type === "plant") return <PlantsView />;
  const def = TYPES[mod.type];
  const all = records.filter((r) => r.type === mod.type);
  const groupKey = def.boardBy;
  const groupField = groupKey ? def.fields.find((f) => f.key === groupKey) : undefined;
  const groupOptions = groupField?.options || [];
  const hasBoard = mod.type === "gift" || mod.type === "trip" || mod.type === "media";

  const filtered = all
    .filter((r) => filter === "all" || (groupKey && String(r[groupKey] || "") === filter))
    .filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      if (mod.type === "plant") return String(a.nextWatering || "9999").localeCompare(String(b.nextWatering || "9999"));
      return a.title.localeCompare(b.title);
    });

  const stats = buildStats(mod.type, all);

  return (
    <div className="page">
      <PageHead
        eyebrow="Personal collection"
        title={`${mod.icon} ${mod.label}`}
        desc={mod.desc}
        right={
          hasBoard ? (
            <div className="seg">
              <button className={view === "list" ? "on" : ""} onClick={() => setView("list")}>List</button>
              <button className={view === "board" ? "on" : ""} onClick={() => setView("board")}>Board</button>
            </div>
          ) : undefined
        }
      />

      <div className="stats">
        {stats.map(([n, label]) => (
          <div key={String(label)} className="card stat" style={{ cursor: "default" }}>
            <b>{n}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>

      {hasBoard && view === "board" && groupKey ? (
        <>
          <div className="row" style={{ marginBottom: 14 }}>
            <input className="input" placeholder={`Search ${def.plural.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
            <button className="btn primary" style={{ marginLeft: "auto" }} onClick={() => startNew(mod.type, {})}>
              + Add {def.label.toLowerCase()}
            </button>
          </div>
          <div className="board">
            {groupOptions.map((opt) => {
              const items = filtered.filter((r) => String(r[groupKey] || "") === opt);
              return (
                <div key={opt} className="board-col">
                  <h3>{opt} · {items.length}</h3>
                  {items.map((r) => (
                    <div key={r.id} className="card board-card" onClick={() => openRecord(r.id)}>
                      <div style={{ fontWeight: 600, marginBottom: 4 }}>{r.title}</div>
                      <div className="row wrap" style={{ gap: 4 }}>
                        {r.author ? <span className="chip">{String(r.author)}</span> : null}
                        {r.recipient ? <span className="chip">{String(r.recipient)}</span> : null}
                        {r.progress ? <span className="chip">{String(r.progress)}</span> : null}
                        {r.price !== undefined ? <span className="chip">${Number(r.price).toLocaleString()}</span> : null}
                        {r.rating ? <span className="chip accent">{"★".repeat(Math.min(5, Math.max(0, Number(r.rating))))}</span> : null}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      ) : (
        <div className="split">
          <Card title={`Add ${def.label.toLowerCase()}`}>
            <RecordForm
              type={mod.type}
              onSubmit={(f) => {
                addRecord(mod.type, f);
                toast(`${def.label} saved`);
              }}
            />
          </Card>

          {mod.type === "trip" ? (
            <TripsList trips={filtered} q={q} setQ={setQ} filter={filter} setFilter={setFilter} groupOptions={groupOptions} all={all} groupKey={groupKey!} />
          ) : (
            <Card
              title={`Saved ${def.plural.toLowerCase()}`}
              right={
                <>
                  <span>{filtered.length} shown</span>
                  {all.length > 0 && (
                    <button
                      className="btn small"
                      onClick={() => printDoc({ kind: "collection", type: mod.type, ids: filtered.map((r) => r.id), title: mod.label })}
                    >
                      Print
                    </button>
                  )}
                </>
              }
            >
              <div className="row wrap" style={{ marginBottom: 12 }}>
                <input
                  className="input"
                  placeholder={`Search ${def.plural.toLowerCase()}…`}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  style={{ flex: 1, minWidth: 160 }}
                />
                {groupOptions.length > 0 && (
                  <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 170 }}>
                    <option value="all">All ({all.length})</option>
                    {groupOptions.map((o) => (
                      <option key={o} value={o}>
                        {o[0].toUpperCase() + o.slice(1)} ({all.filter((r) => String(r[groupKey!] || "") === o).length})
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {filtered.length === 0 ? (
                <p className="empty">No {def.plural.toLowerCase()} here yet. Add one on the left to start your collection.</p>
              ) : (
                <div className="list">
                  {filtered.map((r) => (
                    <ModuleRow key={r.id} rec={r} icon={mod.icon} />
                  ))}
                </div>
              )}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function ModuleRow({ rec, icon }: { rec: Rec; icon: string }) {
  const isPlant = rec.type === "plant";
  const nextWater = isPlant && rec.nextWatering ? String(rec.nextWatering) : undefined;
  const pages = Number(rec.pages || 0);
  const curPage = Number(rec.currentPage || 0);
  const bookPct = rec.type === "book" && pages > 0 ? Math.min(100, Math.round((curPage / pages) * 100)) : undefined;

  const advanceGift = () => {
    const idx = GIFT_STATUSES.indexOf(String(rec.status || "idea"));
    const next = GIFT_STATUSES[Math.min(GIFT_STATUSES.length - 1, idx + 1)];
    updateRecord(rec.id, { status: next });
    toast(`Marked ${next}`);
  };

  return (
    <div className="list-row" style={{ flexWrap: "wrap" }}>
      {isPlant ? (
        <button
          className="check square"
          title="Water today"
          onClick={() => {
            waterPlant(rec.id);
            toast(`Watered ${rec.title}`);
          }}
        />
      ) : (
        <span className="kind-icon">{rec.favorite ? "⭐" : icon}</span>
      )}
      <div className="main-col" style={{ minWidth: 160 }}>
        <div className="title" onClick={() => openRecord(rec.id)}>
          {rec.title}
        </div>
        <div className="sub">
          <SummaryChips rec={rec} skip={["nextWatering", "health"]} />
          {rec.type === "book" && rec.lentTo ? <span className="chip warn">Lent to {String(rec.lentTo)}</span> : null}
          {rec.type === "plant" && rec.health ? (
            <span className={`chip ${rec.health === "thriving" ? "ok" : rec.health === "pest issue" ? "danger" : rec.health === "needs care" ? "warn" : ""}`}>
              {String(rec.health)}
            </span>
          ) : null}
          {(rec.type === "book" || rec.type === "media" || rec.type === "recipe") && rec.rating ? (
            <span className="chip accent">{"★".repeat(Math.min(5, Math.max(0, Number(rec.rating))))}</span>
          ) : null}
        </div>
        {bookPct !== undefined && rec.status === "reading" && (
          <div className="row" style={{ gap: 8, marginTop: 6, maxWidth: 260 }}>
            <div className="meter" style={{ flex: 1, marginTop: 0 }}><i style={{ width: `${Math.max(2, bookPct)}%`, background: "var(--accent)" }} /></div>
            <span className="small muted">{curPage}/{pages} ({bookPct}%)</span>
          </div>
        )}
      </div>
      <div className="row" style={{ gap: 5 }}>
        {isPlant && (
          <button
            className="btn small"
            title="Log fertilization today"
            onClick={() => {
              fertilizePlant(rec.id);
              toast(`Fertilized ${rec.title}`);
            }}
          >
            🧪 Fertilize
          </button>
        )}
        {rec.type === "book" && rec.lentTo ? (
          <button className="btn small" onClick={() => { updateRecord(rec.id, { lentTo: undefined }); toast("Marked returned"); }}>
            Returned
          </button>
        ) : null}
        {rec.type === "book" && rec.status === "reading" && (
          <button className="btn small" onClick={() => { updateRecord(rec.id, { status: "finished", dateFinished: today(), ...(pages ? { currentPage: pages } : {}) }); toast("Finished!"); }}>
            Finish
          </button>
        )}
        {rec.type === "media" && rec.status !== "finished" && (
          <button className="btn small" onClick={() => { updateRecord(rec.id, { status: "finished", dateFinished: today() }); toast("Finished!"); }}>
            Finish
          </button>
        )}
        {rec.type === "gift" && rec.status !== "given" && (
          <button className="btn small" onClick={advanceGift}>
            Next step →
          </button>
        )}
        {rec.type === "recipe" && rec.ingredients ? (
          <button
            className="btn small"
            onClick={() => {
              const n = sendIngredientsToGroceries([rec]);
              toast(n ? `Added ${n} ingredient${n === 1 ? "" : "s"} to grocery list` : "Ingredients already on list");
            }}
          >
            + Grocery list
          </button>
        ) : null}
        {rec.type === "recipe" && (
          <button className="btn small" onClick={() => startNew("meal", { title: rec.title, recipeId: rec.id, date: today(), slot: "Dinner", areaId: "area_meals" })}>
            Plan
          </button>
        )}
        {nextWater && <span className={`when ${whenClass(nextWater)}`}>{prettyDate(nextWater)}</span>}
      </div>
    </div>
  );
}

// ---------- Travel trips with packing list & itinerary ----------

function TripsList({
  trips,
  q,
  setQ,
  filter,
  setFilter,
  groupOptions,
  all,
  groupKey,
}: {
  trips: Rec[];
  q: string;
  setQ: (v: string) => void;
  filter: string;
  setFilter: (v: string) => void;
  groupOptions: string[];
  all: Rec[];
  groupKey: string;
}) {
  const [packText, setPackText] = useState<Record<string, string>>({});
  const [stopTitle, setStopTitle] = useState<Record<string, string>>({});
  const [stopConf, setStopConf] = useState<Record<string, string>>({});

  return (
    <div className="stack">
      <div className="row wrap">
        <input className="input" placeholder="Search trips…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
        <select className="input" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ width: 170 }}>
          <option value="all">All ({all.length})</option>
          {groupOptions.map((o) => (
            <option key={o} value={o}>{o[0].toUpperCase() + o.slice(1)} ({all.filter((r) => String(r[groupKey] || "") === o).length})</option>
          ))}
        </select>
      </div>
      {trips.length === 0 && (
        <Card title="Trips & places">
          <p className="empty">Add a trip or dream destination on the left to track its packing list, itinerary, confirmations, and budget.</p>
        </Card>
      )}
      {trips.map((trip) => {
        const packing: TripPackingItem[] = Array.isArray(trip.packingList) ? (trip.packingList as TripPackingItem[]) : [];
        const stops: TripStop[] = Array.isArray(trip.itinerary) ? (trip.itinerary as TripStop[]) : [];
        const packedCount = packing.filter((p) => p.packed).length;
        const addPack = (e: FormEvent) => {
          e.preventDefault();
          const name = (packText[trip.id] || "").trim();
          if (!name) return;
          updateRecord(trip.id, { packingList: [...packing, { id: newId("pk"), name, packed: false }] });
          setPackText((p) => ({ ...p, [trip.id]: "" }));
        };
        const addStop = (e: FormEvent) => {
          e.preventDefault();
          const title = (stopTitle[trip.id] || "").trim();
          if (!title) return;
          updateRecord(trip.id, { itinerary: [...stops, { id: newId("it"), title, confirmation: (stopConf[trip.id] || "").trim() || undefined }] });
          setStopTitle((p) => ({ ...p, [trip.id]: "" }));
          setStopConf((p) => ({ ...p, [trip.id]: "" }));
        };
        return (
          <Card key={trip.id} title={`✈️ ${trip.title}`} right={<button className="btn small" onClick={() => openRecord(trip.id, true)}>Edit</button>}>
            <div className="row wrap" style={{ gap: 6, marginBottom: 10 }}>
              {trip.status ? <span className={`chip ${trip.status === "booked" ? "accent" : trip.status === "visited" ? "ok" : ""}`}>{String(trip.status)}</span> : null}
              {trip.startDate ? <span className="chip">{prettyDate(String(trip.startDate))}{trip.endDate ? ` – ${prettyDate(String(trip.endDate))}` : ""}</span> : null}
              {trip.budget ? <span className="chip">${Number(trip.budget).toLocaleString()}</span> : null}
            </div>

            <div className="group-label" style={{ marginTop: 6 }}>Itinerary & confirmations</div>
            {stops.length > 0 && (
              <div className="list" style={{ marginBottom: 6 }}>
                {stops.map((s) => (
                  <div className="list-row" key={s.id} style={{ padding: "4px 2px" }}>
                    <div className="main-col small">
                      <b>{s.title}</b>
                      {s.confirmation && <span className="muted"> · Conf #{s.confirmation}</span>}
                    </div>
                    <button className="btn ghost small" onClick={() => updateRecord(trip.id, { itinerary: stops.filter((x) => x.id !== s.id) })}>✕</button>
                  </div>
                ))}
              </div>
            )}
            <form className="row wrap" onSubmit={addStop} style={{ gap: 6, marginBottom: 12 }}>
              <input className="input" style={{ flex: 2, minWidth: 140, padding: "5px 8px", fontSize: 12 }} placeholder="Flight, hotel, museum, dinner…" value={stopTitle[trip.id] || ""} onChange={(e) => setStopTitle((p) => ({ ...p, [trip.id]: e.target.value }))} />
              <input className="input" style={{ flex: 1, minWidth: 100, padding: "5px 8px", fontSize: 12 }} placeholder="Conf #" value={stopConf[trip.id] || ""} onChange={(e) => setStopConf((p) => ({ ...p, [trip.id]: e.target.value }))} />
              <button className="btn small" type="submit">+ Add</button>
            </form>

            <div className="group-label">Packing list ({packedCount}/{packing.length})</div>
            {packing.map((pk) => (
              <div className="row" key={pk.id} style={{ gap: 8, padding: "3px 0" }}>
                <button
                  className={`check square ${pk.packed ? "done" : ""}`}
                  style={{ width: 16, height: 16, fontSize: 11 }}
                  onClick={() => updateRecord(trip.id, { packingList: packing.map((x) => (x.id === pk.id ? { ...x, packed: !x.packed } : x)) })}
                >
                  {pk.packed ? "✓" : ""}
                </button>
                <span className="small" style={pk.packed ? { textDecoration: "line-through", opacity: 0.55 } : undefined}>{pk.name}</span>
                <button className="btn ghost small" style={{ marginLeft: "auto" }} onClick={() => updateRecord(trip.id, { packingList: packing.filter((x) => x.id !== pk.id) })}>✕</button>
              </div>
            ))}
            <form className="row" onSubmit={addPack} style={{ gap: 6, marginTop: 6 }}>
              <input className="input" style={{ padding: "5px 8px", fontSize: 12 }} placeholder="Add packing item (e.g. Passport, charger)…" value={packText[trip.id] || ""} onChange={(e) => setPackText((p) => ({ ...p, [trip.id]: e.target.value }))} />
              <button className="btn small" type="submit">+</button>
            </form>
          </Card>
        );
      })}
    </div>
  );
}

function buildStats(type: Rec["type"], all: Rec[]): [string | number, string][] {
  const t = today();
  switch (type) {
    case "book":
      return [
        [all.length, "Books"],
        [all.filter((r) => r.status === "reading").length, "Reading now"],
        [all.filter((r) => r.status === "finished").length, "Finished"],
        [all.filter((r) => r.lentTo).length, "Lent out"],
      ];
    case "plant":
      return [
        [all.length, "Plants"],
        [all.filter((r) => r.nextWatering && daysBetween(t, String(r.nextWatering)) < 0).length, "Overdue watering"],
        [all.filter((r) => r.nextWatering === t).length, "Water today"],
        [all.filter((r) => r.health === "needs care" || r.health === "pest issue").length, "Need attention"],
      ];
    case "recipe":
      return [
        [all.length, "Recipes"],
        [all.filter((r) => r.category === "Dinner").length, "Dinners"],
        [all.filter((r) => r.category === "Baking" || r.category === "Dessert").length, "Baking & sweets"],
        [all.filter((r) => Number(r.rating) >= 5).length, "5-star favorites"],
      ];
    case "gift": {
      const total = all.filter((r) => r.status !== "given").reduce((s, r) => s + Number(r.price || 0), 0);
      return [
        [all.length, "Gift ideas"],
        [all.filter((r) => r.status === "idea").length, "Ideas"],
        [all.filter((r) => r.status === "bought" || r.status === "wrapped").length, "Ready to give"],
        [total ? `$${total.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : "$0", "Planned spend"],
      ];
    }
    case "trip":
      return [
        [all.length, "Places"],
        [all.filter((r) => r.status === "wishlist").length, "Wishlist"],
        [all.filter((r) => r.status === "planning" || r.status === "booked").length, "Upcoming"],
        [all.filter((r) => r.status === "visited").length, "Visited"],
      ];
    case "media":
      return [
        [all.length, "Titles"],
        [all.filter((r) => r.status === "backlog").length, "Backlog"],
        [all.filter((r) => r.status === "in progress").length, "In progress"],
        [all.filter((r) => r.status === "finished").length, "Finished"],
      ];
    default:
      return [[all.length, "Saved"]];
  }
}
