import { useState } from "react";
import { COLLECTION_MODULES, TYPES, type Rec } from "../lib/schema";
import { addRecord, useStore, waterPlant } from "../lib/store";
import { daysBetween, prettyDate, today } from "../lib/dates";
import { openRecord, printDoc, toast } from "../lib/ui";
import { RecordForm, SummaryChips } from "../components/Fields";
import { Card, PageHead } from "../components/Page";
import { whenClass } from "../components/Rows";

/** Dedicated screen for optional personal collections: Books, Plants, Recipes, Gifts, Travel, Media. */
export function ModuleView({ moduleId }: { moduleId: string }) {
  const mod = COLLECTION_MODULES.find((m) => m.id === moduleId);
  const records = useStore((s) => s.data.records);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");

  if (!mod) return <p className="empty">Module not found.</p>;
  const def = TYPES[mod.type];
  const all = records.filter((r) => r.type === mod.type);
  const groupKey = def.boardBy;
  const groupField = groupKey ? def.fields.find((f) => f.key === groupKey) : undefined;
  const groupOptions = groupField?.options || [];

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
      <PageHead eyebrow="Personal collection" title={`${mod.icon} ${mod.label}`} desc={mod.desc} />

      <div className="stats">
        {stats.map(([n, label]) => (
          <div key={String(label)} className="card stat" style={{ cursor: "default" }}>
            <b>{n}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>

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
      </div>
    </div>
  );
}

function ModuleRow({ rec, icon }: { rec: Rec; icon: string }) {
  const isPlant = rec.type === "plant";
  const nextWater = isPlant && rec.nextWatering ? String(rec.nextWatering) : undefined;
  return (
    <div className="list-row">
      {isPlant ? (
        <button
          className="check square"
          title="Water today"
          onClick={() => {
            waterPlant(rec.id);
            toast(`Watered ${rec.title}. Next watering updated`);
          }}
        />
      ) : (
        <span className="kind-icon">{icon}</span>
      )}
      <div className="main-col">
        <div className="title" onClick={() => openRecord(rec.id)}>
          {rec.title}
        </div>
        <div className="sub">
          <SummaryChips rec={rec} skip={["nextWatering"]} />
          {rec.type === "book" && rec.lentTo ? <span className="chip warn">Lent to {String(rec.lentTo)}</span> : null}
          {rec.type === "book" && rec.rating ? <span className="chip accent">{"★".repeat(Math.min(5, Math.max(0, Number(rec.rating))))}</span> : null}
          {rec.type === "media" && rec.rating ? <span className="chip accent">{"★".repeat(Math.min(5, Math.max(0, Number(rec.rating))))}</span> : null}
          {rec.type === "recipe" && rec.rating ? <span className="chip accent">{"★".repeat(Math.min(5, Math.max(0, Number(rec.rating))))}</span> : null}
        </div>
      </div>
      {nextWater && <span className={`when ${whenClass(nextWater)}`}>{prettyDate(nextWater)}</span>}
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
        [all.filter((r) => r.nextWatering && daysBetween(t, String(r.nextWatering)) > 0 && daysBetween(t, String(r.nextWatering)) <= 7).length, "Next 7 days"],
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
