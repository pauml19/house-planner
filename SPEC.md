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
  - spot in the kitchen scene (`js/places.js`): knife strip, utensil crock, stovetop, counter, open shelf,
    hanging rail, cutlery / utensils / gadgets drawer, pots & pans / baking / appliances cabinet, fridge
    (default for custom items: gadgets drawer). Spots chosen by hand are saved with `spotV: 2`; older
    seeded spots are mapped to the new places automatically.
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
- **Kitchen scene** (redrawn 2026-12-15): a cosy front view drawn in SVG to scale
  (1 unit = 1 cm; `js/art.js` holds the drawings, `js/kitchen.js` the room). Left to right: fridge,
  appliance larder, prep counter with open shelf + hanging rail + crock, stove + oven + hood, knife
  strip, sink under the window, dishwasher with glass wall cabinets, table corner with chairs and rug.
  Have = full colour, Want = grey silhouette, Undecided/Skip not shown. If a product with a photo is
  picked (or marked as the one you got), the photo replaces the drawing, white background blended away.
  Each spot has a fixed number of slots; what doesn't fit goes into the nearest drawer/cabinet.
  Every drawer, cabinet and the fridge opens with a camera zoom: drawers are seen from above (long
  tools head-to-toe, short ones stacked), cabinets/larder/fridge from the front with doors open
  (rows on shelves with a back row, flat things stacked; spare space filled with muted pantry/fridge
  food as decoration). What doesn't fit is listed under the view. Zoom buttons (1×, 1.6×, 2.5×). Tapping an item opens a pop-up over the
  kitchen (`#/kitchen/<id>`; bottom sheet on phones) with its picture and the full editor: status,
  priority, spot, note, products. Close with ✕, Esc or a tap outside; you stay where you were. Fits the PC screen; on phones it scrolls sideways.
  Built so far: shelf, rail, crock, stove, knife strip, counters, utensils drawer. Next, after the
  style is approved: other drawers, cabinets (doors open, front view), fridge, sink + window wall,
  table + chairs + rug.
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
