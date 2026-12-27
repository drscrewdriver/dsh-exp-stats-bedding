#!/usr/bin/env node
// Read-only lifecycle audit for the built-in stats component.
// For every local upstream tag that carries packages/experimental/client-ui-stats,
// prints the package version, root/region/table/toolbar anchors and @container stats counts.
// Usage: node scripts/audit-lifecycle.mjs [--upstream <dir>] [--json <out.json>]
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const argOf = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined }
const upstream = argOf('--upstream') || process.env.DSH_UPSTREAM_DIR || 'E:/test/rewrite-agently-external/deepseek-harness'
const outFile = argOf('--json')
const git = (...a) => execFileSync('git', ['-C', upstream, ...a], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

const tags = git('tag', '--list', 'dsh-v*').split(/\r?\n/).map((s) => s.trim()).filter(Boolean)
const rows = []
for (const tag of tags) {
  let files
  try { files = git('ls-tree', '-r', '--name-only', tag, '--', 'packages/experimental/client-ui-stats').split(/\r?\n/).filter(Boolean) } catch { continue }
  if (!files.length) continue
  const pkgPath = 'packages/experimental/client-ui-stats/package.json'
  const viewPath = files.find((f) => /src\/client\/StatsView\.tsx$/.test(f))
  const cssPath = files.find((f) => /src\/client\/stats\.module\.css$/.test(f))
  const pkg = viewPath ? JSON.parse(git('show', tag + ':' + pkgPath)) : null
  const view = viewPath ? git('show', tag + ':' + viewPath) : ''
  const css = cssPath ? git('show', tag + ':' + cssPath) : ''
  const count = (s, re) => (s.match(re) || []).length
  const blockOf = (sel) => { const i = css.indexOf(sel + ' {'); if (i < 0) return ''; const j = css.indexOf('\n}\n', i); return css.slice(i, j < 0 ? undefined : j + 3) }
  const compact = (s) => s.replace(/\s+/g, ' ').trim()
  const anchors = {
    overlayAttr: count(view, /data-conversation-composer-overlay/g),
    // DSH 0.4.0-alpha.2+ dropped the overlay attribute; the stats root is then
    // identified structurally as the role=region scrollport that owns the table.
    regionOwnsTable: /role="region"[\s\S]{0,900}?<table\b/.test(view) ? 1 : 0,
    regionRole: count(view, /role="region"/g),
    tableTag: count(view, /<table\b/g),
    toolbarClass: count(view, /\{css\.toolbar\}/g),
  }
  rows.push({
    tag, version: pkg && pkg.version,
    hasView: Boolean(viewPath), hasCss: Boolean(cssPath),
    anchors,
    containerCss: count(css, /container\s*:\s*stats\b/g),
    atContainerStats: count(css, /@container\s+stats\b/g),
    rootBlock: compact(blockOf('.root')).slice(0, 260),
    rootOwnsBg: /background\s*:/.test(blockOf('.root')),
    tableOwnsBg: /background\s*:/.test(blockOf('.table')),
    toolbarOwnsBg: /background\s*:/.test(blockOf('.toolbar')),
    cssLines: css.split(/\r?\n/).length,
    viewHash: view ? view.length : 0,
  })
}
const npmTime = argOf('--time') ? JSON.parse(readFileSync(argOf('--time'), 'utf8')) : null
for (const r of rows) {
  if (npmTime && npmTime[r.version]) r.npmTime = npmTime[r.version]
  const era = r.containerCss > 0 || r.atContainerStats > 0 ? 'B' : 'A'
  r.era = era
}
console.log('local upstream:', upstream)
console.log('tags scanned:', tags.length, '| tags carrying client-ui-stats:', rows.length)
console.log(['tag', 'version', 'era', 'overlay', 'regionOwnsTable', 'region', 'table', 'toolbar', 'container:stats', '@container stats', 'rootBg', 'tableBg', 'toolbarBg'].join('\t'))
for (const r of rows) {
  console.log([r.tag, r.version, r.era, r.anchors.overlayAttr, r.anchors.regionRole, r.anchors.tableTag, r.anchors.toolbarClass, r.containerCss, r.atContainerStats, r.rootOwnsBg, r.tableOwnsBg, r.toolbarOwnsBg].join('\t'))
}
if (outFile) { mkdirSync(path.dirname(outFile), { recursive: true }); writeFileSync(outFile, JSON.stringify({ upstream, scannedAt: new Date().toISOString(), tagsScanned: tags.length, rows }, null, 1)) }
