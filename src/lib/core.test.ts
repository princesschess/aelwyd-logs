import { describe, expect, it } from "vitest";
import { parseCapture, draftToFields } from "./capture";
import { addInterval } from "./dates";
import { starterRecords, sampleRecords } from "./seed";
import { agenda, areaOf, indexRecords, isPartLow, monthlyBillEstimate } from "./queries";
import { mergeData, parseGoodreadsCSV, toCSV, toICS } from "./exports";
import { emptyData } from "./seed";
import { normalize } from "./store";

const REF = "2026-12-28"; // a Monday
const records = [...starterRecords(), ...sampleRecords(REF)];

describe("addInterval", () => {
  it("adds days, weeks, months, years", () => {
    expect(addInterval("2026-12-28", 3, "days")).toBe("2026-12-31");
    expect(addInterval("2026-12-28", 2, "weeks")).toBe("2027-01-11");
    expect(addInterval("2026-10-02", 3, "months")).toBe("2027-01-02");
    expect(addInterval("2026-02-14", 1, "years")).toBe("2027-02-14");
  });
  it("clamps to month end", () => {
    expect(addInterval("2027-01-31", 1, "months")).toBe("2027-02-28");
    expect(addInterval("2028-01-31", 1, "months")).toBe("2028-02-29");
  });
});

describe("parseCapture", () => {
  const p = (s: string) => parseCapture(s, records, REF);

  it("past action with tag and amount becomes a timeline entry linked to the item", () => {
    const d = p("Replaced filter #furnace $24 yesterday");
    expect(d.type).toBe("log");
    expect(d.title).toBe("Replaced filter");
    expect(d.amount).toBe(24);
    expect(d.date).toBe("2026-12-27");
    expect(d.links.itemId).toBe("item_furnace");
  });

  it("future thing becomes a task", () => {
    const d = p("Call plumber tomorrow !");
    expect(d.type).toBe("task");
    expect(d.date).toBe("2026-12-29");
    expect(d.priority).toBe("high");
    expect(d.title).toBe("Call plumber");
  });

  it("future thing with a time becomes an event", () => {
    const d = p("Dentist jan 12 2pm");
    expect(d.type).toBe("event");
    expect(d.date).toBe("2027-01-12");
    expect(d.time).toBe("14:00");
  });

  it("explicit prefixes win", () => {
    expect(p("note: Paint is Behr Sage Green #bedroom").type).toBe("note");
    expect(p("note: Paint is Behr Sage Green #bedroom").links.roomId).toBe("room_bedroom");
    expect(p("task: replaced nothing").type).toBe("task");
  });

  it("weekday names: future for plans, past for past actions", () => {
    expect(p("Mow lawn friday").date).toBe("2027-01-01");
    expect(p("Mowed lawn friday").date).toBe("2026-12-25");
  });

  it("repeats", () => {
    const d = p("Water plants every 2 weeks");
    expect(d.repeatEvery).toBe(2);
    expect(d.repeatUnit).toBe("weeks");
  });

  it("tags can link to life areas", () => {
    expect(p("Vet bill paid #pets $80").links.areaId).toBe("area_pets");
  });

  it("draft → fields defaults to Home when nothing is linked", () => {
    const f = draftToFields(p("Buy lightbulbs"));
    expect(f.areaId).toBe("area_home");
  });
});

describe("queries", () => {
  it("follows links to find the life area", () => {
    const idx = indexRecords(records);
    const filter = idx.get("maint_hvac_filter")!;
    const copy = { ...filter, areaId: undefined };
    expect(areaOf(copy, idx)).toBe("area_home");
  });

  it("agenda puts overdue first and skips done tasks", () => {
    const a = agenda(records);
    expect(a[0].overdue).toBe(true);
    expect(a.some((e) => e.rec.done)).toBe(false);
  });
});

describe("normalize", () => {
  it("repairs partial data from hand/AI edits", () => {
    const d = normalize({ records: [{ type: "task", title: "Hi" }] });
    expect(d.records.find((r) => r.type === "task")?.id).toBeTruthy();
    expect(d.records.some((r) => r.id === "area_home")).toBe(true);
    expect(d.settings.darkTheme).toBe("space");
  });
});

describe("bills, parts & exports", () => {
  it("normalizes recurring bills to monthly equivalents", () => {
    const idx = indexRecords(records);
    expect(monthlyBillEstimate(idx.get("bill_internet")!)).toBeCloseTo(75, 2);
    expect(monthlyBillEstimate(idx.get("bill_home_ins")!)).toBeCloseTo(140, 2);
    expect(monthlyBillEstimate({ ...idx.get("bill_internet")!, repeatEvery: undefined })).toBe(0);
  });

  it("detects low-stock consumable parts only", () => {
    const idx = indexRecords(records);
    expect(isPartLow(idx.get("part_fridge_filter")!)).toBe(true);
    expect(isPartLow(idx.get("part_hvac_filter")!)).toBe(false);
    expect(isPartLow(idx.get("part_furnace_igniter")!)).toBe(false);
  });

  it("exports ICS with bills, tasks, maintenance and events", () => {
    const ics = toICS(records);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("Replace HVAC filter");
    expect(ics).toContain("Electric");
  });

  it("exports CSV with BOM and resolved item names", () => {
    const csv = toCSV(records, "part");
    expect(csv.startsWith("\ufeff")).toBe(true);
    expect(csv).toContain("HVAC air filter");
    expect(csv).toContain("Furnace");
  });

  it("merges backups keeping newer edits", () => {
    const base = emptyData();
    const older = { id: "t1", type: "task" as const, title: "Old", createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z" };
    const newer = { ...older, title: "New", updatedAt: "2026-02-01T00:00:00Z" };
    const extra = { id: "t2", type: "task" as const, title: "Added", createdAt: "2026-02-01T00:00:00Z", updatedAt: "2026-02-01T00:00:00Z" };
    const res = mergeData({ ...base, records: [older] }, { ...base, records: [newer, extra] });
    expect(res.added).toBe(1);
    expect(res.updated).toBe(1);
    expect(res.data.records.find((r) => r.id === "t1")?.title).toBe("New");
  });

  it("parses Goodreads CSV exports", () => {
    const csv = [
      'Title,Author,ISBN,ISBN13,My Rating,Number of Pages,Exclusive Shelf,Date Read,My Review,Binding',
      '"The Hobbit, Illustrated",J.R.R. Tolkien,"=""054792822X""","=""9780547928227""",5,300,read,2026/05/12,"Cozy classic",Hardcover',
    ].join("\n");
    const books = parseGoodreadsCSV(csv);
    expect(books).toHaveLength(1);
    expect(books[0].title).toBe("The Hobbit, Illustrated");
    expect(books[0].status).toBe("finished");
    expect(books[0].isbn).toBe("9780547928227");
    expect(books[0].dateFinished).toBe("2026-05-12");
    expect(books[0].rating).toBe(5);
  });
});
