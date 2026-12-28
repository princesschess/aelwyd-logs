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
  | "log";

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

export interface Settings {
  appearance: Appearance;
  lightTheme: ThemeId;
  darkTheme: ThemeId;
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
    plural: "Home history",
    icon: "🛠",
    titleLabel: "What was done?",
    boardBy: "status",
    dateField: "date",
    fields: [
      { key: "status", label: "Status", kind: "select", options: ["planned", "in progress", "done"], summary: true },
      room,
      { key: "date", label: "Date", kind: "date", summary: true },
      person,
      { key: "materials", label: "Materials or product", kind: "text" },
      { key: "cost", label: "Cost", kind: "money", summary: true },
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
    ],
  },
};

export const TYPE_ORDER: TypeId[] = ["task", "maintenance", "bill", "event", "item", "part", "project", "note", "person", "log", "room", "area"];

export const THEMES: { id: ThemeId; name: string; like: string }[] = [
  { id: "space", name: "Space Glass", like: "Nebula, glass cards, cyan glow" },
  { id: "apple", name: "Apple Native", like: "Clean, calm, like Things 3" },
  { id: "cozy", name: "Cozy Home", like: "Oat, terracotta and sage" },
  { id: "pastel", name: "Playful Pastel", like: "Colourful, like Structured" },
  { id: "sleek", name: "Sleek Dark", like: "Minimal, like Amie and Linear" },
  { id: "paper", name: "Paper Journal", like: "Serif and paper, like Craft" },
];
