# House Planner

What we have and what we want for the house, starting with the kitchen.
Plain HTML/CSS/JS on GitHub Pages, data in Firebase (Firestore), email + password login.
See [SPEC.md](SPEC.md) for what was agreed.

## Files

| Path | What it is |
|---|---|
| `index.html`, `css/style.css` | Page and styles |
| `js/app.js` | Screens and actions |
| `js/store.js` | Firebase reads/writes (demo mode in memory when not configured) |
| `js/seed.js` | Starter kitchen list, loaded the first time anyone signs in |
| `js/model.js` | Statuses, priorities, spots, budget maths |
| `js/util.js` | Prices, dates, link lookup, the bookmarklet |
| `js/firebase-config.js` | Firebase web config (not secret) |
| `firestore.rules` | Who may read/write: paste into the Firebase console |
| `sw.js`, `manifest.webmanifest`, `icons/` | Home-screen install, Android share target |

## Run locally

```powershell
py -m http.server 8765 --bind 127.0.0.1
```

Open http://localhost:8765. Add `?demo` to the address (http://localhost:8765/?demo) to try it
in demo mode: starter list in memory, nothing saved, no sign-in.

## Monthly backup (homelab server)

- Script: `backup/house_planner_backup.py` → copied to `~/house-planner-backup/` on `homelab`.
- Cron (pau): 1st of each month, 04:17. Installed by `backup/install-cron.sh`. Log: `~/house-planner-backup/backup.log`.
- Output: `~/backups/house-planner/house-planner-YYYY-MM-DD.json`, newest 24 kept.
- Credentials: `~/.config/house-planner/backup.env` (chmod 600) with `HP_EMAIL` and `HP_PASSWORD`
  of the read-only backup account.

## Firebase setup (once)

1. Create a project, no Analytics.
2. Authentication → Sign-in method → Email/Password on. Users → add the accounts.
3. Firestore Database → create (production mode, region `europe-southwest1`).
4. Project settings → Your apps → Web app → copy the config into `js/firebase-config.js`.
5. Put the user IDs into `firestore.rules` and paste it into Firestore → Rules → Publish.
