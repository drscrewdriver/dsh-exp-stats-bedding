// dsh-exp-stats-bedding — browser half (client module-loader bundle).
// Hand-written on purpose: no build step, no runtime dependency.
//
// One job: give the built-in experimental stats view a background owned by
// the maid-atelier theme's own tokens. The theme flattens page surfaces to
// transparent but never paints the stats table or its footer toolbar, so text
// floats on the background artwork. This patch only writes `background` on
// two semantic targets and withdraws the table slab in the card layout.
//
// Everything is scoped to body[data-dsh-maid-atelier]; the theme removes that
// attribute on dispose, so the rules fall silent without any listener here.
window.__ModuleLoader__.load({
  id: 'dsh-exp-stats-bedding',
  factory: function () {
    'use strict';
    var module = { exports: {} };
    var exports = module.exports;

    // Package name, loader id and cordis patch id are the same string.
    var name = 'dsh-exp-stats-bedding';
    var STYLE_ID = 'dsh-exp-stats-bedding-style';
    var OWNER_ATTR = 'data-dsh-exp-stats-bedding';

    // Semantic stats root, two host generations, no hashed class names:
    // - DSH 0.2.2-alpha.2 .. 0.4.0-alpha.1: an overlay container whose FIRST
    //   child is the scroll region. The trajectory view shared the overlay
    //   attribute but its first child is not role=region, so it never matched.
    // - DSH 0.4.0-alpha.2+ (through rc.1): the overlay attribute is gone. The
    //   root is the div whose first child is the role=region scrollport and
    //   whose direct grandchild is the stats table. Trajectory and other views
    //   do not put a role=region table scrollport under a first-child div, so
    //   the structural anchor stays specific without a CSS-module hash.
    var LEGACY_ROOT = '[data-conversation-composer-overlay]:has(> [role="region"]:first-child)';
    var STRUCTURAL_ROOT = 'div:has(> [role="region"]:first-child > table)';
    var ROOT = 'body[data-dsh-maid-atelier] :is(' + LEGACY_ROOT + ', ' + STRUCTURAL_ROOT + ')';
    var TABLE = ROOT + ' > [role="region"] > table';
    var TOOLBAR = ROOT + ' > div:last-child';

    // Base rule: table layout of every known release (Era A pure table and
    // Era B wide/compact tables). The toolbar is a sibling of the scroll
    // region, so it is painted by its own branch.
    // Card rule: from 0.2.3-alpha.4 on the root declares `container: stats`
    // and below 1024px rows become cards that already carry layer-1. Painting
    // layer-1 on the table again would double-tint the translucent cards, so
    // the table goes transparent there and the toolbar keeps its bedding.
    var CSS = [
      '/* dsh-exp-stats-bedding: theme-owned bedding for the built-in stats view. */',
      TABLE + ',',
      TOOLBAR + ' {',
      '  background: var(--dsw-alias-bg-layer-1) !important;',
      '}',
      '@container stats (max-width: 1023px) {',
      '  ' + TABLE + ' {',
      '    background: transparent !important;',
      '  }',
      '}',
      ''
    ].join('\n');

    function noop() {}

    /** True for the style node this plugin created and still owns verbatim. */
    function isOurs(node) {
      return !!node && typeof node.getAttribute === 'function' &&
        node.getAttribute(OWNER_ATTR) === name;
    }

    /**
     * Mount the stylesheet in `doc.head`. Idempotent: a second call reuses the
     * node this plugin already owns instead of appending a twin with the same
     * id. A foreign node squatting on the id is left untouched. Returns the
     * disposer for exactly the node this call relies on.
     */
    function install(doc) {
      if (!doc || !doc.head || typeof doc.getElementById !== 'function') return noop;
      var existing = doc.getElementById(STYLE_ID);
      var node;
      if (existing) {
        if (!isOurs(existing)) return noop;
        node = existing;
      } else {
        node = doc.createElement('style');
        node.id = STYLE_ID;
        if (typeof node.setAttribute === 'function') node.setAttribute(OWNER_ATTR, name);
        node.textContent = CSS;
        doc.head.appendChild(node);
      }
      return function cleanup() {
        // Only withdraw what is still ours verbatim; if someone edited or
        // already removed the node there is nothing of ours left to take away.
        if (!isOurs(node)) return;
        if (node.parentNode !== doc.head) return;
        if (node.textContent !== CSS) return;
        if (typeof node.remove === 'function') node.remove();
      };
    }

    function apply(ctx) {
      var doc = typeof document === 'undefined' ? null : document;
      if (!doc) return;
      var dispose = function () { return install(doc); };
      if (ctx && typeof ctx.effect === 'function') {
        ctx.effect(dispose, name + ': stylesheet');
      } else {
        // Older/lean hosts without effect(): still paint, just never auto-disposed.
        install(doc);
      }
    }

    exports.name = name;
    exports.apply = apply;
    return module.exports;
  }
});
