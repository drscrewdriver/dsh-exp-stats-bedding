# Changelog

All notable changes to `dsh-exp-stats-bedding` are recorded here. Format loosely follows Keep a Changelog; versions follow SemVer.

## 0.1.1 — 2026-12-27

**正式版**：与 `0.1.1-rc.1` 同构建转正（代码一致，经 rc 通道验证）。

### Fixed

- **DSH 0.4.0-alpha.2+ (through rc.1) stats root**: the host removed `data-conversation-composer-overlay` from the stats root and ships build-hashed CSS-module class names, so the 0.4.0-alpha.1 selector matched nothing and the bedding silently vanished. `ROOT` is now `body[data-dsh-maid-atelier] :is(<legacy overlay anchor>, div:has(> [role="region"]:first-child > table))`: the old attribute anchor is kept for 0.2.2-alpha.2 .. 0.4.0-alpha.1, and the structural anchor matches the rc.1 DOM (root div → first child `role="region"` scrollport → direct `<table>`, footer `div:last-child`) without any hashed class name. `TABLE` / `TOOLBAR` derive from `ROOT` unchanged and the card branch still clears only the table.
- **Tests**: `tests/client.test.mjs` asserts both anchors are present and the rc.1 build hash (`OiOZ0a`) never is. `tests/browser-matrix.mjs` uses the same selectors; new fixtures `rc1-wide.html`, `rc1-card.html`, `rc1-trajectory.html` reproduce the rc.1 markup (attribute removed, hashed classes). Matrix result: 252 assertions, 252 pass (was 190).
- **Audit scripts**: `scripts/audit-lifecycle.mjs` and `scripts/audit-lifecycle-tarball.mjs` add `regionOwnsTable` / `regionOwnsTableView` / `regionOwnsTableLib` anchors beside the overlay-attribute count, because rc.1 ships the attribute zero times.

### Changed

- Renamed the package, plugin id, stylesheet id, owner attribute, tests, docs and repository links from `dsh-maid-stats-bedding` to `dsh-exp-stats-bedding`.

## [0.1.0] - 2026-12-24

First release. Short-lived companion patch for the `maid-atelier` theme's built-in Statistics view.

### Added

- Client half `client.js` registering `dsh-exp-stats-bedding` through `window.__ModuleLoader__.load`, exporting `name` and `apply(ctx)`.
- One stylesheet (`#dsh-exp-stats-bedding-style`, owner attribute `data-dsh-exp-stats-bedding`) with:
  - a base rule that gives the stats table and footer toolbar `background: var(--dsw-alias-bg-layer-1) !important`, scoped to `body[data-dsh-maid-atelier]` and keyed on `[data-conversation-composer-overlay]:has(> [role="region"]:first-child)`;
  - an `@container stats (max-width: 1023px)` branch that makes the table transparent in the card layout while the toolbar keeps its bedding.
- `apply(ctx)` mounts the stylesheet through `ctx.effect(install, 'dsh-exp-stats-bedding: stylesheet')`, falls back to a direct install when `ctx.effect` is absent, is idempotent across repeated applies, refuses to adopt a foreign node on the same id, and only removes a node whose content is still its own verbatim.
- Host half `entry.js` (`name` + empty `apply`) and `cordis.patch.yml` (`insert` row `dsh-exp-stats-bedding`).
- Unit suite `tests/client.test.mjs` (Node test runner, real `client.js` in a `vm` sandbox).
- Deterministic fixtures `legacy-stats`, `container-wide`, `container-card`, `trajectory`, `no-maid`, `unknown-structure` plus `baseline.css` mirroring the shipped stats contract and the maid-atelier token values.
- Dependency-free Chromium computed-style matrix `tests/browser-matrix.mjs` with screenshots and raw JSON evidence.
- Lifecycle audit scripts for local upstream tags and npm tarballs, plus `docs/LIFECYCLE.md` covering the 18 real stats releases (Era A 10, Era B 8).
- `docs/VALIDATION.md` with measured hashes, computed values, pixel-diff and test counts.

### Verified

- `node --test tests/*.test.mjs`: 8 pass, 0 fail, 0 skipped.
- `node tests/browser-matrix.mjs`: 190 assertions, 190 pass. Light `rgba(248, 250, 255, 0.72)` and dark `rgba(18, 31, 67, 0.9)` on wide tables and toolbars; card layout leaves the table transparent and only changes the toolbar; trajectory, non-maid and unknown-structure fixtures stay untouched; leave/return/dispose/re-enable all behave.
- Read-only baselines: `resources/app.asar`, maid `lib/client.js`, profile `package.json` and lock file SHA-256 unchanged after the round.
- Lifecycle audit on 2026-12-24: 52 local upstream tags scanned, 17 carry the stats package, plus the `0.4.0-alpha.1` npm tarball (and `0.3.0-rc.5` cross-checked from both); all 18 agree on the contract.

### Not yet verified

- Installation into the live desktop profile, full host restart, plugin-manager visibility and real-GUI stats screenshots were not performed; the patch ships with the manual profile recipe only.
- Releases other than the installed `0.3.0-rc.4` were source-audited, not run in their own hosts.
