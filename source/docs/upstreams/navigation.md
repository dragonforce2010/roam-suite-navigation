# Navigation and theme provenance

Reviewed on 2026-12-01. All repositories were fetched at the commits below into
ignored `.upstream/` checkouts. Branch names are the actual checked-out default
branches, not assumed `main` names. Versions come from each pinned package file;
commit dates do not by themselves establish active maintenance.

| Requirement / repository | Branch, fixed commit, package version | License and reviewed source |
|---|---|---|
| A1 [Journals Calendar](https://github.com/xyhp915/logseq-journals-calendar) | `main`, `1c919b1363ce9a488dd2b6156c7a67744d4bfaf3`, 0.11.1; commit 2026-05-08 | MIT, copyright 2021 Charlie. `src/App.vue`, `src/main.js`, `src/index.css`, `LICENSE`. |
| A2 [Bullet Threading](https://github.com/pengx17/logseq-plugin-bullet-threading) | `master`, `391c1059e18b2bec01e84019447148318534bc2a`, 1.1.4; commit 2023-05-27 | MIT, copyright 2022 Peng Xiao. `src/main.ts`, `CHANGELOG.md`, `LICENSE`. |
| A3 [Tabs](https://github.com/pengx17/logseq-plugin-tabs) | `master`, `430ec3da743cd838896a291670500602ad95b679`, 1.19.4; commit 2024-03-11 | MIT, copyright 2021 Peng Xiao. `src/main.tsx`, `src/utils.ts`, `src/types.ts`, `src/PageTabs.tsx`, `CHANGELOG.md`, `LICENSE`. |
| A12 [Awesome UI](https://github.com/yoyurec/logseq-awesome-ui) | `main`, `6d03b0d1b78d9e75dd0413b3e6270025d9f08a8b`, 2.4.0; commit 2023-10-22 | MIT, copyright 2022 Yuriy Piskun. `src/modules/header/searchStyle.ts`, `src/modules/sidebars/compactSidebarMenu/compactSidebarMenu.ts`, `CHANGELOG.md`, `LICENSE`. |
| C [Dev Theme](https://github.com/pengx17/logseq-dev-theme) | `main`, `3f0f55527feb1edba3592aa4023e2520e8332567`, 1.26.17; commit 2024-08-12 | MIT, copyright 2021 Peng Xiao. `src/_theme_light.scss`, `src/_theme_dark.scss`, threading CSS, `CHANGELOG.md`, `LICENSE`. |
| C [Bullet Journal](https://github.com/stdword/logseq-bujo-theme) | `main`, `89b6dea3678f95d94b51b21fbf083939ac928802`, 1.3.0; commit 2025-12-27 | MIT, copyright 2022 Sergey Kolesnik. `src/base.css`, `src/light-sepia.css`, `src/dark-coffee.css`, `src/light-white.css`, `src/dark-black.css`, `LICENSE`. |
| C [Bonofix](https://github.com/Sansui233/logseq-bonofix-theme) | `master`, `586b83d2124be366026cfd23fe573a82fbc4cc91`, 3.10.5; commit 2025-06-10 | No license file or package license field found. README visuals and issue reports are visual reference only. **No code, CSS, assets, fonts, or icons copied.** |
| C [Awesome Props](https://github.com/yoyurec/logseq-awesome-props) | `main`, `eb02e469ff2a5d99bf164b36ed047e4ae306b53a`, 1.10.0; commit 2023-03-04 | MIT, copyright 2022 Yuriy Piskun. `src/modules/propsLayout/propsLayout.ts`, `CHANGELOG.md`, `LICENSE`. |
| C [Awesome Content](https://github.com/yoyurec/logseq-awesome-content) | `main`, `47e46d2bfd7a90042e48c0c5f39540e9d059c47a`, 1.2.1; commit 2023-03-13 | MIT, copyright 2022 Yuriy Piskun. `src/modules/quotes/quotes.ts`, `quotes.css`, `src/modules/tasks/tasks.ts`, `CHANGELOG.md`, `LICENSE`. |
| C [Awesome Styler](https://github.com/yoyurec/logseq-awesome-styler) | `main`, `a74a891386625d5066483f0bd7103f9e092c7955`, 3.7.1; commit 2023-03-13 | MIT, copyright 2022 Yuriy Piskun. `src/settings/presets.ts`, `src/settings/cssVars.ts`, `CHANGELOG.md`, `LICENSE`. |
| Existing Roam [RoamStudio](https://github.com/rcvd/RoamStudio) | `master`, `c239da732003788cc60f939a7352d405991bc372`, 2.0.0; commit 2026-11-29 | MIT, copyright 2022 Alexander Rink. `src/index.ts`, `src/components/theme.ts`, `src/settings/apply.ts`, `test/lifecycle.test.ts`, relevant theme-switch test cases in `test/theme.test.tsx`, `CHANGELOG.md`, `LICENSE`. |
| C [Catppuccin for Logseq](https://github.com/catppuccin/logseq) | `main`, `96a03759eba207299ed9558dd2ef465f7cea3719`, 0.6.4; commit 2024-10-19 | MIT, copyright 2021 Catppuccin. `scss/_theme.scss`, `LICENSE`. Existing RoamStudio Catppuccin implementation retained as the recommended route; no duplicate implementation copied. |

## What is reused

The navigation controllers, date arithmetic, tab-state model, SVG path geometry,
settings panel and Roam selectors are original. Source interaction patterns
informed month navigation, marker refresh, active-path behavior, graph-separated
tab persistence, explicit sidebar navigation and independent visual toggles.
The Dev and Bullet Journal palette families are adaptations. Their exact license
texts are retained in `packages/themes/NOTICE.md`, and their tokens are mapped to
Roam rather than running Logseq styles against a different DOM.

No upstream Vue, React, VCalendar, dayjs, color2k, Pickr, Tabler font or icon asset
is bundled. There are no new runtime dependencies. All fonts use local system
fallbacks. This avoids transitive asset redistribution and CDN runtime loading.

## Release, issue and test review

The checked-in changelogs were reviewed for all packages that have one. The
calendar/Bullet Journal pinned package files and latest commit messages provide
the version evidence where a root changelog is absent. GitHub API release reads
confirmed Tabs [1.19.4](https://github.com/pengx17/logseq-plugin-tabs/releases/tag/v1.19.4),
Dev [1.26.17](https://github.com/pengx17/logseq-dev-theme/releases/tag/v1.26.17), and
Awesome Content [1.2.1](https://github.com/yoyurec/logseq-awesome-content/releases/tag/v1.2.1).
Other anonymous release endpoints returned HTTP 403; no claim of a newer release
is inferred from those failures.

Relevant reviewed reports and their migration consequences:

- Calendar [#54](https://github.com/xyhp915/logseq-journals-calendar/issues/54):
  saved week starts were not applied at startup. Our initial render reads the
  normalized stored preference. [#49](https://github.com/xyhp915/logseq-journals-calendar/issues/49):
  stale markers after graph changes. Our index is panel-local; a graph change
  closes the panel and the next open reads the new graph.
- Threading reports live in the Dev repository. [#114](https://github.com/pengx17/logseq-dev-theme/issues/114)
  describes guides extending beyond the final child. Our overlay draws only
  edges in the actual selected ancestry, clipped to the visible pane, without
  altering Roam's native inactive guidelines.
- Tabs [#84](https://github.com/pengx17/logseq-plugin-tabs/issues/84) reports loss
  of click handling after inactivity. Our mounted DOM owns direct handlers;
  the observer only remounts a removed bar. The release history's sidebar
  Shift-click and block-vs-journal fixes informed separate UID-based tab identity.
- Awesome UI [#31](https://github.com/yoyurec/logseq-awesome-ui/issues/31) reports
  title editing obstructed by layout changes. We do not move, hide or replace
  Roam's title, search, toolbar or sidebar controls.
- Awesome Props [#24](https://github.com/yoyurec/logseq-awesome-props/issues/24)
  requests preserving property order. Our component styles the existing property
  row and never reorders or rewrites blocks.
- Awesome Content [#7](https://github.com/yoyurec/logseq-awesome-content/issues/7)
  reports overriding another theme's heading colors. Components consume this
  theme's scoped variables, and the package starts disabled. Every enhancement
  has its own switch.
- Awesome Styler [#119](https://github.com/yoyurec/logseq-awesome-styler/issues/119)
  describes duplicated external color-picker scripts. Our preview uses ordinary
  native inputs and one owned stylesheet, with no external script loading.
- Bonofix [#43](https://github.com/Sansui233/logseq-bonofix-theme/issues/43) and
  [#44](https://github.com/Sansui233/logseq-bonofix-theme/issues/44) flag nested
  sidebar contrast and checklist/link interaction. Our styles retain input and
  link interactions; both appear in real-browser acceptance steps.
- The Bullet Journal issue index showed no open reports at review. Its manual
  `assets/theme test.md` sample is not an automated test suite. No automated
  tests were found in the original navigation/Awesome/Logseq theme packages.
  RoamStudio lifecycle and theme-switch tests were read, not executed or copied.

## Deliberate adaptation boundaries

Clarity is the independently implemented Bonofix-inspired preset. Dev and Bullet
Journal preserve their palette character without importing Logseq's DOM or file
APIs. Awesome Props is represented by non-destructive attribute/tag formatting,
Awesome Content by quote/code/embed styling, and Awesome Styler by validated live
preview/save/revert controls. These are scoped interface components, not a claim
to have ported every optional feature from those three supporting repositories.
All required A1/A2/A3/A12 and C scope is mapped in the acceptance file.
