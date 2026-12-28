import type { Rec, SaraData } from "./schema";

const now = () => new Date().toISOString();

export function newId(prefix = "r"): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}

function rec(type: Rec["type"], id: string, title: string, extra: Record<string, unknown> = {}): Rec {
  const t = now();
  return { id, type, title, createdAt: t, updatedAt: t, ...extra };
}

/** Life areas every new file starts with. Home is the main one. */
export function starterRecords(): Rec[] {
  const areas: [string, string, string, string][] = [
    ["area_home", "Home", "🏠", "Your house: rooms, appliances, upkeep and projects"],
    ["area_finances", "Bills & finances", "💰", "Bills, subscriptions and money admin"],
    ["area_health", "Health & medical", "🩺", "Appointments, medications and records"],
    ["area_meals", "Meals & groceries", "🥕", "Meal plans and shopping"],
    ["area_goals", "Goals & habits", "🎯", "What you're working towards"],
    ["area_vehicles", "Vehicles", "🚗", "Cars, servicing and registration"],
    ["area_pets", "Pets", "🐾", "Vet visits, meds and care"],
    ["area_documents", "Documents & contacts", "🗂", "Important papers and people"],
  ];
  const rooms: [string, string, string][] = [
    ["room_kitchen", "Kitchen", "🍳"],
    ["room_living", "Living room", "🛋"],
    ["room_bedroom", "Bedroom", "🛏"],
    ["room_bathroom", "Bathroom", "🛁"],
    ["room_laundry", "Laundry", "🧺"],
    ["room_basement", "Basement", "🔥"],
    ["room_garage", "Garage", "🚗"],
    ["room_outdoor", "Outdoor & yard", "🌳"],
  ];
  return [
    ...areas.map(([id, title, icon, description], i) => rec("area", id, title, { icon, description, order: i })),
    ...rooms.map(([id, title, icon]) => rec("room", id, title, { icon, areaId: "area_home" })),
  ];
}

export function emptyData(): SaraData {
  return {
    app: "sara",
    schemaVersion: 1,
    updatedAt: now(),
    settings: { appearance: "system", lightTheme: "apple", darkTheme: "space" },
    records: starterRecords(),
  };
}

/** A small, realistic household to try the app with. */
export function sampleRecords(todayISO: string): Rec[] {
  const d = (offset: number) => {
    const x = new Date(todayISO + "T12:00:00");
    x.setDate(x.getDate() + offset);
    return x.toISOString().slice(0, 10);
  };
  const H = "area_home";
  return [
    rec("person", "person_bob", "Bob's Heating & Air", { role: "HVAC contractor", phone: "555-0142", areaId: H }),
    rec("person", "person_dr_lee", "Dr. Lee (vet)", { role: "Vet", phone: "555-0199", areaId: "area_pets" }),
    rec("item", "item_furnace", "Furnace", { category: "System", roomId: "room_basement", brand: "Carrier", model: "59SC5", serial: "3419A55021", purchaseDate: "2019-10-04", warrantyUntil: "2029-10-04", areaId: H }),
    rec("item", "item_fridge", "Refrigerator", { category: "Appliance", roomId: "room_kitchen", brand: "LG", model: "LRMVS3006S", purchaseDate: "2022-03-15", warrantyUntil: "2027-03-15", areaId: H }),
    rec("item", "item_dryer", "Dryer", { category: "Appliance", roomId: "room_laundry", brand: "Whirlpool", model: "WED5605MW", areaId: H }),
    rec("item", "item_water_heater", "Water heater", { category: "System", roomId: "room_basement", brand: "Rheem", purchaseDate: "2017-06-01", areaId: H }),
    rec("maintenance", "maint_hvac_filter", "HVAC filter (16x25x1)", { itemId: "item_furnace", repeatEvery: 3, repeatUnit: "months", lastDone: d(-86), nextDue: d(4), areaId: H }),
    rec("maintenance", "maint_furnace_service", "Annual furnace service", { itemId: "item_furnace", repeatEvery: 1, repeatUnit: "years", lastDone: d(-340), nextDue: d(25), personId: "person_bob", areaId: H }),
    rec("maintenance", "maint_fridge_water", "Fridge water filter", { itemId: "item_fridge", repeatEvery: 6, repeatUnit: "months", lastDone: d(-190), nextDue: d(-8), areaId: H }),
    rec("maintenance", "maint_dryer_vent", "Clean dryer vent", { itemId: "item_dryer", repeatEvery: 1, repeatUnit: "years", lastDone: d(-300), nextDue: d(65), areaId: H }),
    rec("maintenance", "maint_water_heater", "Flush water heater", { itemId: "item_water_heater", repeatEvery: 1, repeatUnit: "years", lastDone: d(-200), nextDue: d(165), areaId: H }),
    rec("task", "task_order_filter", "Order HVAC filters", { due: d(0), priority: "normal", itemId: "item_furnace", areaId: H }),
    rec("task", "task_electric", "Pay electric bill", { due: d(0), priority: "high", areaId: "area_finances", repeatEvery: 1, repeatUnit: "months" }),
    rec("task", "task_flea", "Give Milo flea medicine", { due: d(2), priority: "normal", areaId: "area_pets", repeatEvery: 1, repeatUnit: "months" }),
    rec("task", "task_gutters", "Clean gutters", { due: d(10), priority: "low", areaId: H }),
    rec("task", "task_backsplash", "Pick backsplash tile", { priority: "normal", areaId: H }),
    rec("event", "event_vet", "Milo's checkup", { date: d(6), time: "10:30", location: "Dr. Lee's clinic", areaId: "area_pets" }),
    rec("event", "event_dentist", "Dentist", { date: d(12), time: "14:00", areaId: "area_health" }),
    rec("project", "proj_bedroom_paint", "Repainted bedroom", { status: "done", roomId: "room_bedroom", date: d(-46), materials: "Behr Ultra, Sage Green (2 gal)", cost: 180, areaId: H }),
    rec("project", "proj_backsplash", "Kitchen backsplash", { status: "in progress", roomId: "room_kitchen", date: d(-5), areaId: H }),
    rec("note", "note_wifi", "Wi-Fi & router", { body: "Router is in the living room closet. Admin login is on the sticker underneath.", areaId: H }),
    rec("log", "log_filter_prev", "Replaced HVAC filter", { date: d(-86), amount: 24, tags: ["furnace"], itemId: "item_furnace", areaId: H }),
    rec("log", "log_bob_service", "Annual furnace service by Bob's", { date: d(-340), amount: 129, tags: ["furnace", "contractor"], itemId: "item_furnace", areaId: H }),
  ];
}
