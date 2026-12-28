# The Aelwyd Logs: guide for AI assistants

The Aelwyd Logs is a personal home & life manager desktop app (macOS & Windows). It works fully offline with no AI.
**You (an AI) can help by reading and editing the data file directly.**

## Where the data is

```
~/Documents/Aelwyd/aelwyd-data.json      ← the live data (edit this, or the custom folder chosen in Settings)
~/Documents/Aelwyd/backups/              ← automatic backups (don't edit)
```

The app watches the file. When you save a valid change, the open app reloads it within a second.

## Rules for editing

1. **Keep it valid JSON.** Invalid files are ignored until fixed, and the app never overwrites the file with broken data.
2. **Write the whole file in one go** (read → modify → write). Don't append partial text.
3. **Never remove records you weren't asked to remove.** Keep unknown fields as they are.
4. **New records need** `id`, `type`, `title`, `createdAt` and `updatedAt`. Use ids like `task_<something-unique>` and ISO timestamps (`2026-12-28T15:00:00.000Z`).
5. **Dates are local `YYYY-MM-DD` strings**, times `HH:MM` (24-hour), and money is a plain number (`24.5`).
6. **Link records by id**, using `areaId`, `roomId`, `itemId` and `personId`. Look up existing ids first. Don't invent links to ids that don't exist.
7. When you mark something done, do what the app does (see "Common jobs").
8. Set `updatedAt` on anything you change, and update the top-level `updatedAt`.

## File shape

```json
{
  "app": "sara",
  "schemaVersion": 1,
  "updatedAt": "2026-12-28T15:00:00.000Z",
  "settings": { "appearance": "system", "lightTheme": "apple", "darkTheme": "space" },
  "records": [ { "id": "...", "type": "...", "title": "...", "createdAt": "...", "updatedAt": "...", "...": "type-specific fields" } ]
}
```

Full field list per type: [docs/data-schema.md](docs/data-schema.md).

| type | what it is | key fields |
|---|---|---|
| `area` | Life area (Home, Bills & finances, Pets…) | `icon`, `description`, `order` |
| `room` | Room in the home | `icon`, `areaId` (usually `area_home`) |
| `item` | Inventory: appliance, system, belonging | `category`, `roomId`, `brand`, `model`, `serial`, `purchaseDate`, `price`, `warrantyUntil`, `manualUrl` |
| `part` | Part / supply belonging to an item | `itemId`, `kind` (`consumable` / `component`), `size`, `partNumber`, `quantityOnHand`, `reorderAt`, `unitCost`, `supplier`, `status`, `installedDate` |
| `maintenance` | Repeating upkeep job | `itemId`, `kind` (`replace`/`clean`/`inspect`/`service`/`test`/`flush`/`lubricate`/`other`), `partId`, `performedBy` (`DIY`/`contractor`), `season`, `repeatEvery`, `repeatUnit`, `lastDone`, `nextDue`, `estimatedCost`, `personId` |
| `bill` | Recurring or one-time bill / subscription | `amount`, `due`, `category`, `repeatEvery`, `repeatUnit`, `autopay`, `account`, `payee`, `url`, `lastPaid`, `paid`, `paidAt`, `areaId` |
| `task` | To-do | `due`, `priority` (low/normal/high), `itemId`, `areaId`, `done`, `doneAt`, optional `repeatEvery`/`repeatUnit` |
| `event` | Calendar event | `date`, `time`, `location`, `areaId` |
| `project` | Home project / history | `status` (planned / in progress / done), `roomId`, `date`, `personId`, `materials`, `cost` |
| `note` | Free-text note | `body`, `itemId`, `areaId` |
| `person` | Contractor, vet, doctor… | `role`, `phone`, `email`, `website`, `areaId` |
| `log` | Timeline entry (something that happened) | `date`, `amount`, `tags` (array), `itemId`, `roomId`, `areaId`, `sourceId` |

Built-in area ids: `area_home`, `area_finances`, `area_health`, `area_meals`, `area_goals`, `area_vehicles`, `area_pets`, `area_documents`.

## How the app decides what's in a space

A record belongs to a life area through its own `areaId`. Failing that, it follows `roomId`/`itemId` links (task → item → room → area). Anything with no area and no links won't appear in a space, so **always set `areaId` or a link.**

## Common jobs

**Add a task**
```json
{ "id": "task_call_plumber_01", "type": "task", "title": "Call plumber about kitchen sink", "due": "2026-12-30", "priority": "normal", "areaId": "area_home", "createdAt": "…", "updatedAt": "…" }
```

**Mark maintenance done** (what the app's "Mark done" does):
1. On the `maintenance` record, set `lastDone` to the date, and set `nextDue` to `lastDone + repeatEvery repeatUnit` (month maths clamps to month end).
2. Add a `log` record with `title: "<maintenance title>: done"`, `date`, `sourceId` set to the maintenance id, and its `itemId`/`areaId`.

**Complete a task**
- If it doesn't repeat: set `done: true` and `doneAt: "YYYY-MM-DD"`.
- If it repeats: move `due` forward by `repeatEvery repeatUnit` and leave `done` unset.
- Either way, add a `log` record (title = task title, `sourceId` = task id).

**Record something that happened**: add a `log` record with `date`, and optionally `amount`, `tags` and links.

**Answer questions**: "When did I last replace the furnace filter?" → search `log` records with `itemId: "item_furnace"`, or look at the maintenance `lastDone`.

## Don'ts
- Don't change `settings` unless Sara asks.
- Don't touch files in `backups/`.
- Don't delete `area_home`.
