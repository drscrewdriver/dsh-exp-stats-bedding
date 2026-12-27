# Lifecycle — the built-in stats component and this companion patch

Audit date: **2026-12-24** (UTC). Package: `@deepseek-ai/dsh-experimental-client-ui-stats`.
This page is the evidence behind the stylesheet in [`client.js`](../client.js): which releases exist, which DOM contract they share, and when this patch should be retired.

## 1. What the patch keys on

| Target | Selector | Why it is stable |
|---|---|---|
| stats root (0.2.2-alpha.2 .. 0.4.0-alpha.1) | `[data-conversation-composer-overlay]:has(> [role="region"]:first-child)` | the stats view rendered its root with that attribute and its first child is the scrolling `role="region"` |
| stats root (0.4.0-alpha.2+ / rc.1) | `div:has(> [role="region"]:first-child > table)` | the overlay attribute was removed in alpha.2; the root is the `div` whose first child is the `role="region"` scrollport that directly owns the stats `<table>`. The published rc.1 bundle uses hashed classes (`OiOZ0a_root` / `_scroll` / `_toolbar`) which are never referenced |
| table | `… > [role="region"] > table` | the table is a direct child of that region |
| toolbar | `… > div:last-child` | the footer controls are the last direct child `div` of the root |
| theme gate | `body[data-dsh-maid-atelier]` | maid-atelier sets it in `apply` and deletes it on dispose |
| card layout | `@container stats (max-width: 1023px)` | Era B roots declare `container: stats / inline-size` |

No version sniffing, no CSS-module hashes. When the component is absent, not loaded, or the theme is not active, the rules match nothing.

## 2. Release × DOM contract × layout × strategy

18 real releases exist, 10 in Era A (plain table) and 8 in Era B (container-responsive). `0.0.0-stage` is a registry placeholder, not a release.

| # | version | npm publish time (UTC) | Era | local upstream tag | overlay / region / table / toolbar | container:stats | @container stats | root·table·toolbar own background | verified by |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `0.2.2-alpha.2` | 2026-10-27 18:58:56Z | A | `dsh-v0.2.2-alpha.2` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 2 | `0.2.2-alpha.3` | 2026-11-03 07:35:19Z | A | `dsh-v0.2.2-alpha.3` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 3 | `0.2.2-rc.1` | 2026-11-04 09:11:41Z | A | `dsh-v0.2.2-rc.1` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 4 | `0.2.2-rc.2` | 2026-11-12 02:08:09Z | A | `dsh-v0.2.2-rc.2` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 5 | `0.2.2-rc.3` | 2026-11-13 07:55:22Z | A | `dsh-v0.2.2-rc.3` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 6 | `0.2.2-rc.4` | 2026-11-17 16:51:37Z | A | `dsh-v0.2.2-rc.4` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 7 | `0.2.2-rc.5` | 2026-11-18 13:04:21Z | A | `dsh-v0.2.2-rc.5` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 8 | `0.2.3-alpha.1` | 2026-11-22 03:33:49Z | A | `dsh-v0.2.3-alpha.1` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 9 | `0.2.3-alpha.2` | 2026-11-22 09:47:27Z | A | `dsh-v0.2.3-alpha.2` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 10 | `0.2.3-alpha.3` | 2026-11-28 12:21:06Z | A | `dsh-v0.2.3-alpha.3` | 1 / 1 / 1 / 1 | 0 | 0 | none (transparent) | local tag source audit + Chromium fixture |
| 11 | `0.2.3-alpha.4` | 2026-12-05 14:07:39Z | B | `dsh-v0.2.3-alpha.4` | 1 / 1 / 1 / 1 | 1 | 3 | none (transparent) | local tag source audit + Chromium fixture |
| 12 | `0.3.0-alpha.1` | 2026-12-11 13:55:25Z | B | `dsh-v0.3.0-alpha.1` | 1 / 1 / 1 / 1 | 1 | 3 | none (transparent) | local tag source audit + Chromium fixture |
| 13 | `0.3.0-rc.1` | 2026-12-12 11:46:30Z | B | `dsh-v0.3.0-rc.1` | 1 / 1 / 1 / 1 | 1 | 3 | none (transparent) | local tag source audit + Chromium fixture |
| 14 | `0.3.0-rc.2` | 2026-12-14 08:41:37Z | B | `dsh-v0.3.0-rc.2` | 1 / 1 / 1 / 1 | 1 | 3 | none (transparent) | local tag source audit + Chromium fixture |
| 15 | `0.3.0-rc.3` | 2026-12-16 08:35:53Z | B | `dsh-v0.3.0-rc.3` | 1 / 1 / 1 / 1 | 1 | 3 | none (transparent) | local tag source audit + Chromium fixture |
| 16 | `0.3.0-rc.4` | 2026-12-17 12:04:33Z | B | `dsh-v0.3.0-rc.4` | 1 / 1 / 1 / 1 | 1 | 3 | none (transparent) | local tag source audit + Chromium fixture |
| 17 | `0.3.0-rc.5` | 2026-12-23 08:41:27Z | B | `dsh-v0.3.0-rc.5` | 1 / 1 / 1 / 1 | 1 | 3 | none (transparent) | local tag + npm tarball cross-check source audit + Chromium fixture |
| 18 | `0.4.0-alpha.1` | 2026-12-23 14:26:22Z | B | — (no local tag; npm tarball unpacked) | 1 / 1 / 1 / 1 | 1 | 3 | none (transparent) | npm tarball source audit + Chromium fixture |

- **npm dist-tags on audit date**: `latest = 0.2.2-alpha.2` (stale pointer), `next = 0.3.0-rc.5`, `alpha = 0.4.0-alpha.1`.
- **Placeholder**: `0.0.0-stage`, first published 2026-10-27 18:58:00Z, 56 seconds before the first real release; it carries no usable component and is not counted.
- **Anchors column** = counts of `data-conversation-composer-overlay`, `role="region"`, `<table`, `{css.toolbar}` in `src/client/StatsView.tsx`.
- **Backgrounds column** = whether `.root`, `.table` or `.toolbar` declare any `background` in `src/client/stats.module.css`. In all 18 releases none of the three does; only the sticky header cells, some row kinds and controls paint themselves.
- **Era A** `.root` has no container declaration and no `@container` rules: the table layout is the only layout. **Era B** `.root` adds `isolation: isolate; container: stats / inline-size` and the sheet carries three `@container stats` blocks (card `< 1024px`, compact `1024–1279px`, narrowest phone `<= 367px`). The wider blocks keep the table layout.

## 3. Pre-history and out-of-range

- Local upstream tags `dsh-v*` scanned: **52**; tags that carry `packages/experimental/client-ui-stats`: **17**; tags before the component existed: **35** (`dsh-v0.1.0-rc.7` … `dsh-v0.2.1-rc.5`).
- The tree was renamed from `client-ui-perf` in upstream history, but the first *published* package already carried the stats name. Nothing installable predates `0.2.2-alpha.2`.
- `0.3.0-rc.5` exists both as a local upstream tag and as an npm tarball: both were audited and agree. `0.4.0-alpha.1` has no local tag and was audited from its npm tarball only.
- Peer requirements of the newest releases may target newer hosts; this patch makes no claim that those hosts can run on the current desktop.

## 4. Strategy per era

| Generation | Layout | Table | Toolbar | Row surfaces |
|---|---|---|---|---|
| Era A (`0.2.2-alpha.2` … `0.2.3-alpha.3`) | plain table only; no `container: stats` | layer-1 bedding via base rule | layer-1 bedding via base rule | native cells only |
| Era B wide (`0.2.3-alpha.4` … `0.4.0-alpha.1`, container `>= 1024px`) | table / compact table | layer-1 bedding via base rule | layer-1 bedding via base rule | native cells only |
| Era B card (`< 1024px`) | rows become cards | transparent (card branch) | layer-1 bedding via base rule | host row cards keep their own layer-1 / layer-2 |

The token comes from the theme on `body[data-dsh-maid-atelier]`: light `--dsw-alias-bg-layer-1: #f8faffb8` (≈ `rgba(248,250,255,0.72)`), dark (`[data-ds-dark-theme]`) `#121f43e6` (≈ `rgba(18,31,67,0.90)`).

## 5. Evidence level — what was actually run

| Level | What | Status on audit date |
|---|---|---|
| Source audit | installed `0.3.0-rc.4` package extracted read-only from `resources/app.asar`; maid-atelier `0.3.0-rc.2` read from the desktop profile | done |
| Source audit | 17 upstream tags + npm tarballs of `0.3.0-rc.5` and `0.4.0-alpha.1` | done (table above) |
| Deterministic DOM fixtures in headless Chromium | `tests/fixtures/*.html` with the real `client.js` stylesheet | done — 190/190 assertions, see [`VALIDATION.md`](./VALIDATION.md) |
| Real desktop GUI (`0.3.0-rc.4` + maid `0.3.0-rc.2`) with the package installed | live load, screenshots, interaction regression, uninstall drill | **not run in this round** — installing requires a full restart of the user's desktop host; deferred, not claimed |

The other 17 releases were **not** run on their own hosts. Their sources were audited and the stylesheet was exercised against fixtures modelled on those contracts.

## 6. Drift detection and retirement

**Update trigger** — a real release newer than `0.4.0-alpha.1` appears, or the local desktop upgrades past `0.3.0-rc.4`:

1. Run the two audit commands below against the new tags / tarballs.
2. Compare the four anchors and the `@container stats` counts; run `node tests/browser-matrix.mjs`.
3. Update this matrix. If the contract drifted, update the fixture and spec first; if it cannot be matched stably, retire the patch instead of guessing.

**Retirement trigger** — upstream ships the `fix/stats-surface` equivalent, maid-atelier paints the stats surface itself, or the user stops using the theme:

1. Read-only check the installed `.table` / `.toolbar` CSS for an owned `background`, or the new maid bundle for stats-root rules.
2. Disable or uninstall the patch and restart/refresh.
3. Expect `#dsh-exp-stats-bedding-style` to be gone and the stats surface to return to its unstyled state (or the host's own).

## 7. Reproducing the audit

Run from the repository root. The upstream checkout is needed only for the tag arm; any shallow clone that has the `dsh-v*` tag objects works.

```console
# npm timeline and dist-tags (pin the official registry; the default mirror lags)
npm view @deepseek-ai/dsh-experimental-client-ui-stats time dist-tags --json --registry=https://registry.npmjs.org

# tag arm: every local tag carrying the stats package
node scripts/audit-lifecycle.mjs --upstream E:/test/rewrite-agently-external/deepseek-harness --json upstream-audit.json

# tarball arm: published packages unpacked with `npm pack --ignore-scripts` into <dir>/package
node scripts/audit-lifecycle-tarball.mjs <dir-for-0.3.0-rc.5> <dir-for-0.4.0-alpha.1>
```

The audit on 2026-12-24 scanned 52 tags, printed 17 rows from local tags and two tarball rows; both tarball rows agree with the tag rows where they overlap.
