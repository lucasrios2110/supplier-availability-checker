# Supplier Availability Checker: project brief

A small public demo that shows how I work: product thinking first, then a working prototype built with Claude from this brief.

## 1. What and why

**One line:** a one page tool that lets a tour operator see their time slots and prices for a week and catches data problems before they go live.

**The problem:** an operator manages availability and prices in more than one place. A slot without a price, a double entry or a capacity of zero means lost bookings or a booking that has to be cancelled. Most of these errors are visible in the data before a traveller ever sees them.

**Who looks at this:** a hiring manager with about one minute. They open the live link, see the problem being caught, skim the README. Everything in this brief serves that minute.

**Time box:** four to six hours in total. If something does not fit, cut it and write it under "Next" in the README.

## 2. Setting

- Fictional operator: **Kiez & Canal Tours**, Berlin. Three activities: a walking tour, a boat tour, a food tour.
- All data is invented sample data.
- This is an independent prototype. No real company's name, logo, wordmark or font appears in the UI.

## 3. Scope

### Must have

1. **Week view.** One activity at a time, seven days, time slots as cards. Each card shows start time, duration, capacity, booked seats and adult price. A switch at the top changes the activity.
2. **Check panel.** Runs all checks on load and after every change. Shows a summary line ("42 of 47 slots bookable, 3 blockers, 4 warnings") and a list of issues. Each issue says in plain words what is wrong, where, why it matters to the operator and how to fix it. Clicking an issue scrolls to the slot and highlights it.
3. **Import box.** Paste a JSON feed from "your booking system", press Compare, and see what would change: new slots, changed slots, conflicts. Nothing is applied until the user presses Apply. A button fills the box with a prepared sample feed.

### Checks

| Check | Rule | Severity |
|---|---|---|
| Overlap | Two slots of the same activity whose time ranges intersect | Blocker |
| No price | Slot is open and has no adult price, or a price of 0 | Blocker |
| Zero capacity | Slot is open and capacity is 0 | Blocker |
| Overbooked | Booked seats are higher than capacity | Blocker |
| Price outlier | Price is more than 40% away from the median price of that activity | Warning |
| Empty day | An active activity has no bookable slot on a day in the week shown | Warning |
| Stale feed | The feed's last update is older than 24 hours | Info |
| Import conflict | Incoming slot matches an existing slot by id but differs in time, capacity or price | Warning |
| Unknown activity | Incoming slot points to an activity id that does not exist | Blocker |

### Out of scope

Login, backend, database, real APIs, payments, mobile layout polish, editing slots by drag and drop, more than one week.

## 4. Data

```json
{
  "updatedAt": "2026-12-08T06:00:00Z",
  "activities": [{ "id": "walk", "name": "Kreuzberg Street Art Walk", "active": true }],
  "slots": [{
    "id": "walk-2026-12-14-1000",
    "activityId": "walk",
    "start": "2026-12-14T10:00:00+01:00",
    "durationMin": 120,
    "capacity": 12,
    "booked": 7,
    "priceAdult": 24.0,
    "currency": "EUR",
    "status": "open"
  }]
}
```

- Seed data: about 45 slots across the three activities, with eight deliberate problems so every check fires at least once.
- Sample import feed: about 12 slots, of which five produce a conflict or a blocker.

## 5. Tech

- Vite, React and TypeScript. Static build, no server.
- All checks are pure functions in one module, with unit tests in Vitest. One test per rule, plus one for a clean data set.
- State lives in memory. No browser storage.
- Deployed to GitHub Pages through a GitHub Actions workflow on every push to main.

## 6. Design

The layout follows a calm admin pattern. Describe it to the build in these words and write all styles fresh. Do not copy files, components or tokens from any other codebase.

**Layout**
- Page background: a soft vertical gradient. A left sidebar of about 250px sits directly on that background, with no border.
- Sidebar top: a 40px rounded square in the accent colour, next to the product name and a one line subtitle. Below it the navigation, 44px high items with a 10px radius. The active item is a white, slightly transparent pill with its icon in the accent colour. Sidebar bottom: the operator's name and a muted second line.
- Main area: one white card with a 20px radius, a 12px gap to the window edge and a very light shadow. Inside: 40px side padding.
- Card header: page title on the left (24px, medium weight), primary button on the right.
- Under the header: underline tabs with a small count next to each label. The active tab has a 2px underline in the text colour.

**Components**
- Buttons and inputs are 44px high with a 10px radius. The primary button uses the accent as background with dark text and a small plus icon.
- Status pills: fully rounded, soft tinted background, darker text of the same hue, and a small dot before the label.
- Lists and tables: muted 12.5px column labels, hairline dividers, generous row height, a second muted line under the main text.
- Icons: simple line icons, 18px, 1.6px stroke, round caps.
- Type: system sans (Inter if a web font is wanted), only weights 400 and 500. Numbers use tabular figures.

**Colour tokens**

```css
:root {
  --accent: #FF5533;        /* primary button, active icon, highlights */
  --accent-strong: #E64524; /* hover and pressed */
  --ink: #1A2B49;           /* text, active tab underline */
  --ink-muted: #5B6B85;     /* secondary text, column labels */
  --line: #E4E8EE;          /* dividers and input borders */
  --surface: #FFFFFF;       /* main card */
  --page-top: #F7F9FC;      /* background gradient start */
  --page-bottom: #E6ECF5;   /* background gradient end */

  --ok-bg: #E6F4EC;      --ok-ink: #1F6B43;
  --warn-bg: #FBEEDC;    --warn-ink: #8A5A12;
  --block-bg: #FDE7E2;   --block-ink: #B3261E;
  --info-bg: #EEF0F4;    --info-ink: #4B5563;
}
```

- Text on the accent colour is always `--ink`, never white. White on this orange is too weak to read.
- Severity is never shown by colour alone. Every pill has a label.

## 7. README

Write it for the one minute reader, in this order:

1. Live demo link and one screenshot.
2. **The problem**, three lines, from the operator's side.
3. **What it does**, three bullets.
4. **How I built it:** from this brief, with Claude. Link to the brief and to the tests.
5. **What I would test next:** one hypothesis and one metric. Draft: "If operators see blockers before publishing, fewer bookings fail because of availability errors. I would track the share of published slots with a blocker, and operator initiated cancellations." State clearly that this is my assumption.
6. **Limits:** prototype, sample data, my own assumptions about how operators work.
7. A footer line: "Independent prototype. Not affiliated with any company."

Keep this brief in the repo. It is part of what this demo shows.

## 8. Phases

1. **Data and checks** (1 to 1.5 h): types, seed data, all check functions, unit tests green.
2. **Shell and week view** (1.5 h): layout, tokens, sidebar, activity switch, slot cards.
3. **Check panel and import** (1.5 h): summary line, issue list with jump to slot, import compare and apply.
4. **README and deploy** (1 h): screenshot, README, GitHub Pages workflow, final check on the live link.

## 9. Done when

- The live link opens without a login and shows blockers on first load.
- Every check in the table fires on the seed data or the sample feed, and each has a passing test.
- Clicking an issue takes you to its slot.
- The sample feed produces at least one conflict, and Apply changes the summary line.
- The README fits on one screen before the fold and has the demo link at the top.
- Nothing in the repo comes from my employer: no code, data, names or screenshots.
