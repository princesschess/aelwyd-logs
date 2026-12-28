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
| `everyMiles` | Repeat every (miles, vehicles) | number |  |
| `nextDueMileage` | Next due mileage | number |  |
| `vehicleId` | Vehicle | ref | id of a `vehicle` |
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

## `medication`: Medication 💊

`title` is shown as "Medication name".

| field | label | kind | notes |
|---|---|---|---|
| `dosage` | Dosage | text | e.g. 10 mg, 2 capsules |
| `frequency` | How often | text | e.g. Once daily with food |
| `status` | Status | select | one of: `active`, `as needed`, `paused` |
| `pharmacy` | Pharmacy | text |  |
| `refillsLeft` | Refills left | number |  |
| `refillDue` | Refill due | date |  |
| `personId` | Prescriber / doctor | ref | id of a `person` |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `grocery`: Grocery item 🥕

`title` is shown as "Item".

| field | label | kind | notes |
|---|---|---|---|
| `aisle` | Aisle / section | select | one of: `Produce`, `Dairy & eggs`, `Meat & seafood`, `Bakery`, `Pantry`, `Frozen`, `Drinks`, `Household`, `Other` |
| `quantity` | Qty | text | e.g. 2 bags, 1 lb |
| `store` | Store | text |  |
| `checked` | In cart / bought | bool |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `meal`: Planned meal 🍽

`title` is shown as "Meal".

| field | label | kind | notes |
|---|---|---|---|
| `date` | Date | date |  |
| `slot` | Meal | select | one of: `Breakfast`, `Lunch`, `Dinner`, `Snack` |
| `recipeId` | Recipe (optional) | ref | id of a `recipe` |
| `servings` | Servings | number |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `goal`: Goal 🎯

`title` is shown as "Goal".

| field | label | kind | notes |
|---|---|---|---|
| `status` | Status | select | one of: `active`, `paused`, `achieved` |
| `progress` | Progress (0–100%) | number |  |
| `targetDate` | Target date | date |  |
| `category` | Category | text | Health, learning, finance, home… |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `habit`: Habit 🔁

`title` is shown as "Habit".

| field | label | kind | notes |
|---|---|---|---|
| `frequency` | Frequency | select | one of: `daily`, `weekdays`, `weekly` |
| `streak` | Current streak | number |  |
| `lastDone` | Last done | date |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `vehicle`: Vehicle 🚗

`title` is shown as "Vehicle name".

| field | label | kind | notes |
|---|---|---|---|
| `year` | Year | number |  |
| `make` | Make | text |  |
| `model` | Model | text |  |
| `plate` | License plate | text |  |
| `vin` | VIN | text |  |
| `mileage` | Current mileage | number |  |
| `registrationDue` | Registration due | date |  |
| `inspectionDue` | Inspection due | date |  |
| `insurancePolicy` | Insurance policy # | text |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `pet`: Pet 🐾

`title` is shown as "Pet's name".

| field | label | kind | notes |
|---|---|---|---|
| `species` | Species | text | Dog, cat, bird… |
| `breed` | Breed | text |  |
| `birthday` | Birthday / adopted | date |  |
| `weight` | Weight | text | e.g. 24 lb |
| `microchip` | Microchip # | text |  |
| `personId` | Vet | ref | id of a `person` |
| `food` | Food & feeding | text |  |
| `feedingSchedule` | Feeding schedule | text | e.g. 1 cup AM / 1 cup PM |
| `allergies` | Allergies / medical notes | text |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `document`: Document 📄

`title` is shown as "Document name".

| field | label | kind | notes |
|---|---|---|---|
| `category` | Category | select | one of: `ID & passport`, `Insurance`, `Legal & estate`, `Home & deed`, `Tax`, `Medical`, `Warranty`, `Financial`, `Other` |
| `location` | Where it's kept | text | Safe, blue binder, iCloud… |
| `issuer` | Issuer / company | text |  |
| `docNumber` | Policy / doc # | text |  |
| `expiresAt` | Expires / renews | date |  |
| `areaId` | Life area | ref | id of a `area` |
| `notes` | Notes | longtext |  |

## `book`: Book 📚

`title` is shown as "Title".

| field | label | kind | notes |
|---|---|---|---|
| `author` | Author | text |  |
| `series` | Series | text |  |
| `genre` | Genre | text |  |
| `format` | Format | select | one of: `Hardcover`, `Paperback`, `E-book`, `Audiobook` |
| `status` | Read status | select | one of: `unread`, `reading`, `finished`, `DNF` |
| `dnfReason` | Why DNF'd | text | e.g. Slow pacing, didn't click with narrator |
| `pages` | Total pages | number |  |
| `currentPage` | Current page | number |  |
| `rating` | Rating (0–5, decimals ok) | number | e.g. 4.25, 4.5 |
| `moods` | Mood tags | tags | cozy, dark, emotional, funny |
| `pace` | Pace | select | one of: `slow`, `medium`, `fast` |
| `shelf` | Shelf / location | text | e.g. Living room top shelf |
| `owned` | Owned copy | bool |  |
| `lentTo` | Lent to | text | Leave blank if on shelf |
| `isbn` | ISBN | text |  |
| `coverUrl` | Cover image URL | url | https://… |
| `dateStarted` | Start date | date |  |
| `dateFinished` | End date / finished | date |  |
| `quotes` | Favorite quotes | longtext |  |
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
| `fertilizeEveryDays` | Fertilize every (days) | number |  |
| `lastFertilized` | Last fertilized | date |  |
| `lastRepotted` | Last repotted | date |  |
| `health` | Health | select | one of: `thriving`, `ok`, `needs care`, `pest issue` |
| `potType` | Pot type | text | Terracotta, ceramic, nursery… |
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
| `group` | Group | select | one of: `Family`, `Friends`, `Co-workers`, `Other` |
| `occasion` | Occasion | text | Birthday, holiday, housewarming… |
| `store` | Store | text | Amazon, Target, Etsy… |
| `status` | Status | select | one of: `idea`, `bought`, `shipping`, `wrapped`, `given` |
| `price` | Price | money |  |
| `date` | Date needed | date |  |
| `url` | Link | url |  |
| `notes` | Notes | longtext |  |

## `trip`: Trip / place ✈️

`title` is shown as "Destination or trip".

| field | label | kind | notes |
|---|---|---|---|
| `status` | Status | select | one of: `wishlist`, `planning`, `booked`, `visited` |
| `region` | Region / country | text | e.g. Pacific Northwest, Japan |
| `startDate` | Start date | date |  |
| `endDate` | End date | date |  |
| `budget` | Budget | money |  |
| `notes` | Notes | longtext |  |

## `media`: Title 🎬

`title` is shown as "Title".

| field | label | kind | notes |
|---|---|---|---|
| `kind` | Type | select | one of: `Movie`, `TV show`, `Game`, `Music`, `Podcast`, `Other` |
| `creator` | Artist / director / studio | text |  |
| `status` | Status | select | one of: `backlog`, `in progress`, `finished`, `dropped` |
| `progress` | Progress | text | e.g. S2 E4, 18h played |
| `genre` | Genre | text |  |
| `year` | Year | number |  |
| `rating` | Rating (0–5) | number | e.g. 4, 4.5 |
| `platform` | Where to watch / play / listen | text |  |
| `coverUrl` | Poster / cover URL | url | https://… |
| `favorite` | Favorite | bool |  |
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
