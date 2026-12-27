# dsh-exp-stats-bedding

**A short-lived companion patch for the `maid-atelier` theme.** It does one thing: it paints the theme's own glass bedding behind the built-in experimental Statistics view (table + footer toolbar), which the theme otherwise leaves transparent over the background artwork. Disposable by design — delete it as soon as the host or the theme owns that surface.

- Host: DeepSeek Harness desktop, tested against `0.3.0-rc.4` sources; declared range `engines.dsh: >=0.2.2-alpha.2 <0.5.0-0` (the audited lifecycle of the stats component).
- Theme: `@smalltailqwq/dsh-client-ui-skin-maid-atelier` `0.3.0-rc.2`.
- Runtime dependencies: none. Build step: none. Plain ESM host stub + hand-written browser bundle.
- No settings page, no panel, no commands, no network, no credentials, no `eval`, no `@deepseek-ai/*` import.

## What it fixes

`maid-atelier` makes page surfaces transparent and resets the `--dsw-alias-bg-layer-*` tokens. The built-in `@deepseek-ai/dsh-experimental-client-ui-stats` view declares no `background` on its `.root`, `.table` or `.toolbar`, so in the theme the statistics text floats directly on the palace artwork. This is the same gap the `fix/stats-surface` proposal addressed inside the host; this package expresses it as an external stylesheet.

## What it does

Two semantic rules, scoped to `body[data-dsh-maid-atelier]`:

```css
/* ROOT matches two host generations without any hashed class name:
   - DSH 0.2.2-alpha.2 .. 0.4.0-alpha.1: [data-conversation-composer-overlay]:has(> [role="region"]:first-child)
   - DSH 0.4.0-alpha.2+ (through rc.1): that overlay attribute is gone; the root is the div whose first
     child is the role=region scrollport that directly owns the stats table:
     div:has(> [role="region"]:first-child > table)                                            */
/* base: plain table (all Era A releases) and wide/compact tables (Era B) */
body[data-dsh-maid-atelier] :is(ROOT_LEGACY, ROOT_STRUCTURAL) > [role="region"] > table,
body[data-dsh-maid-atelier] :is(ROOT_LEGACY, ROOT_STRUCTURAL) > div:last-child {
  background: var(--dsw-alias-bg-layer-1) !important;
}
/* card layout (host 0.2.3-alpha.4 and later, container < 1024px): rows already own layer-1 */
@container stats (max-width: 1023px) {
  body[data-dsh-maid-atelier] :is(ROOT_LEGACY, ROOT_STRUCTURAL) > [role="region"] > table {
    background: transparent !important;
  }
}
```

(The shipped selectors spell `ROOT_LEGACY` as `[data-conversation-composer-overlay]:has(> [role="region"]:first-child)` and `ROOT_STRUCTURAL` as `div:has(> [role="region"]:first-child > table)`.)

- **DSH 0.4.0-alpha.2+ (rc.1)**: the host removed `data-conversation-composer-overlay` from the stats root (`StatsView.tsx`: `<div className={css.root}>`) and the CSS-module class names are build-hashed (`OiOZ0a_root` / `_scroll` / `_toolbar` in the published 0.4.0-rc.1 bundle), so neither the old attribute nor a literal class name is a stable anchor. The structural anchor keys on the DOM contract that survives: root `div` → first child `role="region"` scrollport → direct `<table>`, with the footer toolbar as the root's last direct `div`. It matches exactly one root. The old attribute anchor is kept for 0.2.2-alpha.2 .. 0.4.0-alpha.1.

- Only `background` is written. Padding, margin, borders, colours, fonts, grid, breakpoints and behaviour are untouched.
- The colour is the theme token, never a hard-coded hex: light `#f8faffb8` → `rgba(248, 250, 255, 0.72)`; dark (`[data-ds-dark-theme]`) `#121f43e6` → `rgba(18, 31, 67, 0.9)`.
- In the card layout the translucent cards would be double-tinted if the table were painted again, so the table slab is withdrawn there while the toolbar keeps its bedding and the host row cards keep their own layer-1 / layer-2.

| Theme | Container ≥ 1024 px (table / compact table) | Container < 1024 px (cards, Era B) |
|---|---|---|
| light | table + toolbar = `rgba(248, 250, 255, 0.72)` | table transparent, row cards keep host colours, toolbar = `rgba(248, 250, 255, 0.72)` |
| dark | table + toolbar = `rgba(18, 31, 67, 0.9)` | table transparent, row cards keep host colours, toolbar = `rgba(18, 31, 67, 0.9)` |

## When it acts — and when it does not

- The theme is not active (`body[data-dsh-maid-atelier]` missing): zero matches, zero effect.
- The stats view is not rendered: zero matches. On 0.2.2 .. 0.4.0-alpha.1 the trajectory view shared `data-conversation-composer-overlay` but its first child is not `role="region"`, so it was excluded; on rc.1 it has neither the attribute nor a `role="region"` table scrollport, so the structural anchor excludes it too.
- The theme is disposed or the plugin's effect is cleaned up: the attribute disappears or the `<style>` node is removed; the surface returns to its original transparent state immediately. No observers, no listeners.
- Unknown future structure: fail-safe, nothing is matched. This is not a promise to style unseen releases.
- Out of scope: the empty state `.empty` (no turns), the Statistics tab label, the native session-statistics dialog, the composer token capsule, and every non-stats surface.

## Lifecycle in one paragraph

The stats component has 18 real published releases (`0.0.0-stage` is a placeholder): Era A, plain table, `0.2.2-alpha.2` … `0.2.3-alpha.3` (10 releases); Era B, container-responsive, `0.2.3-alpha.4` … `0.4.0-alpha.1` (8 releases). All 18 share the same root / region / table / toolbar contract and none owns a background on those three nodes. One base rule plus one `@container stats` branch covers the known lifecycle. Full matrix, audit commands and evidence levels: [`docs/LIFECYCLE.md`](docs/LIFECYCLE.md). Measured test output: [`docs/VALIDATION.md`](docs/VALIDATION.md).

## Install

Published on npm as `dsh-exp-stats-bedding` (registry `https://registry.npmjs.org`). It is meant for the current desktop profile only.

1. **Try the standard entry first** — `dsh plugin --profile desktop add dsh-exp-stats-bedding` or the Plugins page. If the desktop's exclusive lock refuses it (this has happened before), use the manual recipe below.
2. **Manual, profile-level:**
   - Back up the profile's `package.json` and lock file with a timestamped suffix.
   - Put the tarball in `<profile>/vendor/` (for npm: `npm pack dsh-exp-stats-bedding@0.1.0 --registry=https://registry.npmjs.org`).
   - Add `"dsh-exp-stats-bedding": "file:./vendor/dsh-exp-stats-bedding-0.1.0.tgz"` to `dependencies`.
   - Append `"dsh-exp-stats-bedding"` to `dsh.profile.bundles`.
   - Run `pnpm install` inside the profile, then fully restart the desktop host and force-reload the window.

The installation directory (`resources/app.asar`), the built-in stats package and the theme package are never modified.

> Live-desktop installation was deliberately left to the user in this round (it requires restarting the running host). What was measured is listed in [`docs/VALIDATION.md`](docs/VALIDATION.md); the Chromium matrix runs against deterministic fixtures with the real stylesheet.

## Disable and uninstall

- **Disable**: remove the `dsh-exp-stats-bedding` row from `dsh.profile.bundles`, or set its profile patch row to disabled, then restart/refresh. The style node is gone and the stats table and toolbar are transparent again.
- **Uninstall**: delete the dependency line and the `vendor` tarball, run `pnpm install`, restart. Nothing else is left behind; the plugin owns no files outside its own package and no storage.

## Retire me when

- the host ships the `fix/stats-surface` equivalent (a background on the stats `.table` and `.toolbar`), or
- `maid-atelier` or a successor paints the stats surface itself, or
- you stop using the theme.

First action in each case: read-only inspect the installed stats CSS (or theme bundle) for an owned background, then disable/uninstall and confirm `#dsh-exp-stats-bedding-style` is absent. Do not keep the patch as a general theming product.

## Repository layout

| Path | Purpose |
|---|---|
| `package.json` | manifest; `dsh.bundle.patch`, `dsh.client.platform: web`, `engines.dsh`, `files` whitelist |
| `entry.js` | host half: `name` + empty `apply` |
| `cordis.patch.yml` | bundle patch: one `insert` row with id/name `dsh-exp-stats-bedding` |
| `client.js` | browser half: `__ModuleLoader__.load`, the stylesheet, `apply(ctx)` with idempotent install and owned cleanup |
| `tests/client.test.mjs` | unit tests (fake loader/document/ctx, real `client.js`) |
| `tests/fixtures/` | deterministic DOM/CSS fixtures: `legacy-stats`, `container-wide`, `container-card`, `trajectory`, `no-maid`, `unknown-structure` |
| `tests/browser-matrix.mjs` | dependency-free Chromium DevTools driver for the computed-style matrix |
| `scripts/audit-lifecycle*.mjs` | lifecycle audits against upstream tags and npm tarballs |
| `docs/` | lifecycle matrix and validation evidence |
| `evidence/` | raw matrix JSON and before/after screenshots (repo only, not packed) |

## Development

```console
node --test tests/*.test.mjs
node tests/browser-matrix.mjs --shots evidence/screenshots --out evidence/browser-matrix.json
node scripts/audit-lifecycle.mjs --upstream <deepseek-harness checkout>
```

Requires Node 22+ and a local Chromium (Chrome or Edge; pass `--chrome <exe>` or set `CHROME_PATH`). The unit tests need nothing else.

## License

MIT. Not affiliated with DeepSeek or with the maid-atelier theme author.
