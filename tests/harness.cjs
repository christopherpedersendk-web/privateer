const fs = require('node:fs');
const vm = require('node:vm');
function createGame(saved) {
  const elements = new Map();
  const listeners = {};
  const context2d = new Proxy({
    isPointInPath(path, x, y) {
      const points = String(path.data || '').match(/-?\d+(?:\.\d+)?/g)?.map(Number) || [];
      let inside = false;
      for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
        const xi = points[i], yi = points[i + 1], xj = points[j], yj = points[j + 1];
        if (((yi > y) !== (yj > y)) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    },
    createLinearGradient() { return { addColorStop() {} }; },
    createRadialGradient() { return { addColorStop() {} }; },
    measureText(t) { return { width: String(t || '').length * 7 }; },
    roundRect() {}
  }, { get(t, k) { return t[k] || (() => {}); }, set(t, k, v) { t[k] = v; return true; } });
  function element(id) {
    if (!elements.has(id)) {
      const classes = new Set();
      const attrs = Object.create(null);
      const node = {
        id, innerHTML: '', textContent: '', dataset: {}, style: {},
        clientWidth: 900, clientHeight: 630, hidden: false, disabled: false, title: '',
        firstElementChild: null, lastElementChild: null, children: [],
        content: { cloneNode() {} },
        classList: {
          add(...names) { for (const n of names) if (n) classes.add(String(n)); },
          remove(...names) { for (const n of names) classes.delete(String(n)); },
          toggle(name, force) {
            const n = String(name);
            const next = force === undefined ? !classes.has(n) : !!force;
            if (next) classes.add(n); else classes.delete(n);
            return next;
          },
          contains(name) { return classes.has(String(name)); }
        },
        addEventListener(type, fn) { listeners[id + ':' + type] = fn; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        closest(sel) {
          if (!sel || typeof sel !== 'string') return null;
          for (const part of sel.split(',').map(s => s.trim())) {
            if (part.startsWith('#') && part.slice(1) === node.id) return node;
            if (part.startsWith('.') && classes.has(part.slice(1))) return node;
            const m = /^\[data-([a-z0-9-]+)(?:=["']?([^"'\]]+)["']?)?\]$/i.exec(part);
            if (m) {
              const key = m[1].replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
              if (key in node.dataset && (m[2] === undefined || String(node.dataset[key]) === m[2])) return node;
            }
          }
          return null;
        },
        setAttribute(k, v) { attrs[k] = String(v); },
        getAttribute(k) { return k in attrs ? attrs[k] : null; },
        removeAttribute(k) { delete attrs[k]; },
        getBoundingClientRect() {
          return { left: 0, top: 0, x: 0, y: 0, right: node.clientWidth, bottom: node.clientHeight, width: node.clientWidth, height: node.clientHeight };
        },
        setPointerCapture() {},
        releasePointerCapture() {},
        append() {},
        replaceChildren() {},
        getContext() { return context2d; }
      };
      elements.set(id, node);
    }
    return elements.get(id);
  }
  const localStorage = {
    kattegatVoyage: saved === undefined ? undefined : JSON.stringify(saved),
    getItem(k) { return this[k] || null; },
    setItem(k, v) { this[k] = v; },
    removeItem(k) { delete this[k]; }
  };
  const document = { hidden: false, readyState: 'complete', body: element('body'), getElementById: element, querySelectorAll() { return []; }, addEventListener(type, fn) { (listeners[type] ??= []).push(fn); }, createElement() { return element(Math.random()); } };
  const sandbox = { console, localStorage, document, Math: Object.create(Math), Blob, URL: { createObjectURL() { return 'blob:chart'; } }, Image: class { complete = false; naturalWidth = 0; }, Path2D: class { constructor(data) { this.data = data; } }, requestAnimationFrame() {}, setInterval, clearInterval, setTimeout, clearTimeout, Audio: class {}, performance };
  sandbox.window = sandbox; sandbox.addEventListener = () => {};
  const c = vm.createContext(sandbox);
  const html = fs.readFileSync('dist/index.html', 'utf8');
  for (const [, file] of html.matchAll(/<script src="([^"]+)"/g)) {
    if (file === 'audio.js') {
      c.GameAudio = { play() {}, setScene() {}, setSeaAmbience() {}, nextShanty() { return ''; }, toggleMuteAll() { return false; }, syncControls() {} };
      continue;
    }
    vm.runInContext(fs.readFileSync('dist/' + file, 'utf8'), c, { filename: file });
  }
  return { run(code) { return vm.runInContext(code, c); }, listeners, elements, context: c };
}
module.exports = { createGame };
