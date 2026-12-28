import { useRef, useState } from "react";
import { BOOK_STATUSES, type Rec } from "../lib/schema";
import { addMany, addRecord, updateRecord, useStore } from "../lib/store";
import { parseGoodreadsCSV } from "../lib/exports";
import { prettyDate, today } from "../lib/dates";
import { openRecord, printDoc, startNew, toast } from "../lib/ui";
import { RecordForm, SummaryChips } from "../components/Fields";
import { Card, PageHead } from "../components/Page";

const TABS = [
  { id: "library", label: "Library" },
  { id: "quotes", label: "Quotes" },
  { id: "stats", label: "Reading stats" },
];

const fmtRating = (r: unknown) => {
  const n = Number(r);
  if (!n) return "";
  return `${Number.isInteger(n) ? n : n.toFixed(2).replace(/0$/, "")} ★`;
};

/** Dedicated Books & library view (borrowing from StoryGraph, Libib, Literal & Hardcover). */
export function BooksView() {
  const records = useStore((s) => s.data.records);
  const all = records.filter((r) => r.type === "book");
  const [tab, setTab] = useState("library");
  const [view, setView] = useState<"list" | "board">("list");
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [moodFilter, setMoodFilter] = useState("all");
  const fileRef = useRef<HTMLInputElement>(null);

  const allMoods = [
    ...new Set(
      all.flatMap((b) => (Array.isArray(b.moods) ? b.moods.map((m) => String(m).trim().toLowerCase()).filter(Boolean) : [])),
    ),
  ].sort();

  const filtered = all
    .filter((b) => statusFilter === "all" || String(b.status || "unread") === statusFilter)
    .filter((b) => moodFilter === "all" || (Array.isArray(b.moods) && b.moods.some((m) => String(m).toLowerCase() === moodFilter)))
    .filter((b) => !q || JSON.stringify(b).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.title.localeCompare(b.title));

  const year = today().slice(0, 4);
  const finishedThisYear = all.filter((b) => b.status === "finished" && String(b.dateFinished || "").startsWith(year));
  const pagesThisYear = finishedThisYear.reduce((s, b) => s + Number(b.pages || 0), 0);

  return (
    <div className="page">
      <PageHead
        eyebrow="Personal collection"
        title="📚 Books & library"
        desc="Home library, reading status, mood & pace tags, quotes, and Goodreads import."
        right={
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
                    toast(`Imported ${imported.length} book${imported.length === 1 ? "" : "s"} from Goodreads`);
                  }
                } catch {
                  toast("Couldn't read that CSV file");
                }
                e.target.value = "";
              }}
            />
            <button className="btn small" onClick={() => fileRef.current?.click()}>
              Import Goodreads CSV
            </button>
            {tab === "library" && (
              <div className="seg">
                <button className={view === "list" ? "on" : ""} onClick={() => setView("list")}>List</button>
                <button className={view === "board" ? "on" : ""} onClick={() => setView("board")}>Board</button>
              </div>
            )}
          </>
        }
      />

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${t.id === tab ? "active" : ""}`} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>

      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}><b>{all.length}</b><span>Books</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{all.filter((b) => b.status === "reading").length}</b><span>Reading now</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{finishedThisYear.length}</b><span>Finished in {year}</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{pagesThisYear.toLocaleString()}</b><span>Pages read in {year}</span></div>
      </div>

      {tab === "library" && view === "board" && (
        <>
          <div className="row" style={{ marginBottom: 14 }}>
            <input className="input" placeholder="Search books, authors, shelves…" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 320 }} />
            <button className="btn primary" style={{ marginLeft: "auto" }} onClick={() => startNew("book", {})}>+ Add book</button>
          </div>
          <div className="board">
            {BOOK_STATUSES.map((st) => {
              const list = filtered.filter((b) => String(b.status || "unread") === st);
              return (
                <div key={st} className="board-col">
                  <h3>{st} · {list.length}</h3>
                  {list.map((b) => (
                    <div key={b.id} className="card board-card" onClick={() => openRecord(b.id)}>
                      <div style={{ fontWeight: 600, marginBottom: 4 }}>{b.title}</div>
                      <div className="row wrap" style={{ gap: 4 }}>
                        {b.author ? <span className="chip">{String(b.author)}</span> : null}
                        {b.pace ? <span className="chip">{String(b.pace)}</span> : null}
                        {b.rating ? <span className="chip accent">{fmtRating(b.rating)}</span> : null}
                        {b.lentTo ? <span className="chip warn">Lent: {String(b.lentTo)}</span> : null}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === "library" && view === "list" && (
        <div className="split">
          <Card title="Add book">
            <RecordForm type="book" onSubmit={(f) => { addRecord("book", f); toast("Book saved"); }} />
          </Card>
          <Card
            title="Saved books"
            right={
              <>
                <span>{filtered.length} shown</span>
                {filtered.length > 0 && (
                  <button className="btn small" onClick={() => printDoc({ kind: "collection", type: "book", ids: filtered.map((b) => b.id), title: "Books & library" })}>
                    Print
                  </button>
                )}
              </>
            }
          >
            <div className="row wrap" style={{ marginBottom: 12, gap: 6 }}>
              <input className="input" placeholder="Search title, author, genre, mood…" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 160 }} />
              <select className="input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={{ width: 140 }}>
                <option value="all">All statuses</option>
                {BOOK_STATUSES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
              </select>
              {allMoods.length > 0 && (
                <select className="input" value={moodFilter} onChange={(e) => setMoodFilter(e.target.value)} style={{ width: 140 }}>
                  <option value="all">All moods</option>
                  {allMoods.map((m) => <option key={m} value={m}>#{m}</option>)}
                </select>
              )}
            </div>

            {filtered.length === 0 ? (
              <p className="empty">No books here yet. Add one on the left, or click **Import Goodreads CSV** above.</p>
            ) : (
              <div className="list">
                {filtered.map((b) => <BookRow key={b.id} book={b} />)}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === "quotes" && <QuotesTab books={all} />}
      {tab === "stats" && <StatsTab books={all} year={year} />}
    </div>
  );
}

function BookRow({ book }: { book: Rec }) {
  const pages = Number(book.pages || 0);
  const cur = Number(book.currentPage || 0);
  const pct = pages > 0 ? Math.min(100, Math.round((cur / pages) * 100)) : undefined;
  return (
    <div className="list-row" style={{ flexWrap: "wrap" }}>
      <span className="kind-icon">📚</span>
      <div className="main-col" style={{ minWidth: 160 }}>
        <div className="title" onClick={() => openRecord(book.id)}>{book.title}</div>
        <div className="sub">
          <SummaryChips rec={book} skip={["rating", "moods"]} />
          {book.pace ? <span className="chip">{String(book.pace)} pace</span> : null}
          {Array.isArray(book.moods) && book.moods.map((m) => <span key={String(m)} className="chip">#{String(m)}</span>)}
          {book.rating ? <span className="chip accent">{fmtRating(book.rating)}</span> : null}
          {book.lentTo ? <span className="chip warn">Lent to {String(book.lentTo)}</span> : null}
          {book.status === "DNF" && book.dnfReason ? <span className="chip danger">DNF: {String(book.dnfReason)}</span> : null}
          {book.dateStarted ? <span className="chip">Started {prettyDate(String(book.dateStarted))}</span> : null}
          {book.dateFinished ? <span className="chip ok">Finished {prettyDate(String(book.dateFinished))}</span> : null}
        </div>
        {pct !== undefined && book.status === "reading" && (
          <div className="row" style={{ gap: 8, marginTop: 6, maxWidth: 260 }}>
            <div className="meter" style={{ flex: 1, marginTop: 0 }}><i style={{ width: `${Math.max(2, pct)}%`, background: "var(--accent)" }} /></div>
            <span className="small muted">{cur}/{pages} ({pct}%)</span>
          </div>
        )}
      </div>
      <div className="row" style={{ gap: 5 }}>
        {book.lentTo ? (
          <button className="btn small" onClick={() => { updateRecord(book.id, { lentTo: undefined }); toast("Marked returned"); }}>Returned</button>
        ) : null}
        {book.status === "reading" && (
          <button className="btn small" onClick={() => { updateRecord(book.id, { status: "finished", dateFinished: today(), ...(pages ? { currentPage: pages } : {}) }); toast("Finished!"); }}>Finish</button>
        )}
      </div>
    </div>
  );
}

function QuotesTab({ books }: { books: Rec[] }) {
  const quotes = books.flatMap((b) =>
    String(b.quotes || "")
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((text, i) => ({ key: `${b.id}_${i}`, text, book: b })),
  );
  return (
    <Card title="Saved quotes & highlights" right={<span>{quotes.length} saved</span>}>
      {quotes.length === 0 ? (
        <p className="empty">Add favorite quotes inside any book to collect them all here.</p>
      ) : (
        <div className="stack" style={{ gap: 12 }}>
          {quotes.map((q) => (
            <div key={q.key} style={{ borderLeft: "3px solid var(--accent)", padding: "6px 14px" }}>
              <div style={{ fontStyle: "italic", lineHeight: 1.5 }}>“{q.text}”</div>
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

function StatsTab({ books, year }: { books: Rec[]; year: string }) {
  const rated = books.filter((b) => Number(b.rating) > 0);
  const avgRating = rated.length ? rated.reduce((s, b) => s + Number(b.rating), 0) / rated.length : 0;
  const countMap = (items: string[]) => {
    const m = new Map<string, number>();
    for (const k of items) if (k) m.set(k, (m.get(k) || 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const genres = countMap(books.map((b) => String(b.genre || "").trim()));
  const moods = countMap(books.flatMap((b) => (Array.isArray(b.moods) ? b.moods.map((x) => String(x).toLowerCase()) : [])));
  const paces = countMap(books.map((b) => String(b.pace || "")));
  const formats = countMap(books.map((b) => String(b.format || "")));
  const dnfs = books.filter((b) => b.status === "DNF").length;
  const finishedYear = books.filter((b) => b.status === "finished" && String(b.dateFinished || "").startsWith(year)).length;

  const BarList = ({ rows }: { rows: [string, number][] }) => {
    const max = rows[0]?.[1] || 1;
    return rows.length === 0 ? <p className="empty">No data yet.</p> : (
      <div className="stack" style={{ gap: 10 }}>
        {rows.slice(0, 8).map(([label, n]) => (
          <div key={label}>
            <div className="row" style={{ justifyContent: "space-between", marginBottom: 4 }}>
              <span>{label}</span><b>{n}</b>
            </div>
            <div className="meter"><i style={{ width: `${Math.max(4, (n / max) * 100)}%`, background: "var(--accent)" }} /></div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="stack">
      <div className="stats">
        <div className="card stat" style={{ cursor: "default" }}><b>{avgRating ? avgRating.toFixed(2) : "—"}</b><span>Avg rating ({rated.length} rated)</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{finishedYear}</b><span>Finished in {year}</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{dnfs}</b><span>DNF</span></div>
        <div className="card stat" style={{ cursor: "default" }}><b>{books.filter((b) => b.owned).length}</b><span>Owned copies</span></div>
      </div>
      <div className="grid-2">
        <Card title="Genres"><BarList rows={genres} /></Card>
        <Card title="Moods"><BarList rows={moods} /></Card>
        <Card title="Pace"><BarList rows={paces} /></Card>
        <Card title="Formats"><BarList rows={formats} /></Card>
      </div>
    </div>
  );
}
