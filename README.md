# Hexcrawl Standing Watch Tracker

A lightweight, self-hosted, mobile-responsive web tracker for managing overland travel shifts, watch rotations, daily rations, and party notes in tabletop RPG campaigns.

Works either as a **static offline/browser-saved app** (via `localStorage` and JSON import/export) or as a **multi-user shared campaign board** with a lightweight PHP backend (`api.php`) protected by an edit token.

---

<img src="Hexcrawl%20Standing%20Watch%20Tracker.png" alt="Travel watch action icon" width="600px" />

## Features

- **6-Shift Daily Watch Grid:** Assign actions across six 4-hour watches per day via click-to-pick popover or right-click cycling.
- **Rest Fatigue Warning (`⚠`):** Automatically flags any party member with fewer than 2 **Rest** shifts in a 24-hour cycle.
- **Personal & Shared Rations:** Track individual rations per character alongside a shared **Party Supply Pool**, with one-click **Deal 1 Each** and **Consume Day's Rations (-1)** actions.
- **Dynamic Roster & Monogram Tokens:** Add, edit, or reorder PCs and NPCs/hirelings. Leave the portrait blank to use auto-generated SVG monogram tokens (distinct palettes for PCs vs. NPCs), or upload/link custom token images.
- **Multi-Day Calendar & Shift Copying:** Step forward/backward across campaign dates and copy the previous day's schedule with **Copy Prior Day**.
- **Mobile-Ready Layout:** Sticky date/shift gutter column with single-column `◀ Left` / `Right ▶` jump controls and touch scrolling.
- **Zero-Database Persistence:** Saves automatically to `localStorage` in static mode, or syncs to `data/campaign.json` via `api.php` when configured with an edit token.

---

## Directory Structure

```text
hexcrawl-watch-tracker/
├── index.html               # Main UI layout, modals, and built-in quick guide
├── style.css                # Parchment theme, sticky grid layout, and mobile styles
├── app.js                   # State management, watch actions, and grid rendering
├── api.php                  # Optional PHP backend for shared JSON saves & portrait uploads
├── sample-campaign.json     # Generic starter campaign JSON (importable via UI)
├── README.md                # Setup and customization documentation
├── data/
│   └── .gitkeep             # Server-side campaign.json is created here automatically
└── img/
    ├── actions/             # Place your 9 WatchAction_*.png tile icons here
    └── tokens/
        └── .gitkeep         # Uploaded custom character portraits are saved here
```

---

## Quick Start

### Option A: Static / Local Mode (GitHub Pages, Local File, or Any Web Host)
1. Copy your 9 watch action PNG files into `img/actions/` (see **Action Images** below).
2. Open `index.html` in a browser or serve the folder from any static web server.
3. Click **+ Add PC / NPC** to customize your party, or click **Import JSON** and load `sample-campaign.json`.
4. All changes persist automatically in browser `localStorage`. Use **Export JSON** to back up or transfer your campaign.

### Option B: Shared Server Mode (PHP 7.4+ / 8.x)
1. Upload the repository contents (including `img/actions/*.png`) to a PHP-capable web host (Apache, Nginx + PHP-FPM, etc.).
2. Configure your campaign edit token using **either** method:
   - **Environment variable (recommended):** Set `CAMPAIGN_EDIT_TOKEN` in your web server or `.htaccess`:
     ```apache
     SetEnv CAMPAIGN_EDIT_TOKEN "your-secret-token-here"
     ```
   - **Direct edit in `api.php`:** Replace `'CHANGE_ME_TO_A_STRONG_TOKEN'` on line 5 of `api.php` with your secret token.
3. Ensure PHP has write permissions to `data/` and `img/tokens/`.
4. Open the site in your browser, click **🔑 Edit Token**, and enter your token. Anyone without the token can view the board in read-only mode; anyone with the token can save edits and upload portrait images.

---

## Watch Action Images

`app.js` references nine action tiles inside `img/actions/`:

| Action ID | Display Label | Expected Image Path |
| :--- | :--- | :--- |
| `Forager` | Forager | `img/actions/WatchAction_Forage.png` |
| `Travel` | Travel | `img/actions/WatchAction_Travel.png` |
| `Rest` | Rest | `img/actions/WatchAction_Rest.png` |
| `Pilot` | Pilot | `img/actions/WatchAction_DriveTower.png` |
| `Navigator` | Navigator | `img/actions/WatchAction_Navigate.png` |
| `Sentinel` | Sentinel | `img/actions/WatchAction_Sentinel.png` |
| `Scout` | Scout | `img/actions/WatchAction_Scout.png` |
| `TendPack` | Tend Pack | `img/actions/WatchAction_TendPack.png` |
| `Track` | Track | `img/actions/WatchAction_Track.png` |

---

## Customization

### Changing Watch Shift Hours or Labels
Edit the `SHIFTS` array near the top of `app.js`:

```javascript
const SHIFTS = [
  { label: '1st', hours: '06:00-10:00' },
  { label: '2nd', hours: '10:00-14:00' },
  { label: '3rd', hours: '14:00-18:00' },
  { label: '4th', hours: '18:00-22:00' },
  { label: '5th', hours: '22:00-02:00' },
  { label: '6th', hours: '02:00-06:00' }
];
```

### Adding or Renaming Watch Actions
Edit `WATCH_ACTIONS` and `DEFAULT_SHIFTS` at the top of `app.js` to add custom actions, rename labels, or swap artwork paths.

### Protecting `data/campaign.json` on Apache (Optional)
If you want to prevent direct HTTP reads of `data/campaign.json` outside `api.php`, add a `.htaccess` file inside `data/`:

```apache
Require all denied
```

---

## License

MIT License — free to use, modify, and distribute for personal or commercial tabletop tools.
