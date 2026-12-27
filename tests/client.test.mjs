// Unit tests for dsh-exp-stats-bedding: real client.js loaded through a fake
// window.__ModuleLoader__, a minimal fake document and a fake effect scope.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const root = new URL('../', import.meta.url)
const read = (rel) => readFileSync(new URL(rel, root), 'utf8')
const PKG = JSON.parse(read('package.json'))
const NAME = 'dsh-exp-stats-bedding'
const STYLE_ID = NAME + '-style'
const OWNER_ATTR = 'data-dsh-exp-stats-bedding'
const LEGACY_ROOT = '[data-conversation-composer-overlay]:has(> [role="region"]:first-child)'
const STRUCTURAL_ROOT = 'div:has(> [role="region"]:first-child > table)'
const ROOT = 'body[data-dsh-maid-atelier] :is(' + LEGACY_ROOT + ', ' + STRUCTURAL_ROOT + ')'
const TABLE = ROOT + ' > [role="region"] > table'
const TOOLBAR = ROOT + ' > div:last-child'
const BASE_RULE = TABLE + ',\n' + TOOLBAR + ' {\n  background: var(--dsw-alias-bg-layer-1) !important;\n}'
const CARD_RULE = '@container stats (max-width: 1023px) {\n  ' + TABLE + ' {\n    background: transparent !important;\n  }\n}'

class FakeElement {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase()
    this.attrs = new Map()
    this.children = []
    this.parentNode = null
    this.textContent = ''
  }
  get id() { return this.attrs.get('id') ?? '' }
  set id(value) { this.attrs.set('id', String(value)) }
  setAttribute(key, value) { this.attrs.set(String(key), String(value)) }
  getAttribute(key) { return this.attrs.has(String(key)) ? this.attrs.get(String(key)) : null }
  appendChild(child) {
    if (child.parentNode) child.parentNode.removeChild(child)
    child.parentNode = this
    this.children.push(child)
    return child
  }
  removeChild(child) {
    const i = this.children.indexOf(child)
    if (i >= 0) { this.children.splice(i, 1); child.parentNode = null }
    return child
  }
  remove() { if (this.parentNode) this.parentNode.removeChild(this) }
}

class FakeDocument {
  constructor() { this.head = new FakeElement('head') }
  createElement(tag) { return new FakeElement(tag) }
  getElementById(id) {
    const walk = (node) => {
      for (const child of node.children) {
        if (child.id === id) return child
        const found = walk(child)
        if (found) return found
      }
      return null
    }
    return walk(this.head)
  }
}

/** Load the real client.js in a fresh sandbox and return the loader registration. */
function loadClient({ withDocument = true } = {}) {
  const definitions = []
  const sandbox = {
    window: { __ModuleLoader__: { load(def) { definitions.push(def) } } },
  }
  if (withDocument) sandbox.document = new FakeDocument()
  vm.runInNewContext(read('client.js'), sandbox, { filename: 'client.js' })
  assert.equal(definitions.length, 1, 'client.js must register exactly one module')
  const def = definitions[0]
  const exports = def.factory(() => { throw new Error('the bedding patch requires no module') })
  return { def, exports, document: sandbox.document }
}

/** Fake Cordis effect scope: runs each effect now and remembers its disposer. */
function makeCtx() {
  const effects = []
  return {
    effects,
    effect(callback, label) {
      const dispose = callback()
      effects.push({ label, dispose })
      return dispose
    },
    disposeAll() {
      for (const entry of effects.splice(0).reverse()) {
        if (typeof entry.dispose === 'function') entry.dispose()
      }
    },
  }
}

const styleOf = (doc) => doc.getElementById(STYLE_ID)

test('manifest, host entry and loader registration share one package identity', async () => {
  assert.equal(PKG.name, NAME)
  assert.equal(PKG.version, '0.1.1-rc.1')
  assert.match(PKG.description, /short-lived companion patch/i)
  assert.match(PKG.description, /maid-atelier/i)
  assert.equal(PKG.engines.dsh, '>=0.2.2-alpha.2 <0.5.0-0')
  assert.equal(PKG.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(PKG.dsh.client.platform, 'web')
  assert.equal(PKG.dependencies, undefined)
  assert.equal(PKG.peerDependencies, undefined)
  assert.deepEqual(PKG.exports['./client'], './client.js')
  for (const file of ['entry.js', 'client.js', 'cordis.patch.yml', 'README.md', 'README.zh.md', 'CHANGELOG.md', 'docs/LIFECYCLE.md']) {
    assert.ok(PKG.files.includes(file), 'files whitelist must include ' + file)
  }

  const patch = read('cordis.patch.yml')
  assert.match(patch, /^- insert:\n    - id: dsh-exp-stats-bedding\n      name: dsh-exp-stats-bedding\n/m)

  const host = await import(new URL('entry.js', root).href)
  assert.equal(host.name, NAME)
  assert.equal(typeof host.apply, 'function')
  assert.equal(host.apply(), undefined, 'host half must not register anything')
  assert.doesNotMatch(read('entry.js'), /@deepseek-ai|require\(|import .* from/)

  const { def, exports } = loadClient()
  assert.equal(def.id, NAME)
  assert.equal(exports.name, NAME)
  assert.equal(typeof exports.apply, 'function')
  assert.doesNotMatch(read('client.js'), /@deepseek-ai|\brequire\(|\beval\(|fetch\(|XMLHttpRequest/)
})

test('apply mounts one themed style node through ctx.effect and cleanup withdraws it', () => {
  const { exports, document } = loadClient()
  const ctx = makeCtx()
  exports.apply(ctx)
  assert.equal(ctx.effects.length, 1)
  assert.equal(ctx.effects[0].label, NAME + ': stylesheet')
  assert.equal(document.head.children.length, 1)
  const style = styleOf(document)
  assert.ok(style, 'style#' + STYLE_ID + ' must exist in head')
  assert.equal(style.tagName, 'STYLE')
  assert.equal(style.parentNode, document.head)
  assert.equal(style.getAttribute(OWNER_ATTR), NAME)
  assert.equal(style.textContent, document.head.children[0].textContent)

  ctx.disposeAll()
  assert.equal(styleOf(document), null)
  assert.equal(document.head.children.length, 0)
})

test('stylesheet is the semantic base rule plus the container card branch', () => {
  const { exports, document } = loadClient()
  exports.apply(makeCtx())
  const css = styleOf(document).textContent

  assert.ok(css.includes(BASE_RULE), 'base rule must paint table and toolbar with the maid token')
  assert.ok(css.includes(CARD_RULE), 'card branch must clear the table inside @container stats')
  assert.ok(css.indexOf(BASE_RULE) < css.indexOf(CARD_RULE), 'card override must come after the base rule')
  assert.match(css, /^body\[data-dsh-maid-atelier\] /m, 'targets are scoped to the maid body attribute')
  assert.ok(css.includes('var(--dsw-alias-bg-layer-1)'))
  assert.equal((css.match(/!important/g) || []).length, 2, 'only the two background declarations are forceful')

  // No hard-coded colours or hashed CSS-module class names: the token flips with the theme.
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i)
  assert.doesNotMatch(css, /O9N_wq|[A-Za-z0-9]{3}_[A-Za-z0-9]+|\.[a-zA-Z][\w-]*_\w+/)

  // DSH 0.4.0-alpha.2+ removed the overlay attribute from the stats root; the
  // stylesheet keeps the legacy anchor for older hosts and adds a structural
  // anchor that does not depend on the removed attribute or a hashed class.
  assert.ok(css.includes(LEGACY_ROOT), 'legacy overlay anchor kept for 0.2.2..0.4.0-alpha.1')
  assert.ok(css.includes(STRUCTURAL_ROOT), 'rc.1 structural anchor: first-child region holding the table')
  assert.doesNotMatch(css, /OiOZ0a/, 'the rc.1 build hash must never be hard-coded')

  // The patch owns `background` only: no layout, spacing, border or text changes.
  const declarations = css.split('\n').filter((line) => /^\s*[a-z-]+\s*:/.test(line)).map((line) => line.trim())
  assert.deepEqual(declarations, [
    'background: var(--dsw-alias-bg-layer-1) !important;',
    'background: transparent !important;',
  ])
})

test('the card branch overrides only the table, never the toolbar', () => {
  const { exports, document } = loadClient()
  exports.apply(makeCtx())
  const css = styleOf(document).textContent
  const start = css.indexOf('@container stats (max-width: 1023px) {')
  assert.ok(start > 0)
  const block = css.slice(start)
  const selectors = block.slice(block.indexOf('{') + 1, block.lastIndexOf('}'))
  assert.ok(selectors.includes('> [role="region"] > table {'))
  assert.ok(!selectors.includes('> div:last-child'))
  assert.equal((block.match(/background:/g) || []).length, 1)
})

test('repeated apply reuses the owned node instead of stacking duplicates', () => {
  const { exports, document } = loadClient()
  const first = makeCtx()
  const second = makeCtx()
  exports.apply(first)
  exports.apply(second)
  assert.equal(document.head.children.length, 1)
  assert.equal(first.effects.length, 1)
  assert.equal(second.effects.length, 1)

  // Disposing either scope withdraws the shared node; the other dispose is harmless.
  second.disposeAll()
  assert.equal(styleOf(document), null)
  first.disposeAll()
  assert.equal(document.head.children.length, 0)
})

test('cleanup never removes a style whose content no longer matches its own', () => {
  const { exports, document } = loadClient()
  const ctx = makeCtx()
  exports.apply(ctx)
  const style = styleOf(document)
  style.textContent = style.textContent + '/* edited elsewhere */'
  ctx.disposeAll()
  assert.equal(styleOf(document), style, 'foreign edits must survive our dispose')
  assert.equal(document.head.children.length, 1)
})

test('a foreign node on the same id is left untouched and never adopted', () => {
  const { exports, document } = loadClient()
  const foreign = document.createElement('style')
  foreign.id = STYLE_ID
  foreign.textContent = '/* another owner */'
  document.head.appendChild(foreign)
  const ctx = makeCtx()
  exports.apply(ctx)
  assert.equal(document.head.children.length, 1)
  assert.equal(styleOf(document).textContent, '/* another owner */')
  assert.equal(styleOf(document).getAttribute(OWNER_ATTR), null)
  ctx.disposeAll()
  assert.equal(styleOf(document), foreign)
})

test('hosts without ctx.effect or without a document degrade without throwing', () => {
  const fallback = loadClient()
  assert.doesNotThrow(() => fallback.exports.apply({}))
  assert.equal(fallback.document.head.children.length, 1)
  assert.equal(styleOf(fallback.document).getAttribute(OWNER_ATTR), NAME)
  assert.doesNotThrow(() => fallback.exports.apply())
  assert.equal(fallback.document.head.children.length, 1, 'fallback path is idempotent too')

  // An effect scope without a disposer return still gets the style.
  const noDisposer = loadClient()
  const seen = []
  noDisposer.exports.apply({ effect(cb, label) { seen.push(label); cb() } })
  assert.deepEqual(seen, [NAME + ': stylesheet'])
  assert.ok(styleOf(noDisposer.document))

  const withoutDocument = loadClient({ withDocument: false })
  assert.doesNotThrow(() => withoutDocument.exports.apply(makeCtx()))
})
