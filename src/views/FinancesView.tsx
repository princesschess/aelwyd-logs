import { useState } from "react";
import type { Rec } from "../lib/schema";
import { addRecord, markBillPaid, reopenBill, useStore } from "../lib/store";
import { addDays, daysBetween, prettyDate, today } from "../lib/dates";
import { indexRecords, inArea, monthlyBillEstimate } from "../lib/queries";
import { repeatText } from "../lib/format";
import { go, openRecord, printDoc, toast } from "../lib/ui";
import { RecordForm } from "../components/Fields";
import { Card, PageHead } from "../components/Page";
import { MonthCalendar } from "./CalendarView";
import { whenClass } from "../components/Rows";

const money = (v: number) => v.toLocaleString(undefined, { style: "currency", currency: "USD" });

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "bills", label: "Bills & subscriptions" },
  { id: "calendar", label: "Calendar" },
  { id: "payments", label: "Payment history" },
  { id: "notes", label: "Notes" },
  { id: "people", label: "Contacts" },
];

/** Dedicated workspace for Bills & finances. */
export function FinancesView({ areaId, tab = "overview" }: { areaId: string; tab?: string }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const area = idx.get(areaId);
  const mine = inArea(records, idx, areaId);
  const current = TABS.find((t) => t.id === tab) || TABS[0];
  const setTab = (id: string) => go({ page: "space", areaId, tab: id });

  return (
    <div className="page">
      <PageHead
        eyebrow="Money & recurring bills"
        title={`${String(area?.icon || "💰")} ${area?.title || "Bills & finances"}`}
        desc="Track bills, subscriptions, autopay schedules, and payment history."
        right={
          <button className="btn" onClick={() => area && openRecord(area.id)}>
            Edit space
          </button>
        }
      />
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${t.id === current.id ? "active" : ""}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      {current.id === "overview" && <Overview mine={mine} setTab={setTab} />}
      {current.id === "bills" && <BillsTab areaId={areaId} mine={mine} />}
      {current.id === "calendar" && <MonthCalendar records={mine} defaults={{ areaId }} />}
      {current.id === "payments" && <PaymentsTab areaId={areaId} mine={mine} />}
      {current.id === "notes" && <SimpleTypeTab type="note" areaId={areaId} mine={mine} addTitle="Add note" listTitle="Saved notes" />}
      {current.id === "people" && <SimpleTypeTab type="person" areaId={areaId} mine={mine} addTitle="Add contact" listTitle="Banks, insurers & providers" />}
    </div>
  );
}

function Overview({ mine, setTab }: { mine: Rec[]; setTab: (t: string) => void }) {
  const t = today();
  const bills = mine.filter((r) => r.type === "bill" && !r.paid);
  const monthlyEst = bills.reduce((sum, b) => sum + monthlyBillEstimate(b), 0);
  const dueSoon = bills.filter((b) => b.due && String(b.due) >= t && String(b.due) <= addDays(t, 30));
  const dueSoonTotal = dueSoon.reduce((sum, b) => sum + Number(b.amount || 0), 0);
  const overdue = bills.filter((b) => b.due && daysBetween(t, String(b.due)) < 0);
  const autopayCount = bills.filter((b) => b.autopay).length;

  const upcoming = [...bills].sort((a, b) => String(a.due || "9999").localeCompare(String(b.due || "9999"))).slice(0, 7);
  const payments = mine
    .filter((r) => r.type === "log")
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const byCategory = new Map<string, number>();
  for (const b of bills) {
    const cat = String(b.category || "Other");
    byCategory.set(cat, (byCategory.get(cat) || 0) + monthlyBillEstimate(b));
  }
  const catRows = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  const maxCat = catRows[0]?.[1] || 1;

  return (
    <>
      <div className="stats">
        <button className="card stat" onClick={() => setTab("bills")}>
          <b>{money(monthlyEst)}</b>
          <span>Est. per month</span>
        </button>
        <button className="card stat" onClick={() => setTab("bills")}>
          <b>{money(dueSoonTotal)}</b>
          <span>Due next 30 days ({dueSoon.length})</span>
        </button>
        <button className="card stat" onClick={() => setTab("bills")}>
          <b style={overdue.length ? { color: "var(--danger)" } : undefined}>{overdue.length}</b>
          <span>Overdue bills</span>
        </button>
        <button className="card stat" onClick={() => setTab("bills")}>
          <b>
            {autopayCount} / {bills.length}
          </b>
          <span>On autopay</span>
        </button>
      </div>

      <div className="grid-2" style={{ marginBottom: 16 }}>
        <Card title="Upcoming & overdue" right={<button className="btn small" onClick={() => setTab("bills")}>All bills</button>}>
          {upcoming.length === 0 ? (
            <p className="empty">No active bills yet. Add your recurring bills and subscriptions to see what's coming up.</p>
          ) : (
            <div className="list">
              {upcoming.map((b) => (
                <BillRow key={b.id} bill={b} />
              ))}
            </div>
          )}
        </Card>

        <Card title="Monthly breakdown by category">
          {catRows.length === 0 ? (
            <p className="empty">Add recurring bills to see your monthly spending breakdown.</p>
          ) : (
            <div className="stack" style={{ gap: 12 }}>
              {catRows.map(([cat, amt]) => (
                <div key={cat}>
                  <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                    <span>{cat}</span>
                    <b>{money(amt)}/mo</b>
                  </div>
                  <div className="meter">
                    <i style={{ width: `${Math.max(4, (amt / maxCat) * 100)}%`, background: "var(--accent)" }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card title="Recent payments" right={<button className="btn small" onClick={() => setTab("payments")}>Payment history</button>}>
        {payments.length === 0 ? (
          <p className="empty">Click "Mark paid" on any bill to log a payment here.</p>
        ) : (
          <div className="list">
            {payments.map((p) => (
              <div className="list-row" key={p.id}>
                <span className="kind-icon">💵</span>
                <div className="main-col title" onClick={() => openRecord(p.id)}>
                  {p.title}
                </div>
                {p.amount !== undefined ? <span className="chip">{money(Number(p.amount))}</span> : null}
                <span className="when">{prettyDate(String(p.date || ""))}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

function BillRow({ bill }: { bill: Rec }) {
  const paid = !!bill.paid;
  return (
    <div className="list-row">
      <button
        className={`check square ${paid ? "done" : ""}`}
        title={paid ? "Mark unpaid" : "Mark paid today"}
        onClick={() => {
          if (paid) reopenBill(bill.id);
          else {
            markBillPaid(bill.id);
            toast(bill.repeatEvery ? `Paid ${bill.title}. Next due date updated` : `Paid ${bill.title}. Logged to history`);
          }
        }}
      >
        {paid ? "✓" : ""}
      </button>
      <div className="main-col">
        <div className="title" onClick={() => openRecord(bill.id)} style={paid ? { textDecoration: "line-through", opacity: 0.6 } : undefined}>
          {bill.title}
        </div>
        <div className="sub">
          {bill.category ? <span className="chip">{String(bill.category)}</span> : null}
          {bill.repeatEvery ? <span className="chip">↻ {repeatText(bill.repeatEvery, bill.repeatUnit)}</span> : <span className="chip">One-time</span>}
          {bill.autopay ? <span className="chip ok">Autopay</span> : null}
          {bill.account ? <span className="chip">{String(bill.account)}</span> : null}
        </div>
      </div>
      <div style={{ textAlign: "right" }}>
        {bill.amount !== undefined ? <div style={{ fontWeight: 600 }}>{money(Number(bill.amount))}</div> : null}
        {!paid && bill.due ? <div className={`when ${whenClass(String(bill.due))}`}>{prettyDate(String(bill.due))}</div> : null}
      </div>
    </div>
  );
}

function BillsTab({ areaId, mine }: { areaId: string; mine: Rec[] }) {
  const t = today();
  const bills = mine.filter((r) => r.type === "bill");
  const overdue = bills.filter((b) => !b.paid && b.due && daysBetween(t, String(b.due)) < 0).sort((a, b) => String(a.due).localeCompare(String(b.due)));
  const manual = bills.filter((b) => !b.paid && !b.autopay && (!b.due || String(b.due) >= t)).sort((a, b) => String(a.due || "9999").localeCompare(String(b.due || "9999")));
  const autopay = bills.filter((b) => !b.paid && b.autopay && (!b.due || String(b.due) >= t)).sort((a, b) => String(a.due || "9999").localeCompare(String(b.due || "9999")));
  const paid = bills.filter((b) => b.paid);

  return (
    <div className="split">
      <Card title="Add bill or subscription">
        <RecordForm
          type="bill"
          hidden={["areaId"]}
          initial={{ areaId }}
          onSubmit={(f) => {
            addRecord("bill", { ...f, areaId });
            toast("Bill saved");
          }}
        />
      </Card>
      <Card
        title="Saved bills"
        right={
          <>
            <span>{bills.length} saved</span>
            {bills.length > 0 && (
              <button className="btn small" onClick={() => printDoc({ kind: "collection", type: "bill", ids: bills.map((b) => b.id), title: "Bills & subscriptions" })}>
                Print
              </button>
            )}
          </>
        }
      >
        {bills.length === 0 ? (
          <p className="empty">No bills yet. Add your utilities, rent/mortgage, insurance, and subscriptions on the left.</p>
        ) : (
          <>
            {overdue.length > 0 && (
              <>
                <div className="group-label danger" style={{ marginTop: 4 }}>Overdue</div>
                <div className="list">{overdue.map((b) => <BillRow key={b.id} bill={b} />)}</div>
              </>
            )}
            {manual.length > 0 && (
              <>
                <div className="group-label">Manual payments</div>
                <div className="list">{manual.map((b) => <BillRow key={b.id} bill={b} />)}</div>
              </>
            )}
            {autopay.length > 0 && (
              <>
                <div className="group-label">Autopay</div>
                <div className="list">{autopay.map((b) => <BillRow key={b.id} bill={b} />)}</div>
              </>
            )}
            {paid.length > 0 && (
              <>
                <div className="group-label">Paid (one-time)</div>
                <div className="list">{paid.map((b) => <BillRow key={b.id} bill={b} />)}</div>
              </>
            )}
          </>
        )}
      </Card>
    </div>
  );
}

function PaymentsTab({ areaId, mine }: { areaId: string; mine: Rec[] }) {
  const [q, setQ] = useState("");
  const logs = mine
    .filter((r) => r.type === "log")
    .filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")) || b.createdAt.localeCompare(a.createdAt));
  const total = logs.reduce((s, l) => s + Number(l.amount || 0), 0);

  return (
    <div className="split">
      <Card title="Log a payment">
        <RecordForm
          type="log"
          hidden={["areaId", "itemId", "roomId"]}
          initial={{ areaId, date: today(), tags: ["bill"] }}
          onSubmit={(f) => {
            addRecord("log", { ...f, areaId });
            toast("Payment logged");
          }}
        />
      </Card>
      <Card
        title="Payment history"
        right={
          <>
            <span>{money(total)} total</span>
            {logs.length > 0 && (
              <button className="btn small" onClick={() => printDoc({ kind: "collection", type: "log", ids: logs.map((l) => l.id), title: "Payment history" })}>
                Print
              </button>
            )}
          </>
        }
      >
        <input className="input" placeholder="Filter payments…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
        {logs.length === 0 ? (
          <p className="empty">No payments recorded yet.</p>
        ) : (
          <div className="list">
            {logs.map((l) => (
              <div className="list-row" key={l.id}>
                <span className="kind-icon">💵</span>
                <div className="main-col">
                  <div className="title" onClick={() => openRecord(l.id)}>
                    {l.title}
                  </div>
                  <div className="sub">
                    {(Array.isArray(l.tags) ? l.tags : []).map((t) => (
                      <span key={String(t)} className="chip">
                        #{String(t)}
                      </span>
                    ))}
                  </div>
                </div>
                {l.amount !== undefined ? <b>{money(Number(l.amount))}</b> : null}
                <span className="when">{prettyDate(String(l.date || ""))}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function SimpleTypeTab({ type, areaId, mine, addTitle, listTitle }: { type: "note" | "person"; areaId: string; mine: Rec[]; addTitle: string; listTitle: string }) {
  const list = mine.filter((r) => r.type === type).sort((a, b) => a.title.localeCompare(b.title));
  return (
    <div className="split">
      <Card title={addTitle}>
        <RecordForm
          type={type}
          hidden={["areaId", "itemId"]}
          initial={{ areaId }}
          onSubmit={(f) => {
            addRecord(type, { ...f, areaId });
            toast("Saved");
          }}
        />
      </Card>
      <Card title={listTitle} right={<span>{list.length} saved</span>}>
        {list.length === 0 ? (
          <p className="empty">Nothing saved yet.</p>
        ) : (
          <div className="list">
            {list.map((r) => (
              <div className="list-row" key={r.id}>
                <span className="kind-icon">{type === "note" ? "📝" : "👷"}</span>
                <div className="main-col">
                  <div className="title" onClick={() => openRecord(r.id)}>
                    {r.title}
                  </div>
                  {r.role ? <div className="small muted">{String(r.role)}</div> : null}
                  {r.body ? <div className="small muted">{String(r.body).slice(0, 100)}</div> : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
