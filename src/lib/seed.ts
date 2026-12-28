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
    app: "aelwyd",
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
    rec("part", "part_hvac_filter", "HVAC air filter", { itemId: "item_furnace", kind: "consumable", size: "16x25x1, MERV 11", partNumber: "F1625-11", quantityOnHand: 2, reorderAt: 1, unitCost: 24, supplier: "Home Depot", areaId: H }),
    rec("part", "part_furnace_igniter", "Hot surface igniter", { itemId: "item_furnace", kind: "component", partNumber: "LH33ZS004", status: "operational", installedDate: "2019-10-04", areaId: H }),
    rec("part", "part_fridge_filter", "Fridge water filter", { itemId: "item_fridge", kind: "consumable", size: "LT1000P", partNumber: "MDJ64844601", quantityOnHand: 0, reorderAt: 1, unitCost: 35, supplier: "LG / Amazon", areaId: H }),
    rec("maintenance", "maint_hvac_filter", "Replace HVAC filter", { itemId: "item_furnace", kind: "replace", partId: "part_hvac_filter", performedBy: "DIY", season: "all year", repeatEvery: 3, repeatUnit: "months", lastDone: d(-86), nextDue: d(4), estimatedCost: 24, areaId: H }),
    rec("maintenance", "maint_furnace_service", "Annual furnace tune-up", { itemId: "item_furnace", kind: "service", performedBy: "contractor", season: "fall", repeatEvery: 1, repeatUnit: "years", lastDone: d(-340), nextDue: d(25), estimatedCost: 129, personId: "person_bob", areaId: H }),
    rec("maintenance", "maint_fridge_water", "Replace fridge water filter", { itemId: "item_fridge", kind: "replace", partId: "part_fridge_filter", performedBy: "DIY", season: "all year", repeatEvery: 6, repeatUnit: "months", lastDone: d(-190), nextDue: d(-8), estimatedCost: 35, areaId: H }),
    rec("maintenance", "maint_fridge_coils", "Vacuum condenser coils", { itemId: "item_fridge", kind: "clean", performedBy: "DIY", season: "spring", repeatEvery: 1, repeatUnit: "years", lastDone: d(-250), nextDue: d(115), areaId: H }),
    rec("maintenance", "maint_dryer_vent", "Clean dryer vent", { itemId: "item_dryer", kind: "clean", performedBy: "DIY", season: "fall", repeatEvery: 1, repeatUnit: "years", lastDone: d(-300), nextDue: d(65), areaId: H }),
    rec("maintenance", "maint_water_heater", "Flush water heater tank", { itemId: "item_water_heater", kind: "flush", performedBy: "DIY", season: "spring", repeatEvery: 1, repeatUnit: "years", lastDone: d(-200), nextDue: d(165), areaId: H }),
    rec("bill", "bill_electric", "Electric", { amount: 142.5, due: d(0), category: "Utilities", repeatEvery: 1, repeatUnit: "months", autopay: false, account: "Checking", payee: "City Power", areaId: "area_finances" }),
    rec("bill", "bill_internet", "Home internet", { amount: 75, due: d(9), category: "Phone & internet", repeatEvery: 1, repeatUnit: "months", autopay: true, account: "Visa", payee: "FiberNet", areaId: "area_finances" }),
    rec("bill", "bill_home_ins", "Homeowners insurance", { amount: 1680, due: d(45), category: "Insurance", repeatEvery: 1, repeatUnit: "years", autopay: true, account: "Escrow / Checking", areaId: "area_finances" }),
    rec("bill", "bill_water", "Water & sewer", { amount: 58, due: d(-3), category: "Utilities", repeatEvery: 1, repeatUnit: "months", autopay: false, account: "Checking", areaId: "area_finances" }),
    rec("bill", "bill_streaming", "Music subscription", { amount: 11.99, due: d(14), category: "Subscriptions", repeatEvery: 1, repeatUnit: "months", autopay: true, account: "Visa", areaId: "area_finances" }),
    rec("log", "log_elec_prev", "Paid: Electric", { date: d(-30), amount: 138.2, tags: ["bill", "utilities"], sourceId: "bill_electric", areaId: "area_finances" }),
    rec("log", "log_net_prev", "Paid: Home internet", { date: d(-21), amount: 75, tags: ["bill", "phone & internet"], sourceId: "bill_internet", areaId: "area_finances" }),
    rec("task", "task_order_filter", "Order HVAC filters", { due: d(0), priority: "normal", itemId: "item_furnace", areaId: H }),
    rec("task", "task_electric", "Pay electric bill", { due: d(0), priority: "high", areaId: "area_finances", repeatEvery: 1, repeatUnit: "months" }),
    rec("task", "task_flea", "Give Milo flea medicine", { due: d(2), priority: "normal", areaId: "area_pets", repeatEvery: 1, repeatUnit: "months" }),
    rec("task", "task_gutters", "Clean gutters", { due: d(10), priority: "low", areaId: H }),
    rec("task", "task_backsplash", "Pick backsplash tile", { priority: "normal", areaId: H }),
    rec("event", "event_vet", "Milo's checkup", { date: d(6), time: "10:30", location: "Dr. Lee's clinic", areaId: "area_pets" }),
    rec("event", "event_dentist", "Dentist", { date: d(12), time: "14:00", areaId: "area_health" }),
    rec("project", "proj_bedroom_paint", "Repainted bedroom", {
      status: "done",
      phase: "Complete",
      roomId: "room_bedroom",
      date: d(-46),
      performedBy: "DIY",
      paintCodes: "Behr Ultra, Sage Green (eggshell)",
      materials: "2 gal paint, painter's tape, roller",
      budget: 200,
      cost: 180,
      areaId: H,
    }),
    rec("project", "proj_backsplash", "Kitchen backsplash", {
      status: "in progress",
      phase: "Finishes",
      roomId: "room_kitchen",
      startDate: d(-5),
      targetDate: d(14),
      performedBy: "DIY",
      budget: 650,
      paintCodes: "Grout: Mapei Frost",
      areaId: H,
      steps: [
        { id: "s1", title: "Measure wall square footage (+10% overage)", done: true, phase: "Planning & quotes" },
        { id: "s2", title: "Pick tile & grout color", done: true, phase: "Planning & quotes" },
        { id: "s3", title: "Prep walls & protect countertops", done: false, phase: "Drywall & prep" },
        { id: "s4", title: "Install tile & spacers", done: false, phase: "Finishes" },
        { id: "s5", title: "Grout & seal", done: false, phase: "Finishes" },
      ],
      shoppingList: [
        { id: "m1", name: "White subway tile (3x6)", spec: "35 sq ft", qty: 35, unitPrice: 4.5, store: "Home Depot", status: "delivered" },
        { id: "m2", name: "Thinset mortar", spec: "50 lb bag", qty: 1, unitPrice: 28, store: "Home Depot", status: "bought" },
        { id: "m3", name: "Mapei Frost grout", spec: "10 lb bag", qty: 1, unitPrice: 22, store: "Lowe's", status: "needed" },
      ],
      quotes: [
        { id: "q1", contractor: "Tile Pro LLC", amount: 1450, includes: "Labor + mortar + grout", status: "declined" },
        { id: "q2", contractor: "DIY", amount: 420, includes: "Materials & tool rental", status: "chosen" },
      ],
    }),
    rec("note", "note_wifi", "Wi-Fi & router", { body: "Router is in the living room closet. Admin login is on the sticker underneath.", areaId: H }),
    rec("log", "log_filter_prev", "Replaced HVAC filter", { date: d(-86), amount: 24, tags: ["furnace"], itemId: "item_furnace", areaId: H }),
    rec("log", "log_bob_service", "Annual furnace service by Bob's", { date: d(-340), amount: 129, tags: ["furnace", "contractor"], itemId: "item_furnace", areaId: H }),
  ];
}
