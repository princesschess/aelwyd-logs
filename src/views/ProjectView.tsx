import { useState, type FormEvent } from "react";
import {
  PROJECT_PHASES,
  PROJECT_STATUSES,
  QUOTE_STATUSES,
  SHOPPING_STATUSES,
  type ProjectMaterial,
  type ProjectQuote,
  type ProjectStep,
} from "../lib/schema";
import { addRecord, updateRecord, useStore } from "../lib/store";
import { newId } from "../lib/seed";
import { prettyDate, today } from "../lib/dates";
import { indexRecords } from "../lib/queries";
import { go, openRecord, printDoc, toast } from "../lib/ui";
import { Card, PageHead } from "../components/Page";

const money = (v: number) => v.toLocaleString(undefined, { style: "currency", currency: "USD" });

/** Full renovation & home project workspace: budget vs actual, phases/steps, shopping list & paint codes, quotes, and expenses. */
export function ProjectView({ projectId, areaId }: { projectId: string; areaId: string }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const proj = idx.get(projectId);

  const [stepText, setStepText] = useState("");
  const [matName, setMatName] = useState("");
  const [matSpec, setMatSpec] = useState("");
  const [matStore, setMatStore] = useState("");
  const [matQty, setMatQty] = useState("1");
  const [matPrice, setMatPrice] = useState("");

  const [qContractor, setQContractor] = useState("");
  const [qAmount, setQAmount] = useState("");
  const [qIncludes, setQIncludes] = useState("");

  const [expTitle, setExpTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expDate, setExpDate] = useState(today());

  if (!proj) return <p className="empty">Project not found.</p>;

  const room = proj.roomId ? idx.get(String(proj.roomId)) : undefined;
  const contractor = proj.personId ? idx.get(String(proj.personId)) : undefined;

  const steps: ProjectStep[] = Array.isArray(proj.steps) ? (proj.steps as ProjectStep[]) : [];
  const shopping: ProjectMaterial[] = Array.isArray(proj.shoppingList) ? (proj.shoppingList as ProjectMaterial[]) : [];
  const quotes: ProjectQuote[] = Array.isArray(proj.quotes) ? (proj.quotes as ProjectQuote[]) : [];
  const expenses = records
    .filter((r) => r.type === "log" && r.projectId === projectId)
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || b.createdAt.localeCompare(a.createdAt));

  const doneSteps = steps.filter((s) => s.done).length;
  const stepPct = steps.length ? Math.round((doneSteps / steps.length) * 100) : 0;

  const expenseTotal = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const actualSpent = expenseTotal > 0 ? expenseTotal : Number(proj.cost || 0);
  const budget = Number(proj.budget || 0);
  const remaining = budget - actualSpent;
  const budgetPct = budget > 0 ? Math.min(100, Math.round((actualSpent / budget) * 100)) : 0;
  const budgetColor = budget > 0 && actualSpent > budget ? "var(--danger)" : budgetPct >= 85 ? "var(--warn)" : "var(--ok)";

  const matEst = shopping.reduce((s, m) => s + Number(m.qty || 1) * Number(m.unitPrice || 0), 0);

  const addStep = (e: FormEvent) => {
    e.preventDefault();
    if (!stepText.trim()) return;
    const next: ProjectStep = { id: newId("st"), title: stepText.trim(), done: false, phase: String(proj.phase || "") || undefined };
    updateRecord(projectId, { steps: [...steps, next] });
    setStepText("");
  };

  const toggleStep = (id: string) => {
    updateRecord(projectId, { steps: steps.map((s) => (s.id === id ? { ...s, done: !s.done } : s)) });
  };

  const removeStep = (id: string) => {
    updateRecord(projectId, { steps: steps.filter((s) => s.id !== id) });
  };

  const addMaterial = (e: FormEvent) => {
    e.preventDefault();
    if (!matName.trim()) return;
    const next: ProjectMaterial = {
      id: newId("mt"),
      name: matName.trim(),
      spec: matSpec.trim() || undefined,
      store: matStore.trim() || undefined,
      qty: matQty ? Number(matQty) : 1,
      unitPrice: matPrice ? Number(matPrice) : undefined,
      status: "needed",
    };
    updateRecord(projectId, { shoppingList: [...shopping, next] });
    setMatName("");
    setMatSpec("");
    setMatStore("");
    setMatQty("1");
    setMatPrice("");
  };

  const setMatStatus = (id: string, status: ProjectMaterial["status"]) => {
    updateRecord(projectId, { shoppingList: shopping.map((m) => (m.id === id ? { ...m, status } : m)) });
  };

  const removeMat = (id: string) => {
    updateRecord(projectId, { shoppingList: shopping.filter((m) => m.id !== id) });
  };

  const addQuote = (e: FormEvent) => {
    e.preventDefault();
    if (!qContractor.trim() || !qAmount) return;
    const next: ProjectQuote = {
      id: newId("qt"),
      contractor: qContractor.trim(),
      amount: Number(qAmount),
      includes: qIncludes.trim() || undefined,
      status: "pending",
    };
    updateRecord(projectId, { quotes: [...quotes, next] });
    setQContractor("");
    setQAmount("");
    setQIncludes("");
  };

  const setQuoteStatus = (id: string, status: ProjectQuote["status"]) => {
    updateRecord(projectId, { quotes: quotes.map((q) => (q.id === id ? { ...q, status } : q)) });
  };

  const removeQuote = (id: string) => {
    updateRecord(projectId, { quotes: quotes.filter((q) => q.id !== id) });
  };

  const addExpense = (e: FormEvent) => {
    e.preventDefault();
    if (!expTitle.trim() || !expAmount) return;
    addRecord("log", {
      title: expTitle.trim(),
      amount: Number(expAmount),
      date: expDate || today(),
      projectId,
      roomId: proj.roomId,
      areaId,
      tags: ["project"],
    });
    setExpTitle("");
    setExpAmount("");
    toast("Expense logged");
  };

  return (
    <div className="page">
      <PageHead
        eyebrow="Home project"
        title={`🛠 ${proj.title}`}
        desc={
          <span className="row wrap" style={{ gap: 6 }}>
            <button className="chip accent" onClick={() => go({ page: "space", areaId, tab: "history" })}>
              ← Projects & history
            </button>
            {room && (
              <button className="chip" onClick={() => go({ page: "space", areaId, roomId: room.id })}>
                {String(room.icon || "🚪")} {room.title}
              </button>
            )}
            {contractor && (
              <button className="chip" onClick={() => openRecord(contractor.id)}>
                👷 {contractor.title}
              </button>
            )}
            {proj.performedBy ? <span className="chip">{String(proj.performedBy)}</span> : null}
            {proj.startDate ? <span className="chip">Started {prettyDate(String(proj.startDate))}</span> : null}
            {proj.targetDate ? <span className="chip">Target {prettyDate(String(proj.targetDate))}</span> : null}
          </span>
        }
        right={
          <>
            <select
              className="input"
              style={{ width: 140, padding: "7px 10px" }}
              value={String(proj.status || "planning")}
              onChange={(e) => {
                const status = e.target.value;
                updateRecord(projectId, { status, ...(status === "done" && !proj.date ? { date: today(), phase: "Complete" } : {}) });
                toast(`Status: ${status}`);
              }}
            >
              {PROJECT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s[0].toUpperCase() + s.slice(1)}
                </option>
              ))}
            </select>
            <select
              className="input"
              style={{ width: 170, padding: "7px 10px" }}
              value={String(proj.phase || "Planning & quotes")}
              onChange={(e) => updateRecord(projectId, { phase: e.target.value })}
            >
              {PROJECT_PHASES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <button className="btn" onClick={() => printDoc({ kind: "record", id: projectId })}>
              Print
            </button>
            <button className="btn" onClick={() => openRecord(projectId, true)}>
              Edit
            </button>
          </>
        }
      />

      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{budget ? money(budget) : "—"}</b>
          <span>Budget</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b style={budget > 0 && actualSpent > budget ? { color: "var(--danger)" } : undefined}>{money(actualSpent)}</b>
          <span>Actual spent</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b style={budget > 0 && remaining < 0 ? { color: "var(--danger)" } : undefined}>{budget ? money(remaining) : "—"}</b>
          <span>{remaining < 0 ? "Over budget" : "Remaining"}</span>
        </div>
        <div className="card stat" style={{ cursor: "default" }}>
          <b>{steps.length ? `${stepPct}%` : "—"}</b>
          <span>Steps ({doneSteps}/{steps.length})</span>
        </div>
      </div>

      {budget > 0 && (
        <div className="card" style={{ marginBottom: 16, padding: "14px 20px" }}>
          <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
            <span className="small muted">Budget used</span>
            <span className="small" style={{ fontWeight: 600 }}>
              {budgetPct}% ({money(actualSpent)} of {money(budget)})
            </span>
          </div>
          <div className="meter" style={{ height: 10 }}>
            <i style={{ width: `${Math.max(2, budgetPct)}%`, background: budgetColor }} />
          </div>
        </div>
      )}

      <div className="split" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 16 }}>
        <Card title="Steps & checklist" right={<span>{doneSteps}/{steps.length} done</span>}>
          <form className="row" onSubmit={addStep} style={{ marginBottom: 12 }}>
            <input className="input" placeholder="Add a step (e.g. Prep walls, order tile)…" value={stepText} onChange={(e) => setStepText(e.target.value)} />
            <button className="btn primary" type="submit">
              Add
            </button>
          </form>
          {steps.length === 0 ? (
            <p className="empty">Break the project into small steps so nothing gets skipped.</p>
          ) : (
            <div className="list">
              {steps.map((s) => (
                <div className="list-row" key={s.id}>
                  <button className={`check square ${s.done ? "done" : ""}`} onClick={() => toggleStep(s.id)}>
                    {s.done ? "✓" : ""}
                  </button>
                  <div className="main-col" style={s.done ? { textDecoration: "line-through", opacity: 0.55 } : undefined}>
                    {s.title}
                  </div>
                  <button className="btn ghost small" onClick={() => removeStep(s.id)} title="Remove">
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Expenses & payments" right={<span>{money(expenseTotal)} logged</span>}>
          <form className="row wrap" onSubmit={addExpense} style={{ marginBottom: 12, gap: 6 }}>
            <input className="input" placeholder="What was paid?" value={expTitle} onChange={(e) => setExpTitle(e.target.value)} style={{ flex: 1, minWidth: 140 }} />
            <input className="input" type="number" step="0.01" placeholder="$" value={expAmount} onChange={(e) => setExpAmount(e.target.value)} style={{ width: 90 }} />
            <input className="input" type="date" value={expDate} onChange={(e) => setExpDate(e.target.value)} style={{ width: 138 }} />
            <button className="btn primary" type="submit">
              Log
            </button>
          </form>
          {expenses.length === 0 ? (
            <p className="empty">Logged expenses also appear on your main Timeline and automatically update Actual Spent.</p>
          ) : (
            <div className="list">
              {expenses.map((ex) => (
                <div className="list-row" key={ex.id}>
                  <span className="kind-icon">💵</span>
                  <div className="main-col title" onClick={() => openRecord(ex.id)}>
                    {ex.title}
                  </div>
                  <b>{money(Number(ex.amount || 0))}</b>
                  <span className="when">{prettyDate(String(ex.date || ""))}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Materials, shopping list & finishes" right={matEst > 0 ? <span>{money(matEst)} est.</span> : undefined}>
        {proj.paintCodes ? (
          <div style={{ marginBottom: 14, padding: "10px 12px", borderRadius: "var(--radius-sm)", background: "var(--surface-2)" }}>
            <span className="small muted">🎨 Paint codes & finishes: </span>
            <b style={{ fontWeight: 600 }}>{String(proj.paintCodes)}</b>
          </div>
        ) : null}
        <form className="row wrap" onSubmit={addMaterial} style={{ marginBottom: 12, gap: 6 }}>
          <input className="input" placeholder="Material / fixture" value={matName} onChange={(e) => setMatName(e.target.value)} style={{ flex: 2, minWidth: 150 }} />
          <input className="input" placeholder="SKU / size / code" value={matSpec} onChange={(e) => setMatSpec(e.target.value)} style={{ flex: 1, minWidth: 120 }} />
          <input className="input" placeholder="Store" value={matStore} onChange={(e) => setMatStore(e.target.value)} style={{ width: 120 }} />
          <input className="input" type="number" step="0.01" placeholder="Qty" value={matQty} onChange={(e) => setMatQty(e.target.value)} style={{ width: 68 }} />
          <input className="input" type="number" step="0.01" placeholder="Unit $" value={matPrice} onChange={(e) => setMatPrice(e.target.value)} style={{ width: 84 }} />
          <button className="btn primary" type="submit">
            Add
          </button>
        </form>
        {shopping.length === 0 ? (
          <p className="empty">Track tile, paint, fixtures, SKUs, store, and delivery status here.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Spec / SKU</th>
                  <th>Store</th>
                  <th>Qty</th>
                  <th>Est. total</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shopping.map((m) => (
                  <tr key={m.id} style={{ cursor: "default" }}>
                    <td>{m.name}</td>
                    <td className="muted">{m.spec || "—"}</td>
                    <td className="muted">{m.store || "—"}</td>
                    <td>{m.qty ?? 1}</td>
                    <td>{m.unitPrice !== undefined ? money((m.qty ?? 1) * m.unitPrice) : "—"}</td>
                    <td>
                      <select
                        className="input"
                        style={{ width: 118, padding: "4px 6px", fontSize: 12 }}
                        value={m.status}
                        onChange={(e) => setMatStatus(m.id, e.target.value as ProjectMaterial["status"])}
                      >
                        {SHOPPING_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st[0].toUpperCase() + st.slice(1)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <button className="btn ghost small" onClick={() => removeMat(m.id)}>
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div style={{ height: 16 }} />

      <div className="split" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <Card title="Contractor quotes / bids">
          <form className="row wrap" onSubmit={addQuote} style={{ marginBottom: 12, gap: 6 }}>
            <input className="input" placeholder="Contractor / DIY" value={qContractor} onChange={(e) => setQContractor(e.target.value)} style={{ flex: 1, minWidth: 120 }} />
            <input className="input" type="number" step="0.01" placeholder="$" value={qAmount} onChange={(e) => setQAmount(e.target.value)} style={{ width: 92 }} />
            <input className="input" placeholder="Includes…" value={qIncludes} onChange={(e) => setQIncludes(e.target.value)} style={{ flex: 1, minWidth: 120 }} />
            <button className="btn primary" type="submit">
              Add
            </button>
          </form>
          {quotes.length === 0 ? (
            <p className="empty">Compare contractor estimates side-by-side before hiring.</p>
          ) : (
            <div className="list">
              {quotes.map((q) => (
                <div className="list-row" key={q.id}>
                  <div className="main-col">
                    <div style={{ fontWeight: 500 }}>{q.contractor}</div>
                    {q.includes && <div className="small muted">{q.includes}</div>}
                  </div>
                  <b>{money(q.amount)}</b>
                  <select
                    className="input"
                    style={{ width: 108, padding: "4px 6px", fontSize: 12 }}
                    value={q.status}
                    onChange={(e) => setQuoteStatus(q.id, e.target.value as ProjectQuote["status"])}
                  >
                    {QUOTE_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st[0].toUpperCase() + st.slice(1)}
                      </option>
                    ))}
                  </select>
                  <button className="btn ghost small" onClick={() => removeQuote(q.id)}>
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card title="Project notes">
          {proj.notes ? (
            <p style={{ margin: 0, whiteSpace: "pre-wrap", lineHeight: 1.55 }}>{String(proj.notes)}</p>
          ) : (
            <p className="empty">Add measurements, inspiration links, or permit numbers via Edit.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
