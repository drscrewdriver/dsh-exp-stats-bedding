# Validation evidence

Collected on **2026-12-24** (UTC) on the maintainer's Windows desktop. Everything here is reproducible with the commands shown; raw browser output is in [`../evidence/browser-matrix.json`](../evidence/browser-matrix.json) and the screenshots sit next to it in [`../evidence/screenshots/`](../evidence/screenshots/).

## 1. Read-only baseline

| Artefact | Value on 2026-12-24 | After build/test round |
|---|---|---|
| `resources/app.asar` (`C:/Users/joshua/AppData/Local/Programs/DeepSeek Harness/resources/`, 244,857,701 bytes) | `715c9f5238f0a22f374506f3c529efb6f5085119703e8a7acc47e1982f58f80e` | identical |
| maid-atelier `lib/client.js` (desktop profile, `0.3.0-rc.2`) | `2fd9199477f35a0dab85ee040bd369ef9330313df727ab12d489b2e8401f0cc1` | identical |
| desktop profile `package.json` | `1a217e89a27c602947e7e1b7358628338fb20169253fdc8bfe62673bdd03a456` | identical (profile not edited) |
| desktop profile `pnpm-lock.yaml` | `14581369932b0cb9b8ac61bc3ef62d79abc668e74b5ca1569ea969435dfaa6d6` | identical (profile not edited) |
| built-in `@deepseek-ai/dsh-experimental-client-ui-stats@0.3.0-rc.4` `lib/client.js` (read from the asar, never written) | `c267f4abd68b35bc77b0e0eab169192b3ceaede6f12b538f0f842ad889256be7` | not modified |

Profile reference: `dependencies["@smalltailqwq/dsh-client-ui-skin-maid-atelier"] = "0.3.0-rc.2"` and the same name is listed in `dsh.profile.bundles`.

Installed stats sources extracted read-only to a scratch directory (outside the installation) show:

- `src/client/StatsView.tsx`: root `<div className={css.root} data-conversation-composer-overlay="">` with the scroll `<div role="region">` as first child, `<table className={css.table}>` inside it, and `<div className={css.toolbar}>` as the last child of the root.
- `src/client/stats.module.css`: `.root { isolation: isolate; container: stats / inline-size; … }` with no `background`; `.table` has no `background`; `.toolbar { margin: 8px 20px 0; padding: 8px 0; border-top: 0.5px solid …; … }` with no `background`; `@container stats (max-width: 1023px)` turns rows into cards, `.turnRow` and `.totalsRow` cards carry `var(--dsw-alias-bg-layer-1)`, event notices carry `var(--dsw-alias-bg-layer-2)`.
- maid-atelier `lib/client.js` light block sets `--dsw-alias-bg-layer-1:#f8faffb8`, `--dsw-alias-bg-layer-2:#ebf0fad6`; the dark block (`[data-ds-dark-theme]`) sets `#121f43e6` and `#182850eb`. `apply` assigns `body.dataset.dshMaidAtelier`; dispose deletes it.

## 2. Unit tests

```console
cd mine-dsh-plugins/dsh-exp-stats-bedding
node --test tests/*.test.mjs
```

Result: **8 tests, 8 pass, 0 fail, 0 skipped, 0 todo**. The tests load the real `client.js` through a fake `window.__ModuleLoader__`, a minimal fake document and a fake effect scope; they cover identity across manifest / patch / loader, style mount and disposal, the exact stylesheet shape (base rule, card branch, token, `!important`, no hashes, no hard-coded colours, `background` as the only property written), idempotent repeated apply, foreign-content and foreign-owner protection, and the no-`ctx.effect` / no-document fallbacks.

## 3. Chromium computed-style matrix

```console
node tests/browser-matrix.mjs --shots evidence/screenshots --out evidence/browser-matrix.json
```

The script finds the installed Chromium (Chrome or Edge; override with `--chrome <exe>` or `CHROME_PATH`), opens each fixture from disk, injects the real `client.js`, and asserts computed `background-color`, selector match counts, the named container and box geometry before and after. Baseline colours come from a CSS file that mirrors the shipped contract; the fixtures are not the shipped bundle.

**Result: 190 assertions, 190 pass, 0 fail.**

| Case | Theme | Container width | `table` background-color | `toolbar` background-color | Rule matches (table / toolbar) |
|---|---|---|---|---|---|
| `legacy-stats.html` (Era A) | light | 1198 px, no `stats` container | `rgba(248, 250, 255, 0.72)` | `rgba(248, 250, 255, 0.72)` | 1 / 1 |
| `legacy-stats.html` (Era A) | dark | 1198 px | `rgba(18, 31, 67, 0.9)` | `rgba(18, 31, 67, 0.9)` | 1 / 1 |
| `container-wide.html` (Era B) | light | 1198 px (`container-name: stats`, `inline-size`) | `rgba(248, 250, 255, 0.72)` | `rgba(248, 250, 255, 0.72)` | 1 / 1 |
| `container-wide.html` (Era B) | dark | 1198 px | `rgba(18, 31, 67, 0.9)` | `rgba(18, 31, 67, 0.9)` | 1 / 1 |
| `container-card.html` (Era B) | light | 718 px | `rgba(0, 0, 0, 0)` | `rgba(248, 250, 255, 0.72)` | 1 / 1 |
| `container-card.html` (Era B) | dark | 718 px | `rgba(0, 0, 0, 0)` | `rgba(18, 31, 67, 0.9)` | 1 / 1 |
| `trajectory.html` | light | 1198 px | `rgba(0, 0, 0, 0)` before and after | transparent | 0 / 0 |
| `no-maid.html` (no body attribute) | light | 1198 px | `rgba(0, 0, 0, 0)` before and after | transparent | 0 / 0 |
| `unknown-structure.html` (wrapped table, footer) | light | 1198 px | `rgba(0, 0, 0, 0)` before and after | transparent | 0 / 0 |

Additional per-case assertions that passed:

- The `<style>` node appears only after `apply` with id `dsh-exp-stats-bedding-style` and owner attribute `data-dsh-exp-stats-bedding`; the real stylesheet is 596 characters and contains the base rule, the `@container stats (max-width: 1023px)` branch and the transparent declaration.
- The card layout keeps the host row surfaces intact: in light mode `.turnRow` and `.totalsRow` stay `rgba(248, 250, 255, 0.72)` and `.eventRow` stays `rgba(235, 240, 250, 0.84)`; in dark mode `rgba(18, 31, 67, 0.9)` and `rgba(24, 40, 80, 0.92)`. These are identical before and after injection.
- Outside card layout `.turnRow`, `.eventRow` and `.totalsRow` stay transparent, exactly as before.
- Geometry and box model (`rect`, `display`, `width`, `height`, `margin`, `padding`, border widths, `box-sizing`) of root, table and toolbar are byte-identical before and after in every case; root's background is unchanged.
- Theme token read from `getComputedStyle(document.body)` is `#f8faffb8` in every light maid case, `#121f43e6` in every dark case, and `#e2e2e2` (the baseline fallback) in `no-maid.html`.

### Dynamic leave / return / dispose (one live page, `container-wide.html`)

| Step | Style node | Table | Toolbar | Outcome |
|---|---|---|---|---|
| clean load | absent | transparent | transparent | baseline |
| after `apply` | present | `rgba(248, 250, 255, 0.72)` | `rgba(248, 250, 255, 0.72)` | painted |
| `body.removeAttribute('data-dsh-maid-atelier')` | present | transparent | transparent | rules fall silent instantly; matches drop to 0 |
| attribute restored | present | `rgba(248, 250, 255, 0.72)` | `rgba(248, 250, 255, 0.72)` | painted again without re-apply |
| `dispose()` | removed | transparent | transparent | original state back, no geometry drift |

On `container-card.html`, `apply → dispose → apply` leaves exactly one style node: after dispose both targets are transparent while row cards keep their host colour; after re-enabling the toolbar is `rgba(248, 250, 255, 0.72)` and the table stays transparent (card branch still wins).

## 4. Screenshot evidence

Each `*-before.png` / `*-after.png` pair was captured at 1400×900 with the same page state; the pairs were compared pixel by pixel:

| Screenshots | Pixels changed inside table box | Pixels changed inside toolbar box | Reading |
|---|---|---|---|
| `container-wide-light-{before,after}.png` | 194,795 of 196,180 | 33,352 of 33,466 | table and toolbar gain the porcelain-glass bedding |
| `container-wide-dark-{before,after}.png` | 194,401 of 196,180 | 33,343 of 33,466 | table and toolbar gain the deep-navy bedding |
| `container-card-light-{before,after}.png` | **0** of 282,210 | 25,465 of 25,530 | cards (including their gaps) untouched; only the toolbar changed |
| `container-card-dark-{before,after}.png` | **0** of 282,210 | 25,423 of 25,530 | same in dark mode |

The screenshots come from the deterministic fixtures, not from the live desktop host.

## 4b. DSH 0.4.0-rc.1 round (2026-12-27)

- Source: `dsh-v0.4.0-rc.1:packages/experimental/client-ui-stats/src/client/StatsView.tsx` renders `<div className={css.root}>` (no `data-conversation-composer-overlay`); `git diff dsh-v0.4.0-alpha.1 dsh-v0.4.0-rc.1` for StatsView.tsx / stats.module.css shows the attribute removal and the flex/margin layout change only. The published tarball `@deepseek-ai/dsh-experimental-client-ui-stats@0.4.0-rc.1` (`npm pack`) ships hashed classes `OiOZ0a_root`, `OiOZ0a_scroll`, `OiOZ0a_toolbar` in `lib/client.js`.
- `node --test tests/*.test.mjs`: **8 tests, 8 pass, 0 fail, 0 skipped**; the stylesheet test now also asserts both root anchors and the absence of `OiOZ0a`.
- `node tests/browser-matrix.mjs --out evidence/browser-matrix.json --shots evidence/rc1-shots`: **252 assertions, 252 pass, 0 fail**. New cases: `rc1-wide-light` (table + toolbar `rgba(248, 250, 255, 0.72)`, matches 1/1, container 1198px), `rc1-card-dark` (table `rgba(0, 0, 0, 0)`, toolbar `rgba(18, 31, 67, 0.9)`, matches 1/1, container 718px), `rc1-trajectory-light` (0/0 matches, nothing painted). Both anchors are verified in the same run: legacy 0.2.2..0.4.0-alpha.1 fixtures still match via the overlay attribute; rc.1 fixtures match only via the structural anchor (their overlay-attribute count is 0).
- These are deterministic fixtures derived from the rc.1 tarball markup, **not** a live rc.1 host run. Live rc.1 install/GUI screenshots remain PENDING.

## 5. Not verified in this round

- Installation into the live desktop profile, full host restart, plugin manager visibility, and real-GUI screenshots of the built-in stats page were **not** performed: they would modify the user's active profile and restart the host running this session. The package ships with the manual install recipe only.
- Sticky-header scrolling, row/step expand-collapse, toolbar switches, segmentation and paging were not exercised on the live host.
- The 17 releases other than the locally installed `0.3.0-rc.4` were audited at source/tarball level only; none of them was run in its own host.
- No npm publish claim in this file; the registry state is tracked in the release notes and git tag.
