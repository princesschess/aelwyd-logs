/**
 * The Aelwyd Logs data model.
 *
 * Everything is a "record" with a `type`. Records are flat JSON objects so
 * they are easy for people and AI tools to read and edit by hand.
 * Links between records use `<something>Id` fields (e.g. `itemId`, `roomId`, `partId`).
 *
 * Keep docs/data-schema.md in sync when changing this file.
 */

export type TypeId =
  | "area"
  | "room"
  | "item"
  | "part"
  | "maintenance"
  | "bill"
  | "task"
  | "event"
  | "project"
  | "note"
  | "person"
  | "log"
  | "book"
  | "plant"
  | "recipe"
  | "gift"
  | "trip"
  | "media"
  | "medication"
  | "grocery"
  | "goal"
  | "habit"
  | "vehicle"
  | "pet"
  | "document"
  | "meal";

export type FieldKind =
  | "text"
  | "longtext"
  | "number"
  | "money"
  | "date"
  | "time"
  | "select"
  | "ref"
  | "bool"
  | "url"
  | "tags";

export interface FieldDef {
  key: string;
  label: string;
  kind: FieldKind;
  options?: string[];
  refType?: TypeId;
  placeholder?: string;
  /** Shown in compact list rows / table views. */
  summary?: boolean;
  /** Hidden from the "add" form (still editable in details). */
  advanced?: boolean;
}

export interface TypeDef {
  id: TypeId;
  label: string;
  plural: string;
  icon: string;
  titleLabel: string;
  fields: FieldDef[];
  /** Field used for grouping in Board view. */
  boardBy?: string;
  /** Field used to place the record on the calendar. */
  dateField?: string;
}

export interface Rec {
  id: string;
  type: TypeId;
  title: string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export type Appearance = "system" | "light" | "dark";
export type ThemeId = "space" | "apple" | "cozy" | "pastel" | "sleek" | "paper";
export type TodayLayout = "bento" | "briefing" | "hub";

export interface Settings {
  appearance: Appearance;
  lightTheme: ThemeId;
  darkTheme: ThemeId;
  /** Preferred layout for the Today (Home) screen. Defaults to "bento". */
  todayLayout?: TodayLayout;
  /** Area/module ids hidden from the sidebar and Spaces screen (data is kept). */
  hiddenAreas?: string[];
  /** Collapsed section keys (e.g. "spaces:rooms", "sidebar:spaces"). */
  collapsed?: Record<string, boolean>;
}

export interface SaraData {
  app: string;
  schemaVersion: 1;
  updatedAt: string;
  settings: Settings;
  records: Rec[];
}

export const REPEAT_UNITS = ["days", "weeks", "months", "years"];
export const MAINTENANCE_KINDS = ["replace", "clean", "inspect", "service", "test", "flush", "lubricate", "other"];
export const SEASONS = ["all year", "spring", "summer", "fall", "winter"];
export const PART_KINDS = ["consumable", "component"];
export const PART_STATUSES = ["operational", "worn", "replaced", "missing"];
export const BILL_CATEGORIES = ["Housing", "Utilities", "Phone & internet", "Insurance", "Subscriptions", "Debt", "Taxes", "Health", "Other"];
export const BOOK_STATUSES = ["unread", "reading", "finished", "DNF"];
export const BOOK_FORMATS = ["Hardcover", "Paperback", "E-book", "Audiobook"];
export const BOOK_PACES = ["slow", "medium", "fast"];
export const PLANT_LIGHT = ["Direct sun", "Bright indirect", "Medium", "Low light"];
export const GIFT_STATUSES = ["idea", "bought", "shipping", "wrapped", "given"];
export const TRIP_STATUSES = ["wishlist", "planning", "booked", "visited"];
export const MEDIA_KINDS = ["Movie", "TV show", "Game", "Music", "Podcast", "Other"];
export const MEDIA_STATUSES = ["backlog", "in progress", "finished", "dropped"];
export const GROCERY_AISLES = ["Produce", "Dairy & eggs", "Meat & seafood", "Bakery", "Pantry", "Frozen", "Drinks", "Household", "Other"];
export const GOAL_STATUSES = ["active", "paused", "achieved"];
export const HABIT_FREQS = ["daily", "weekdays", "weekly"];
export const DOC_CATEGORIES = ["ID & passport", "Insurance", "Legal & estate", "Home & deed", "Tax", "Medical", "Warranty", "Financial", "Other"];
export const MEAL_SLOTS = ["Breakfast", "Lunch", "Dinner", "Snack"];

export const PROJECT_STATUSES = ["idea", "planning", "in progress", "on hold", "done"];
export const PROJECT_PHASES = ["Planning & quotes", "Demolition", "Rough-ins", "Drywall & prep", "Finishes", "Fixtures", "Punch list", "Complete"];
export const SHOPPING_STATUSES = ["needed", "ordered", "delivered", "bought"] as const;
export const QUOTE_STATUSES = ["pending", "chosen", "declined"] as const;

export interface ProjectStep {
  id: string;
  title: string;
  done: boolean;
  phase?: string;
}

export interface ProjectMaterial {
  id: string;
  name: string;
  spec?: string;
  qty?: number;
  unitPrice?: number;
  store?: string;
  status: (typeof SHOPPING_STATUSES)[number];
}

export interface ProjectQuote {
  id: string;
  contractor: string;
  amount: number;
  includes?: string;
  status: (typeof QUOTE_STATUSES)[number];
}

export interface GoalMilestone {
  id: string;
  title: string;
  done: boolean;
}

export interface PetVaccine {
  id: string;
  name: string;
  dateGiven?: string;
  nextDue?: string;
  notes?: string;
}

export interface PetWeight {
  date: string;
  weight: number;
}

export interface TripPackingItem {
  id: string;
  name: string;
  packed: boolean;
  category?: string;
}

export interface TripStop {
  id: string;
  day?: string;
  time?: string;
  kind?: string;
  title: string;
  location?: string;
  confirmation?: string;
  cost?: number;
  notes?: string;
}

export interface TripPlace {
  id: string;
  name: string;
  category?: string;
  location?: string;
  notes?: string;
  visited?: boolean;
}

export interface TripExpense {
  id: string;
  title: string;
  amount: number;
  category?: string;
  date?: string;
}

/** Optional personal collection modules (can be toggled on/off in Settings). */
export const COLLECTION_MODULES: { id: string; type: TypeId; label: string; icon: string; desc: string }[] = [
  { id: "mod_books", type: "book", label: "Books & library", icon: "📚", desc: "Home library, reading status, shelves & loans" },
  { id: "mod_plants", type: "plant", label: "Plants & garden", icon: "🪴", desc: "Watering schedules, light needs & care notes" },
  { id: "mod_recipes", type: "recipe", label: "Recipes", icon: "🍳", desc: "Favorite meals, ingredients & prep times" },
  { id: "mod_gifts", type: "gift", label: "Gifts & wishlists", icon: "🎁", desc: "Gift ideas, occasions, prices & status" },
  { id: "mod_travel", type: "trip", label: "Travel & places", icon: "✈️", desc: "Wishlists, trips in progress & memories" },
  { id: "mod_media", type: "media", label: "Media library", icon: "🎬", desc: "Movies, TV shows, games, music & podcasts" },
];

const area: FieldDef = { key: "areaId", label: "Life area", kind: "ref", refType: "area" };
const room: FieldDef = { key: "roomId", label: "Room or area", kind: "ref", refType: "room", summary: true };
const item: FieldDef = { key: "itemId", label: "Related item", kind: "ref", refType: "item", summary: true };
const part: FieldDef = { key: "partId", label: "Linked part / supply", kind: "ref", refType: "part" };
const person: FieldDef = { key: "personId", label: "Contractor / person", kind: "ref", refType: "person" };
const notes: FieldDef = { key: "notes", label: "Notes", kind: "longtext" };

export const TYPES: Record<TypeId, TypeDef> = {
  area: {
    id: "area",
    label: "Life area",
    plural: "Life areas",
    icon: "🧭",
    titleLabel: "Name",
    fields: [
      { key: "icon", label: "Icon (emoji)", kind: "text", placeholder: "🏠" },
      { key: "description", label: "Description", kind: "text" },
      { key: "order", label: "Order", kind: "number", advanced: true },
    ],
  },
  room: {
    id: "room",
    label: "Room",
    plural: "Rooms",
    icon: "🚪",
    titleLabel: "Room name",
    fields: [
      { key: "icon", label: "Icon (emoji)", kind: "text", placeholder: "🛋" },
      { ...area, label: "Belongs to" },
      notes,
    ],
  },
  item: {
    id: "item",
    label: "Item",
    plural: "Inventory",
    icon: "📦",
    titleLabel: "Item or part name",
    boardBy: "category",
    fields: [
      { key: "category", label: "Category", kind: "select", summary: true, options: ["Appliance", "System", "Electronics", "Furniture", "Fixture", "Tool", "Outdoor", "Other"] },
      room,
      { key: "brand", label: "Brand", kind: "text", summary: true },
      { key: "model", label: "Model", kind: "text" },
      { key: "serial", label: "Serial number", kind: "text" },
      { key: "purchaseDate", label: "Purchase date", kind: "date" },
      { key: "price", label: "Price", kind: "money" },
      { key: "warrantyUntil", label: "Warranty until", kind: "date", summary: true },
      { key: "manualUrl", label: "Manual link", kind: "url" },
      { ...area, advanced: true },
      notes,
    ],
  },
  part: {
    id: "part",
    label: "Part / supply",
    plural: "Parts & supplies",
    icon: "🧩",
    titleLabel: "Part or supply name",
    boardBy: "kind",
    fields: [
      { ...item, label: "Belongs to item" },
      { key: "kind", label: "Kind", kind: "select", options: PART_KINDS, summary: true },
      { key: "size", label: "Size / spec", kind: "text", summary: true, placeholder: "e.g. 16x25x1, MERV 11, AA" },
      { key: "partNumber", label: "Part / SKU number", kind: "text" },
      { key: "brand", label: "Brand", kind: "text" },
      { key: "quantityOnHand", label: "Qty on hand", kind: "number", summary: true },
      { key: "reorderAt", label: "Reorder when at or below", kind: "number" },
      { key: "unitCost", label: "Unit cost", kind: "money" },
      { key: "supplier", label: "Where to buy", kind: "text" },
      { key: "buyUrl", label: "Product link", kind: "url" },
      { key: "status", label: "Component status", kind: "select", options: PART_STATUSES },
      { key: "installedDate", label: "Installed date", kind: "date" },
      { ...area, advanced: true },
      notes,
    ],
  },
  maintenance: {
    id: "maintenance",
    label: "Maintenance",
    plural: "Maintenance",
    icon: "🔧",
    titleLabel: "Maintenance job",
    boardBy: "kind",
    dateField: "nextDue",
    fields: [
      { ...item, label: "Parent item" },
      { key: "kind", label: "Type of maintenance", kind: "select", options: MAINTENANCE_KINDS, summary: true },
      part,
      { key: "performedBy", label: "Done by", kind: "select", options: ["DIY", "contractor"], summary: true },
      { key: "season", label: "Season", kind: "select", options: SEASONS },
      { key: "repeatEvery", label: "Repeat every", kind: "number", summary: true },
      { key: "repeatUnit", label: "Repeat unit", kind: "select", options: REPEAT_UNITS },
      { key: "lastDone", label: "Last done", kind: "date" },
      { key: "nextDue", label: "Next due date", kind: "date", summary: true, placeholder: "Worked out automatically" },
      { key: "everyMiles", label: "Repeat every (miles, vehicles)", kind: "number", advanced: true },
      { key: "nextDueMileage", label: "Next due mileage", kind: "number", advanced: true },
      { key: "vehicleId", label: "Vehicle", kind: "ref", refType: "vehicle", advanced: true },
      { key: "estimatedCost", label: "Est. cost", kind: "money" },
      person,
      { ...area, advanced: true },
      notes,
    ],
  },
  bill: {
    id: "bill",
    label: "Bill",
    plural: "Bills & subscriptions",
    icon: "💳",
    titleLabel: "Bill or subscription",
    boardBy: "category",
    dateField: "due",
    fields: [
      { key: "amount", label: "Amount", kind: "money", summary: true },
      { key: "due", label: "Next due date", kind: "date", summary: true },
      { key: "category", label: "Category", kind: "select", options: BILL_CATEGORIES, summary: true },
      { key: "repeatEvery", label: "Repeat every (blank = one-time)", kind: "number", summary: true },
      { key: "repeatUnit", label: "Repeat unit", kind: "select", options: REPEAT_UNITS },
      { key: "autopay", label: "Autopay enabled", kind: "bool" },
      { key: "account", label: "Paid from (account / card)", kind: "text", placeholder: "e.g. Checking, Chase Sapphire" },
      { key: "payee", label: "Company / payee", kind: "text" },
      { key: "url", label: "Payment portal link", kind: "url" },
      { key: "lastPaid", label: "Last paid", kind: "date", advanced: true },
      { key: "paid", label: "Paid", kind: "bool", advanced: true },
      { key: "paidAt", label: "Paid on", kind: "date", advanced: true },
      { ...area, advanced: true },
      notes,
    ],
  },
  task: {
    id: "task",
    label: "Task",
    plural: "Tasks",
    icon: "✅",
    titleLabel: "Task",
    boardBy: "priority",
    dateField: "due",
    fields: [
      { key: "due", label: "Due date", kind: "date", summary: true },
      { key: "priority", label: "Priority", kind: "select", options: ["low", "normal", "high"] },
      item,
      area,
      { key: "repeatEvery", label: "Repeat every (optional)", kind: "number", advanced: true },
      { key: "repeatUnit", label: "Repeat unit", kind: "select", options: REPEAT_UNITS, advanced: true },
      { key: "details", label: "Details", kind: "longtext" },
      { key: "done", label: "Done", kind: "bool", advanced: true },
      { key: "doneAt", label: "Done on", kind: "date", advanced: true },
    ],
  },
  event: {
    id: "event",
    label: "Event",
    plural: "Events",
    icon: "📅",
    titleLabel: "Event",
    dateField: "date",
    fields: [
      { key: "date", label: "Date", kind: "date", summary: true },
      { key: "time", label: "Time", kind: "time" },
      { key: "location", label: "Location", kind: "text" },
      area,
      notes,
    ],
  },
  project: {
    id: "project",
    label: "Home project",
    plural: "Projects & history",
    icon: "🛠",
    titleLabel: "Project name",
    boardBy: "status",
    dateField: "date",
    fields: [
      { key: "status", label: "Status", kind: "select", options: PROJECT_STATUSES, summary: true },
      { key: "phase", label: "Phase", kind: "select", options: PROJECT_PHASES, summary: true },
      room,
      { key: "performedBy", label: "Done by", kind: "select", options: ["DIY", "contractor", "both"] },
      person,
      { key: "startDate", label: "Start date", kind: "date" },
      { key: "targetDate", label: "Target finish", kind: "date" },
      { key: "date", label: "Completed date", kind: "date", summary: true },
      { key: "budget", label: "Budget", kind: "money", summary: true },
      { key: "cost", label: "Final cost (override)", kind: "money" },
      { key: "paintCodes", label: "Paint codes & finishes", kind: "text", placeholder: "e.g. SW 7015 Repose Gray, eggshell" },
      { key: "materials", label: "Materials summary", kind: "text" },
      { ...area, advanced: true },
      notes,
    ],
  },
  note: {
    id: "note",
    label: "Note",
    plural: "Notes",
    icon: "📝",
    titleLabel: "Title",
    fields: [
      { key: "body", label: "Note", kind: "longtext" },
      item,
      area,
    ],
  },
  person: {
    id: "person",
    label: "Person",
    plural: "People & contractors",
    icon: "👷",
    titleLabel: "Name",
    boardBy: "role",
    fields: [
      { key: "role", label: "Role", kind: "text", summary: true, placeholder: "Plumber, electrician, vet…" },
      { key: "phone", label: "Phone", kind: "text", summary: true },
      { key: "email", label: "Email", kind: "text" },
      { key: "website", label: "Website", kind: "url" },
      area,
      notes,
    ],
  },
  log: {
    id: "log",
    label: "Timeline entry",
    plural: "Timeline",
    icon: "🕘",
    titleLabel: "What happened?",
    dateField: "date",
    fields: [
      { key: "date", label: "Date", kind: "date", summary: true },
      { key: "amount", label: "Amount", kind: "money", summary: true },
      { key: "tags", label: "Tags", kind: "tags" },
      item,
      room,
      area,
      { key: "sourceId", label: "Created from", kind: "text", advanced: true },
      { key: "projectId", label: "Project", kind: "ref", refType: "project", advanced: true },
    ],
  },
  book: {
    id: "book",
    label: "Book",
    plural: "Books",
    icon: "📚",
    titleLabel: "Title",
    boardBy: "status",
    fields: [
      { key: "author", label: "Author", kind: "text", summary: true },
      { key: "series", label: "Series", kind: "text" },
      { key: "genre", label: "Genre", kind: "text" },
      { key: "format", label: "Format", kind: "select", options: BOOK_FORMATS },
      { key: "status", label: "Read status", kind: "select", options: BOOK_STATUSES, summary: true },
      { key: "dnfReason", label: "Why DNF'd", kind: "text", placeholder: "e.g. Slow pacing, didn't click with narrator" },
      { key: "pages", label: "Total pages", kind: "number" },
      { key: "currentPage", label: "Current page", kind: "number" },
      { key: "rating", label: "Rating (0–5, decimals ok)", kind: "number", summary: true, placeholder: "e.g. 4.25, 4.5" },
      { key: "moods", label: "Mood tags", kind: "tags", placeholder: "cozy, dark, emotional, funny" },
      { key: "pace", label: "Pace", kind: "select", options: BOOK_PACES },
      { key: "shelf", label: "Shelf / location", kind: "text", summary: true, placeholder: "e.g. Living room top shelf" },
      { key: "owned", label: "Owned copy", kind: "bool" },
      { key: "lentTo", label: "Lent to", kind: "text", placeholder: "Leave blank if on shelf" },
      { key: "isbn", label: "ISBN", kind: "text" },
      { key: "coverUrl", label: "Cover image URL", kind: "url", placeholder: "https://…" },
      { key: "dateStarted", label: "Start date", kind: "date" },
      { key: "dateFinished", label: "End date / finished", kind: "date" },
      { key: "quotes", label: "Favorite quotes", kind: "longtext" },
      notes,
    ],
  },
  plant: {
    id: "plant",
    label: "Plant",
    plural: "Plants",
    icon: "🪴",
    titleLabel: "Plant name",
    boardBy: "light",
    dateField: "nextWatering",
    fields: [
      room,
      { key: "light", label: "Light needs", kind: "select", options: PLANT_LIGHT, summary: true },
      { key: "waterEveryDays", label: "Water every (days)", kind: "number", summary: true },
      { key: "lastWatered", label: "Last watered", kind: "date" },
      { key: "nextWatering", label: "Next watering", kind: "date", summary: true, placeholder: "Worked out automatically" },
      { key: "fertilizeEveryDays", label: "Fertilize every (days)", kind: "number" },
      { key: "lastFertilized", label: "Last fertilized", kind: "date", advanced: true },
      { key: "lastRepotted", label: "Last repotted", kind: "date", advanced: true },
      { key: "health", label: "Health", kind: "select", options: ["thriving", "ok", "needs care", "pest issue"], summary: true },
      { key: "potType", label: "Pot type", kind: "text", placeholder: "Terracotta, ceramic, nursery…" },
      { key: "soil", label: "Soil / fertilizer notes", kind: "text" },
      notes,
    ],
  },
  recipe: {
    id: "recipe",
    label: "Recipe",
    plural: "Recipes",
    icon: "🍳",
    titleLabel: "Recipe name",
    boardBy: "category",
    fields: [
      { key: "category", label: "Category", kind: "select", options: ["Breakfast", "Lunch", "Dinner", "Soup", "Salad", "Side", "Baking", "Dessert", "Drink", "Other"], summary: true },
      { key: "prepMinutes", label: "Time (minutes)", kind: "number", summary: true },
      { key: "servings", label: "Servings", kind: "number" },
      { key: "rating", label: "Rating (1–5)", kind: "number", summary: true },
      { key: "sourceUrl", label: "Source link", kind: "url" },
      { key: "ingredients", label: "Ingredients", kind: "longtext" },
      { key: "steps", label: "Steps", kind: "longtext" },
      notes,
    ],
  },
  gift: {
    id: "gift",
    label: "Gift idea",
    plural: "Gifts & wishlists",
    icon: "🎁",
    titleLabel: "Gift idea",
    boardBy: "status",
    dateField: "date",
    fields: [
      { key: "recipient", label: "For who?", kind: "text", summary: true },
      { key: "group", label: "Group", kind: "select", options: ["Family", "Friends", "Co-workers", "Other"] },
      { key: "occasion", label: "Occasion", kind: "text", summary: true, placeholder: "Birthday, holiday, housewarming…" },
      { key: "store", label: "Store", kind: "text", summary: true, placeholder: "Amazon, Target, Etsy…" },
      { key: "status", label: "Status", kind: "select", options: GIFT_STATUSES, summary: true },
      { key: "price", label: "Price", kind: "money", summary: true },
      { key: "date", label: "Date needed", kind: "date" },
      { key: "url", label: "Link", kind: "url" },
      notes,
    ],
  },
  trip: {
    id: "trip",
    label: "Trip / place",
    plural: "Travel & places",
    icon: "✈️",
    titleLabel: "Destination or trip",
    boardBy: "status",
    dateField: "startDate",
    fields: [
      { key: "status", label: "Status", kind: "select", options: TRIP_STATUSES, summary: true },
      { key: "region", label: "Region / country", kind: "text", summary: true, placeholder: "e.g. Pacific Northwest, Japan" },
      { key: "startDate", label: "Start date", kind: "date", summary: true },
      { key: "endDate", label: "End date", kind: "date" },
      { key: "budget", label: "Budget", kind: "money", summary: true },
      notes,
    ],
  },
  media: {
    id: "media",
    label: "Title",
    plural: "Movies, shows & games",
    icon: "🎬",
    titleLabel: "Title",
    boardBy: "status",
    fields: [
      { key: "kind", label: "Type", kind: "select", options: MEDIA_KINDS, summary: true },
      { key: "creator", label: "Artist / director / studio", kind: "text", summary: true },
      { key: "status", label: "Status", kind: "select", options: MEDIA_STATUSES, summary: true },
      { key: "progress", label: "Progress", kind: "text", summary: true, placeholder: "e.g. S2 E4, 18h played" },
      { key: "genre", label: "Genre", kind: "text" },
      { key: "year", label: "Year", kind: "number" },
      { key: "rating", label: "Rating (0–5)", kind: "number", summary: true, placeholder: "e.g. 4, 4.5" },
      { key: "platform", label: "Where to watch / play / listen", kind: "text", summary: true },
      { key: "coverUrl", label: "Poster / cover URL", kind: "url", placeholder: "https://…" },
      { key: "favorite", label: "Favorite", kind: "bool" },
      { key: "dateFinished", label: "Date finished", kind: "date" },
      notes,
    ],
  },
  medication: {
    id: "medication",
    label: "Medication",
    plural: "Medications",
    icon: "💊",
    titleLabel: "Medication name",
    boardBy: "status",
    dateField: "refillDue",
    fields: [
      { key: "dosage", label: "Dosage", kind: "text", summary: true, placeholder: "e.g. 10 mg, 2 capsules" },
      { key: "frequency", label: "How often", kind: "text", summary: true, placeholder: "e.g. Once daily with food" },
      { key: "status", label: "Status", kind: "select", options: ["active", "as needed", "paused"], summary: true },
      { key: "pharmacy", label: "Pharmacy", kind: "text" },
      { key: "refillsLeft", label: "Refills left", kind: "number", summary: true },
      { key: "refillDue", label: "Refill due", kind: "date", summary: true },
      { ...person, label: "Prescriber / doctor" },
      { ...area, advanced: true },
      notes,
    ],
  },
  grocery: {
    id: "grocery",
    label: "Grocery item",
    plural: "Grocery list",
    icon: "🥕",
    titleLabel: "Item",
    boardBy: "aisle",
    fields: [
      { key: "aisle", label: "Aisle / section", kind: "select", options: GROCERY_AISLES, summary: true },
      { key: "quantity", label: "Qty", kind: "text", summary: true, placeholder: "e.g. 2 bags, 1 lb" },
      { key: "store", label: "Store", kind: "text", summary: true },
      { key: "checked", label: "In cart / bought", kind: "bool", advanced: true },
      { ...area, advanced: true },
      notes,
    ],
  },
  goal: {
    id: "goal",
    label: "Goal",
    plural: "Goals",
    icon: "🎯",
    titleLabel: "Goal",
    boardBy: "status",
    dateField: "targetDate",
    fields: [
      { key: "status", label: "Status", kind: "select", options: GOAL_STATUSES, summary: true },
      { key: "progress", label: "Progress (0–100%)", kind: "number", summary: true },
      { key: "targetDate", label: "Target date", kind: "date", summary: true },
      { key: "category", label: "Category", kind: "text", summary: true, placeholder: "Health, learning, finance, home…" },
      { ...area, advanced: true },
      notes,
    ],
  },
  habit: {
    id: "habit",
    label: "Habit",
    plural: "Habits",
    icon: "🔁",
    titleLabel: "Habit",
    boardBy: "frequency",
    fields: [
      { key: "frequency", label: "Frequency", kind: "select", options: HABIT_FREQS, summary: true },
      { key: "streak", label: "Current streak", kind: "number", summary: true },
      { key: "lastDone", label: "Last done", kind: "date", advanced: true },
      { ...area, advanced: true },
      notes,
    ],
  },
  vehicle: {
    id: "vehicle",
    label: "Vehicle",
    plural: "Vehicles",
    icon: "🚗",
    titleLabel: "Vehicle name",
    fields: [
      { key: "year", label: "Year", kind: "number", summary: true },
      { key: "make", label: "Make", kind: "text", summary: true },
      { key: "model", label: "Model", kind: "text", summary: true },
      { key: "plate", label: "License plate", kind: "text", summary: true },
      { key: "vin", label: "VIN", kind: "text" },
      { key: "mileage", label: "Current mileage", kind: "number", summary: true },
      { key: "registrationDue", label: "Registration due", kind: "date", summary: true },
      { key: "inspectionDue", label: "Inspection due", kind: "date" },
      { key: "insurancePolicy", label: "Insurance policy #", kind: "text" },
      { ...area, advanced: true },
      notes,
    ],
  },
  pet: {
    id: "pet",
    label: "Pet",
    plural: "Pets",
    icon: "🐾",
    titleLabel: "Pet's name",
    fields: [
      { key: "species", label: "Species", kind: "text", summary: true, placeholder: "Dog, cat, bird…" },
      { key: "breed", label: "Breed", kind: "text", summary: true },
      { key: "birthday", label: "Birthday / adopted", kind: "date", summary: true },
      { key: "weight", label: "Weight", kind: "text", summary: true, placeholder: "e.g. 24 lb" },
      { key: "microchip", label: "Microchip #", kind: "text" },
      { ...person, label: "Vet" },
      { key: "food", label: "Food & feeding", kind: "text" },
      { key: "feedingSchedule", label: "Feeding schedule", kind: "text", placeholder: "e.g. 1 cup AM / 1 cup PM" },
      { key: "allergies", label: "Allergies / medical notes", kind: "text" },
      { ...area, advanced: true },
      notes,
    ],
  },
  document: {
    id: "document",
    label: "Document",
    plural: "Documents",
    icon: "📄",
    titleLabel: "Document name",
    boardBy: "category",
    dateField: "expiresAt",
    fields: [
      { key: "category", label: "Category", kind: "select", options: DOC_CATEGORIES, summary: true },
      { key: "location", label: "Where it's kept", kind: "text", summary: true, placeholder: "Safe, blue binder, iCloud…" },
      { key: "issuer", label: "Issuer / company", kind: "text" },
      { key: "docNumber", label: "Policy / doc #", kind: "text" },
      { key: "expiresAt", label: "Expires / renews", kind: "date", summary: true },
      { ...area, advanced: true },
      notes,
    ],
  },
  meal: {
    id: "meal",
    label: "Planned meal",
    plural: "Meal plan",
    icon: "🍽",
    titleLabel: "Meal",
    boardBy: "slot",
    dateField: "date",
    fields: [
      { key: "date", label: "Date", kind: "date", summary: true },
      { key: "slot", label: "Meal", kind: "select", options: MEAL_SLOTS, summary: true },
      { key: "recipeId", label: "Recipe (optional)", kind: "ref", refType: "recipe" },
      { key: "servings", label: "Servings", kind: "number" },
      { ...area, advanced: true },
      notes,
    ],
  },
};

export const TYPE_ORDER: TypeId[] = [
  "task", "maintenance", "bill", "event", "item", "part", "project", "note", "person", "log",
  "medication", "grocery", "meal", "goal", "habit", "vehicle", "pet", "document",
  "book", "plant", "recipe", "gift", "trip", "media", "room", "area",
];

export const THEMES: { id: ThemeId; name: string; like: string }[] = [
  { id: "space", name: "Space Glass", like: "Nebula, glass cards, cyan glow" },
  { id: "apple", name: "Apple Native", like: "Clean, calm, like Things 3" },
  { id: "cozy", name: "Cozy Home", like: "Oat, terracotta and sage" },
  { id: "pastel", name: "Playful Pastel", like: "Colourful, like Structured" },
  { id: "sleek", name: "Sleek Dark", like: "Minimal, like Amie and Linear" },
  { id: "paper", name: "Paper Journal", like: "Serif and paper, like Craft" },
];
