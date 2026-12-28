/**
 * Quick-capture parser: turns a line of text into a record draft.
 *
 *   "Replaced filter #furnace $24 yesterday"  → timeline entry, linked to Furnace, $24, yesterday
 *   "Call plumber tomorrow !"                  → high-priority task due tomorrow
 *   "event: Dentist jan 12 2pm"                → event
 *   "note: Paint is Behr Sage Green #bedroom"  → note
 *
 * No AI involved; just predictable rules.
 */
import type { Rec, TypeId } from "./schema";
import { addDays, addInterval, fromISO, toISO, today } from "./dates";
import { slug } from "./queries";

export interface Draft {
  type: TypeId;
  title: string;
  date?: string;
  time?: string;
  amount?: number;
  tags: string[];
  priority?: string;
  repeatEvery?: number;
  repeatUnit?: string;
  links: { itemId?: string; roomId?: string; areaId?: string; personId?: string };
  typeWasExplicit: boolean;
}

const PREFIXES: [RegExp, TypeId][] = [
  [/^(task|todo|t)\s*[:\s]\s*/i, "task"],
  [/^(event|e)\s*:\s*/i, "event"],
  [/^(note|n)\s*:\s*/i, "note"],
  [/^(log|done|did)\s*:\s*/i, "log"],
  [/^(item|inv)\s*:\s*/i, "item"],
  [/^(project|p)\s*:\s*/i, "project"],
];

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTH_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** Words that hint the thing already happened (→ timeline) rather than needs doing (→ task). */
const PAST = /\b(replaced|fixed|cleaned|paid|bought|installed|serviced|changed|repaired|finished|painted|did|got|had|visited|took|gave|flushed|mowed|picked up)\b/i;

export function parseCapture(input: string, records: Rec[], ref: string): Draft {
  let text = ` ${input.trim()} `;
  let type: TypeId | undefined;
  let typeWasExplicit = false;

  const trimmed = text.trim();
  for (const [re, t] of PREFIXES) {
    if (re.test(trimmed)) {
      type = t;
      typeWasExplicit = true;
      text = ` ${trimmed.replace(re, "")} `;
      break;
    }
  }

  const take = (re: RegExp): RegExpMatchArray | null => {
    const m = text.match(re);
    if (m) text = text.replace(m[0], " ");
    return m;
  };

  // amount: $24, $1,200.50
  let amount: number | undefined;
  const money = take(/\s\$(\d[\d,]*(?:\.\d{1,2})?)(?=\s)/);
  if (money) amount = Number(money[1].replace(/,/g, ""));

  // priority: "!" or "!high"
  let priority: string | undefined;
  const bang = take(/\s!(high|low|normal)?(?=\s)/i);
  if (bang) priority = (bang[1] || "high").toLowerCase();

  // repeat: "every 3 months", "every week", "monthly"
  let repeatEvery: number | undefined;
  let repeatUnit: string | undefined;
  const every = take(/\severy\s+(\d+\s+)?(day|week|month|year)s?(?=\s)/i);
  if (every) {
    repeatEvery = every[1] ? Number(every[1]) : 1;
    repeatUnit = every[2].toLowerCase() + "s";
  } else {
    const ly = take(/\s(daily|weekly|monthly|yearly|annually)(?=\s)/i);
    if (ly) {
      repeatEvery = 1;
      repeatUnit = { daily: "days", weekly: "weeks", monthly: "months", yearly: "years", annually: "years" }[ly[1].toLowerCase()];
    }
  }

  // time: 2pm, 2:30pm, 14:00, "at 9"
  let time: string | undefined;
  const tm = take(/\s(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)(?=\s)/i) || take(/\s(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)(?=\s)/);
  if (tm) {
    let h = Number(tm[1]);
    const ap = tm[3]?.toLowerCase();
    if (ap === "pm" && h < 12) h += 12;
    if (ap === "am" && h === 12) h = 0;
    time = `${String(h).padStart(2, "0")}:${tm[2] || "00"}`;
  }

  // tags
  const tags: string[] = [];
  text = text.replace(/\s#([\p{L}\p{N}_-]+)/gu, (_m, tag: string) => {
    tags.push(tag);
    return " ";
  });

  // dates
  let date: string | undefined;
  let future: boolean | undefined;
  const refD = fromISO(ref);
  const relWords: [RegExp, () => string, boolean][] = [
    [/\s(today|tonight)(?=\s)/i, () => ref, false],
    [/\s(yesterday)(?=\s)/i, () => addDays(ref, -1), false],
    [/\s(tomorrow|tmrw)(?=\s)/i, () => addDays(ref, 1), true],
    [/\snext week(?=\s)/i, () => addDays(ref, 7), true],
    [/\snext month(?=\s)/i, () => addInterval(ref, 1, "months"), true],
  ];
  for (const [re, fn, fut] of relWords) {
    if (take(re)) {
      date = fn();
      future = fut;
      break;
    }
  }
  if (!date) {
    const inN = take(/\sin\s+(\d+)\s+(day|week|month|year)s?(?=\s)/i);
    if (inN) {
      date = addInterval(ref, Number(inN[1]), inN[2].toLowerCase() + "s");
      future = true;
    }
  }
  if (!date) {
    const agoN = take(/\s(\d+)\s+(day|week|month|year)s?\s+ago(?=\s)/i);
    if (agoN) {
      const n = Number(agoN[1]);
      const unit = agoN[2].toLowerCase();
      date = unit === "day" ? addDays(ref, -n) : unit === "week" ? addDays(ref, -7 * n) : addInterval(ref, -n, unit + "s");
      future = false;
    }
  }
  if (!date) {
    const iso = take(/\s(\d{4})-(\d{1,2})-(\d{1,2})(?=\s)/);
    if (iso) date = toISO(new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])));
  }
  if (!date) {
    const mdy = take(/\s(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?(?=\s)/);
    if (mdy) date = monthDay(Number(mdy[1]) - 1, Number(mdy[2]), mdy[3], refD);
  }
  if (!date) {
    const md = take(new RegExp(`\\s(?:on\\s+)?(${MONTH_NAMES.join("|")})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?(?=\\s)`, "i"));
    if (md) date = monthDay(MONTH_NAMES.indexOf(md[1].toLowerCase().slice(0, 3)), Number(md[2]), md[3], refD);
  }
  if (!date) {
    const dm = take(new RegExp(`\\s(?:on\\s+)?(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_NAMES.join("|")})[a-z]*(?:\\s+(\\d{4}))?(?=\\s)`, "i"));
    if (dm) date = monthDay(MONTH_NAMES.indexOf(dm[2].toLowerCase().slice(0, 3)), Number(dm[1]), dm[3], refD);
  }
  const looksPast = PAST.test(text);
  if (!date) {
    const wd = take(new RegExp(`\\s(?:on\\s+|next\\s+|last\\s+)?(${WEEKDAYS.map((w) => w.slice(0, 3)).join("|")})[a-z]*(?=\\s)`, "i"));
    if (wd) {
      const target = WEEKDAYS.findIndex((w) => w.startsWith(wd[1].toLowerCase()));
      const wantPast = /last\s/i.test(wd[0]) || (looksPast && !/next\s/i.test(wd[0]));
      let diff = target - refD.getDay();
      if (wantPast) {
        if (diff >= 0) diff -= 7;
      } else if (diff <= 0) diff += 7;
      date = addDays(ref, diff);
    }
  }

  const title = text.replace(/\s+/g, " ").trim().replace(/^[-–:,]\s*/, "");

  // Decide the type when not given explicitly.
  if (!type) {
    if (date && date > ref) type = time ? "event" : "task";
    else if (looksPast || amount !== undefined || (date && date < ref)) type = "log";
    else type = "task";
    if (future === false && type === "task") type = "log";
  }

  // Link tags to existing things: #furnace → item "Furnace", #kitchen → room, #pets → area.
  const links: Draft["links"] = {};
  const keyFor: Partial<Record<TypeId, keyof Draft["links"]>> = { item: "itemId", room: "roomId", area: "areaId", person: "personId" };
  for (const tag of tags) {
    const s = slug(tag);
    if (!s) continue;
    for (const kind of ["item", "room", "area", "person"] as TypeId[]) {
      const k = keyFor[kind]!;
      if (links[k]) continue;
      const hit =
        records.find((r) => r.type === kind && slug(r.title) === s) ||
        records.find((r) => r.type === kind && slug(r.title).startsWith(s) && s.length >= 3) ||
        records.find((r) => r.type === kind && r.title.toLowerCase().split(/[^a-z0-9]+/).includes(tag.toLowerCase()));
      if (hit) {
        links[k] = hit.id;
        break;
      }
    }
  }

  return { type, title, date, time, amount, tags, priority, repeatEvery, repeatUnit, links, typeWasExplicit };
}

function monthDay(month: number, day: number, year: string | undefined, refD: Date): string {
  let y = year ? Number(year.length === 2 ? "20" + year : year) : refD.getFullYear();
  let d = new Date(y, month, day);
  // Without a year, pick the nearest sensible one (within ~6 months either side).
  if (!year) {
    const diff = (d.getTime() - refD.getTime()) / 86400000;
    if (diff < -180) d = new Date(++y, month, day);
    else if (diff > 180) d = new Date(--y, month, day);
  }
  return toISO(d);
}

/** Turns a draft into record fields for the store. */
export function draftToFields(d: Draft): Partial<Rec> {
  const f: Partial<Rec> = { title: d.title, ...d.links };
  switch (d.type) {
    case "task":
      if (d.date) f.due = d.date;
      if (d.priority) f.priority = d.priority;
      if (d.repeatEvery) Object.assign(f, { repeatEvery: d.repeatEvery, repeatUnit: d.repeatUnit });
      break;
    case "event":
      if (d.date) f.date = d.date;
      if (d.time) f.time = d.time;
      break;
    case "log":
      f.date = d.date || today();
      if (d.amount !== undefined) f.amount = d.amount;
      if (d.tags.length) f.tags = d.tags;
      break;
    case "project":
      if (d.date) f.date = d.date;
      if (d.amount !== undefined) f.cost = d.amount;
      f.status = d.date && d.date > today() ? "planned" : "done";
      break;
    case "item":
      if (d.amount !== undefined) f.price = d.amount;
      if (d.date) f.purchaseDate = d.date;
      break;
    case "note":
      break;
    case "maintenance":
      if (d.date) f.nextDue = d.date;
      if (d.repeatEvery) Object.assign(f, { repeatEvery: d.repeatEvery, repeatUnit: d.repeatUnit });
      break;
  }
  // Records about rooms/items inherit the life area through links; otherwise default to Home.
  if (!f.areaId && !f.itemId && !f.roomId) f.areaId = "area_home";
  return f;
}
