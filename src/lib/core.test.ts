import { describe, expect, it } from "vitest";
import { parseCapture, draftToFields } from "./capture";
import { addInterval } from "./dates";
import { starterRecords, sampleRecords } from "./seed";
import { agenda, areaOf, indexRecords } from "./queries";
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
