const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');

function memory(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  };
}

function makeEl(tag = 'div') {
  const classes = new Set();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    textContent: '',
    _html: '',
    type: '',
    checked: false,
    hidden: false,
    dataset: {},
    style: {},
    children: [],
    parentNode: null,
    attributes: {},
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
    setAttribute(k, v) { this.attributes[k] = String(v); },
    append(...nodes) {
      for (const n of nodes) {
        if (n && typeof n === 'object') n.parentNode = this;
        this.children.push(n);
      }
    },
    appendChild(n) { this.append(n); return n; },
    prepend(n) { if (n && typeof n === 'object') n.parentNode = this; this.children.unshift(n); },
    before(n) {
      if (!this.parentNode) return;
      const i = this.parentNode.children.indexOf(this);
      if (i >= 0) { n.parentNode = this.parentNode; this.parentNode.children.splice(i, 0, n); }
    },
    after(n) {
      if (!this.parentNode) return;
      const i = this.parentNode.children.indexOf(this);
      if (i >= 0) { n.parentNode = this.parentNode; this.parentNode.children.splice(i + 1, 0, n); }
    },
    remove() {
      if (!this.parentNode) return;
      const i = this.parentNode.children.indexOf(this);
      if (i >= 0) this.parentNode.children.splice(i, 1);
      this.parentNode = null;
    },
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
    querySelectorAll: () => [],
    querySelector: () => null,
    contains: () => true,
    addEventListener: () => {},
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = String(v); }
  };
  return el;
}

function collectText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  return [node.textContent || '', ...(node.children || []).map(collectText)].join(' ');
}

function findByClass(node, cls, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (String(node.className || '').split(/\s+/).includes(cls)) out.push(node);
  for (const ch of node.children || []) findByClass(ch, cls, out);
  return out;
}

function findById(node, id) {
  if (!node || typeof node !== 'object') return null;
  if (node.id === id) return node;
  for (const ch of node.children || []) {
    const f = findById(ch, id);
    if (f) return f;
  }
  return null;
}

function setupResidentialDrawer({ onLine = true, withTimer = false } = {}) {
  const journey = require('../journey.js');
  const captureSwitch = require('../operational-capture-switch.js');
  const prevJ = globalThis.CNFLJourney;
  const prevSW = globalThis.CNFLCaptureSwitch;
  globalThis.CNFLJourney = journey;
  globalThis.CNFLCaptureSwitch = captureSwitch;
  const timer = require('../operational-timer.js');

  const store = memory({
    cnfl_residential_reading_v1: JSON.stringify({
      routeInfo: { routeId: 'r-1', name: 'Ruta Prueba' },
      orders: [
        { localizacion: '2010000001', medidor: '800001', status: 'read' },
        { localizacion: '2010000002', medidor: '800002', status: 'pending' }
      ]
    }),
    cnfl_geocache: JSON.stringify({
      '2010000001': { lat: 9.93, lon: -84.08 },
      '2010000002': { lat: 9.94, lon: -84.09 },
      '2010000003': { lat: 9.95, lon: -84.10, status: 'conflict' }
    })
  });
  journey.begin(store, 'residencial', new Date('2026-12-29T15:00:00.000Z'));

  const head = makeEl('head');
  const body = makeEl('body');
  const header = makeEl('header');
  const main = makeEl('main');
  const currentCard = makeEl('div');
  currentCard.id = 'currentReadingCard';
  main.append(currentCard);
  body.append(header, main);

  const slots = {
    cnflDrawerJourney: makeEl('div'),
    cnflDrawerQuick: makeEl('div'),
    cnflDrawerTimerSlot: makeEl('div'),
    cnflDrawerHealth: makeEl('div'),
    cnflDrawerClose: makeEl('button'),
    cnflDrawerReload: makeEl('button')
  };
  Object.entries(slots).forEach(([k, v]) => { v.id = k; });

  let nav = '';
  let confirmed = 0;
  let confirmResult = true;
  const doc = {
    readyState: 'complete',
    visibilityState: 'visible',
    title: '',
    head,
    body,
    createElement: makeEl,
    createTextNode: text => ({ nodeType: 3, textContent: String(text) }),
    getElementById(id) {
      if (id === 'currentReadingCard') return currentCard;
      if (slots[id]) return slots[id];
      return findById(body, id);
    },
    querySelector(sel) {
      if (sel === '.topbar, .app-header') return header;
      if (sel === 'main') return main;
      return null;
    },
    querySelectorAll: () => [],
    addEventListener: () => {}
  };

  const sandbox = {
    document: doc,
    localStorage: store,
    navigator: { onLine },
    location: { pathname: '/lectura-residencial.html', search: '', assign: u => { nav = u; }, replace: u => { nav = u; }, reload: () => {} },
    URLSearchParams,
    CNFLJourney: journey,
    CNFLCaptureSwitch: captureSwitch,
    CNFLOperationalTimer: timer,
    confirm: () => { confirmed++; return confirmResult; },
    alert: () => {},
    addEventListener: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    console: { warn() {}, error() {}, log() {} },
    Date, Object, Array, Number, String, JSON
  };
  sandbox.window = sandbox;

  if (withTimer) {
    vm.runInNewContext(read('operational-timer-ui.js'), sandbox, { filename: 'operational-timer-ui.js' });
  }
  vm.runInNewContext(read('campo-shell.js'), sandbox, { filename: 'campo-shell.js' });

  return {
    sandbox, store, body, slots, journey,
    get nav() { return nav; },
    get confirmed() { return confirmed; },
    setConfirm(v) { confirmResult = v; },
    restore() {
      globalThis.CNFLJourney = prevJ;
      globalThis.CNFLCaptureSwitch = prevSW;
    }
  };
}

test('centro de control: cajón muestra resumen vivo, cierre con confirmación, accesos rápidos y salud local', t => {
  const app = setupResidentialDrawer({ onLine: false, withTimer: true });
  t.after(() => app.restore());

  const drawerHtml = findById(app.body, 'cnflGlobalDrawer')?.innerHTML || '';
  assert.ok(drawerHtml.includes('id="cnflDrawerJourney"'));
  assert.ok(drawerHtml.includes('id="cnflDrawerQuick"'));
  assert.ok(drawerHtml.includes('id="cnflDrawerTimerSlot"'));
  assert.ok(drawerHtml.includes('id="cnflDrawerHealth"'));
  assert.match(drawerHtml, /CNFL Campo · v\d+/);
  assert.ok(drawerHtml.includes('id="cnflDrawerReload"'));

  const journeyText = collectText(app.slots.cnflDrawerJourney);
  assert.match(journeyText, /1 de 2 gestionadas · 1 pendientes/);
  assert.match(journeyText, /Ruta Prueba/);

  const quickButtons = findByClass(app.slots.cnflDrawerQuick, 'drawer-quick-btn').map(collectText);
  assert.deepEqual(
    quickButtons.map(s => s.trim()),
    ['Mapa de lectura', 'Pendientes cerca de mí', 'Cargar PDFs', 'Resumen / Control']
  );

  const healthText = collectText(app.slots.cnflDrawerHealth);
  assert.match(healthText, /Sin señal/);
  assert.match(healthText, /2 GPS en memoria/);

  const closeBtn = findByClass(app.slots.cnflDrawerJourney, 'drawer-journey-close')[0];
  assert.ok(closeBtn);
  closeBtn.onclick();
  assert.equal(app.confirmed, 1);
  assert.equal(app.nav, 'campo.html?inicio=1');
  assert.ok(app.journey.read(app.store).active.finishedAt);
});

test('centro de control: el cronómetro del cajón pertenece a operational-timer-ui.js y oculta la pastilla apagada', t => {
  const app = setupResidentialDrawer({ onLine: true, withTimer: true });
  t.after(() => app.restore());

  assert.equal(app.body.classList.contains('cnfl-has-drawer-timer'), true);
  assert.ok(findById(app.slots.cnflDrawerTimerSlot, 'cnflDrawerMeasureSwitch'));
  assert.ok(!read('campo-shell.js').includes('setEnabled('));
  assert.match(read('campo-shell.css'), /body\.cnfl-has-drawer-timer \.cnfl-timer\[data-mode="off"\]\{display:none!important\}/);
});

test('centro de control: versión >= v82 sincronizada entre campo-shell.js y sw.js', () => {
  const sm = read('campo-shell.js').match(/const APP_VERSION='v(\d+)';/);
  const cm = read('sw.js').match(/const CACHE_NAME = 'cnfl-campo-v(\d+)';/);
  assert.ok(sm && Number(sm[1]) >= 82, 'APP_VERSION debe ser >= v82');
  assert.ok(cm && Number(cm[1]) === Number(sm[1]), 'CACHE_NAME y APP_VERSION deben coincidir');
  for (const page of ['index.html', 'lectura.html', 'lectura-residencial.html', 'notificaciones.html', 'mapa.html', 'backup.html']) {
    assert.match(read(page), /campo-shell\.css\?v=20261229-[a-z0-9-]+/, page + ' campo-shell.css');
  }
  for (const page of ['index.html', 'lectura.html', 'lectura-residencial.html', 'notificaciones.html', 'mapa.html']) {
    assert.match(read(page), /operational-timer-ui\.js\?v=20261229-[a-z0-9-]+/, page + ' operational-timer-ui.js');
  }
});
