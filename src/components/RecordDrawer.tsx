import { TYPES, type Rec } from "../lib/schema";
import { addRecord, deleteRecord, sendIngredientsToGroceries, updateRecord, useStore } from "../lib/store";
import { connections, indexRecords } from "../lib/queries";
import { closeNew, closeRecord, go, openRecord, printDoc, setEditing, toast, useUI } from "../lib/ui";
import { persistence } from "../lib/persist";
import { FieldValue, RecordForm } from "./Fields";
import { DoneButton } from "./Rows";

/** Side drawer showing one record, its fields, and everything connected to it. */
export function RecordDrawer() {
  const id = useUI((u) => u.openRecordId);
  const editing = useUI((u) => u.editing);
  const records = useStore((s) => s.data.records);
  const rec = records.find((r) => r.id === id);
  if (!id || !rec) return null;
  const def = TYPES[rec.type];
  const idx = indexRecords(records);
  const { incoming } = connections(rec, records, idx);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && closeRecord()}>
      <aside className="drawer">
        <div className="drawer-head">
          <DoneButton rec={rec} />
          <div style={{ flex: 1 }}>
            <div className="eyebrow">
              {String(rec.icon || def.icon)} {def.label}
            </div>
            <h2>{rec.title}</h2>
          </div>
          <button className="icon-btn" onClick={closeRecord} title="Close (Esc)">
            ✕
          </button>
        </div>

        {editing ? (
          <RecordForm
            key={rec.id + rec.updatedAt}
            type={rec.type}
            initial={rec}
            showAdvanced
            submitLabel="Save changes"
            onSubmit={(f) => {
              updateRecord(rec.id, f);
              setEditing(false);
              toast("Saved");
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <>
            <dl className="props">
              {def.fields
                .filter((f) => rec[f.key] !== undefined && rec[f.key] !== "")
                .map((f) => (
                  <Prop key={f.key} label={f.label}>
                    <FieldValue field={f} value={rec[f.key]} />
                  </Prop>
                ))}
            </dl>
            <div className="row wrap" style={{ marginBottom: 22 }}>
              <button className="btn primary" onClick={() => setEditing(true)}>
                Edit
              </button>
              {rec.type === "item" && (
                <button
                  className="btn"
                  onClick={() => {
                    closeRecord();
                    go({ page: "space", areaId: String(rec.areaId || "area_home"), itemId: rec.id });
                  }}
                >
                  Open item page
                </button>
              )}
              {rec.type === "project" && (
                <button
                  className="btn"
                  onClick={() => {
                    closeRecord();
                    go({ page: "space", areaId: String(rec.areaId || "area_home"), projectId: rec.id });
                  }}
                >
                  Open project page
                </button>
              )}
              {rec.type === "recipe" && rec.ingredients ? (
                <button
                  className="btn"
                  onClick={() => {
                    const n = sendIngredientsToGroceries([rec]);
                    toast(n ? `Added ${n} ingredient${n === 1 ? "" : "s"} to grocery list` : "Ingredients already on list");
                  }}
                >
                  + Grocery list
                </button>
              ) : null}
              <button className="btn" onClick={() => printDoc({ kind: "record", id: rec.id })}>
                Print
              </button>
              {rec.type === "note" && persistence.sendToNotes && (
                <button
                  className="btn"
                  onClick={() =>
                    persistence
                      .sendToNotes!(rec.title, String(rec.body || ""))
                      .then(() => toast("Sent to Apple Notes"))
                      .catch((e) => toast(`Couldn't send: ${e}`))
                  }
                >
                  Send to Apple Notes
                </button>
              )}
              <button
                className="btn danger"
                onClick={() => {
                  if (confirm(`Delete "${rec.title}"?`)) {
                    deleteRecord(rec.id);
                    closeRecord();
                    toast("Deleted");
                  }
                }}
              >
                Delete
              </button>
            </div>
          </>
        )}

        {incoming.length > 0 && (
          <>
            <h3 style={{ fontSize: 15, marginBottom: 8 }}>Connected</h3>
            <ConnectedGroups recs={incoming} />
          </>
        )}
        <p className="small muted" style={{ marginTop: 24 }}>
          id: <code>{rec.id}</code> · updated {new Date(rec.updatedAt).toLocaleString()}
        </p>
      </aside>
    </div>
  );
}

function Prop({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function ConnectedGroups({ recs }: { recs: Rec[] }) {
  const groups = new Map<string, Rec[]>();
  for (const r of recs) groups.set(r.type, [...(groups.get(r.type) || []), r]);
  return (
    <div className="stack" style={{ gap: 10 }}>
      {[...groups.entries()].map(([type, list]) => (
        <div key={type}>
          <div className="small muted" style={{ marginBottom: 4 }}>
            {TYPES[type as Rec["type"]].icon} {TYPES[type as Rec["type"]].plural} ({list.length})
          </div>
          <div className="row wrap" style={{ gap: 6 }}>
            {list.slice(0, 30).map((r) => (
              <button key={r.id} className="chip accent" onClick={() => openRecord(r.id)}>
                {r.title}
                {r.date ? ` · ${String(r.date)}` : ""}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Modal for adding a record from anywhere (e.g. clicking a calendar day). */
export function NewRecordModal() {
  const nr = useUI((u) => u.newRecord);
  if (!nr) return null;
  const def = TYPES[nr.type];
  return (
    <div className="overlay modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && closeNew()}>
      <div className="modal" style={{ width: "min(720px, 92vw)", padding: 24, maxHeight: "84vh", overflowY: "auto" }}>
        <h2 style={{ fontSize: 20, marginBottom: 14 }}>
          {def.icon} New {def.label.toLowerCase()}
        </h2>
        <RecordForm
          type={nr.type}
          initial={nr.defaults}
          onSubmit={(f) => {
            addRecord(nr.type, f);
            closeNew();
            toast(`${def.label} added`);
          }}
          onCancel={closeNew}
        />
      </div>
    </div>
  );
}
