/**
 * Printing (and Save as PDF via the Mac print dialog).
 * Print views render into a hidden #print area; @media print shows only that area,
 * always black-on-white regardless of theme.
 */
import { useEffect } from "react";
import { TYPES, type Rec, type TypeId } from "../lib/schema";
import { useStore } from "../lib/store";
import { longDate, today } from "../lib/dates";
import { connections, indexRecords, inArea, roomOf } from "../lib/queries";
import { isTauri } from "../lib/persist";
import { useUI, type PrintJob, clearPrint } from "../lib/ui";

async function runPrint() {
  if (isTauri()) {
    const { invoke } = await import("@tauri-apps/api/core");
    await invoke("print_page");
  } else {
    window.print();
  }
}

const fmt = (rec: Rec, key: string) => {
  const f = TYPES[rec.type].fields.find((x) => x.key === key);
  const v = rec[key];
  if (v === undefined || v === null || v === "") return "";
  if (f?.kind === "money") return Number(v).toLocaleString(undefined, { style: "currency", currency: "USD" });
  if (f?.kind === "bool") return v ? "Yes" : "No";
  if (Array.isArray(v)) return v.map((t) => `#${t}`).join(" ");
  return String(v);
};

export function PrintRoot() {
  const job = useUI((u) => u.printJob);
  useEffect(() => {
    if (!job) return;
    const after = () => clearPrint();
    window.addEventListener("afterprint", after, { once: true });
    const t = setTimeout(() => {
      runPrint().finally(() => setTimeout(clearPrint, 1500));
    }, 60);
    return () => {
      clearTimeout(t);
      window.removeEventListener("afterprint", after);
    };
  }, [job]);
  return <div id="print">{job && <PrintDoc job={job} />}</div>;
}

function Header({ title, sub }: { title: string; sub?: string }) {
  return (
    <header className="p-head">
      <div className="p-brand">The Aelwyd Logs · {longDate(today())}</div>
      <h1>{title}</h1>
      {sub && <p>{sub}</p>}
    </header>
  );
}

function PrintDoc({ job }: { job: PrintJob }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);

  if (job.kind === "record") {
    const r = idx.get(job.id);
    if (!r) return null;
    const def = TYPES[r.type];
    const { incoming } = connections(r, records, idx);
    const body = r.type === "note" ? String(r.body || "") : "";
    return (
      <>
        <Header title={r.title} sub={def.label} />
        <table className="p-props">
          <tbody>
            {def.fields
              .filter((f) => f.key !== "body" && r[f.key] !== undefined && r[f.key] !== "")
              .map((f) => (
                <tr key={f.key}>
                  <th>{f.label}</th>
                  <td>{f.kind === "ref" ? idx.get(String(r[f.key]))?.title || "" : fmt(r, f.key)}</td>
                </tr>
              ))}
          </tbody>
        </table>
        {body && <div className="p-body">{body}</div>}
        {incoming.length > 0 && (
          <>
            <h2>Connected</h2>
            <RecTable recs={incoming} showType />
          </>
        )}
      </>
    );
  }

  if (job.kind === "collection") {
    const list = (job.ids ? job.ids.map((id) => idx.get(id)).filter(Boolean) as Rec[] : records.filter((r) => r.type === job.type)).sort((a, b) => a.title.localeCompare(b.title));
    return (
      <>
        <Header title={job.title || TYPES[job.type].plural} sub={`${list.length} records`} />
        {job.type === "note" ? <Notes list={list} /> : <RecTable recs={list} type={job.type} />}
      </>
    );
  }

  if (job.kind === "inventory") {
    const items = inArea(records, idx, "area_home", "item");
    const rooms = records.filter((r) => r.type === "room").sort((a, b) => a.title.localeCompare(b.title));
    const groups: [string, Rec[]][] = rooms.map((room) => [`${room.title}`, items.filter((i) => roomOf(i, idx) === room.id)]);
    groups.push(["No room", items.filter((i) => !i.roomId)]);
    const total = items.reduce((s, i) => s + Number(i.price || 0), 0);
    return (
      <>
        <Header title="Home inventory" sub={`${items.length} items · total recorded value ${total.toLocaleString(undefined, { style: "currency", currency: "USD" })}`} />
        {groups
          .filter(([, l]) => l.length)
          .map(([name, l]) => (
            <section key={name} className="p-section">
              <h2>{name}</h2>
              <table className="p-table">
                <thead>
                  <tr>
                    <th>Item</th><th>Category</th><th>Brand</th><th>Model</th><th>Serial</th><th>Purchased</th><th>Warranty</th><th className="num">Price</th>
                  </tr>
                </thead>
                <tbody>
                  {l.sort((a, b) => a.title.localeCompare(b.title)).map((i) => (
                    <tr key={i.id}>
                      <td>{i.title}</td><td>{fmt(i, "category")}</td><td>{fmt(i, "brand")}</td><td>{fmt(i, "model")}</td><td>{fmt(i, "serial")}</td>
                      <td>{fmt(i, "purchaseDate")}</td><td>{fmt(i, "warrantyUntil")}</td><td className="num">{fmt(i, "price")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
      </>
    );
  }

  return null;
}

function Notes({ list }: { list: Rec[] }) {
  return (
    <>
      {list.map((n) => (
        <section key={n.id} className="p-section p-note">
          <h2>{n.title}</h2>
          <div className="p-body">{String(n.body || "")}</div>
        </section>
      ))}
    </>
  );
}

function RecTable({ recs, type, showType }: { recs: Rec[]; type?: TypeId; showType?: boolean }) {
  const records = useStore((s) => s.data.records);
  const idx = indexRecords(records);
  const cols = type ? TYPES[type].fields.filter((f) => !f.advanced && f.kind !== "longtext").slice(0, 7) : [];
  return (
    <table className="p-table">
      <thead>
        <tr>
          {showType && <th>Type</th>}
          <th>{type ? TYPES[type].titleLabel : "Title"}</th>
          {cols.map((c) => (
            <th key={c.key}>{c.label}</th>
          ))}
          {showType && <th>Date</th>}
        </tr>
      </thead>
      <tbody>
        {recs.map((r) => (
          <tr key={r.id}>
            {showType && <td>{TYPES[r.type].label}</td>}
            <td>{r.title}</td>
            {cols.map((c) => (
              <td key={c.key}>{c.kind === "ref" ? idx.get(String(r[c.key]))?.title || "" : fmt(r, c.key)}</td>
            ))}
            {showType && <td>{String(r.date || r.nextDue || r.due || "")}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
