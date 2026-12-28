/**
 * Sara's data model.
 *
 * Everything is a "record" with a `type`. Records are flat JSON objects so
 * they are easy for people and AI tools to read and edit by hand.
 * Links between records use `<something>Id` fields (e.g. `itemId`, `roomId`).
 *
 * Keep docs/data-schema.md in sync when changing this file.
 */

export type TypeId =
  | "area"
  | "room"
  | "item"
  | "maintenance"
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
  app: "sara";
  schemaVersion: 1;
  updatedAt: string;
  settings: Settings;
  records: Rec[];
}

export const REPEAT_UNITS = ["days", "weeks", "months", "years"];

const area: FieldDef = { key: "areaId", label: "Life area", kind: "ref", refType: "area" };
const room: FieldDef = { key: "roomId", label: "Room or area", kind: "ref", refType: "room", summary: true };
const item: FieldDef = { key: "itemId", label: "Related item", kind: "ref", refType: "item", summary: true };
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
  maintenance: {
    id: "maintenance",
    label: "Maintenance",
    plural: "Maintenance",
    icon: "🔧",
    titleLabel: "Item or part name",
    boardBy: "repeatUnit",
    dateField: "nextDue",
    fields: [
      { ...item, label: "Parent item" },
      { key: "repeatEvery", label: "Repeat every", kind: "number", summary: true },
      { key: "repeatUnit", label: "Repeat unit", kind: "select", options: REPEAT_UNITS },
      { key: "lastDone", label: "Last serviced or replaced", kind: "date" },
      { key: "nextDue", label: "Next due date", kind: "date", summary: true, placeholder: "Worked out automatically" },
      person,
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

export const TYPE_ORDER: TypeId[] = ["task", "maintenance", "event", "item", "project", "note", "person", "log", "room", "area"];

export const THEMES: { id: ThemeId; name: string; like: string }[] = [
  { id: "space", name: "Space Glass", like: "Nebula, glass cards, cyan glow" },
  { id: "apple", name: "Apple Native", like: "Clean, calm, like Things 3" },
  { id: "cozy", name: "Cozy Home", like: "Oat, terracotta and sage" },
  { id: "pastel", name: "Playful Pastel", like: "Colourful, like Structured" },
  { id: "sleek", name: "Sleek Dark", like: "Minimal, like Amie and Linear" },
  { id: "paper", name: "Paper Journal", like: "Serif and paper, like Craft" },
];
