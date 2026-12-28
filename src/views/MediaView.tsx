import { useState } from "react";
import { MEDIA_STATUSES, type Rec } from "../lib/schema";
import { updateRecord, useStore } from "../lib/store";
import { prettyDate, today } from "../lib/dates";
import { openRecord, printDoc, startNew, toast } from "../lib/ui";
import { Card, PageHead } from "../components/Page";

const MEDIA_TABS = [
  { id: "all", label: "All", icon: "🎬", title: "Media library", addKind: "Movie", color: "var(--accent)" },
  { id: "Movie", label: "Movies", icon: "🎞", title: "Movies", addKind: "Movie", color: "var(--c1)" },
  { id: "TV show", label: "TV shows", icon: "📺", title: "TV shows", addKind: "TV show", color: "var(--c2)" },
  { id: "Game", label: "Games", icon: "🎮", title: "Games", addKind: "Game", color: "var(--c5)" },
  { id: "Music", label: "Music", icon: "🎵", title: "Music", addKind: "Music", color: "var(--c4)" },
  { id: "Podcast", label: "Podcasts", icon: "🎙", title: "Podcasts", addKind: "Podcast", color: "var(--c3)" },
  { id: "stats", label: "Stats", icon: "📊", title: "Media stats", addKind: "Movie", color: "var(--ok)" },
];

const STATUS_LABELS: Record<string, string> = {
  backlog: "Wishlist",
  "in progress": "In progress",
  finished: "Logged",
  dropped: "DNF",
};

const kindIcon = (kind?: unknown) => {
  switch (String(kind || "")) {
    case "Movie":
      return "🎞";
    case "TV show":
      return "📺";
    case "Game":
      return "🎮";
    case "Music":
      return "🎵";
    case "Podcast":
      return "🎙";
    default:
      return "🎬";
  }
};

function fmtRating(val?: unknown): string | null {
  const n = Number(val);
  if (!n || Number.isNaN(n)) return null;
  const clamped = Math.max(0, Math.min(5, n));
  return `${clamped % 1 === 0 ? clamped : clamped.toFixed(1).replace(/\.0$/, "")} ★`;
}

/** Logged.media-inspired Media Vault with separated tabs for Movies, TV shows, Games, Music, and Podcasts. */
export function MediaView() {
  const records = useStore((s) => s.data.records);
  const all = records.filter((r) => r.type === "media");
  const [tab, setTab] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"recent" | "rating" | "title" | "year">("recent");
  const [layout, setLayout] = useState<"cards" | "list" | "board">("cards");

  const activeTab = MEDIA_TABS.find((t) => t.id === tab) || MEDIA_TABS[0];

  const scoped =
    tab === "all" || tab === "stats"
      ? all
      : all.filter((r) => String(r.kind || "Other") === tab);

  const filtered = scoped
    .filter((r) => {
      if (statusFilter === "all") return true;
      if (statusFilter === "favorites") return Boolean(r.favorite);
      return String(r.status || "backlog") === statusFilter;
    })
    .filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      if (sort === "rating") return Number(b.rating || 0) - Number(a.rating || 0);
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "year") return Number(b.year || 0) - Number(a.year || 0);
      return String(b.updatedAt || "").localeCompare(String(a.updatedAt || ""));
    });

  const advanceStatus = (r: Rec) => {
    const cur = String(r.status || "backlog");
    const next = cur === "backlog" ? "in progress" : cur === "in progress" ? "finished" : "backlog";
    updateRecord(r.id, { status: next, ...(next === "finished" ? { dateFinished: today() } : {}) });
    toast(`${r.title} → ${STATUS_LABELS[next]}`);
  };

  const toggleFav = (r: Rec) => {
    updateRecord(r.id, { favorite: !r.favorite });
  };

  return (
    <div className="page">
      <PageHead
        eyebrow="Personal collection"
        title={`${activeTab.icon} ${activeTab.title}`}
        desc={
          tab === "all"
            ? "Movies, TV shows, games, music, and podcasts in one calm vault. Books live in Books & library."
            : tab === "stats"
              ? "Ratings, finishes, and breakdown across every medium."
              : `Track ${activeTab.label.toLowerCase()} from wishlist to finished with unified 0–5 star ratings.`
        }
        right={
          <>
            {tab !== "stats" && scoped.length > 0 && (
              <div className="seg">
                <button className={layout === "cards" ? "on" : ""} onClick={() => setLayout("cards")}>Cards</button>
                <button className={layout === "list" ? "on" : ""} onClick={() => setLayout("list")}>List</button>
                <button className={layout === "board" ? "on" : ""} onClick={() => setLayout("board")}>Board</button>
              </div>
            )}
            {scoped.length > 0 && (
              <button
                className="btn small"
                onClick={() => printDoc({ kind: "collection", type: "media", ids: filtered.map((r) => r.id), title: activeTab.title })}
              >
                Print
              </button>
            )}
            <button
              className="btn primary"
              onClick={() => startNew("media", { kind: activeTab.addKind, status: "backlog" })}
            >
              + Add {tab === "all" || tab === "stats" ? "title" : activeTab.addKind.toLowerCase()}
            </button>
          </>
        }
      />

      <nav className="tabs">
        {MEDIA_TABS.map((t) => {
          const count =
            t.id === "all"
              ? all.length
              : t.id === "stats"
                ? null
                : all.filter((r) => String(r.kind || "Other") === t.id).length;
          return (
            <button key={t.id} className={`tab ${t.id === tab ? "active" : ""}`} onClick={() => { setTab(t.id); if (statusFilter === "favorites" && t.id !== "all") setStatusFilter("all"); }}>
              {t.icon} {t.label}
              {count !== null && count > 0 && (
                <span className="small muted" style={{ marginLeft: 5 }}>{count}</span>
              )}
            </button>
          );
        })}
      </nav>

      {tab === "stats" ? (
        <StatsTab all={all} />
      ) : (
        <>
          {tab === "all" && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10, marginBottom: 16 }}>
              {MEDIA_TABS.filter((t) => t.id !== "all" && t.id !== "stats").map((t) => {
                const count = all.filter((r) => String(r.kind || "Other") === t.id).length;
                return (
                  <button
                    key={t.id}
                    className="card"
                    onClick={() => setTab(t.id)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "12px 14px",
                      border: "1px solid var(--border)",
                      cursor: "pointer",
                      textAlign: "left",
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 20, marginBottom: 2 }}>{t.icon}</div>
                      <div className="small" style={{ fontWeight: 600 }}>{t.label}</div>
                    </div>
                    <b style={{ fontSize: 22, color: "var(--fg)" }}>{count}</b>
                  </button>
                );
              })}
              <button
                className="card"
                onClick={() => setStatusFilter(statusFilter === "favorites" ? "all" : "favorites")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "12px 14px",
                  border: statusFilter === "favorites" ? "1px solid var(--accent)" : "1px solid var(--border)",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div>
                  <div style={{ fontSize: 20, marginBottom: 2 }}>⭐</div>
                  <div className="small" style={{ fontWeight: 600 }}>Favorites</div>
                </div>
                <b style={{ fontSize: 22, color: "var(--fg)" }}>{all.filter((r) => r.favorite).length}</b>
              </button>
            </div>
          )}

          {scoped.length === 0 ? (
            <Card>
              <div style={{ textAlign: "center", padding: "36px 16px" }}>
                <div style={{ fontSize: 40, marginBottom: 8 }}>{activeTab.icon}</div>
                <h2 style={{ fontSize: 20, marginBottom: 6 }}>
                  No {tab === "all" ? "media" : activeTab.label.toLowerCase()} saved yet
                </h2>
                <p className="muted" style={{ maxWidth: 420, margin: "0 auto 16px" }}>
                  Add titles to your wishlist, track progress, and rate everything on the same 0–5 star scale.
                </p>
                <button
                  className="btn primary"
                  onClick={() => startNew("media", { kind: activeTab.addKind, status: "backlog" })}
                >
                  + Add {tab === "all" ? "your first title" : activeTab.addKind.toLowerCase()}
                </button>
              </div>
            </Card>
          ) : (
            <>
              <div className="row wrap" style={{ marginBottom: 14, gap: 8 }}>
                <input
                  className="input"
                  placeholder={`Search ${activeTab.label.toLowerCase()}, artist, platform…`}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  style={{ flex: 1, minWidth: 180, maxWidth: 320 }}
                />
                <div className="row wrap" style={{ gap: 5 }}>
                  {["all", ...MEDIA_STATUSES].map((s) => (
                    <button
                      key={s}
                      className={`chip ${statusFilter === s ? "accent" : ""}`}
                      style={{ border: 0, cursor: "pointer", padding: "5px 10px", fontSize: 12 }}
                      onClick={() => setStatusFilter(s)}
                    >
                      {s === "all" ? "All" : STATUS_LABELS[s] || s}
                    </button>
                  ))}
                </div>
                <select
                  className="input"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as typeof sort)}
                  style={{ width: 150, marginLeft: "auto" }}
                >
                  <option value="recent">Recently updated</option>
                  <option value="rating">Highest rated</option>
                  <option value="title">Title A–Z</option>
                  <option value="year">Year newest</option>
                </select>
              </div>

              {filtered.length === 0 ? (
                <Card>
                  <p className="empty">No titles match your search or filter.</p>
                </Card>
              ) : layout === "board" ? (
                <div className="board">
                  {MEDIA_STATUSES.map((st) => {
                    const items = filtered.filter((r) => String(r.status || "backlog") === st);
                    return (
                      <div key={st} className="board-col">
                        <h3>{STATUS_LABELS[st] || st} · {items.length}</h3>
                        {items.map((r) => (
                          <div key={r.id} className="card board-card" onClick={() => openRecord(r.id)}>
                            <div style={{ fontWeight: 600, marginBottom: 4 }}>
                              {kindIcon(r.kind)} {r.title}
                            </div>
                            <div className="row wrap" style={{ gap: 4 }}>
                              {r.creator ? <span className="chip">{String(r.creator)}</span> : null}
                              {r.progress ? <span className="chip">{String(r.progress)}</span> : null}
                              {fmtRating(r.rating) ? <span className="chip accent">{fmtRating(r.rating)}</span> : null}
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              ) : layout === "list" ? (
                <Card title={`${filtered.length} shown`}>
                  <div className="list">
                    {filtered.map((r) => (
                      <div className="list-row" key={r.id}>
                        <span className="kind-icon">{kindIcon(r.kind)}</span>
                        <div className="main-col">
                          <div className="title" onClick={() => openRecord(r.id)}>
                            {r.title}
                            {r.year ? <span className="small muted" style={{ marginLeft: 6, fontWeight: 400 }}>({String(r.year)})</span> : null}
                          </div>
                          <div className="row wrap" style={{ gap: 5, marginTop: 3 }}>
                            {r.creator ? <span className="small muted">{String(r.creator)}</span> : null}
                            {r.platform ? <span className="chip">{String(r.platform)}</span> : null}
                            {r.progress ? <span className="chip">{String(r.progress)}</span> : null}
                            {fmtRating(r.rating) ? <span className="chip accent">{fmtRating(r.rating)}</span> : null}
                          </div>
                        </div>
                        <button
                          className="btn ghost small"
                          title={r.favorite ? "Unfavorite" : "Favorite"}
                          onClick={() => toggleFav(r)}
                        >
                          {r.favorite ? "⭐" : "☆"}
                        </button>
                        <button
                          className={`chip ${r.status === "finished" ? "ok" : r.status === "in progress" ? "accent" : r.status === "dropped" ? "danger" : ""}`}
                          style={{ border: 0, cursor: "pointer" }}
                          onClick={() => advanceStatus(r)}
                        >
                          {STATUS_LABELS[String(r.status || "backlog")] || String(r.status)}
                        </button>
                      </div>
                    ))}
                  </div>
                </Card>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))", gap: 12 }}>
                  {filtered.map((r) => {
                    const st = String(r.status || "backlog");
                    const rating = fmtRating(r.rating);
                    return (
                      <div
                        key={r.id}
                        className="card"
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 10,
                          padding: 14,
                          border: "1px solid var(--border)",
                        }}
                      >
                        <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
                          <div
                            onClick={() => openRecord(r.id)}
                            style={{
                              width: 54,
                              height: 74,
                              borderRadius: 8,
                              overflow: "hidden",
                              background: "var(--accent-soft)",
                              display: "grid",
                              placeItems: "center",
                              fontSize: 24,
                              flex: "none",
                              cursor: "pointer",
                            }}
                          >
                            {r.coverUrl ? (
                              <img
                                src={String(r.coverUrl)}
                                alt=""
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                              />
                            ) : (
                              kindIcon(r.kind)
                            )}
                          </div>
                          <div className="main-col" style={{ minWidth: 0 }}>
                            <div
                              onClick={() => openRecord(r.id)}
                              style={{ fontWeight: 700, cursor: "pointer", lineHeight: 1.25 }}
                            >
                              {r.title}
                            </div>
                            {r.creator ? (
                              <div className="small muted" style={{ marginTop: 2 }}>{String(r.creator)}</div>
                            ) : null}
                            <div className="small muted" style={{ marginTop: 2 }}>
                              {[r.kind ? String(r.kind) : "", r.year ? String(r.year) : ""].filter(Boolean).join(" · ")}
                            </div>
                          </div>
                          <button
                            className="btn ghost small"
                            style={{ padding: "2px 4px" }}
                            title={r.favorite ? "Unfavorite" : "Favorite"}
                            onClick={() => toggleFav(r)}
                          >
                            {r.favorite ? "⭐" : "☆"}
                          </button>
                        </div>

                        <div className="row wrap" style={{ gap: 5 }}>
                          {rating ? <span className="chip accent">{rating}</span> : null}
                          {r.platform ? <span className="chip">{String(r.platform)}</span> : null}
                          {r.progress ? <span className="chip">{String(r.progress)}</span> : null}
                          <button
                            className={`chip ${st === "finished" ? "ok" : st === "in progress" ? "accent" : st === "dropped" ? "danger" : ""}`}
                            style={{ border: 0, cursor: "pointer", marginLeft: "auto" }}
                            onClick={() => advanceStatus(r)}
                            title="Click to cycle status"
                          >
                            {STATUS_LABELS[st] || st}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}

// ---------- Stats & diary tab ----------

function StatsTab({ all }: { all: Rec[] }) {
  const year = today().slice(0, 4);
  const finished = all.filter((r) => r.status === "finished");
  const finishedThisYear = finished.filter((r) => String(r.dateFinished || "").startsWith(year));
  const rated = all.filter((r) => Number(r.rating) > 0);
  const avg = rated.length ? (rated.reduce((s, r) => s + Number(r.rating), 0) / rated.length).toFixed(2) : "—";
  const favs = all.filter((r) => r.favorite).length;

  const kinds = MEDIA_TABS.filter((t) => t.id !== "all" && t.id !== "stats");
  const maxKind = Math.max(1, ...kinds.map((k) => all.filter((r) => String(r.kind || "Other") === k.id).length));

  const recentLogged = [...finished]
    .sort((a, b) => String(b.dateFinished || b.updatedAt || "").localeCompare(String(a.dateFinished || a.updatedAt || "")))
    .slice(0, 10);

  return (
    <div className="stack">
      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}><b>{all.length}</b><span>Total titles</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{finishedThisYear.length}</b><span>Logged in {year}</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{avg}</b><span>Average rating</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{favs}</b><span>Favorites</span></div>
      </div>

      <div className="split">
        <Card title="By medium">
          <div className="stack" style={{ gap: 10 }}>
            {kinds.map((k) => {
              const count = all.filter((r) => String(r.kind || "Other") === k.id).length;
              const pct = Math.round((count / maxKind) * 100);
              return (
                <div key={k.id}>
                  <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                    <span className="small" style={{ fontWeight: 600 }}>{k.icon} {k.label}</span>
                    <span className="small muted">{count}</span>
                  </div>
                  <div className="meter" style={{ marginTop: 0 }}>
                    <i style={{ width: `${pct}%`, background: k.color }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="Rating distribution">
          <div className="stack" style={{ gap: 10 }}>
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = rated.filter((r) => Math.round(Number(r.rating)) === stars).length;
              const pct = rated.length ? Math.round((count / rated.length) * 100) : 0;
              return (
                <div key={stars}>
                  <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
                    <span className="small" style={{ fontWeight: 600 }}>{"★".repeat(stars)}</span>
                    <span className="small muted">{count}</span>
                  </div>
                  <div className="meter" style={{ marginTop: 0 }}>
                    <i style={{ width: `${pct}%`, background: "var(--accent)" }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {recentLogged.length > 0 && (
        <Card title="Recently logged">
          <div className="list">
            {recentLogged.map((r) => (
              <div className="list-row" key={r.id}>
                <span className="kind-icon">{kindIcon(r.kind)}</span>
                <div className="main-col">
                  <div className="title" onClick={() => openRecord(r.id)}>{r.title}</div>
                  <div className="small muted">
                    {[r.kind ? String(r.kind) : "", r.dateFinished ? prettyDate(String(r.dateFinished)) : ""].filter(Boolean).join(" · ")}
                  </div>
                </div>
                {fmtRating(r.rating) ? <span className="chip accent">{fmtRating(r.rating)}</span> : null}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
