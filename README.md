# Supplier Availability Checker

**[Open the live demo](https://lucasrios2110.github.io/supplier-availability-checker/)**

A one page prototype that shows a tour operator their week of time slots and prices, and catches data problems before they go live.

![The week view with the check panel](docs/screenshot.png)

## The problem

An operator keeps availability and prices in more than one place. A slot without a price, a double entry or a capacity of zero means a lost booking, or a booking that has to be cancelled later. Most of these errors are already visible in the data before a traveller sees them.

## What it does

- **Week view.** Seven days of slots for one activity, with capacity, bookings and price.
- **Checks.** Nine rules run on every change. Each issue says what is wrong, where, why it matters and how to fix it. The list stays hidden behind "Show details" so the calendar comes first. Clicking a marked slot opens its issue.
- **Hover details.** Every slot shows its times, price, bookings and any problem with its fix on hover or keyboard focus. The card stays open while you point at it, so its text can be selected.
- **Day, week and month.** Switch the range next to the title. The month shows each day's slots and problems at a glance.
- **Expand the calendar.** One button hides the checks and shows free times where another slot would fit. New slots are blue and can be moved by drag and drop or by click.
- **Numbers.** Under the calendar: seats booked, booked revenue against a sold out week, open slots, and a bar per day with the busiest and quietest day.
- **Import.** Paste a feed from a booking system and see what would change, and how many blockers are left, before anything is applied.

Open the demo, press **Import feed**, then **Load sample feed** and **Compare** to see all of it in a minute.

## The checks

| Check | Rule | Severity |
|---|---|---|
| Overlap | Two open slots of one activity whose times intersect | Blocker |
| No price | An open slot with no adult price, or a price of 0 | Blocker |
| Zero capacity | An open slot nobody can book | Blocker |
| Overbooked | More bookings than seats | Blocker |
| Unknown activity | An incoming slot for an activity that does not exist | Blocker |
| Price outlier | A price more than 40% from the usual price of that activity | Warning |
| Empty day | An active activity with nothing to sell on a day | Warning |
| Import conflict | An incoming slot that differs from the one on sale | Warning |
| Stale data | No update for more than 24 hours | Info |

## How I built it

I started from a written product brief: the problem, the scope, the nine rules, what is out of scope and when it counts as done. It is in [`docs/BRIEF.md`](docs/BRIEF.md). I built the prototype from that brief with Claude.

- Vite, React and TypeScript. A static page with no backend.
- Every rule is a pure function in [`src/checks.ts`](src/checks.ts), and the import logic is in [`src/importFeed.ts`](src/importFeed.ts). The free time suggestions are in [`src/suggest.ts`](src/suggest.ts). All three are covered by unit tests.
- Tests and the build run on every push, then the page deploys to GitHub Pages.

```bash
npm install
npm run dev    # local preview
npm test       # unit tests
npm run build  # production build
```

## What I would test next

**Hypothesis:** if operators see blockers before they publish, fewer bookings fail because of availability errors.

**How I would check it:** show the checks to half of the operators and track two numbers for both groups: the share of published slots with a blocker, and cancellations started by the operator.

This is my assumption. I have not tested it with real operators.

## Limits

- A prototype on invented sample data. The operator, the tours and the feed are made up.
- The rules and thresholds are my own assumptions about how operators work, for example the 40% line for a price outlier.
- Sample data for one week only, so the month view is empty outside 14 to 20 December. No login, no saving. A reload brings back the sample data.
- Built for a laptop with a mouse. Hover cards and drag and drop do not work on a touch screen. On a phone you can still tap a marked slot to see its issue, and tap a new slot and then a free time to move it.

Independent prototype. Not affiliated with any company.
