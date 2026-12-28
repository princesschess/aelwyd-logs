import { useRef, useState } from "react";
import { BOOK_STATUSES, type Rec } from "../lib/schema";
import { addMany, updateRecord, useStore } from "../lib/store";
import { parseGoodreadsCSV } from "../lib/exports";
import { prettyDate, today } from "../lib/dates";
import { openRecord, printDoc, startNew, toast } from "../lib/ui";
import { Card, PageHead } from "../components/Page";

type View =
  | { kind: "hub" }
  | { kind: "list"; label: string; filter: (b: Rec) => boolean }
  | { kind: "quotes" }
  | { kind: "stats" };

const fmtRating = (r: unknown) => {
  const n = Number(r);
  if (!n) return "";
  return `${Number.isInteger(n) ? n : n.toFixed(2).replace(/0$/, "")} ★`;
};

const SPINE_COLORS = ["#c96f4a", "#5b7f6e", "#5b6fa8", "#9c6b8c", "#b8893c", "#4b8a99", "#7b6ba8"];
const spineColor = (title: string) => SPINE_COLORS[[...title].reduce((s, c) => s + c.charCodeAt(0), 0) % SPINE_COLORS.length];

function uniqueCount(books: Rec[], getter: (b: Rec) => string[]): [string, number][] {
  const m = new Map<string, number>();
  for (const b of books) for (const v of getter(b)) if (v) m.set(v, (m.get(v) || 0) + 1);
  return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
}

/** Book Track-inspired Hub + collapsible Browse lists + airy cover cards. */
export function BooksView() {
  const records = useStore((s) => s.data.records);
  const all = records.filter((r) => r.type === "book");
  const [view, setView] = useState<View>({ kind: "hub" });
  const [q, setQ] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const toggle = (k: string) => setCollapsed((p) => ({ ...p, [k]: !p[k] }));
  const openImport = () => fileRef.current?.click();

  const owned = all.filter((b) => b.owned !== false);
  const wishlist = all.filter((b) => b.owned === false);
  const unread = all.filter((b) => !b.status || b.status === "unread");
  const reading = all.filter((b) => b.status === "reading");
  const finished = all.filter((b) => b.status === "finished");
  const quoteCount = all.reduce(
    (s, b) => s + String(b.quotes || "").split(/\r?\n/).filter((l) => l.trim()).length,
    0,
  );

  const shelves = uniqueCount(all, (b) => (b.shelf ? [String(b.shelf).trim()] : []));
  const moods = uniqueCount(all, (b) => (Array.isArray(b.moods) ? b.moods.map((m) => String(m).trim().toLowerCase()) : []));
  const series = uniqueCount(all, (b) => (b.series ? [String(b.series).trim()] : []));
  const genres = uniqueCount(all, (b) => (b.genre ? [String(b.genre).trim()] : []));
  const authors = uniqueCount(all, (b) => (b.author ? [String(b.author).trim()] : []));

  const headRight = (
    <>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          try {
            const imported = parseGoodreadsCSV(await f.text());
            if (!imported.length) toast("No books found in that CSV");
            else {
              addMany(imported);
              toast(`Imported ${imported.length} book${imported.length === 1 ? "" : "s"}`);
            }
          } catch {
            toast("Couldn't read that CSV file");
          }
          e.target.value = "";
        }}
      />
      <button className="btn small" onClick={openImport}>
        Import CSV
      </button>
      <button className="btn primary" onClick={() => startNew("book", {})}>
        + Add book
      </button>
    </>
  );

  if (view.kind === "list") {
    const shown = all
      .filter(view.filter)
      .filter((b) => !q || JSON.stringify(b).toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => a.title.localeCompare(b.title));

    return (
      <div className="page">
        <PageHead
          eyebrow={
            <button className="chip accent" style={{ border: 0 }} onClick={() => { setView({ kind: "hub" }); setQ(""); }}>
              ← Books & library
            </button>
          }
          title={view.label}
          desc={`${shown.length} book${shown.length === 1 ? "" : "s"}`}
          right={headRight}
        />
        <div className="row wrap" style={{ marginBottom: 16, gap: 8 }}>
          <input
            className="input"
            placeholder="Search in this list…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            style={{ maxWidth: 360 }}
          />
          {shown.length > 0 && (
            <button
              className="btn small"
              style={{ marginLeft: "auto" }}
              onClick={() => printDoc({ kind: "collection", type: "book", ids: shown.map((b) => b.id), title: view.label })}
            >
              Print
            </button>
          )}
        </div>
        {shown.length === 0 ? (
          <Card>
            <div style={{ textAlign: "center", padding: "32px 16px" }}>
              <p className="muted">No books in this list yet.</p>
              <button className="btn primary" onClick={() => startNew("book", {})}>
                + Add book
              </button>
            </div>
          </Card>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            {shown.map((b) => <BookCard key={b.id} book={b} />)}
          </div>
        )}
      </div>
    );
  }

  if (view.kind === "quotes") {
    return (
      <div className="page">
        <PageHead
          eyebrow={<button className="chip accent" style={{ border: 0 }} onClick={() => setView({ kind: "hub" })}>← Books & library</button>}
          title="Quotes & highlights"
          desc={`${quoteCount} saved`}
          right={headRight}
        />
        <QuotesView books={all} />
      </div>
    );
  }

  if (view.kind === "stats") {
    return (
      <div className="page">
        <PageHead
          eyebrow={<button className="chip accent" style={{ border: 0 }} onClick={() => setView({ kind: "hub" })}>← Books & library</button>}
          title="Reading statistics"
          desc={`Your ${today().slice(0, 4)} reading overview`}
          right={headRight}
        />
        <StatsView books={all} />
      </div>
    );
  }

  // ---------- Hub view (Book Track-inspired) ----------
  return (
    <div className="page">
      <PageHead eyebrow="Personal collection" title="Books & library" desc="Your shelves, reading status, quotes, and statistics." right={headRight} />

      <div className="grid-2" style={{ gap: 12, marginBottom: 12 }}>
        <HubTile icon="📚" bg="#e09f3e" label="Library" count={owned.length} onClick={() => setView({ kind: "list", label: "Library", filter: (b) => b.owned !== false })} />
        <HubTile icon="🔖" bg="#d9534f" label="Wish list" count={wishlist.length} onClick={() => setView({ kind: "list", label: "Wish list", filter: (b) => b.owned === false })} />
        <HubTile icon="📊" bg="#38a169" label="Statistics" count={all.length} onClick={() => setView({ kind: "stats" })} />
        <HubTile icon="💬" bg="#3b82f6" label="Quotes" count={quoteCount} onClick={() => setView({ kind: "quotes" })} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 24 }}>
        <HubTile icon="📖" bg="#0ea5e9" label="Unread" count={unread.length} onClick={() => setView({ kind: "list", label: "Unread", filter: (b) => !b.status || b.status === "unread" })} />
        <HubTile icon="👓" bg="#6366f1" label="Reading" count={reading.length} onClick={() => setView({ kind: "list", label: "Reading now", filter: (b) => b.status === "reading" })} />
        <HubTile icon="✓" bg="#22a559" label="Finished" count={finished.length} onClick={() => setView({ kind: "list", label: "Finished", filter: (b) => b.status === "finished" })} />
      </div>

      <BrowseSection
        title="Shelves & locations"
        icon="📍"
        items={shelves}
        collapsed={!!collapsed.shelves}
        onToggle={() => toggle("shelves")}
        onPick={(v) => setView({ kind: "list", label: v, filter: (b) => String(b.shelf || "").trim() === v })}
        emptyHint="Add a shelf location on any book to browse by room or bookcase."
      />
      <BrowseSection
        title="Moods & tags"
        icon="🏷"
        items={moods}
        collapsed={!!collapsed.moods}
        onToggle={() => toggle("moods")}
        onPick={(v) => setView({ kind: "list", label: `#${v}`, filter: (b) => Array.isArray(b.moods) && b.moods.some((m) => String(m).toLowerCase() === v) })}
        emptyHint="Tag books with moods like cozy, emotional, or fast-paced."
      />
      <BrowseSection
        title="Series"
        icon="📑"
        items={series}
        collapsed={!!collapsed.series}
        onToggle={() => toggle("series")}
        onPick={(v) => setView({ kind: "list", label: v, filter: (b) => String(b.series || "").trim() === v })}
        emptyHint="Group multi-book series together automatically."
      />
      <BrowseSection
        title="Genres & categories"
        icon="📂"
        items={genres}
        collapsed={!!collapsed.genres}
        onToggle={() => toggle("genres")}
        onPick={(v) => setView({ kind: "list", label: v, filter: (b) => String(b.genre || "").trim() === v })}
        emptyHint="Set a genre on any book to organize your categories."
      />
      <BrowseSection
        title="Authors"
        icon="✍️"
        items={authors}
        collapsed={!!collapsed.authors}
        onToggle={() => toggle("authors")}
        onPick={(v) => setView({ kind: "list", label: v, filter: (b) => String(b.author || "").trim() === v })}
        emptyHint="Every author you add appears here automatically."
      />
    </div>
  );
}

function HubTile({ icon, bg, label, count, onClick }: { icon: string; bg: string; label: string; count: number; onClick: () => void }) {
  return (
    <button
      className="card"
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "16px 18px",
        cursor: "pointer",
        textAlign: "left",
        width: "100%",
      }}
    >
      <span
        style={{
          width: 38,
          height: 38,
          borderRadius: "50%",
          background: bg,
          color: "#fff",
          display: "grid",
          placeItems: "center",
          fontSize: 17,
          flex: "none",
        }}
      >
        {icon}
      </span>
      <span style={{ fontWeight: 600, fontSize: 15 }}>{label}</span>
      <b style={{ marginLeft: "auto", fontSize: 22, fontFamily: "var(--font-display)" }}>{count}</b>
    </button>
  );
}

function BrowseSection({
  title,
  icon,
  items,
  collapsed,
  onToggle,
  onPick,
  emptyHint,
}: {
  title: string;
  icon: string;
  items: [string, number][];
  collapsed: boolean;
  onToggle: () => void;
  onPick: (val: string) => void;
  emptyHint: string;
}) {
  return (
    <div style={{ marginBottom: 14 }}>
      <button
        onClick={onToggle}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          width: "100%",
          background: "none",
          border: 0,
          padding: "8px 4px",
          cursor: "pointer",
          color: "var(--text)",
        }}
      >
        <span style={{ fontWeight: 700, fontSize: 16 }}>
          {title} {items.length > 0 && <span className="muted small" style={{ fontWeight: 400 }}>({items.length})</span>}
        </span>
        <span className="muted">{collapsed ? "▸" : "▾"}</span>
      </button>
      {!collapsed && (
        <div className="card" style={{ padding: items.length ? "6px 16px" : "12px 16px" }}>
          {items.length === 0 ? (
            <div className="row" style={{ justifyContent: "space-between" }}>
              <span className="small muted">{emptyHint}</span>
              <button className="btn ghost small" style={{ color: "var(--accent)" }} onClick={() => startNew("book", {})}>
                + Add book
              </button>
            </div>
          ) : (
            <div className="list">
              {items.map(([label, n]) => (
                <button
                  key={label}
                  className="list-row"
                  onClick={() => onPick(label)}
                  style={{ background: "none", border: 0, width: "100%", textAlign: "left", cursor: "pointer", borderBottom: "1px solid var(--border)" }}
                >
                  <span style={{ fontSize: 16 }}>{icon}</span>
                  <span className="main-col" style={{ fontWeight: 500 }}>{label}</span>
                  <span className="chip">{n}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function BookCard({ book }: { book: Rec }) {
  const pages = Number(book.pages || 0);
  const cur = Number(book.currentPage || 0);
  const pct = pages > 0 ? Math.min(100, Math.round((cur / pages) * 100)) : undefined;
  const statusIcon = book.status === "finished" ? "✓" : book.status === "reading" ? "●" : book.status === "DNF" ? "–" : "";
  const statusBg = book.status === "finished" ? "var(--ok)" : book.status === "reading" ? "var(--accent)" : book.status === "DNF" ? "var(--danger)" : "transparent";

  return (
    <div
      className="card"
      onClick={() => openRecord(book.id)}
      style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 18px", cursor: "pointer" }}
    >
      {book.coverUrl ? (
        <img
          src={String(book.coverUrl)}
          alt=""
          style={{ width: 52, height: 76, objectFit: "cover", borderRadius: 6, flex: "none", boxShadow: "0 2px 6px rgb(0 0 0 / 0.18)" }}
        />
      ) : (
        <div
          style={{
            width: 52,
            height: 76,
            borderRadius: 6,
            flex: "none",
            background: spineColor(book.title),
            color: "#fff",
            display: "grid",
            placeItems: "center",
            fontFamily: "var(--font-display)",
            fontSize: 22,
            fontWeight: 700,
            boxShadow: "0 2px 6px rgb(0 0 0 / 0.18)",
          }}
        >
          {(book.title || "B")[0].toUpperCase()}
        </div>
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 2 }}>{book.title}</div>
        {book.author ? <div className="muted" style={{ marginBottom: 6 }}>{String(book.author)}</div> : null}
        <div className="row wrap" style={{ gap: 5 }}>
          {book.rating ? <span className="chip accent">{fmtRating(book.rating)}</span> : null}
          {book.shelf ? <span className="chip">📍 {String(book.shelf)}</span> : null}
          {book.pace ? <span className="chip">{String(book.pace)} pace</span> : null}
          {book.lentTo ? <span className="chip warn">Lent to {String(book.lentTo)}</span> : null}
          {book.status === "DNF" && book.dnfReason ? <span className="chip danger">{String(book.dnfReason)}</span> : null}
          {book.dateFinished ? <span className="chip ok">{prettyDate(String(book.dateFinished))}</span> : null}
        </div>
        {pct !== undefined && book.status === "reading" && (
          <div className="row" style={{ gap: 8, marginTop: 8, maxWidth: 260 }}>
            <div className="meter" style={{ flex: 1, marginTop: 0 }}><i style={{ width: `${Math.max(2, pct)}%`, background: "var(--accent)" }} /></div>
            <span className="small muted">{cur}/{pages} ({pct}%)</span>
          </div>
        )}
      </div>
      <div className="row" style={{ gap: 8 }} onClick={(e) => e.stopPropagation()}>
        {book.lentTo ? (
          <button className="btn small" onClick={() => { updateRecord(book.id, { lentTo: undefined }); toast("Marked returned"); }}>Returned</button>
        ) : null}
        {book.status === "reading" && (
          <button className="btn small" onClick={() => { updateRecord(book.id, { status: "finished", dateFinished: today(), ...(pages ? { currentPage: pages } : {}) }); toast("Finished!"); }}>Finish</button>
        )}
        <span
          title={String(book.status || "unread")}
          style={{
            width: 24,
            height: 24,
            borderRadius: "50%",
            background: statusBg,
            border: statusIcon ? "none" : "1.5px solid var(--border)",
            color: "#fff",
            display: "grid",
            placeItems: "center",
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          {statusIcon}
        </span>
      </div>
    </div>
  );
}

function QuotesView({ books }: { books: Rec[] }) {
  const quotes = books.flatMap((b) =>
    String(b.quotes || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text, i) => ({ key: `${b.id}_${i}`, text, book: b })),
  );
  return (
    <Card>
      {quotes.length === 0 ? (
        <div style={{ textAlign: "center", padding: "36px 16px" }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>“ ”</div>
          <p className="muted" style={{ margin: 0 }}>Add favorite quotes inside any book and they'll all gather here.</p>
        </div>
      ) : (
        <div className="stack" style={{ gap: 14 }}>
          {quotes.map((q) => (
            <div key={q.key} style={{ borderLeft: "3px solid var(--accent)", padding: "6px 14px" }}>
              <div style={{ fontStyle: "italic", lineHeight: 1.55 }}>“{q.text}”</div>
              <button className="chip accent" style={{ marginTop: 6 }} onClick={() => openRecord(q.book.id)}>
                {q.book.title}{q.book.author ? ` — ${String(q.book.author)}` : ""}
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

function StatsView({ books }: { books: Rec[] }) {
  const year = today().slice(0, 4);
  const rated = books.filter((b) => Number(b.rating) > 0);
  const avgRating = rated.length ? rated.reduce((s, b) => s + Number(b.rating), 0) / rated.length : 0;
  const finishedYear = books.filter((b) => b.status === "finished" && String(b.dateFinished || "").startsWith(year));
  const pagesYear = finishedYear.reduce((s, b) => s + Number(b.pages || 0), 0);

  const countMap = (items: string[]) => {
    const m = new Map<string, number>();
    for (const k of items) if (k) m.set(k, (m.get(k) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const BarList = ({ rows }: { rows: [string, number][] }) => {
    const max = rows[0]?.[1] || 1;
    return rows.length === 0 ? <p className="empty">No data yet.</p> : (
      <div className="stack" style={{ gap: 10 }}>
        {rows.slice(0, 8).map(([label, n]) => (
          <div key={label}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}><span>{label}</span><b>{n}</b></div>
            <div className="meter"><i style={{ width: `${Math.max(4, (n / max) * 100)}%`, background: "var(--accent)" }} /></div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="stack">
      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}><b>{finishedYear.length}</b><span>Finished in {year}</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{pagesYear.toLocaleString()}</b><span>Pages read in {year}</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{avgRating ? avgRating.toFixed(2) : "—"}</b><span>Avg rating ({rated.length})</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{BOOK_STATUSES.map((s) => books.filter((b) => b.status === s).length)[3]}</b><span>DNF</span></div>
      </div>
      <div className="grid-2">
        <Card title="Genres"><BarList rows={countMap(books.map((b) => String(b.genre || "").trim()))} /></Card>
        <Card title="Moods"><BarList rows={countMap(books.flatMap((b) => (Array.isArray(b.moods) ? b.moods.map((x) => String(x).toLowerCase()) : [])))} /></Card>
        <Card title="Pace"><BarList rows={countMap(books.map((b) => String(b.pace || "")))} /></Card>
        <Card title="Formats"><BarList rows={countMap(books.map((b) => String(b.format || "")))} /></Card>
      </div>
    </div>
  );
}
