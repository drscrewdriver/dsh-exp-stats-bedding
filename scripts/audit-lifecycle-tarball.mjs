#!/usr/bin/env node
// npm-tarball arm of the lifecycle audit: versions with no local upstream tag get
// their published tarball unpacked into a directory and audited with the same anchors.
// Usage: node scripts/audit-lifecycle-tarball.mjs <dir> [<dir> ...]
import { readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

const count = (s, re) => (s.match(re) || []).length
for (const dir of process.argv.slice(2)) {
  const p = JSON.parse(readFileSync(join(dir, 'package/package.json'), 'utf8'))
  const view = readFileSync(join(dir, 'package/src/client/StatsView.tsx'), 'utf8')
  const cssFile = join(dir, 'package/src/client/stats.module.css')
  let css = ''
  try { css = readFileSync(cssFile, 'utf8') } catch {}
  let lib = ''
  try { lib = readFileSync(join(dir, 'package/lib/client.js'), 'utf8') } catch {}
  const blockOf = (sel) => { const i = css.indexOf(sel + ' {'); if (i < 0) return ''; const j = css.indexOf('\n}\n', i); return css.slice(i, j < 0 ? undefined : j + 3) }
  const row = {
    source: basename(dir), version: p.version,
    overlayAttrView: count(view, /data-conversation-composer-overlay/g),
    overlayAttrLib: count(lib, /data-conversation-composer-overlay/g),
    // rc.1 no longer ships the overlay attribute (neither source nor bundle);
    // the structural anchor is the role=region scrollport that owns the table.
    regionOwnsTableView: /role="region"[\s\S]{0,900}?<table\b/.test(view) ? 1 : 0,
    // The published bundle is minified: role:`region` … (0,jsx)(`table`, …; Allow both quote styles.
    regionOwnsTableLib: /role:\s*[`"']region[`"'][\s\S]{0,900}?[`"']table[`"']/.test(lib) ? 1 : 0,
    regionRole: count(view, /role="region"/g), tableTag: count(view, /<table\b/g), toolbarClass: count(view, /\{css\.toolbar\}/g),
    containerCss: count(css, /container\s*:\s*stats\b/g), atContainerStats: count(css, /@container\s+stats\b/g),
    rootOwnsBg: /background\s*:/.test(blockOf('.root')), tableOwnsBg: /background\s*:/.test(blockOf('.table')), toolbarOwnsBg: /background\s*:/.test(blockOf('.toolbar')),
    era: count(css, /@container\s+stats\b/g) > 0 ? 'B' : 'A',
  }
  console.log(JSON.stringify(row))
}
