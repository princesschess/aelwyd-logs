import { useState } from "react";
import { GIFT_STATUSES, type Rec } from "../lib/schema";
import { updateRecord, useStore } from "../lib/store";
import { prettyDate } from "../lib/dates";
import { openRecord, printDoc, startNew, toast } from "../lib/ui";
import { Card, PageHead } from "../components/Page";

const TABS = [
  { id: "people", label: "People" },
  { id: "gifts", label: "Gifts" },
  { id: "progress", label: "Progress & budget" },
];

const GROUPS = ["Family", "Friends", "Co-workers", "Other"];
const money = (v: number) => v.toLocaleString(undefined, { style: "currency", currency: "USD" });
const isReady = (g: Rec) => ["bought", "shipping", "wrapped", "given"].includes(String(g.status || "idea"));

const STATUS_COLORS: Record<string, string> = {
  idea: "var(--muted)",
  bought: "var(--c2)",
  shipping: "var(--c5)",
  wrapped: "var(--c1)",
  given: "var(--ok)",
};

/** Gift Tracker-inspired view: People grouped with counts, Gifts grouped by store, and Progress & budget breakdown. */
export function GiftsView() {
  const records = useStore((s) => s.data.records);
  const gifts = records.filter((r) => r.type === "gift");
  const [tab, setTab] = useState("people");
  const [selectedPerson, setSelectedPerson] = useState<string | null>(null);
  const [groupBy, setGroupBy] = useState<"store" | "occasion" | "status">("store");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const advance = (g: Rec) => {
    const idx = GIFT_STATUSES.indexOf(String(g.status || "idea"));
    const next = GIFT_STATUSES[Math.min(GIFT_STATUSES.length - 1, idx + 1)];
    updateRecord(g.id, { status: next });
    toast(`${g.title} → ${next}`);
  };

  const peopleMap = new Map<string, Rec[]>();
  for (const g of gifts) {
    const name = String(g.recipient || "").trim() || "Unassigned";
    peopleMap.set(name, [...(peopleMap.get(name) || []), g]);
  }
  const peopleNames = [...peopleMap.keys()].sort((a, b) => a.localeCompare(b));

  const totalPlanned = gifts.reduce((s, g) => s + Number(g.price || 0), 0);
  const totalSpent = gifts.filter(isReady).reduce((s, g) => s + Number(g.price || 0), 0);
  const readyCount = gifts.filter(isReady).length;
  const pct = gifts.length ? Math.round((readyCount / gifts.length) * 100) : 0;

  return (
    <div className="page">
      <PageHead
        eyebrow={
          selectedPerson ? (
            <button className="chip accent" style={{ border: 0 }} onClick={() => setSelectedPerson(null)}>
              ← All people
            </button>
          ) : (
            "Personal collection"
          )
        }
        title={selectedPerson ? `🎁 ${selectedPerson}` : "🎁 Gifts & wishlists"}
        desc={
          selectedPerson
            ? `${(peopleMap.get(selectedPerson) || []).length} gift(s) for ${selectedPerson}`
            : "Organize recipients by group, shop by store, and track budget & wrapping progress."
        }
        right={
          <>
            {gifts.length > 0 && (
              <button
                className="btn small"
                onClick={() => printDoc({ kind: "collection", type: "gift", ids: gifts.map((g) => g.id), title: "Gifts & wishlists" })}
              >
                Print list
              </button>
            )}
            <button className="btn primary" onClick={() => startNew("gift", selectedPerson && selectedPerson !== "Unassigned" ? { recipient: selectedPerson } : {})}>
              + Add gift
            </button>
          </>
        }
      />

      {!selectedPerson && (
        <nav className="tabs">
          {TABS.map((t) => (
            <button key={t.id} className={`tab ${t.id === tab ? "active" : ""}`} onClick={() => setTab(t.id)}>
              {t.label}
            </button>
          ))}
        </nav>
      )}

      {selectedPerson ? (
        <PersonDetail name={selectedPerson} list={peopleMap.get(selectedPerson) || []} onAdvance={advance} />
      ) : tab === "people" ? (
        gifts.length === 0 ? (
          <Card>
            <div style={{ textAlign: "center", padding: "36px 16px" }}>
              <div style={{ fontSize: 40, marginBottom: 8 }}>🎁</div>
              <h2 style={{ fontSize: 20, marginBottom: 6 }}>No gifts planned yet</h2>
              <p className="muted" style={{ maxWidth: 420, margin: "0 auto 16px" }}>
                Add a gift idea for anyone on your list — track stores, prices, budgets, shipping, and wrapping status.
              </p>
              <button className="btn primary" onClick={() => startNew("gift", {})}>+ Add your first gift</button>
            </div>
          </Card>
        ) : (
          <div className="stack">
            {GROUPS.map((grp) => {
              const members = peopleNames.filter((name) => {
                const list = peopleMap.get(name) || [];
                const g = String(list.find((x) => x.group)?.group || "Other");
                return g === grp;
              });
              if (!members.length) return null;
              return (
                <div key={grp}>
                  <div className="group-label" style={{ marginTop: 4 }}>{grp}</div>
                  <div className="card" style={{ padding: "4px 16px" }}>
                    <div className="list">
                      {members.map((name) => {
                        const list = peopleMap.get(name) || [];
                        const done = list.filter(isReady).length;
                        const spent = list.filter(isReady).reduce((s, x) => s + Number(x.price || 0), 0);
                        const planned = list.reduce((s, x) => s + Number(x.price || 0), 0);
                        return (
                          <button
                            key={name}
                            className="list-row"
                            onClick={() => setSelectedPerson(name)}
                            style={{ background: "none", border: 0, width: "100%", textAlign: "left", cursor: "pointer", borderBottom: "1px solid var(--border)" }}
                          >
                            <span
                              style={{
                                width: 34,
                                height: 34,
                                borderRadius: "50%",
                                background: "var(--accent-soft)",
                                color: "var(--accent)",
                                display: "grid",
                                placeItems: "center",
                                fontWeight: 700,
                                flex: "none",
                              }}
                            >
                              {name[0].toUpperCase()}
                            </span>
                            <div className="main-col">
                              <div style={{ fontWeight: 600 }}>{name}</div>
                              <div className="small muted">
                                {planned > 0 ? `${money(spent)} / ${money(planned)}` : `${list.length} gift idea${list.length === 1 ? "" : "s"}`}
                              </div>
                            </div>
                            <span className={`chip ${done === list.length ? "ok" : "warn"}`}>
                              🎁 {done}/{list.length}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : tab === "gifts" ? (
        <GiftsByGroupTab gifts={gifts} groupBy={groupBy} setGroupBy={setGroupBy} q={q} setQ={setQ} statusFilter={statusFilter} setStatusFilter={setStatusFilter} onAdvance={advance} />
      ) : (
        <ProgressTab gifts={gifts} peopleCount={peopleNames.length} totalPlanned={totalPlanned} totalSpent={totalSpent} readyCount={readyCount} pct={pct} />
      )}
    </div>
  );
}

function PersonDetail({ name, list, onAdvance }: { name: string; list: Rec[]; onAdvance: (g: Rec) => void }) {
  const spent = list.filter(isReady).reduce((s, g) => s + Number(g.price || 0), 0);
  const planned = list.reduce((s, g) => s + Number(g.price || 0), 0);
  const done = list.filter(isReady).length;
  return (
    <div className="stack">
      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}><b>{done}/{list.length}</b><span>Ready / bought</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{money(planned)}</b><span>Planned total</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{money(spent)}</b><span>Spent so far</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{money(Math.max(0, planned - spent))}</b><span>Left to buy</span></div>
      </div>
      <Card title={`Gifts for ${name}`}>
        <div className="list">
          {list.map((g) => <GiftRow key={g.id} gift={g} onAdvance={onAdvance} />)}
        </div>
      </Card>
    </div>
  );
}

function GiftRow({ gift, onAdvance }: { gift: Rec; onAdvance: (g: Rec) => void }) {
  const st = String(gift.status || "idea");
  return (
    <div className="list-row">
      <span className="kind-icon">🎁</span>
      <div className="main-col">
        <div className="title" onClick={() => openRecord(gift.id)}>{gift.title}</div>
        <div className="sub">
          {gift.recipient ? <span className="chip">{String(gift.recipient)}</span> : null}
          {gift.store ? <span className="chip">{String(gift.store)}</span> : null}
          {gift.occasion ? <span className="chip">{String(gift.occasion)}</span> : null}
          {gift.date ? <span className="chip">{prettyDate(String(gift.date))}</span> : null}
        </div>
      </div>
      {gift.price !== undefined ? <b>{money(Number(gift.price))}</b> : null}
      <button
        className="chip"
        style={{ background: STATUS_COLORS[st] || "var(--muted)", color: "#fff", cursor: st === "given" ? "default" : "pointer", fontWeight: 600 }}
        title={st === "given" ? "Given" : "Click to advance status"}
        onClick={() => st !== "given" && onAdvance(gift)}
      >
        {st[0].toUpperCase() + st.slice(1)}
      </button>
    </div>
  );
}

function GiftsByGroupTab({
  gifts,
  groupBy,
  setGroupBy,
  q,
  setQ,
  statusFilter,
  setStatusFilter,
  onAdvance,
}: {
  gifts: Rec[];
  groupBy: "store" | "occasion" | "status";
  setGroupBy: (v: "store" | "occasion" | "status") => void;
  q: string;
  setQ: (v: string) => void;
  statusFilter: string;
  setStatusFilter: (v: string) => void;
  onAdvance: (g: Rec) => void;
}) {
  const filtered = gifts
    .filter((g) => statusFilter === "all" || String(g.status || "idea") === statusFilter)
    .filter((g) => !q || JSON.stringify(g).toLowerCase().includes(q.toLowerCase()));

  const grouped = new Map<string, Rec[]>();
  for (const g of filtered) {
    const k = String(g[groupBy] || (groupBy === "status" ? "idea" : "Other")).trim() || "Other";
    grouped.set(k, [...(grouped.get(k) || []), g]);
  }
  const keys = groupBy === "status" ? GIFT_STATUSES.filter((s) => grouped.has(s)) : [...grouped.keys()].sort();

  return (
    <div className="stack">
      <div className="row wrap" style={{ gap: 8 }}>
        <input className="input" placeholder="Search gifts, stores, recipients…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 180, maxWidth: 340 }} />
        <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 150 }}>
          <option value="all">All statuses</option>
          {GIFT_STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
        </select>
        <div className="seg" style={{ marginLeft: "auto" }}>
          {(["store", "occasion", "status"] as const).map((k) => (
            <button key={k} className={groupBy === k ? "on" : ""} onClick={() => setGroupBy(k)}>
              By {k}
            </button>
          ))}
        </div>
      </div>

      {keys.length === 0 ? (
        <Card><p className="empty">No gifts match that filter.</p></Card>
      ) : (
        keys.map((k) => (
          <Card key={k} title={k[0].toUpperCase() + k.slice(1)} right={<span>{grouped.get(k)!.length}</span>}>
            <div className="list">
              {grouped.get(k)!.map((g) => <GiftRow key={g.id} gift={g} onAdvance={onAdvance} />)}
            </div>
          </Card>
        ))
      )}
    </div>
  );
}

function ProgressTab({
  gifts,
  peopleCount,
  totalPlanned,
  totalSpent,
  readyCount,
  pct,
}: {
  gifts: Rec[];
  peopleCount: number;
  totalPlanned: number;
  totalSpent: number;
  readyCount: number;
  pct: number;
}) {
  const maxStatus = Math.max(1, ...GIFT_STATUSES.map((s) => gifts.filter((g) => String(g.status || "idea") === s).length));
  return (
    <div className="stack">
      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}><b>{peopleCount}</b><span>People</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{gifts.length}</b><span>Total gifts</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{money(totalSpent)}</b><span>Spent so far</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{money(Math.max(0, totalPlanned - totalSpent))}</b><span>Remaining est.</span></div>
      </div>

      <Card title="Overall gift progress">
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 6 }}>
          <span className="small muted">{readyCount} of {gifts.length} gifts bought, shipping, wrapped, or given</span>
          <b className="small">{pct}%</b>
        </div>
        <div className="meter" style={{ height: 10 }}><i style={{ width: `${Math.max(2, pct)}%`, background: "var(--ok)" }} /></div>
      </Card>

      <Card title="Breakdown by status">
        <div className="stack" style={{ gap: 12 }}>
          {GIFT_STATUSES.map((s) => {
            const count = gifts.filter((g) => String(g.status || "idea") === s).length;
            const sum = gifts.filter((g) => String(g.status || "idea") === s).reduce((t, g) => t + Number(g.price || 0), 0);
            return (
              <div key={s}>
                <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ textTransform: "capitalize", fontWeight: 500 }}>{s}</span>
                  <span className="small"><b>{count}</b>{sum > 0 ? ` · ${money(sum)}` : ""}</span>
                </div>
                <div className="meter" style={{ height: 8 }}><i style={{ width: `${count ? Math.max(4, (count / maxStatus) * 100) : 0}%`, background: STATUS_COLORS[s] }} /></div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
