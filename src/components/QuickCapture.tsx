import { useEffect, useMemo, useState } from "react";
import { TYPES, type TypeId } from "../lib/schema";
import { addRecord, useStore } from "../lib/store";
import { draftToFields, parseCapture } from "../lib/capture";
import { prettyDate, today } from "../lib/dates";
import { closeCapture, openRecord, toast, useUI } from "../lib/ui";

const CAPTURE_TYPES: TypeId[] = ["task", "log", "event", "note", "project", "item", "maintenance"];

/** ⌘K quick add: type naturally, check the preview, press Enter. */
export function QuickCapture() {
  const open = useUI((u) => u.captureOpen);
  const initial = useUI((u) => u.captureText);
  const records = useStore((s) => s.data.records);
  const [text, setText] = useState("");
  const [typeOverride, setTypeOverride] = useState<TypeId | undefined>();

  useEffect(() => {
    if (open) {
      setText(initial || "");
      setTypeOverride(undefined);
    }
  }, [open, initial]);

  const draft = useMemo(() => {
    const d = parseCapture(text, records, today());
    if (typeOverride) d.type = typeOverride;
    return d;
  }, [text, records, typeOverride]);

  if (!open) return null;

  const save = (openAfter = false) => {
    if (!draft.title) return;
    const rec = addRecord(draft.type, draftToFields(draft));
    closeCapture();
    toast(`${TYPES[draft.type].label} added`);
    if (openAfter) openRecord(rec.id, true);
  };

  const linked = Object.values(draft.links)
    .map((id) => records.find((r) => r.id === id))
    .filter(Boolean);

  return (
    <div className="overlay modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && closeCapture()}>
      <div className="modal">
        <input
          className="capture-input"
          autoFocus
          placeholder="Replaced filter #furnace $24 yesterday…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save(e.metaKey || e.shiftKey);
            if (e.key === "Escape") closeCapture();
          }}
        />
        {text.trim() ? (
          <div className="capture-preview">
            <div className="type-switch">
              {CAPTURE_TYPES.map((t) => (
                <button key={t} className={`chip ${draft.type === t ? "accent" : ""}`} onClick={() => setTypeOverride(t)}>
                  {TYPES[t].icon} {TYPES[t].label}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{draft.title || <span className="muted">Add a title…</span>}</div>
            <div className="row wrap" style={{ gap: 6 }}>
              {draft.date && <span className="chip">📅 {prettyDate(draft.date)}</span>}
              {draft.time && <span className="chip">🕑 {draft.time}</span>}
              {draft.amount !== undefined && <span className="chip">💵 ${draft.amount}</span>}
              {draft.priority && <span className="chip danger">! {draft.priority}</span>}
              {draft.repeatEvery && (
                <span className="chip">
                  ↻ every {draft.repeatEvery} {draft.repeatUnit}
                </span>
              )}
              {linked.map((r) => (
                <span key={r!.id} className="chip accent">
                  🔗 {String(r!.icon || TYPES[r!.type].icon)} {r!.title}
                </span>
              ))}
              {draft.tags
                .filter((t) => !linked.some((r) => r!.title.toLowerCase().includes(t.toLowerCase())))
                .map((t) => (
                  <span key={t} className="chip">
                    #{t}
                  </span>
                ))}
            </div>
            <div className="row">
              <span className="small muted">Enter to save · ⌘Enter to save and add details · Esc to cancel</span>
              <button className="btn primary" style={{ marginLeft: "auto" }} onClick={() => save()}>
                Save
              </button>
            </div>
          </div>
        ) : (
          <div className="capture-help">
            Just type. The Aelwyd Logs works out what it is (no AI involved):
            <br />
            <code>Replaced filter #furnace $24 yesterday</code> → timeline entry linked to Furnace
            <br />
            <code>Call plumber tomorrow !</code> → high-priority task
            <br />
            <code>Dentist jan 12 2pm</code> → event · <code>Water plants every 2 weeks</code> → repeating task
            <br />
            Start with <code>task:</code> <code>event:</code> <code>note:</code> <code>log:</code> <code>item:</code> <code>project:</code> to choose the type yourself.
          </div>
        )}
      </div>
    </div>
  );
}
