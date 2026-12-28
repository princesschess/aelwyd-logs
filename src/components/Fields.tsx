import { useMemo, useState, type FormEvent } from "react";
import { TYPES, type FieldDef, type Rec, type TypeId } from "../lib/schema";
import { useStore } from "../lib/store";
import { prettyDate, addInterval, today } from "../lib/dates";
import { openRecord } from "../lib/ui";
import { repeatText } from "../lib/format";

const money = (v: unknown) =>
  v === undefined || v === null || v === "" ? "" : Number(v).toLocaleString(undefined, { style: "currency", currency: "USD" });

/** Read-only rendering of one field value. */
export function FieldValue({ field, value }: { field: FieldDef; value: unknown }) {
  const records = useStore((s) => s.data.records);
  if (value === undefined || value === null || value === "") return <span className="muted">—</span>;
  switch (field.kind) {
    case "date":
      return <>{prettyDate(String(value))}</>;
    case "money":
      return <>{money(value)}</>;
    case "bool":
      return <>{value ? "Yes" : "No"}</>;
    case "url":
      return (
        <a href={String(value)} target="_blank" rel="noreferrer">
          {String(value)}
        </a>
      );
    case "tags":
      return <>{(Array.isArray(value) ? value : String(value).split(",")).map((t) => `#${String(t).trim()}`).join(" ")}</>;
    case "ref": {
      const r = records.find((x) => x.id === value);
      if (!r) return <span className="muted">(missing)</span>;
      return (
        <button className="chip accent" onClick={() => openRecord(r.id)}>
          {String(r.icon || TYPES[r.type].icon)} {r.title}
        </button>
      );
    }
    default:
      return <>{String(value)}</>;
  }
}

/** Compact chips for a record's summary fields, used in list rows. */
export function SummaryChips({ rec, skip = [] }: { rec: Rec; skip?: string[] }) {
  const def = TYPES[rec.type];
  return (
    <>
      {def.fields
        .filter((f) => f.summary && !skip.includes(f.key) && rec[f.key] !== undefined && rec[f.key] !== "")
        .map((f) =>
          f.kind === "ref" ? (
            <FieldValue key={f.key} field={f} value={rec[f.key]} />
          ) : (
            <span key={f.key} className="chip">
              {f.key === "repeatEvery" ? (
                `↻ ${repeatText(rec.repeatEvery, rec.repeatUnit)}`
              ) : (
                <>
                  {f.kind === "date" ? `${f.label}: ` : ""}
                  <FieldValue field={f} value={rec[f.key]} />
                </>
              )}
            </span>
          ),
        )}
    </>
  );
}

function FieldInput({ field, value, onChange, type }: { field: FieldDef; value: unknown; onChange: (v: unknown) => void; type: TypeId }) {
  const records = useStore((s) => s.data.records);
  const v = value === undefined || value === null ? "" : value;
  switch (field.kind) {
    case "longtext":
      return <textarea className="input" value={String(v)} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />;
    case "number":
    case "money":
      return (
        <input
          className="input"
          type="number"
          step={field.kind === "money" ? "0.01" : "1"}
          min={field.key === "repeatEvery" ? 1 : undefined}
          value={String(v)}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
        />
      );
    case "date":
      return <input className="input" type="date" value={String(v)} onChange={(e) => onChange(e.target.value || undefined)} />;
    case "time":
      return <input className="input" type="time" value={String(v)} onChange={(e) => onChange(e.target.value || undefined)} />;
    case "bool":
      return <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} />;
    case "select":
      return (
        <select className="input" value={String(v)} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">Choose…</option>
          {field.options?.map((o) => (
            <option key={o} value={o}>
              {o[0].toUpperCase() + o.slice(1)}
            </option>
          ))}
        </select>
      );
    case "ref": {
      const opts = records.filter((r) => r.type === field.refType).sort((a, b) => a.title.localeCompare(b.title));
      return (
        <select className="input" value={String(v)} onChange={(e) => onChange(e.target.value || undefined)}>
          <option value="">{field.refType === "item" ? "No item selected" : "None"}</option>
          {opts.map((o) => (
            <option key={o.id} value={o.id}>
              {o.icon ? `${o.icon} ` : ""}
              {o.title}
            </option>
          ))}
        </select>
      );
    }
    case "tags":
      return (
        <input
          className="input"
          value={Array.isArray(v) ? v.join(", ") : String(v)}
          placeholder="furnace, contractor"
          onChange={(e) =>
            onChange(
              e.target.value
                .split(",")
                .map((t) => t.trim().replace(/^#/, ""))
                .filter(Boolean),
            )
          }
        />
      );
    default:
      return (
        <input
          className="input"
          type={field.kind === "url" ? "url" : "text"}
          value={String(v)}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value || undefined)}
          data-type={type}
        />
      );
  }
}

/**
 * Form for adding or editing a record of any type.
 * `hidden` keys are set from context (e.g. areaId when inside a space) and not shown.
 */
export function RecordForm({
  type,
  initial = {},
  hidden = [],
  showAdvanced = false,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  type: TypeId;
  initial?: Partial<Rec>;
  hidden?: string[];
  showAdvanced?: boolean;
  submitLabel?: string;
  onSubmit: (fields: Partial<Rec>) => void;
  onCancel?: () => void;
}) {
  const def = TYPES[type];
  const [values, setValues] = useState<Partial<Rec>>(() => withDefaults(type, initial));
  const set = (k: string, v: unknown) => setValues((p) => ({ ...p, [k]: v }));
  const fields = def.fields.filter((f) => {
    if (hidden.includes(f.key) || (!showAdvanced && f.advanced)) return false;
    if (type === "part") {
      if (values.kind === "consumable" && (f.key === "status" || f.key === "installedDate")) return false;
      if (values.kind === "component" && (f.key === "quantityOnHand" || f.key === "reorderAt")) return false;
    }
    return true;
  });

  // Live preview of the computed next-due date for maintenance.
  const computedDue = useMemo(() => {
    if (type !== "maintenance" || values.nextDue || !values.lastDone || !values.repeatEvery) return undefined;
    return addInterval(String(values.lastDone), Number(values.repeatEvery), String(values.repeatUnit || "months"));
  }, [type, values.nextDue, values.lastDone, values.repeatEvery, values.repeatUnit]);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!String(values.title || "").trim()) return;
    onSubmit(values);
    if (!onCancel) setValues(withDefaults(type, initial));
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label>{def.titleLabel}</label>
        <input className="input" autoFocus={!!onCancel} value={String(values.title || "")} onChange={(e) => set("title", e.target.value)} required />
      </div>
      {fields.map((f) =>
        f.kind === "bool" ? (
          <label key={f.key} className="check-field">
            <FieldInput field={f} value={values[f.key]} onChange={(v) => set(f.key, v)} type={type} /> {f.label}
          </label>
        ) : (
          <div className="field" key={f.key}>
            <label>{f.label}</label>
            <FieldInput field={f} value={values[f.key]} onChange={(v) => set(f.key, v)} type={type} />
            {f.key === "nextDue" && computedDue && <span className="small muted">Will be {prettyDate(computedDue)} ({computedDue})</span>}
          </div>
        ),
      )}
      <div className="row">
        <button className="btn primary block" type="submit">
          {submitLabel || `Save ${def.label.toLowerCase()}`}
        </button>
        {onCancel && (
          <button className="btn" type="button" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function withDefaults(type: TypeId, initial: Partial<Rec>): Partial<Rec> {
  const base: Partial<Rec> = {};
  if (type === "maintenance") Object.assign(base, { kind: "replace", performedBy: "DIY", season: "all year", repeatEvery: 3, repeatUnit: "months" });
  if (type === "part") Object.assign(base, { kind: "consumable", quantityOnHand: 1, reorderAt: 0 });
  if (type === "bill") Object.assign(base, { repeatEvery: 1, repeatUnit: "months", category: "Utilities" });
  if (type === "task") Object.assign(base, { priority: "normal" });
  if (type === "project") Object.assign(base, { status: "planning", phase: "Planning & quotes", performedBy: "DIY" });
  if (type === "book") Object.assign(base, { status: "unread", owned: true });
  if (type === "plant") Object.assign(base, { waterEveryDays: 7, health: "ok" });
  if (type === "gift") Object.assign(base, { status: "idea" });
  if (type === "trip") Object.assign(base, { status: "wishlist" });
  if (type === "media") Object.assign(base, { kind: "Movie", status: "backlog" });
  if (type === "medication") Object.assign(base, { status: "active" });
  if (type === "grocery") Object.assign(base, { aisle: "Produce", checked: false });
  if (type === "goal") Object.assign(base, { status: "active", progress: 0 });
  if (type === "habit") Object.assign(base, { frequency: "daily", streak: 0 });
  if (type === "document") Object.assign(base, { category: "Other" });
  if (type === "meal") Object.assign(base, { slot: "Dinner", date: today() });
  return { ...base, ...initial };
}
