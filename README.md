<img src="assets/icon.svg" width="64" height="64" alt="">

# Sara

A private home & life manager for the Mac. It works fully offline and never needs AI, but AI assistants can read and update it.

- **Today:** everything due across your home and life, in one list
- **Spaces:** rooms and life areas, each showing what needs attention
- **Home Manager:** Overview, Inventory, Maintenance, Calendar, Tasks, Notes and Home History
- **Timeline:** finished tasks and maintenance are logged automatically
- **Quick add (⌘K):** type `Replaced filter #furnace $24 yesterday` and Sara works out the rest
- **Collections:** any kind of record as a table, board, cards or calendar
- **Print / Save as PDF:** single records, lists, notes, and a home inventory report for insurance
- **Six themes** (Space Glass, Apple Native, Cozy Home, Playful Pastel, Sleek Dark, Paper Journal), with separate picks for light and dark mode

## Your data

Everything is stored in one readable file:

```
~/Documents/Sara/sara-data.json
~/Documents/Sara/backups/        (automatic, every 30 min while editing, last 50 kept)
```

AI tools can edit that file, and the app reloads live. See [AGENTS.md](AGENTS.md) for the rules and [docs/data-schema.md](docs/data-schema.md) for every field.

## Developing

Needs Node and Rust (already set up on this Mac).

```sh
npm install
npm run app:dev      # run the Mac app with live reload
npm run app:build    # build Sara.app → src-tauri/target/release/bundle/macos/
npm run dev          # browser preview (saves to localStorage); add ?sample for demo data
npm test             # logic tests
npm run docs:schema  # regenerate docs/data-schema.md after changing src/lib/schema.ts
```

Code map:

| Path | What |
|---|---|
| `src/lib/schema.ts` | Record types and fields (the data model) |
| `src/lib/store.ts` | State, saving, and actions like "mark done" |
| `src/lib/capture.ts` | Quick-add text parser |
| `src/lib/queries.ts` | Agenda, links, room health |
| `src/views/` | Screens |
| `src/themes.css` | The six themes |
| `src-tauri/src/lib.rs` | Native side: data file, backups, file watching, printing, Apple Notes |

Created in [T3 Code](https://t3.codes).
