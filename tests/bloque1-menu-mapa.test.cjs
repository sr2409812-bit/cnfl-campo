const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');

function makeEl(tag = 'div') {
  const classes = new Set();
  const attrs = {};
  return {
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    textContent: '',
    innerHTML: '',
    style: {},
    children: [],
    classList: {
      add: (...xs) => xs.forEach(x => classes.add(x)),
      remove: (...xs) => xs.forEach(x => classes.delete(x)),
      contains: x => classes.has(x),
      toggle: (x, f) => {
        const on = f === undefined ? !classes.has(x) : !!f;
        if (on) classes.add(x); else classes.delete(x);
        return on;
      }
    },
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return attrs[k]; },
    append(...xs) { this.children.push(...xs); },
    appendChild(x) { this.children.push(x); return x; },
    replaceChildren(...xs) { this.children = [...xs]; },
    querySelectorAll: () => [],
    querySelector: () => null,
    contains: () => true,
    addEventListener: () => {}
  };
}

test('Bloque 1: botón ☰ abre el menú (cambia a ✕), vuelve a cerrarlo y Escape también cierra', () => {
  const listeners = {};
  const menu = makeEl('button'); menu.id = 'cnflGlobalMenu';
  const drawer = makeEl('aside'); drawer.id = 'cnflGlobalDrawer';
  const scrim = makeEl('div'); scrim.id = 'cnflGlobalScrim';
  const body = makeEl('body');
  const header = makeEl('header');
  const nodes = { cnflGlobalMenu: menu, cnflGlobalDrawer: drawer, cnflGlobalScrim: scrim };

  const doc = {
    body,
    title: '',
    visibilityState: 'visible',
    getElementById: id => nodes[id] || null,
    createElement: makeEl,
    createTextNode: t => ({ textContent: String(t) }),
    querySelector: sel => (sel === '.topbar, .app-header' ? header : null),
    querySelectorAll: () => [],
    addEventListener: (ev, fn) => { listeners[ev] = fn; }
  };

  const sandbox = {
    document: doc,
    localStorage: { getItem: () => null, setItem: () => {} },
    navigator: { onLine: true },
    location: { pathname: '/index.html', search: '', assign: () => {}, replace: () => {}, reload: () => {} },
    URLSearchParams,
    addEventListener: () => {},
    console: { warn() {}, error() {}, log() {} }
  };
  sandbox.window = sandbox;

  vm.runInNewContext(read('campo-shell.js'), sandbox, { filename: 'campo-shell.js' });

  // 1er toque: abre y cambia a ✕
  menu.onclick();
  assert.equal(drawer.classList.contains('open'), true);
  assert.equal(scrim.classList.contains('show'), true);
  assert.equal(menu.textContent, '✕');
  assert.equal(menu.getAttribute('aria-expanded'), 'true');
  assert.equal(menu.classList.contains('is-open'), true);

  // 2do toque: cierra y vuelve a ☰
  menu.onclick();
  assert.equal(drawer.classList.contains('open'), false);
  assert.equal(scrim.classList.contains('show'), false);
  assert.equal(menu.textContent, '☰');
  assert.equal(menu.getAttribute('aria-expanded'), 'false');
  assert.equal(menu.classList.contains('is-open'), false);

  // Escape cierra cuando está abierto
  menu.onclick();
  assert.equal(drawer.classList.contains('open'), true);
  listeners.keydown({ key: 'Escape' });
  assert.equal(drawer.classList.contains('open'), false);
  assert.equal(menu.textContent, '☰');

  // CSS mantiene header sobre cajón y cajón debajo del header
  const css = read('campo-shell.css');
  assert.match(css, /z-index:2300!important/);
  assert.match(css, /\.cnfl-global-drawer\{top:54px!important;z-index:2200!important/);
});

test('Bloque 1: orderPendingFromPoint ordena paradas desde ubicación sin duplicados ni mutar entrada', () => {
  const src = read('mapa.js');
  const start = src.indexOf('  function haversineMeters(');
  const end = src.indexOf('  window.CNFLMapQuickOrder=');
  assert.ok(start > 0 && end > start);

  const ctx = { MAX_MANUAL_STOPS_PER_MODULE: 120, Math, Number, Array, Set, Infinity, window: {} };
  vm.createContext(ctx);
  vm.runInContext(src.slice(start, end), ctx);

  const input = [
    { type: 'cortes', loc: '2010000003', lat: 9.93, lon: -84.08, done: false },
    { type: 'cortes', loc: '2010000001', lat: 9.91, lon: -84.08, done: false },
    { type: 'cortes', loc: '2010000002', lat: 9.92, lon: -84.08, done: false },
    { type: 'cortes', loc: '2010000001', lat: 9.91, lon: -84.08, done: false }, // duplicada
    { type: 'cortes', loc: '2010000004', lat: 9.905, lon: -84.08, done: true }, // hecha
    { type: 'cortes', loc: '2010000005', lat: null, lon: null, done: false }  // sin GPS
  ];
  const snapshot = JSON.stringify(input);
  const ordered = ctx.orderPendingFromPoint(input, { lat: 9.90, lon: -84.08 });
  assert.deepEqual(Array.from(ordered), [
    'cortes:2010000001',
    'cortes:2010000002',
    'cortes:2010000003'
  ]);
  assert.equal(JSON.stringify(input), snapshot);
});

test('Bloque 1: mapa pone Waze/Maps antes de cercanos, incluye botones nuevos y sube a v83', () => {
  const mapaJs = read('mapa.js');
  const selFn = mapaJs.slice(mapaJs.indexOf('  function renderSelection(){'), mapaJs.indexOf('  function renderManual(){'));
  assert.ok(selFn.indexOf('WAZE') < selFn.indexOf('id="nearbyList"'));
  assert.ok(selFn.indexOf('MAPS') < selFn.indexOf('id="nearbyList"'));

  const mapaHtml = read('mapa.html');
  assert.ok(mapaHtml.includes('id="autoOrderRoute"'));
  assert.ok(mapaHtml.includes('id="goFirstWaze"'));
  assert.ok(mapaHtml.includes('mapa.css?v=20261229-b1'));
  assert.ok(mapaHtml.includes('campo-shell.css?v=20261229-b1'));

  const swMatch = read('sw.js').match(/const CACHE_NAME = 'cnfl-campo-v(\d+)';/);
  const shellMatch = read('campo-shell.js').match(/const APP_VERSION='v(\d+)';/);
  assert.ok(swMatch && shellMatch, 'Debe existir versión en sw.js y campo-shell.js');
  assert.equal(shellMatch[1], swMatch[1]);
  assert.ok(Number(swMatch[1]) >= 83, 'Versión debe ser >= v83');
});
