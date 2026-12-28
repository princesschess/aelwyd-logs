import { useState, type FormEvent } from "react";
import { GROCERY_AISLES, type Rec } from "../lib/schema";
import { addRecord, clearCheckedGroceries, sendIngredientsToGroceries, updateRecord, useStore } from "../lib/store";
import { DAYS, MONTHS, addDays, fromISO, prettyDate, toISO, today } from "../lib/dates";
import { indexRecords, inArea } from "../lib/queries";
import { go, openRecord, printDoc, startNew, toast } from "../lib/ui";
import { RecordForm } from "../components/Fields";
import { RecordRow } from "../components/Rows";
import { Card, PageHead } from "../components/Page";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "plan", label: "Meal plan" },
  { id: "groceries", label: "Grocery list" },
  { id: "recipes", label: "Recipes" },
  { id: "notes", label: "Notes" },
];

const SLOTS = ["Breakfast", "Lunch", "Dinner"];

function mondayOf(iso: string): string {
  const d = fromISO(iso);
  const diff = (d.getDay() + 6) % 7; // Mon=0 ... Sun=6
  d.setDate(d.getDate() - diff);
  return toISO(d);
}

/** Dedicated Meals & groceries workspace inspired by Paprika, AnyList, Mealie & Plan to Eat. */
export function MealsView({ areaId, tab = "overview" }: { areaId: string; tab?: string }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const mine = inArea(records, idx, areaId);
  const current = TABS.find((t) => t.id === tab) || TABS[0];
  const setTab = (t: string) => go({ page: "space", areaId, tab: t });

  const groceries = records.filter((r) => r.type === "grocery" && (!r.areaId || r.areaId === areaId));
  const recipes = records.filter((r) => r.type === "recipe").sort((a, b) => a.title.localeCompare(b.title));
  const meals = records.filter((r) => r.type === "meal" && (!r.areaId || r.areaId === areaId));

  const t = today();
  const wkStart = mondayOf(t);
  const wkEnd = addDays(wkStart, 6);
  const mealsThisWeek = meals.filter((m) => m.date && String(m.date) >= wkStart && String(m.date) <= wkEnd);
  const needed = groceries.filter((g) => !g.checked);
  const checked = groceries.filter((g) => g.checked);

  return (
    <div className="page">
      <PageHead
        eyebrow="Kitchen workspace"
        title="🥕 Meals & groceries"
        desc="Plan the week, keep your recipe box, and send ingredients straight to your grocery list."
        right={
          <button className="btn" onClick={() => openRecord(areaId)}>
            Edit space
          </button>
        }
      />
      <nav className="tabs">
        {TABS.map((x) => (
          <button key={x.id} className={`tab ${x.id === current.id ? "active" : ""}`} onClick={() => setTab(x.id)}>
            {x.label}
          </button>
        ))}
      </nav>

      {current.id === "overview" && (
        <>
          <div className="stats">
            <button className="card stat" onClick={() => setTab("plan")}><b>{mealsThisWeek.length}</b><span>Meals this week</span></button>
            <button className="card stat" onClick={() => setTab("groceries")}><b>{needed.length}</b><span>To buy</span></button>
            <button className="card stat" onClick={() => setTab("groceries")}><b>{checked.length}</b><span>In cart</span></button>
            <button className="card stat" onClick={() => setTab("recipes")}><b>{recipes.length}</b><span>Saved recipes</span></button>
          </div>
          <div className="grid-2">
            <Card title="Upcoming meals" right={<button className="btn small" onClick={() => setTab("plan")}>Open week</button>}>
              {mealsThisWeek.length === 0 ? (
                <p className="empty">Plan Breakfast, Lunch, or Dinner on the Meal plan tab.</p>
              ) : (
                <div className="list">
                  {[...mealsThisWeek]
                    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
                    .slice(0, 7)
                    .map((m) => (
                      <div className="list-row" key={m.id}>
                        <span className="kind-icon">🍽</span>
                        <div className="main-col">
                          <div className="title" onClick={() => openRecord(m.id)}>{m.title}</div>
                          <div className="sub">{m.slot ? <span className="chip">{String(m.slot)}</span> : null}</div>
                        </div>
                        <span className="when">{prettyDate(String(m.date))}</span>
                      </div>
                    ))}
                </div>
              )}
            </Card>
            <Card title="Shopping list" right={<button className="btn small" onClick={() => setTab("groceries")}>Open list</button>}>
              {needed.length === 0 ? <p className="empty">Your grocery list is empty.</p> : <GroceryRows items={needed.slice(0, 7)} />}
            </Card>
          </div>
        </>
      )}

      {current.id === "plan" && <MealPlanTab areaId={areaId} meals={meals} recipes={recipes} />}
      {current.id === "groceries" && <GroceryTab areaId={areaId} groceries={groceries} />}
      {current.id === "recipes" && <RecipesTab areaId={areaId} recipes={recipes} />}
      {current.id === "notes" && (
        <div className="split">
          <Card title="Add kitchen note">
            <RecordForm type="note" hidden={["areaId", "itemId"]} initial={{ areaId }} onSubmit={(f) => { addRecord("note", { ...f, areaId }); toast("Note saved"); }} />
          </Card>
          <Card title="Saved notes">
            {mine.filter((r) => r.type === "note").length === 0 ? (
              <p className="empty">Save favorite takeout orders, dietary notes, or cooking tips here.</p>
            ) : (
              <div className="list">{mine.filter((r) => r.type === "note").map((r) => <RecordRow key={r.id} rec={r} />)}</div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}

// ---------- Weekly Meal Plan ----------

function MealPlanTab({ areaId, meals, recipes }: { areaId: string; meals: Rec[]; recipes: Rec[] }) {
  const [weekStart, setWeekStart] = useState(() => mondayOf(today()));
  const [adding, setAdding] = useState<{ date: string; slot: string } | null>(null);
  const [mealTitle, setMealTitle] = useState("");
  const [recipeId, setRecipeId] = useState("");

  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const wkMeals = meals.filter((m) => m.date && String(m.date) >= days[0] && String(m.date) <= days[6]);
  const wkRecipes = wkMeals
    .map((m) => recipes.find((r) => r.id === m.recipeId))
    .filter((r): r is Rec => !!r);

  const label = () => {
    const a = fromISO(days[0]);
    const b = fromISO(days[6]);
    return `${MONTHS[a.getMonth()]} ${a.getDate()} – ${a.getMonth() === b.getMonth() ? "" : `${MONTHS[b.getMonth()]} `}${b.getDate()}`;
  };

  const submitMeal = (e: FormEvent) => {
    e.preventDefault();
    if (!adding) return;
    const picked = recipes.find((r) => r.id === recipeId);
    const title = mealTitle.trim() || picked?.title || "";
    if (!title) return;
    addRecord("meal", {
      title,
      date: adding.date,
      slot: adding.slot,
      recipeId: picked?.id,
      areaId,
    });
    setAdding(null);
    setMealTitle("");
    setRecipeId("");
    toast("Meal added");
  };

  return (
    <div className="stack">
      <Card
        title={`Week of ${label()}`}
        right={
          <>
            {wkRecipes.length > 0 && (
              <button
                className="btn small primary"
                onClick={() => {
                  const n = sendIngredientsToGroceries(wkRecipes, areaId);
                  toast(n ? `Added ${n} ingredient${n === 1 ? "" : "s"} to grocery list` : "All ingredients are already on your list");
                }}
              >
                + Send week's ingredients ({wkRecipes.length})
              </button>
            )}
            <button className="btn small" onClick={() => setWeekStart(addDays(weekStart, -7))}>‹</button>
            <button className="btn small" onClick={() => setWeekStart(mondayOf(today()))}>This week</button>
            <button className="btn small" onClick={() => setWeekStart(addDays(weekStart, 7))}>›</button>
          </>
        }
      >
        {adding && (
          <form
            className="row wrap"
            onSubmit={submitMeal}
            style={{ marginBottom: 14, padding: 12, borderRadius: "var(--radius-sm)", background: "var(--surface-2)", gap: 8 }}
          >
            <span className="small" style={{ fontWeight: 600 }}>
              {prettyDate(adding.date)} · {adding.slot}:
            </span>
            <select
              className="input"
              style={{ width: 210, padding: "6px 8px" }}
              value={recipeId}
              onChange={(e) => {
                setRecipeId(e.target.value);
                const r = recipes.find((x) => x.id === e.target.value);
                if (r && !mealTitle) setMealTitle(r.title);
              }}
            >
              <option value="">Pick a recipe (optional)…</option>
              {recipes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title}
                </option>
              ))}
            </select>
            <input
              className="input"
              placeholder="Or type a meal (e.g. Leftovers, Tacos out)…"
              value={mealTitle}
              onChange={(e) => setMealTitle(e.target.value)}
              style={{ flex: 1, minWidth: 180, padding: "6px 10px" }}
              autoFocus
            />
            <button className="btn primary small" type="submit">Add</button>
            <button className="btn small" type="button" onClick={() => setAdding(null)}>Cancel</button>
          </form>
        )}

        <div className="table-wrap">
          <table className="data" style={{ tableLayout: "fixed", minWidth: 760 }}>
            <thead>
              <tr>
                <th style={{ width: 92 }}>Meal</th>
                {days.map((d) => {
                  const dt = fromISO(d);
                  const isToday = d === today();
                  return (
                    <th key={d} style={isToday ? { color: "var(--accent)", fontWeight: 700 } : undefined}>
                      {DAYS[dt.getDay()]} {dt.getDate()}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {SLOTS.map((slot) => (
                <tr key={slot} style={{ cursor: "default" }}>
                  <td style={{ fontWeight: 600, color: "var(--muted)", verticalAlign: "top" }}>{slot}</td>
                  {days.map((d) => {
                    const cell = wkMeals.filter((m) => m.date === d && (m.slot === slot || (!m.slot && slot === "Dinner")));
                    return (
                      <td key={d} style={{ verticalAlign: "top", padding: 6 }}>
                        <div className="stack" style={{ gap: 4 }}>
                          {cell.map((m) => (
                            <button
                              key={m.id}
                              className="cal-ev event"
                              style={{ padding: "4px 6px", fontSize: 12, whiteSpace: "normal", textAlign: "left" }}
                              onClick={() => openRecord(m.id)}
                            >
                              {m.title}
                            </button>
                          ))}
                          <button
                            className="btn ghost small"
                            style={{ padding: "2px 6px", fontSize: 11, opacity: 0.65, alignSelf: "flex-start" }}
                            onClick={() => {
                              setAdding({ date: d, slot });
                              setMealTitle("");
                              setRecipeId("");
                            }}
                          >
                            + Add
                          </button>
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

// ---------- Grocery List ----------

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
  const [name, setName] = useState("");
  const [aisle, setAisle] = useState("Produce");
  const [qty, setQty] = useState("");
  const [store, setStore] = useState("");
  const [storeFilter, setStoreFilter] = useState("all");

  const stores = [...new Set(groceries.map((g) => String(g.store || "")).filter(Boolean))].sort();
  const visible = groceries.filter((g) => storeFilter === "all" || String(g.store || "") === storeFilter);
  const checked = visible.filter((g) => g.checked);
  const byAisle = new Map<string, Rec[]>();
  for (const a of GROCERY_AISLES) {
    const items = visible.filter((g) => !g.checked && String(g.aisle || "Other") === a);
    if (items.length) byAisle.set(a, items);
  }

  const quickAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addRecord("grocery", { title: name.trim(), aisle, quantity: qty.trim() || undefined, store: store.trim() || undefined, checked: false, areaId });
    setName("");
    setQty("");
  };

  return (
    <Card
      title="Grocery list"
      right={
        <>
          {stores.length > 0 && (
            <select className="input" style={{ width: 150, padding: "5px 8px" }} value={storeFilter} onChange={(e) => setStoreFilter(e.target.value)}>
              <option value="all">All stores</option>
              {stores.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          {checked.length > 0 && (
            <button className="btn small" onClick={() => { clearCheckedGroceries(areaId); toast("Cleared checked items"); }}>
              Clear checked ({checked.length})
            </button>
          )}
          {visible.length > 0 && (
            <button className="btn small" onClick={() => printDoc({ kind: "collection", type: "grocery", ids: visible.filter((g) => !g.checked).map((g) => g.id), title: "Grocery list" })}>
              Print
            </button>
          )}
        </>
      }
    >
      <form className="row wrap" onSubmit={quickAdd} style={{ marginBottom: 14, gap: 6 }}>
        <input className="input" placeholder="Quick add item (e.g. Milk, spinach, pasta)…" value={name} onChange={(e) => setName(e.target.value)} style={{ flex: 2, minWidth: 180 }} />
        <select className="input" value={aisle} onChange={(e) => setAisle(e.target.value)} style={{ width: 150 }}>
          {GROCERY_AISLES.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <input className="input" placeholder="Qty" value={qty} onChange={(e) => setQty(e.target.value)} style={{ width: 90 }} />
        <input className="input" placeholder="Store" value={store} onChange={(e) => setStore(e.target.value)} style={{ width: 120 }} />
        <button className="btn primary" type="submit">Add</button>
      </form>

      {visible.length === 0 ? (
        <p className="empty">Your list is empty. Add items above or send ingredients straight from a Recipe or your Meal plan.</p>
      ) : (
        <>
          {[...byAisle.entries()].map(([a, items]) => (
            <div key={a}>
              <div className="group-label" style={{ marginTop: 10 }}>{a}</div>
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
  );
}

// ---------- Recipes ----------

function RecipesTab({ areaId, recipes }: { areaId: string; recipes: Rec[] }) {
  const [q, setQ] = useState("");
  const shown = recipes.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="split">
      <Card title="Add recipe">
        <RecordForm type="recipe" onSubmit={(f) => { addRecord("recipe", f); toast("Recipe saved"); }} />
      </Card>
      <Card title="Recipe box" right={<span>{shown.length} saved</span>}>
        <input className="input" placeholder="Search recipes or ingredients…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
        {shown.length === 0 ? (
          <p className="empty">No recipes saved yet. Put one ingredient per line so you can send them to your grocery list in one click.</p>
        ) : (
          <div className="list">
            {shown.map((r) => (
              <div className="list-row" key={r.id}>
                <span className="kind-icon">🍳</span>
                <div className="main-col">
                  <div className="title" onClick={() => openRecord(r.id)}>{r.title}</div>
                  <div className="sub">
                    {r.category ? <span className="chip">{String(r.category)}</span> : null}
                    {r.prepMinutes ? <span className="chip">{String(r.prepMinutes)} min</span> : null}
                    {r.rating ? <span className="chip accent">{"★".repeat(Math.min(5, Math.max(0, Number(r.rating))))}</span> : null}
                  </div>
                </div>
                {r.ingredients ? (
                  <button
                    className="btn small"
                    onClick={() => {
                      const n = sendIngredientsToGroceries([r], areaId);
                      toast(n ? `Added ${n} ingredient${n === 1 ? "" : "s"} to grocery list` : "Ingredients already on list");
                    }}
                  >
                    + Grocery list
                  </button>
                ) : null}
                <button
                  className="btn small"
                  onClick={() => startNew("meal", { title: r.title, recipeId: r.id, date: today(), slot: "Dinner", areaId })}
                >
                  Plan
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
