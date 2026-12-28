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
  if (type === "recipe" && field.key === "ingredients") {
    return <LineListEditor value={String(v)} onChange={onChange} kind="ingredients" />;
  }
  if (type === "recipe" && field.key === "steps") {
    return <LineListEditor value={String(v)} onChange={onChange} kind="steps" />;
  }
  if (type === "book" && field.key === "quotes") {
    return <LineListEditor value={String(v)} onChange={onChange} kind="quotes" />;
  }
  switch (field.kind) {
    case "longtext":
      return <textarea className="input" value={String(v)} placeholder={field.placeholder} onChange={(e) => onChange(e.target.value)} />;
    case "number":
    case "money":
      return (
        <input
          className="input"
          type="number"
          step={field.kind === "money" ? "0.01" : field.key === "rating" ? "0.25" : "1"}
          min={field.key === "repeatEvery" ? 1 : field.key === "rating" ? 0 : undefined}
          max={field.key === "rating" ? 5 : undefined}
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
          placeholder={field.placeholder || "tag1, tag2"}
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

function LineListEditor({ value, onChange, kind }: { value: string; onChange: (v: unknown) => void; kind: "ingredients" | "steps" | "quotes" }) {
  const isSteps = kind === "steps";
  const isQuotes = kind === "quotes";
  const [pasting, setPasting] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const lines = value ? value.split(/\r?\n/) : [];
  const items = lines.length ? lines : [""];

  const emit = (next: string[]) => {
    const cleaned = next.filter((l, i) => l.trim() !== "" || i < next.length - 1);
    onChange(cleaned.some((l) => l.trim()) ? next.join("\n") : undefined);
  };

  const updateAt = (i: number, text: string) => {
    const next = [...items];
    next[i] = text;
    emit(next);
  };

  const addAfter = (i: number) => {
    const next = [...items];
    next.splice(i + 1, 0, "");
    emit(next);
  };

  const removeAt = (i: number) => {
    const next = items.filter((_, idx) => idx !== i);
    emit(next.length ? next : [""]);
  };

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    emit(next);
  };

  const applyPaste = () => {
    const parsed = pasteText
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*•]\s*|^\d+[.)]\s*/, "").trim())
      .filter(Boolean);
    if (parsed.length) {
      const existing = items.filter((l) => l.trim());
      emit([...existing, ...parsed]);
    }
    setPasteText("");
    setPasting(false);
  };

  return (
    <div className="stack" style={{ gap: 6 }}>
      {items.map((line, i) => (
        <div key={i} className="row" style={{ gap: 6, alignItems: "flex-start" }}>
          <span
            className="small muted"
            style={{
              minWidth: 20,
              paddingTop: 10,
              textAlign: "right",
              fontVariantNumeric: "tabular-nums",
              fontWeight: isSteps ? 600 : 400,
            }}
          >
            {isSteps ? `${i + 1}.` : isQuotes ? "“" : "•"}
          </span>
          {isSteps || isQuotes ? (
            <textarea
              className="input"
              rows={2}
              style={{ minHeight: 42, padding: "8px 10px", flex: 1 }}
              value={line}
              placeholder={isQuotes ? "Save a favorite quote or passage…" : `Step ${i + 1}…`}
              onChange={(e) => updateAt(i, e.target.value)}
            />
          ) : (
            <input
              className="input"
              style={{ padding: "8px 10px", flex: 1 }}
              value={line}
              placeholder="e.g. 2 cups flour, sifted"
              onChange={(e) => updateAt(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addAfter(i);
                }
              }}
            />
          )}
          <div className="row" style={{ gap: 2, paddingTop: 4 }}>
            {isSteps && (
              <>
                <button type="button" className="btn ghost small" style={{ padding: "4px 5px" }} disabled={i === 0} onClick={() => move(i, -1)} title="Move up">
                  ↑
                </button>
                <button type="button" className="btn ghost small" style={{ padding: "4px 5px" }} disabled={i === items.length - 1} onClick={() => move(i, 1)} title="Move down">
                  ↓
                </button>
              </>
            )}
            <button type="button" className="btn ghost small" style={{ padding: "4px 6px" }} onClick={() => removeAt(i)} title="Remove">
              ✕
            </button>
          </div>
        </div>
      ))}
      <div className="row wrap" style={{ gap: 6, marginTop: 2 }}>
        <button type="button" className="btn small" onClick={() => emit([...items, ""])}>
          + Add {isSteps ? "step" : isQuotes ? "quote" : "ingredient"}
        </button>
        <button type="button" className="btn ghost small" onClick={() => setPasting(!pasting)}>
          {pasting ? "Cancel paste" : `Paste ${isSteps ? "steps" : isQuotes ? "quotes" : "list"}…`}
        </button>
      </div>
      {pasting && (
        <div className="stack" style={{ gap: 6, padding: 8, borderRadius: "var(--radius-sm)", background: "var(--surface-2)" }}>
          <textarea
            className="input"
            rows={4}
            placeholder={`Paste one ${isSteps ? "step" : isQuotes ? "quote" : "ingredient"} per line…`}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            autoFocus
          />
          <button type="button" className="btn primary small" style={{ alignSelf: "flex-start" }} onClick={applyPaste}>
            Add lines
          </button>
        </div>
      )}
    </div>
  );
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
    if (type === "book" && f.key === "dnfReason" && values.status !== "DNF") return false;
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
    const cleaned = { ...values };
    if (type === "recipe" || type === "book") {
      for (const k of ["ingredients", "steps", "quotes"] as const) {
        if (typeof cleaned[k] === "string") {
          const out = String(cleaned[k])
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
            .join("\n");
          cleaned[k] = out || undefined;
        }
      }
    }
    onSubmit(cleaned);
    if (!onCancel) setValues(withDefaults(type, initial));
  }

  return (
    <form onSubmit={submit}>
      <div className="field">
        <label>{def.titleLabel}</label>
        <input className="input" autoFocus={!!onCancel} value={String(values.title || "")} onChange={(e) => set("title", e.target.value)} required />
      </div>
      <div className={onCancel ? "grid-2" : undefined} style={onCancel ? { gap: "0 14px", alignItems: "start" } : undefined}>
        {fields.map((f) => {
          const full = f.kind === "longtext" || (type === "recipe" && (f.key === "ingredients" || f.key === "steps")) || (type === "book" && f.key === "quotes");
          return f.kind === "bool" ? (
            <label key={f.key} className="check-field" style={onCancel ? { paddingTop: 28 } : undefined}>
              <FieldInput field={f} value={values[f.key]} onChange={(v) => set(f.key, v)} type={type} /> {f.label}
            </label>
          ) : (
            <div className="field" key={f.key} style={onCancel && full ? { gridColumn: "1 / -1" } : undefined}>
              <label>{f.label}</label>
              <FieldInput field={f} value={values[f.key]} onChange={(v) => set(f.key, v)} type={type} />
              {f.key === "nextDue" && computedDue && <span className="small muted">Will be {prettyDate(computedDue)} ({computedDue})</span>}
            </div>
          );
        })}
      </div>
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
