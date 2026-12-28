/**
 * Exports that other apps understand:
 *  - Calendar (.ics): Outlook, Google Calendar, Apple Calendar, Thunderbird…
 *  - Spreadsheet (.csv): Excel, Numbers, Google Sheets
 *  - Notes (.md / .txt): OneNote, Notion, Obsidian, Word, any text editor
 *  - Full backup (.json): to move everything to another computer
 */
import { TYPES, type Rec, type SaraData, type TypeId } from "./schema";
import { addDays, today } from "./dates";
import { indexRecords } from "./queries";

// ---------- calendar (.ics) ----------

const icsEscape = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const icsDate = (iso: string) => iso.replace(/-/g, "");
const stamp = () => new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");

/** Folds long lines to 75 octets as the iCalendar spec asks. */
function fold(line: string): string {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = " " + rest.slice(74);
  }
  out.push(rest);
  return out.join("\r\n");
}

function rrule(every: unknown, unit: unknown): string | undefined {
  const n = Number(every);
  if (!n) return undefined;
  const freq = { days: "DAILY", weeks: "WEEKLY", months: "MONTHLY", years: "YEARLY" }[String(unit || "months")];
  return freq ? `RRULE:FREQ=${freq};INTERVAL=${n}` : undefined;
}

export interface IcsOptions {
  tasks?: boolean;
  maintenance?: boolean;
  bills?: boolean;
  events?: boolean;
  /** Only things on/after this date. */
  from?: string;
}

export function toICS(records: Rec[], opts: IcsOptions = { tasks: true, maintenance: true, bills: true, events: true }): string {
  const idx = indexRecords(records);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//The Aelwyd Logs//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:The Aelwyd Logs"];
  const from = opts.from || "0000-00-00";
  const add = (r: Rec, date: string, title: string, desc: string[], time?: string, repeat?: string) => {
    if (date < from) return;
    lines.push("BEGIN:VEVENT", `UID:${r.id}@aelwyd`, `DTSTAMP:${stamp()}`);
    if (time) {
      const [h, m] = time.split(":");
      const start = `${icsDate(date)}T${h.padStart(2, "0")}${(m || "00").padStart(2, "0")}00`;
      const endH = String(Math.min(23, Number(h) + 1)).padStart(2, "0");
      lines.push(`DTSTART:${start}`, `DTEND:${icsDate(date)}T${endH}${(m || "00").padStart(2, "0")}00`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${icsDate(date)}`, `DTEND;VALUE=DATE:${icsDate(addDays(date, 1))}`, "TRANSP:TRANSPARENT");
    }
    lines.push(`SUMMARY:${icsEscape(title)}`);
    if (desc.filter(Boolean).length) lines.push(`DESCRIPTION:${icsEscape(desc.filter(Boolean).join("\n"))}`);
    if (r.location) lines.push(`LOCATION:${icsEscape(String(r.location))}`);
    if (repeat) lines.push(repeat);
    lines.push("END:VEVENT");
  };
  for (const r of records) {
    const item = r.itemId ? idx.get(String(r.itemId))?.title : undefined;
    if (opts.events && r.type === "event" && r.date) add(r, String(r.date), r.title, [String(r.notes || "")], r.time ? String(r.time) : undefined);
    if (opts.tasks && r.type === "task" && r.due && !r.done)
      add(r, String(r.due), `☐ ${r.title}`, [item ? `Item: ${item}` : "", String(r.details || "")], undefined, rrule(r.repeatEvery, r.repeatUnit));
    if (opts.maintenance && r.type === "maintenance" && r.nextDue)
      add(r, String(r.nextDue), `🔧 ${r.title}`, [item ? `Item: ${item}` : "", r.lastDone ? `Last done: ${r.lastDone}` : "", String(r.notes || "")], undefined, rrule(r.repeatEvery, r.repeatUnit));
    if (opts.bills && r.type === "bill" && r.due && !r.paid)
      add(r, String(r.due), `💳 ${r.title}${r.amount !== undefined ? ` ($${r.amount})` : ""}`, [r.category ? `Category: ${r.category}` : "", r.autopay ? "Autopay" : "Manual payment", r.account ? `Account: ${r.account}` : "", String(r.notes || "")], undefined, rrule(r.repeatEvery, r.repeatUnit));
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

// ---------- spreadsheet (.csv) ----------

const csvCell = (v: unknown) => {
  const s = v === undefined || v === null ? "" : Array.isArray(v) ? v.join(", ") : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV for one record type, with linked records shown by name. Starts with a BOM so Excel reads accents correctly. */
export function toCSV(records: Rec[], type: TypeId): string {
  const def = TYPES[type];
  const idx = indexRecords(records);
  const rows = records.filter((r) => r.type === type).sort((a, b) => a.title.localeCompare(b.title));
  const fields = def.fields;
  const header = [def.titleLabel, ...fields.map((f) => f.label), "ID"];
  const body = rows.map((r) => [
    r.title,
    ...fields.map((f) => (f.kind === "ref" ? idx.get(String(r[f.key]))?.title ?? "" : f.kind === "bool" ? (r[f.key] ? "Yes" : "") : r[f.key])),
    r.id,
  ]);
  return "\ufeff" + [header, ...body].map((row) => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// ---------- notes (.md / .txt) ----------

export function notesToMarkdown(records: Rec[]): string {
  const idx = indexRecords(records);
  const notes = records.filter((r) => r.type === "note").sort((a, b) => a.title.localeCompare(b.title));
  const parts = [`# Notes from The Aelwyd Logs\n\n_Exported ${today()}_\n`];
  for (const n of notes) {
    const meta = [n.itemId && idx.get(String(n.itemId)) ? `Item: ${idx.get(String(n.itemId))!.title}` : "", n.areaId && idx.get(String(n.areaId)) ? `Space: ${idx.get(String(n.areaId))!.title}` : ""].filter(Boolean);
    parts.push(`## ${n.title}\n${meta.length ? `\n_${meta.join(" · ")}_\n` : ""}\n${String(n.body || "").trim()}\n`);
  }
  return parts.join("\n");
}

export function notesToText(records: Rec[]): string {
  return notesToMarkdown(records)
    .replace(/^#+ /gm, "")
    .replace(/_/g, "");
}

// ---------- full backup / transfer ----------

export function backupJSON(data: SaraData): string {
  return JSON.stringify(data, null, 2);
}

export interface MergeResult {
  data: SaraData;
  added: number;
  updated: number;
  kept: number;
}

/** Combines an imported file with the current data: new records are added; for the same record, the newer edit wins. */
export function mergeData(current: SaraData, incoming: SaraData): MergeResult {
  const map = new Map(current.records.map((r) => [r.id, r]));
  let added = 0;
  let updated = 0;
  let kept = 0;
  for (const r of incoming.records || []) {
    const mine = map.get(r.id);
    if (!mine) {
      map.set(r.id, r);
      added++;
    } else if ((r.updatedAt || "") > (mine.updatedAt || "")) {
      map.set(r.id, r);
      updated++;
    } else kept++;
  }
  return { data: { ...current, records: [...map.values()], updatedAt: new Date().toISOString() }, added, updated, kept };
}

// ---------- Goodreads CSV import ----------

function parseCSVRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') inQuotes = false;
      else cell += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    if (row.some((c) => c.trim())) rows.push(row);
  }
  return rows;
}

const cleanISBN = (s: string) => s.replace(/[="']/g, "").trim();
const grDate = (s: string) => (s ? s.trim().replace(/\//g, "-") : undefined);

/** Parses a Goodreads library export CSV into book records. */
export function parseGoodreadsCSV(text: string): Rec[] {
  const rows = parseCSVRows(text.replace(/^\ufeff/, ""));
  if (rows.length < 2) return [];
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name.toLowerCase());
  const iTitle = col("Title");
  const iAuthor = col("Author");
  const iISBN13 = col("ISBN13");
  const iISBN = col("ISBN");
  const iRating = col("My Rating");
  const iPages = col("Number of Pages");
  const iShelf = col("Exclusive Shelf");
  const iRead = col("Date Read");
  const iReview = col("My Review");
  const iBinding = col("Binding");
  const now = new Date().toISOString();

  return rows
    .slice(1)
    .filter((r) => (r[iTitle] || "").trim())
    .map((r, idx) => {
      const shelf = (r[iShelf] || "").toLowerCase();
      const status = shelf === "read" ? "finished" : shelf === "currently-reading" ? "reading" : shelf === "did-not-finish" || shelf === "dnf" ? "DNF" : "unread";
      const rating = Number(r[iRating] || 0);
      const binding = (r[iBinding] || "").toLowerCase();
      const format = binding.includes("hard") ? "Hardcover" : binding.includes("paper") ? "Paperback" : binding.includes("kindle") || binding.includes("ebook") ? "E-book" : binding.includes("audio") ? "Audiobook" : undefined;
      const isbn = cleanISBN(r[iISBN13] || "") || cleanISBN(r[iISBN] || "") || undefined;
      return {
        id: `book_gr_${Date.now().toString(36)}_${idx}`,
        type: "book" as const,
        title: (r[iTitle] || "").trim(),
        author: (r[iAuthor] || "").trim() || undefined,
        isbn,
        rating: rating > 0 ? rating : undefined,
        pages: Number(r[iPages] || 0) || undefined,
        status,
        format,
        dateFinished: grDate(r[iRead] || ""),
        notes: (r[iReview] || "").trim() || undefined,
        owned: false,
        createdAt: now,
        updatedAt: now,
      };
    });
}
