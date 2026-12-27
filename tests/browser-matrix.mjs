#!/usr/bin/env node
// Chromium computed-style matrix for dsh-exp-stats-bedding.
//
// Loads each static fixture in a real headless Chromium over the DevTools
// protocol, injects the REAL client.js through a fake __ModuleLoader__ and a
// fake effect scope, then reads getComputedStyle. No npm dependency: Node 22
// ships a global WebSocket and fetch. Only background-color may change.
//
// Usage: node tests/browser-matrix.mjs [--chrome <exe>] [--out <json>] [--shots <dir>]
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..')
const fixtureDir = path.join(here, 'fixtures')
const clientCode = readFileSync(path.join(repoRoot, 'client.js'), 'utf8')

const args = process.argv.slice(2)
const argOf = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : undefined }
const outFile = argOf('--out')
const shotsDir = argOf('--shots')
if (shotsDir) mkdirSync(shotsDir, { recursive: true })

const SCOPE = 'body[data-dsh-maid-atelier]'
const LEGACY_ROOT = '[data-conversation-composer-overlay]:has(> [role="region"]:first-child)'
const STRUCTURAL_ROOT = 'div:has(> [role="region"]:first-child > table)'
const ROOT = SCOPE + ' :is(' + LEGACY_ROOT + ', ' + STRUCTURAL_ROOT + ')'
const TABLE = ROOT + ' > [role="region"] > table'
const TOOLBAR = ROOT + ' > div:last-child'
const STYLE_ID = 'dsh-exp-stats-bedding-style'

const LIGHT_L1 = { rgb: [248, 250, 255], alpha: 0xb8 / 0xff }
const LIGHT_L2 = { rgb: [235, 240, 250], alpha: 0xd6 / 0xff }
const DARK_L1 = { rgb: [18, 31, 67], alpha: 0xe6 / 0xff }
const DARK_L2 = { rgb: [24, 40, 80], alpha: 0xeb / 0xff }
const CLEAR = { rgb: [0, 0, 0], alpha: 0 }

function findChrome() {
  const explicit = argOf('--chrome') || process.env.CHROME_PATH
  if (explicit) return explicit
  const candidates = process.platform === 'win32'
    ? [
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge']
      : ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge']
  const found = candidates.find((p) => existsSync(p))
  if (!found) throw new Error('No Chromium browser found. Pass --chrome <exe> or set CHROME_PATH.')
  return found
}

class Cdp {
  constructor(ws) {
    this.ws = ws
    this.seq = 0
    this.pending = new Map()
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(typeof event.data === 'string' ? event.data : Buffer.from(event.data).toString('utf8'))
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id)
        this.pending.delete(msg.id)
        if (msg.error) reject(new Error(msg.error.message + ' (' + msg.error.code + ')'))
        else resolve(msg.result)
      }
    })
  }
  send(method, params) {
    return new Promise((resolve, reject) => {
      const id = ++this.seq
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ id, method, params: params || {} }))
    })
  }
  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (res.exceptionDetails) {
      const detail = res.exceptionDetails.exception && res.exceptionDetails.exception.description
      throw new Error('page evaluate failed: ' + (detail || res.exceptionDetails.text))
    }
    return res.result.value
  }
}

async function launch(exe) {
  const profile = mkdtempSync(path.join(tmpdir(), 'msb-chrome-'))
  const child = spawn(exe, [
    '--headless=new', '--remote-debugging-port=0', '--remote-allow-origins=*',
    '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check',
    '--disable-gpu', '--disable-extensions', '--disable-background-networking',
    '--hide-scrollbars', '--window-size=1400,900', 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true })
  let stderr = ''
  child.stderr.on('data', (chunk) => { stderr += String(chunk) })
  const portFile = path.join(profile, 'DevToolsActivePort')
  const deadline = Date.now() + 25000
  let port
  while (Date.now() < deadline) {
    if (existsSync(portFile)) {
      const first = readFileSync(portFile, 'utf8').split(/\r?\n/)[0].trim()
      if (first) { port = Number(first); break }
    }
    if (child.exitCode !== null) throw new Error('Chromium exited early (' + child.exitCode + '): ' + stderr.slice(-800))
    await new Promise((r) => setTimeout(r, 100))
  }
  if (!port) { child.kill(); throw new Error('Chromium did not expose DevTools in time: ' + stderr.slice(-800)) }
  const targets = await (await fetch('http://127.0.0.1:' + port + '/json/list')).json()
  const page = targets.find((t) => t.type === 'page')
  if (!page) { child.kill(); throw new Error('No page target on DevTools port ' + port) }
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true })
    ws.addEventListener('error', () => reject(new Error('DevTools WebSocket failed')), { once: true })
  })
  const cdp = new Cdp(ws)
  await cdp.send('Page.enable')
  await cdp.send('Runtime.enable')
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false })
  return { child, cdp, ws, profile }
}

async function navigate(cdp, fixture) {
  const url = pathToFileURL(path.join(fixtureDir, fixture)).href
  await cdp.send('Page.navigate', { url })
  const deadline = Date.now() + 15000
  while (Date.now() < deadline) {
    try {
      const state = await cdp.evaluate("(document.readyState === 'complete' && document.styleSheets.length >= 1 && location.href.indexOf(" + JSON.stringify(fixture) + ") >= 0) ? 'ok' : document.readyState")
      if (state === 'ok') { await cdp.evaluate('document.fonts.ready.then(() => true)'); return }
    } catch { /* context is swapping during navigation */ }
    await new Promise((r) => setTimeout(r, 40))
  }
  throw new Error('Fixture did not finish loading: ' + fixture)
}

const INJECT = [
  '(() => {',
  '  const host = { def: null, effects: [], exports: null };',
  '  window.__MSB_TEST__ = host;',
  '  window.__ModuleLoader__ = { load(def) { host.def = def; } };',
  '  host.apply = function () {',
  '    host.exports.apply({ effect(callback, label) { const dispose = callback(); host.effects.push({ label, dispose }); return dispose; } });',
  '  };',
  '  host.dispose = function () {',
  '    for (const entry of host.effects.splice(0).reverse()) { if (typeof entry.dispose === "function") entry.dispose(); }',
  '  };',
  '  return true;',
  '})();',
  clientCode,
  '(() => {',
  '  const host = window.__MSB_TEST__;',
  '  if (!host.def || host.def.id !== "dsh-exp-stats-bedding") throw new Error("client did not register under the package id");',
  '  host.exports = host.def.factory(() => { throw new Error("no runtime require expected"); });',
  '  if (typeof host.exports.apply !== "function") throw new Error("client exports no apply");',
  '  host.apply();',
  '  return host.effects.map((e) => e.label);',
  '})();',
].join('\n')

const SNAPSHOT = '(() => {' +
  '  const q = (s) => document.querySelector(s);' +
  '  const region = q("table[aria-label]") && q("table[aria-label]").parentElement && q("table[aria-label]").parentElement.getAttribute("role") === "region" ? q("table[aria-label]").parentElement : null;' +
  '  const root = region ? region.parentElement : (q("[data-conversation-composer-overlay]") || q(".root"));' +
  '  const table = root && root.querySelector("table");' +
  '  const toolbar = root && root.querySelector(".toolbar");' +
  '  const rowCard = root && root.querySelector(".turnRow");' +
  '  const eventRow = root && root.querySelector(".eventRow");' +
  '  const totalsRow = root && root.querySelector(".totalsRow");' +
  '  const style = document.getElementById(' + JSON.stringify(STYLE_ID) + ');' +
  '  const probe = (el) => {' +
  '    if (!el) return null;' +
  '    const cs = getComputedStyle(el);' +
  '    const r = el.getBoundingClientRect();' +
  '    return {' +
  '      backgroundColor: cs.backgroundColor,' +
  '      rect: { x: r.x, y: r.y, width: r.width, height: r.height },' +
  '      box: { display: cs.display, width: cs.width, height: cs.height, margin: [cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft].join(" "), padding: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].join(" "), border: [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].join(" "), boxSizing: cs.boxSizing },' +
  '      containerName: cs.containerName,' +
  '      containerType: cs.containerType,' +
  '    };' +
  '  };' +
  '  return {' +
  '    body: { maid: document.body.hasAttribute("data-dsh-maid-atelier"), dark: document.body.hasAttribute("data-ds-dark-theme") },' +
  '    style: { present: Boolean(style), owner: style ? style.getAttribute("data-dsh-exp-stats-bedding") : null, length: style ? style.textContent.length : 0, hasBase: style ? style.textContent.includes("background: var(--dsw-alias-bg-layer-1) !important;") : false, hasContainer: style ? style.textContent.includes("@container stats (max-width: 1023px)") : false, hasTransparent: style ? style.textContent.includes("background: transparent !important;") : false },' +
  '    matches: { table: document.querySelectorAll(' + JSON.stringify(TABLE) + ').length, toolbar: document.querySelectorAll(' + JSON.stringify(TOOLBAR) + ').length },' +
  '    structure: { firstChildRole: root && root.firstElementChild ? root.firstElementChild.getAttribute("role") : null, rootChildren: root ? root.children.length : 0, tableIsDirectRegionChild: Boolean(table && table.parentElement && table.parentElement.getAttribute("role") === "region"), toolbarIsLastDiv: Boolean(toolbar && toolbar.parentElement === root && toolbar.tagName === "DIV" && root.lastElementChild === toolbar) },' +
  '    root: probe(root), table: probe(table), toolbar: probe(toolbar), rowCard: probe(rowCard), eventRow: probe(eventRow), totalsRow: probe(totalsRow),' +
  '  };' +
'})()'

function parseColor(value) {
  const m = /^rgba?\(([^)]+)\)$/i.exec(String(value).trim())
  if (!m) throw new Error('Unserialized colour: ' + value)
  const parts = m[1].split(/[\s,\/]+/).filter(Boolean).map(Number)
  return { rgb: [parts[0], parts[1], parts[2]], alpha: parts.length > 3 ? parts[3] : 1 }
}
function sameColor(value, expected, label) {
  const got = parseColor(value)
  const okRgb = expected.alpha === 0 ? got.alpha === 0 : expected.rgb.every((v, i) => Math.abs(got.rgb[i] - v) <= 1)
  const okAlpha = Math.abs(got.alpha - expected.alpha) <= 0.01
  return { ok: okRgb && okAlpha, detail: label + ' got ' + value + ' expected rgba(' + expected.rgb.join(',') + ',' + expected.alpha.toFixed(3) + ')' }
}

const checks = []
let current = ''
function check(name, condition, detail) {
  checks.push({ case: current, name, pass: Boolean(condition), detail: detail || '' })
  if (!condition) console.error('    FAIL ' + name + (detail ? ' — ' + detail : ''))
}
function checkColor(target, snapshot, expected, label) {
  const r = sameColor(snapshot.backgroundColor, expected, label)
  check('background-color: ' + label, r.ok, r.detail)
}
const layoutOf = (s) => ({ root: s.root && { rect: s.root.rect, box: s.root.box }, table: s.table && { rect: s.table.rect, box: s.table.box }, toolbar: s.toolbar && { rect: s.toolbar.rect, box: s.toolbar.box } })
const stripBg = (probe) => probe && { rect: probe.rect, box: probe.box, containerName: probe.containerName, containerType: probe.containerType }

async function shot(cdp, name) {
  if (!shotsDir) return
  const res = await cdp.send('Page.captureScreenshot', { format: 'png' })
  writeFileSync(path.join(shotsDir, name + '.png'), Buffer.from(res.data, 'base64'))
}

const results = []
async function runCase(cdp, spec) {
  current = spec.name
  await navigate(cdp, spec.fixture)
  if (spec.theme === 'dark') await cdp.evaluate('document.body.setAttribute("data-ds-dark-theme", ""); true')
  const before = await cdp.evaluate(SNAPSHOT)
  if (spec.screenshots) await shot(cdp, spec.name + '-before')
  const labels = await cdp.evaluate(INJECT)
  const after = await cdp.evaluate(SNAPSHOT)
  if (spec.screenshots) await shot(cdp, spec.name + '-after')
  results.push({ name: spec.name, fixture: spec.fixture, theme: spec.theme || 'light', labels, before, after })

  check('effect label', labels.length === 1 && labels[0] === 'dsh-exp-stats-bedding: stylesheet', JSON.stringify(labels))
  check('baseline had no plugin style', before.style.present === false)
  check('style#id present after apply', after.style.present === true && after.style.owner === 'dsh-exp-stats-bedding')
  check('style carries both stylesheet segments', after.style.hasBase && after.style.hasContainer && after.style.hasTransparent)
  check('body attributes', after.body.maid === spec.maid && after.body.dark === (spec.theme === 'dark'), JSON.stringify(after.body))
  check('target rule matches (table)', after.matches.table === spec.matches, 'got ' + after.matches.table)
  check('target rule matches (toolbar)', after.matches.toolbar === spec.matches, 'got ' + after.matches.toolbar)
  check('geometry and box model unchanged by the patch (root/table/toolbar)', JSON.stringify(layoutOf(before)) === JSON.stringify(layoutOf(after)))
  check('only background changed on root', before.root.backgroundColor === after.root.backgroundColor, before.root.backgroundColor + ' -> ' + after.root.backgroundColor)
  if (spec.theme === 'dark') check('dark attribute applied', after.body.dark === true)
  checkColor('table', after.table, spec.expect.table)
  checkColor('toolbar', after.toolbar, spec.expect.toolbar)
  for (const key of ['rowCard', 'eventRow', 'totalsRow']) {
    if (!spec.expect[key]) continue
    checkColor(key, after[key], spec.expect[key], key)
    if (before[key]) check(key + ' baseline untouched by plugin', before[key].backgroundColor === after[key].backgroundColor, before[key].backgroundColor + ' -> ' + after[key].backgroundColor)
    check(key + ' baseline host colour', sameColor(before[key].backgroundColor, spec.expect[key], key + ' baseline').ok, before[key].backgroundColor)
  }
  if (spec.matches > 0) {
    check('toolbar matched is root last div', after.structure.toolbarIsLastDiv === true)
    check('table sits directly in the first-child region', after.structure.firstChildRole === 'region' && after.structure.tableIsDirectRegionChild === true)
  } else {
    check('table stays unpainted', before.table.backgroundColor === 'rgba(0, 0, 0, 0)' && after.table.backgroundColor === 'rgba(0, 0, 0, 0)', before.table.backgroundColor + ' -> ' + after.table.backgroundColor)
    check('toolbar stays unpainted', before.toolbar.backgroundColor === after.toolbar.backgroundColor)
  }
  if (spec.container) {
    check('root declares named container stats', after.root.containerName === 'stats' && after.root.containerType === 'inline-size', after.root.containerName + '/' + after.root.containerType)
    const width = after.root.rect.width
    check(spec.container === 'narrow' ? 'container width < 1024 (' + width + ')' : 'container width >= 1024 (' + width + ')', spec.container === 'narrow' ? width < 1024 : width >= 1024)
  } else if (spec.fixture === 'legacy-stats.html') {
    check('Era A root declares no stats container', after.root.containerName !== 'stats' && before.root.containerName !== 'stats', after.root.containerName + '/' + after.root.containerType)
  }
  return { before, after }
}
// Read the theme token straight from the body computed style as a second witness.
const TOKEN = '(() => getComputedStyle(document.body).getPropertyValue("--dsw-alias-bg-layer-1").trim())()'

async function main() {
  const chrome = launch(findChrome())
  let browser
  try {
    browser = await chrome
    const { cdp } = browser
    const base = { fixture: null, theme: 'light', maid: true, matches: 1 }
    const cases = [
      { ...base, name: 'legacy-stats-light', fixture: 'legacy-stats.html', expect: { table: LIGHT_L1, toolbar: LIGHT_L1, rowCard: CLEAR, totalsRow: CLEAR } },
      { ...base, name: 'legacy-stats-dark', fixture: 'legacy-stats.html', theme: 'dark', expect: { table: DARK_L1, toolbar: DARK_L1, rowCard: CLEAR, totalsRow: CLEAR } },
      { ...base, name: 'container-wide-light', fixture: 'container-wide.html', container: 'wide', screenshots: true, expect: { table: LIGHT_L1, toolbar: LIGHT_L1, rowCard: CLEAR, eventRow: CLEAR } },
      { ...base, name: 'container-wide-dark', fixture: 'container-wide.html', theme: 'dark', container: 'wide', screenshots: true, expect: { table: DARK_L1, toolbar: DARK_L1, rowCard: CLEAR, eventRow: CLEAR } },
      { ...base, name: 'container-card-light', fixture: 'container-card.html', container: 'narrow', screenshots: true, expect: { table: CLEAR, toolbar: LIGHT_L1, rowCard: LIGHT_L1, eventRow: LIGHT_L2, totalsRow: LIGHT_L1 } },
      { ...base, name: 'container-card-dark', fixture: 'container-card.html', theme: 'dark', container: 'narrow', screenshots: true, expect: { table: CLEAR, toolbar: DARK_L1, rowCard: DARK_L1, eventRow: DARK_L2, totalsRow: DARK_L1 } },
      // DSH 0.4.0-rc.1: the root no longer carries data-conversation-composer-overlay and
      // its classes are build-hashed (OiOZ0a_*); only the structural anchor may match.
      { ...base, name: 'rc1-wide-light', fixture: 'rc1-wide.html', container: 'wide', screenshots: true, expect: { table: LIGHT_L1, toolbar: LIGHT_L1, rowCard: CLEAR, eventRow: CLEAR } },
      { ...base, name: 'rc1-card-dark', fixture: 'rc1-card.html', theme: 'dark', container: 'narrow', screenshots: true, expect: { table: CLEAR, toolbar: DARK_L1, rowCard: DARK_L1, eventRow: DARK_L2, totalsRow: DARK_L1 } },
      { ...base, name: 'rc1-trajectory-light', fixture: 'rc1-trajectory.html', matches: 0, expect: { table: CLEAR, toolbar: CLEAR } },
      { ...base, name: 'trajectory-light', fixture: 'trajectory.html', matches: 0, expect: { table: CLEAR, toolbar: CLEAR } },
      { ...base, name: 'no-maid-light', fixture: 'no-maid.html', maid: false, matches: 0, expect: { table: CLEAR, toolbar: CLEAR } },
      { ...base, name: 'unknown-structure-light', fixture: 'unknown-structure.html', matches: 0, expect: { table: CLEAR, toolbar: CLEAR } },
    ]
    for (const spec of cases) {
      console.log('• ' + spec.name)
      const { after } = await runCase(cdp, spec)
      // Dark/light token flip evidence, read straight from body computed style.
      const token = await cdp.evaluate(TOKEN)
      const expectedToken = spec.theme === 'dark' ? DARK_L1 : (spec.maid ? LIGHT_L1 : null)
      if (expectedToken) check('body token --dsw-alias-bg-layer-1 = ' + token, sameColor(token.startsWith('#') ? hexToRgba(token) : token, expectedToken, 'token').ok)
      results[results.length - 1].token = token
      results[results.length - 1].afterStylePresent = after.style.present
    }

    // Dynamic theme leave/return plus dispose rollback on one page.
    current = 'dynamic-leave-return-and-dispose'
    console.log('• ' + current)
    await navigate(cdp, 'container-wide.html')
    const clean = await cdp.evaluate(SNAPSHOT)
    await cdp.evaluate(INJECT)
    const active = await cdp.evaluate(SNAPSHOT)
    await cdp.evaluate('document.body.removeAttribute("data-dsh-maid-atelier"); true')
    const left = await cdp.evaluate(SNAPSHOT)
    await cdp.evaluate('document.body.setAttribute("data-dsh-maid-atelier", ""); true')
    const back = await cdp.evaluate(SNAPSHOT)
    const disposers = await cdp.evaluate('(() => { window.__MSB_TEST__.dispose(); return window.__MSB_TEST__.effects.length; })()')
    const disposed = await cdp.evaluate(SNAPSHOT)
    results.push({ name: current, before: clean, active, left, back, disposed, disposers })
    check('clean baseline has no style and transparent targets', !clean.style.present && clean.table.backgroundColor === 'rgba(0, 0, 0, 0)' && clean.toolbar.backgroundColor === 'rgba(0, 0, 0, 0)')
    check('active: one style, both targets painted', active.style.present && active.matches.table === 1 && active.matches.toolbar === 1 && sameColor(active.table.backgroundColor, LIGHT_L1, '').ok && sameColor(active.toolbar.backgroundColor, LIGHT_L1, '').ok)
    check('maid attribute removed: rules fall silent instantly', left.style.present && left.matches.table === 0 && left.matches.toolbar === 0 && left.table.backgroundColor === 'rgba(0, 0, 0, 0)' && left.toolbar.backgroundColor === 'rgba(0, 0, 0, 0)')
    check('maid attribute restored: bedding returns without re-apply', back.matches.table === 1 && back.matches.toolbar === 1 && sameColor(back.table.backgroundColor, LIGHT_L1, '').ok && sameColor(back.toolbar.backgroundColor, LIGHT_L1, '').ok)
    check('dispose removes only the style node and restores baseline', disposed.style.present === false && disposed.table.backgroundColor === 'rgba(0, 0, 0, 0)' && disposed.toolbar.backgroundColor === 'rgba(0, 0, 0, 0)')
    check('dispose leaves no box-model drift', JSON.stringify(layoutOf(clean)) === JSON.stringify(layoutOf(back)) && JSON.stringify(layoutOf(clean)) === JSON.stringify(layoutOf(disposed)))

    // Apply -> dispose -> apply again on a fresh page proves re-enable works.
    current = 're-enable-after-dispose'
    console.log('• ' + current)
    await navigate(cdp, 'container-card.html')
    await cdp.evaluate(INJECT)
    await cdp.evaluate('window.__MSB_TEST__.dispose(); true')
    const off = await cdp.evaluate(SNAPSHOT)
    await cdp.evaluate('window.__MSB_TEST__.apply(); true')
    const on = await cdp.evaluate(SNAPSHOT)
    results.push({ name: current, off, on })
    check('card layout after dispose: no style, transparent table and toolbar', !off.style.present && off.table.backgroundColor === 'rgba(0, 0, 0, 0)' && off.toolbar.backgroundColor === 'rgba(0, 0, 0, 0)')
    check('card row cards stay host-owned after dispose', sameColor(off.rowCard.backgroundColor, LIGHT_L1, '').ok)
    check('card layout after re-enable: one style, toolbar painted, table still clear', on.style.present && on.matches.table === 1 && on.toolbar.backgroundColor !== 'rgba(0, 0, 0, 0)' && sameColor(on.toolbar.backgroundColor, LIGHT_L1, '').ok && sameColor(on.table.backgroundColor, CLEAR, '').ok)
    check('single style node after re-enable', on.style.present && on.style.owner === 'dsh-exp-stats-bedding')
  } finally {
    try { if (browser) { browser.ws.close(); browser.child.kill() } } catch {}
    if (browser) { try { rmSync(browser.profile, { recursive: true, force: true }) } catch {} }
  }

  const failed = checks.filter((c) => !c.pass)
  for (const c of checks) if (c.pass === false) console.error('FAIL ' + c.case + ' :: ' + c.name + ' — ' + c.detail)
  console.log('')
  console.log('assertions: ' + checks.length + ' pass: ' + (checks.length - failed.length) + ' fail: ' + failed.length)
  for (const r of results) {
    const a = r.after || r.active || r.on
    if (!a) continue
    console.log('  ' + r.name.padEnd(40) + ' table=' + a.table.backgroundColor + ' toolbar=' + a.toolbar.backgroundColor + ' matches=' + a.matches.table + '/' + a.matches.toolbar)
  }
  if (outFile) {
    mkdirSync(path.dirname(outFile), { recursive: true })
    writeFileSync(outFile, JSON.stringify({ generatedBy: 'tests/browser-matrix.mjs', assertions: { total: checks.length, pass: checks.length - failed.length, fail: failed.length }, checks, results }, null, 1) + '\n')
    console.log('wrote ' + outFile)
  }
  if (failed.length) process.exitCode = 1
}

function hexToRgba(hex) {
  const h = String(hex).replace('#', '').trim()
  const full = h.length === 6 ? h + 'ff' : h
  const rgb = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16))
  return 'rgba(' + rgb.join(',') + ',' + (parseInt(full.slice(6, 8), 16) / 255) + ')'
}

main().catch((err) => { console.error(err && err.stack ? err.stack : err); process.exitCode = 1 })
