# House Planner — agreed spec (2026-12-15)

A wishlist and "what do I have" tracker for a future home, shared by Pau and partner.
v1 covers the **kitchen** only; the data model has rooms from day one.

## Data model

Room → Category → Need → Options

- **Room**: `kitchen` (others later).
- **Category**: starts as Knives, Cookware, Baking, Prep, Cooking utensils, Small appliances, Storage.
  Can be added and renamed inside the app.
- **Need** (generic thing, e.g. "Blender"):
  - status: `have` | `want` | `undecided` | `skip`
  - priority: `must` | `nice` | `capricho`
  - spot in the kitchen scene: knife strip, stovetop, wall shelf, counter, utensil crock,
    drawer, fridge, under-counter (default for custom items: drawer)
  - optional note ("old IKEA one, replace someday")
  - works with no product attached
- **Option** (specific product, any number per need):
  - level: `pick` (good-value one to buy) | `premium` (optional "someday" upgrade)
  - title, link, image URL, price (€) + date saved, notes
  - one option can be marked "the one I got", with price paid

## Screens

- **Setup**: "What do you already have?" — category by category, tap what you own → Have.
- **Sort the rest**: one item at a time, buttons Want / Skip / Later.
- **List**: filter by category, status, priority.
- **Budget**: Pick totals for Want items by Must / Nice / Capricho; Premium totalled
  separately as "someday"; "spent so far" from prices paid.
- **Kitchen scene** (built 2026-12-15): one long wall that scrolls sideways, flat shapes drawn in CSS.
  Have = full colour, Want = grey silhouette, Undecided/Skip not shown. Drawer, cabinets and fridge
  open on tap. Tapping an item opens it; its back link returns to the kitchen.
- **Layout**: phone = one column with tabs; PC = list on the left, scene/details on the right.
- **Settings**: Export to JSON button; categories editor.

## Adding products

1. Paste a link → a free metadata service fills title + image (price rarely).
2. PC bookmarklet run on the shop page → fills title, image and usually price.
3. "Share → House Planner" on Android (Pau's phone). Partner is on iPhone: no share target.
4. Manual fields always work.

Price is a snapshot ("€89 · 15 Dec") with a manual refresh button. No price tracking in v1.

## Tech

- Plain HTML/CSS/JS, no build step. English UI.
- Firestore in a **new** Firebase project `house-planner` (free Spark plan).
- Email + password login. Both accounts are created by hand in the Firebase console;
  there is no sign-up page. Firestore rules allow only those two accounts.
- Hosted on GitHub Pages from the public repo `house-planner`.
- Installable to the home screen (Android and iPhone).
- Commits use the GitHub username + GitHub noreply email.

## Backups

- Manual: Export to JSON button in Settings.
- Automatic, monthly: a systemd timer on `homelab` runs a small script that signs in as a third,
  **read-only** Firebase account and saves a dated JSON file to a backup folder on the server.
  The account's password lives in a root-only file on the server, typed in by Pau; Firestore rules
  give that account read access only.

## Later

Price tracking for wanted items, photo uploads, other rooms, nicer art.
