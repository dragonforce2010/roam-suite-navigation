# Roam Suite navigation

The extension entry is `src/index.ts`. It adds these command-palette entries:

- Journal calendar: month/year controls, local date jump, daily-page indicators,
  block counts, keyboard navigation and main/sidebar opening. Selecting an absent
  date shows a separate `Create and open journal` action; browsing never creates
  a page.
- Open today's journal: opens an existing daily page; otherwise opens the calendar.
- Manage tabs: search page titles or open a block UID; close, pin or restore tabs.
- Pin focused block to tabs: keeps the selected block as a tab without changing
  the main view.
- Navigation and layout settings: independent toggles for persistent tabs,
  threading, compact spacing, readable width, compact sidebar, search width,
  sticky toolbar and calendar options.

Tabs have explicit main/sidebar buttons, Shift-click for sidebar, double-click
to pin, drag/drop to reorder, and Alt+Left/Right to reorder from the keyboard.
Arrow keys switch tabs. Pinned tabs must be unpinned before closing. Titles,
order, pins, active-page history and per-tab scroll positions are persisted under
the graph's name in the extension's own settings. Returning to the daily-notes
root does not navigate away automatically; use `Restore last active tab` in the
manager. The main view's URL remains authoritative.

The threading overlay follows the actual focused DOM ancestry, so a block and
its embed do not get confused. It responds to selection, input, collapse,
indentation, scroll and resize, and is clipped to the visible article/sidebar.
Disabling it removes the overlay and path marks. Theme color changes are live.

Only the explicit calendar creation action writes to the graph. Styles,
observers, timers, event listeners and panel nodes are disposed on unload.

## Source and build

`extension.js` at the repository root is the artifact Roam Depot loads. It is
built, unminified, from `source/`, which contains this extension's package, the
shared packages it imports, their unit tests and upstream provenance notes
(`source/docs/upstreams/`). To rebuild and compare with `build.json`:

```bash
cd source
npm ci
npx tsc --noEmit
node scripts/build.mjs navigation
shasum -a 256 dist/navigation/extension.js
```
