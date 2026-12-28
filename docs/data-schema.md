# Sara data schema

_Generated from `src/lib/schema.ts` by `npm run docs:schema`. Don't edit by hand._

Every record has: `id` (string, unique), `type`, `title`, `createdAt` and `updatedAt` (ISO timestamps).
Field kinds: `date` = `YYYY-MM-DD`, `time` = `HH:MM`, `money`/`number` = number, `ref` = id of another record, `tags` = array of strings, `bool` = true/false.

## `task`: Task ✅

`title` is shown as "Task".

| field | label | kind | notes |
|---|---|---|---|
| `due` | Due date | date |  |
| `priority` | Priority | select | one of: `low`, `normal`, `high` |
| `itemId` | Related item | ref | id of a `item` |
| `areaId` | Life area | ref | id of a `area` |
| `repeatEvery` | Repeat every (optional) | number |  |
| `repeatUnit` | Repeat unit | select | one of: `days`, `weeks`, `months`, `years` |
| `details` | Details | longtext |  |
| `done` | Done | bool |  |
| `doneAt` | Done on | date |  |

## `maintenance`: Maintenance 🔧

`title` is shown as "Maintenance job".

| field | label | kind | notes |
|---|---|---|---|
| `itemId` | Parent item | ref | id of a `item` |
| `kind` | Type of maintenance | select | one of: `replace`, `clean`, `inspect`, `service`, `test`, `flush`, `lubricate`, `other` |
| `partId` | Linked part / supply | ref | id of a `part` |
| `performedBy` | Done by | select | one of: `DIY`, `contractor` |
| `season` | Season | select | one of: `all year`, `spring`, `summer`, `fall`, `winter` |
| `repeatEvery` | Repeat every | number |  |
| `repeatUnit` | Repeat unit | select | one of: `days`, `weeks`, `months`, `years` |
| `lastDone` | Last done | date |  |
| `nextDue` | Next due date | date | Worked out automatically |
| `estimatedCost` | Est. cost | money |  |
| `personId` | Contractor / person | ref | id of a `person` |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `bill`: Bill 💳

`title` is shown as "Bill or subscription".

| field | label | kind | notes |
|---|---|---|---|
| `amount` | Amount | money |  |
| `due` | Next due date | date |  |
| `category` | Category | select | one of: `Housing`, `Utilities`, `Phone & internet`, `Insurance`, `Subscriptions`, `Debt`, `Taxes`, `Health`, `Other` |
| `repeatEvery` | Repeat every (blank = one-time) | number |  |
| `repeatUnit` | Repeat unit | select | one of: `days`, `weeks`, `months`, `years` |
| `autopay` | Autopay enabled | bool |  |
| `account` | Paid from (account / card) | text | e.g. Checking, Chase Sapphire |
| `payee` | Company / payee | text |  |
| `url` | Payment portal link | url |  |
| `lastPaid` | Last paid | date |  |
| `paid` | Paid | bool |  |
| `paidAt` | Paid on | date |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `event`: Event 📅

`title` is shown as "Event".

| field | label | kind | notes |
|---|---|---|---|
| `date` | Date | date |  |
| `time` | Time | time |  |
| `location` | Location | text |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `item`: Item 📦

`title` is shown as "Item or part name".

| field | label | kind | notes |
|---|---|---|---|
| `category` | Category | select | one of: `Appliance`, `System`, `Electronics`, `Furniture`, `Fixture`, `Tool`, `Outdoor`, `Other` |
| `roomId` | Room or area | ref | id of a `room` |
| `brand` | Brand | text |  |
| `model` | Model | text |  |
| `serial` | Serial number | text |  |
| `purchaseDate` | Purchase date | date |  |
| `price` | Price | money |  |
| `warrantyUntil` | Warranty until | date |  |
| `manualUrl` | Manual link | url |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `part`: Part / supply 🧩

`title` is shown as "Part or supply name".

| field | label | kind | notes |
|---|---|---|---|
| `itemId` | Belongs to item | ref | id of a `item` |
| `kind` | Kind | select | one of: `consumable`, `component` |
| `size` | Size / spec | text | e.g. 16x25x1, MERV 11, AA |
| `partNumber` | Part / SKU number | text |  |
| `brand` | Brand | text |  |
| `quantityOnHand` | Qty on hand | number |  |
| `reorderAt` | Reorder when at or below | number |  |
| `unitCost` | Unit cost | money |  |
| `supplier` | Where to buy | text |  |
| `buyUrl` | Product link | url |  |
| `status` | Component status | select | one of: `operational`, `worn`, `replaced`, `missing` |
| `installedDate` | Installed date | date |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `project`: Home project 🛠

`title` is shown as "Project name".

| field | label | kind | notes |
|---|---|---|---|
| `status` | Status | select | one of: `idea`, `planning`, `in progress`, `on hold`, `done` |
| `phase` | Phase | select | one of: `Planning & quotes`, `Demolition`, `Rough-ins`, `Drywall & prep`, `Finishes`, `Fixtures`, `Punch list`, `Complete` |
| `roomId` | Room or area | ref | id of a `room` |
| `performedBy` | Done by | select | one of: `DIY`, `contractor`, `both` |
| `personId` | Contractor / person | ref | id of a `person` |
| `startDate` | Start date | date |  |
| `targetDate` | Target finish | date |  |
| `date` | Completed date | date |  |
| `budget` | Budget | money |  |
| `cost` | Final cost (override) | money |  |
| `paintCodes` | Paint codes & finishes | text | e.g. SW 7015 Repose Gray, eggshell |
| `materials` | Materials summary | text |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `note`: Note 📝

`title` is shown as "Title".

| field | label | kind | notes |
|---|---|---|---|
| `body` | Note | longtext |  |
| `itemId` | Related item | ref | id of a `item` |
| `areaId` | Life area | ref | id of a `area` |

## `person`: Person 👷

`title` is shown as "Name".

| field | label | kind | notes |
|---|---|---|---|
| `role` | Role | text | Plumber, electrician, vet… |
| `phone` | Phone | text |  |
| `email` | Email | text |  |
| `website` | Website | url |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `log`: Timeline entry 🕘

`title` is shown as "What happened?".

| field | label | kind | notes |
|---|---|---|---|
| `date` | Date | date |  |
| `amount` | Amount | money |  |
| `tags` | Tags | tags |  |
| `itemId` | Related item | ref | id of a `item` |
| `roomId` | Room or area | ref | id of a `room` |
| `areaId` | Life area | ref | id of a `area` |
| `sourceId` | Created from | text |  |
| `projectId` | Project | ref | id of a `project` |

## `book`: Book 📚

`title` is shown as "Title".

| field | label | kind | notes |
|---|---|---|---|
| `author` | Author | text |  |
| `series` | Series | text |  |
| `genre` | Genre | text |  |
| `format` | Format | select | one of: `Hardcover`, `Paperback`, `E-book`, `Audiobook` |
| `status` | Read status | select | one of: `unread`, `reading`, `finished`, `DNF` |
| `rating` | Rating (1–5) | number |  |
| `shelf` | Shelf / location | text | e.g. Living room top shelf |
| `lentTo` | Lent to | text | Leave blank if on shelf |
| `isbn` | ISBN | text |  |
| `dateFinished` | Date finished | date |  |
| `notes` | Notes | longtext |  |

## `plant`: Plant 🪴

`title` is shown as "Plant name".

| field | label | kind | notes |
|---|---|---|---|
| `roomId` | Room or area | ref | id of a `room` |
| `light` | Light needs | select | one of: `Direct sun`, `Bright indirect`, `Medium`, `Low light` |
| `waterEveryDays` | Water every (days) | number |  |
| `lastWatered` | Last watered | date |  |
| `nextWatering` | Next watering | date | Worked out automatically |
| `soil` | Soil / fertilizer notes | text |  |
| `notes` | Notes | longtext |  |

## `recipe`: Recipe 🍳

`title` is shown as "Recipe name".

| field | label | kind | notes |
|---|---|---|---|
| `category` | Category | select | one of: `Breakfast`, `Lunch`, `Dinner`, `Soup`, `Salad`, `Side`, `Baking`, `Dessert`, `Drink`, `Other` |
| `prepMinutes` | Time (minutes) | number |  |
| `servings` | Servings | number |  |
| `rating` | Rating (1–5) | number |  |
| `sourceUrl` | Source link | url |  |
| `ingredients` | Ingredients | longtext |  |
| `steps` | Steps | longtext |  |
| `notes` | Notes | longtext |  |

## `gift`: Gift idea 🎁

`title` is shown as "Gift idea".

| field | label | kind | notes |
|---|---|---|---|
| `recipient` | For who? | text |  |
| `occasion` | Occasion | text | Birthday, holiday, housewarming… |
| `status` | Status | select | one of: `idea`, `bought`, `wrapped`, `given` |
| `price` | Price | money |  |
| `date` | Date needed | date |  |
| `url` | Link | url |  |
| `notes` | Notes | longtext |  |

## `trip`: Trip / place ✈️

`title` is shown as "Destination or trip".

| field | label | kind | notes |
|---|---|---|---|
| `status` | Status | select | one of: `wishlist`, `planning`, `booked`, `visited` |
| `startDate` | Start date | date |  |
| `endDate` | End date | date |  |
| `budget` | Budget | money |  |
| `notes` | Notes | longtext |  |

## `media`: Title 🎬

`title` is shown as "Title".

| field | label | kind | notes |
|---|---|---|---|
| `kind` | Type | select | one of: `Movie`, `TV show`, `Game`, `Podcast`, `Other` |
| `status` | Status | select | one of: `backlog`, `in progress`, `finished`, `dropped` |
| `rating` | Rating (1–5) | number |  |
| `platform` | Where to watch / play | text |  |
| `dateFinished` | Date finished | date |  |
| `notes` | Notes | longtext |  |

## `room`: Room 🚪

`title` is shown as "Room name".

| field | label | kind | notes |
|---|---|---|---|
| `icon` | Icon (emoji) | text | 🛋 |
| `areaId` | Belongs to | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `area`: Life area 🧭

`title` is shown as "Name".

| field | label | kind | notes |
|---|---|---|---|
| `icon` | Icon (emoji) | text | 🏠 |
| `description` | Description | text |  |
| `order` | Order | number |  |
