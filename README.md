# Roam Suite: Navigation

**A journal calendar, persistent page tabs, bullet threading and layout toggles for [Roam Research](https://roamresearch.com), ported from four popular Logseq plugins.**

![Navigation: tabs, threading and the journal calendar](docs/media/hero.webp)

**▶ Watch the 2:40 walkthrough on YouTube** (this extension starts at 0:07): [https://youtu.be/ux15_PK0hUc?t=7](https://youtu.be/ux15_PK0hUc?t=7)

[![Roam Suite walkthrough video](docs/media/video-thumbnail.webp)](https://youtu.be/ux15_PK0hUc?t=7)

[简体中文说明](README.zh-CN.md)

## Why

- **Journal calendar.** Month and year jump, a dot on every day that has a journal page, block counts, keyboard navigation. Browsing never creates pages; creating one is a separate, explicit button.
- **Persistent tabs.** Every page you open becomes a tab. Pin the ones you keep coming back to, drag to reorder, Shift-click to open in the sidebar. Tabs, pins, order and scroll position survive a reload.
- **Bullet threading.** The path from the block you are editing up to the page title is drawn as a line, so you always know where you are in a deep outline.
- **Layout toggles.** Compact block spacing, readable content width, a wider search field, a compact sidebar and a sticky toolbar — each one an independent switch.
- **English and 简体中文** interface, following your browser language (change it under *Settings → Roam Suite: Navigation*).
- **Tidy.** Removes every style, listener and element when you disable it. Only the explicit *Create and open journal* button writes to your graph.

## Install

1. In Roam, open **Roam Depot** from the left sidebar.
2. Search for **Roam Suite: Navigation** and click **Install**.
3. Press `Cmd/Ctrl + P` and type **Roam Suite** to see its commands.

## Using it

### Journal calendar

![Journal calendar](docs/media/calendar.gif)

1. Run **[Roam Suite] Journal calendar** from the command palette.
2. Move between months with **Previous month / Next month**, or type a year and pick a month. **Go to date** jumps anywhere.
3. A dot under a day means a journal page exists; the number is its block count.
4. Click a day to open it (Shift-click: sidebar). If the page does not exist yet, the calendar shows **Create and open journal** instead of creating it silently.

**[Roam Suite] Open today's journal** opens today's page if it exists, otherwise the calendar.

### Tabs

![Persistent tabs](docs/media/tabs.gif)

- Opening a page adds it as a tab above the article; clicking a tab switches to it.
- **Double-click** a tab (or click ◇) to pin it. Pinned tabs show ◆ and must be unpinned before closing.
- **↗** opens the tab in the right sidebar; **Shift-click** does the same.
- Drag tabs to reorder, or use `Alt + ←/→` on a focused tab. Arrow keys move between tabs.
- **[Roam Suite] Manage tabs** searches page titles, restores the last active tab and lists saved tabs. **[Roam Suite] Pin focused block to tabs** keeps the block you are editing as a tab.

Tabs are saved per graph in the extension's settings, never in your pages.

### Bullet threading

![Bullet threading](docs/media/threading.gif)

Click into any block: a line runs from its bullet through every ancestor. It follows collapse, indentation and scrolling, works in the sidebar, and takes its colour from your theme (or the colour you set).

### Layout settings

![Layout settings](docs/media/layout.gif)

Run **[Roam Suite] Navigation and layout settings** and switch any of:

| Setting | What it does |
| --- | --- |
| Persistent tabs | The tab bar described above |
| Active block and ancestor threading | The threading line |
| Compact block spacing | Tighter vertical rhythm for long outlines |
| Readable content width | Caps the article width for comfortable line length |
| Compact sidebar | Smaller left-sidebar items |
| Wider search field | A wider *Find or Create Page* box |
| Sticky top toolbar | Keeps the top bar visible while scrolling |
| Keep calendar open / Show block counts / Week starts on | Calendar behaviour |
| Thread width / colour | Threading line appearance (blank colour follows the theme) |

**Restore defaults** resets them all.

## What it writes

Only **Create and open journal** creates a page. Tabs and settings are stored in the extension's own settings (per graph). Uninstalling leaves your graph exactly as it was.

## Credits

The code is original; the behaviour is modelled on these Logseq plugins:

- [Journals Calendar](https://github.com/xyhp915/logseq-journals-calendar) by Charlie
- [Bullet Threading](https://github.com/pengx17/logseq-plugin-bullet-threading) and [Tabs](https://github.com/pengx17/logseq-plugin-tabs) by Peng Xiao
- [Awesome UI](https://github.com/yoyurec/logseq-awesome-ui) by Yuriy Piskun

Part of **Roam Suite**: [Navigation](https://github.com/dragonforce2010/roam-suite-navigation) · [Knowledge](https://github.com/dragonforce2010/roam-suite-knowledge) · [Tasks](https://github.com/dragonforce2010/roam-suite-tasks) · [Metrics](https://github.com/dragonforce2010/roam-suite-metrics) · [Graph Health](https://github.com/dragonforce2010/roam-suite-graph-health) · [Audio](https://github.com/dragonforce2010/roam-suite-audio)

## Build from source

Roam Depot runs `build.sh` at the repository root, which builds the unminified
`extension.js` from `source/` (this extension's package, the shared packages it imports,
their unit tests and upstream provenance in `source/docs/upstreams/`). To reproduce:

```bash
./build.sh
shasum -a 256 extension.js   # matches sha256 in build.json
```
