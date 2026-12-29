const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');

function memory() {
  const map = new Map();
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k)
  };
}

function makeFakeElement(tag) {
  const el = {
    tagName: String(tag).toUpperCase(),
    className: '',
    id: '',
    textContent: '',
    type: '',
    checked: false,
    hidden: false,
    dataset: {},
    children: [],
    parentNode: null,
    attributes: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    append(...nodes) {
      for (const n of nodes) {
        if (n && typeof n === 'object') n.parentNode = this;
        this.children.push(n);
      }
    },
    appendChild(node) {
      this.append(node);
      return node;
    },
    replaceChildren() { this.children = []; },
    before(node) {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) {
        node.parentNode = this.parentNode;
        this.parentNode.children.splice(idx, 0, node);
      }
    },
    prepend(node) {
      node.parentNode = this;
      this.children.unshift(node);
    },
    after(node) {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) {
        node.parentNode = this.parentNode;
        this.parentNode.children.splice(idx + 1, 0, node);
      }
    },
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    },
    classList: { contains: () => false }
  };
  return el;
}

function collectByTag(node, tag, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (node.tagName === tag.toUpperCase()) out.push(node);
  for (const child of node.children || []) collectByTag(child, tag, out);
  return out;
}

function collectById(node, id) {
  if (!node || typeof node !== 'object') return null;
  if (node.id === id) return node;
  for (const child of node.children || []) {
    const found = collectById(child, id);
    if (found) return found;
  }
  return null;
}

function collectByClass(node, cls, out = []) {
  if (!node || typeof node !== 'object') return out;
  if (String(node.className || '').split(/\s+/).includes(cls)) out.push(node);
  for (const child of node.children || []) collectByClass(child, cls, out);
  return out;
}

function loadTimerUiEnv(store) {
  const head = makeFakeElement('head');
  const main = makeFakeElement('main');
  const currentCard = makeFakeElement('div');
  currentCard.id = 'currentReadingCard';
  main.append(currentCard);

  const journey = require('../journey.js');
  const captureSwitch = require('../operational-capture-switch.js');
  const prevJ = globalThis.CNFLJourney;
  const prevSW = globalThis.CNFLCaptureSwitch;
  globalThis.CNFLJourney = journey;
  globalThis.CNFLCaptureSwitch = captureSwitch;
  const timer = require('../operational-timer.js');

  const doc = {
    readyState: 'complete',
    visibilityState: 'visible',
    head,
    createElement: makeFakeElement,
    createTextNode: text => ({ nodeType: 3, textContent: String(text) }),
    getElementById: id => (id === 'currentReadingCard' ? currentCard : collectById(main, id)),
    querySelector: sel => (sel === 'main' ? main : null),
    addEventListener: () => {}
  };

  const sandbox = {
    window: {
      CNFLOperationalTimer: timer,
      CNFLCaptureSwitch: captureSwitch,
      CNFLJourney: journey
    },
    location: { pathname: '/lectura.html' },
    document: doc,
    localStorage: store,
    confirm: () => true,
    alert: () => {},
    addEventListener: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    Date,
    Object,
    Array,
    Number,
    String
  };

  vm.runInNewContext(read('operational-timer-ui.js'), sandbox, { filename: 'operational-timer-ui.js' });

  return {
    main,
    head,
    timer,
    journey,
    captureSwitch,
    restoreGlobals() {
      globalThis.CNFLJourney = prevJ;
      globalThis.CNFLCaptureSwitch = prevSW;
    }
  };
}

test('etapa D1: cronómetro apagado muestra solo interruptor compacto sin título ni párrafo largo', t => {
  const store = memory();
  const env = loadTimerUiEnv(store);
  t.after(() => env.restoreGlobals());

  env.journey.begin(store, 'demanda', new Date('2026-12-28T14:00:00.000Z'));
  const offEnv = loadTimerUiEnv(store);
  const card = collectByClass(offEnv.main, 'cnfl-timer')[0];
  assert.ok(card, 'debe insertarse la tarjeta antes de #currentReadingCard');
  assert.equal(card.dataset.mode, 'off');
  assert.ok(collectById(card, 'cnflMeasureSwitch'), 'debe mantener el interruptor #cnflMeasureSwitch');
  assert.equal(collectByTag(card, 'h2').length, 0, 'apagado no debe mostrar h2');
  assert.equal(collectByClass(card, 'tm-note').length, 0, 'apagado no debe mostrar párrafo largo');
  assert.equal(collectByClass(card, 'tm-off-state')[0]?.textContent, 'Apagado');
});

test('etapa D1: al encender el cronómetro y arrancar pasa a modo running con reloj y botón PAUSAR', t => {
  const store = memory();
  const env = loadTimerUiEnv(store);
  t.after(() => env.restoreGlobals());

  env.journey.begin(store, 'demanda', new Date('2026-12-28T14:00:00.000Z'));
  env.captureSwitch.setEnabled(store, true, new Date('2026-12-28T14:00:00.000Z'));
  env.timer.start(store, { now: new Date('2026-12-28T14:00:00.000Z') });

  const onEnv = loadTimerUiEnv(store);
  const card = collectByClass(onEnv.main, 'cnfl-timer')[0];
  assert.ok(card);
  assert.equal(card.dataset.mode, 'running');
  assert.equal(collectByTag(card, 'h2')[0]?.textContent, 'Cronómetro');
  assert.ok(collectByClass(card, 'tm-big').length === 1);
  assert.equal(collectByClass(card, 'tm-pause')[0]?.textContent, 'PAUSAR');
});

test('etapa D1: style.css sin Google Fonts y con tema claro en etiquetas y chips de Cortes', () => {
  const styleCss = read('style.css');
  assert.ok(!styleCss.includes('fonts.googleapis.com'), 'style.css no debe importar fuentes externas');
  assert.match(styleCss, /\.pill-corta,\.pill-averia\{background:#FEF2F2;border:1px solid #FECACA;color:#991B1B\}/);
  assert.match(styleCss, /\.tech-tag\{background:#F1F5F9;border:1px solid #CBD5E1;color:#1E293B;/);
  assert.match(styleCss, /\.tech-tag\.tech-tag-gis\{background:#EFF6FF;border-color:#93C5FD;color:#1E40AF\}/);

  const indexHtml = read('index.html');
  assert.ok(!/#86EFAC|#7DD3FC|#FDE047/i.test(indexHtml), 'index.html sin colores pastel inline de modo oscuro');
  assert.ok(indexHtml.includes('content="#00264D"'));

  const appJs = read('app.js');
  assert.ok(!/#86EFAC|#7DD3FC|#FDE047/i.test(appJs), 'app.js sin colores pastel inline de modo oscuro');
});

test('etapa D1: cabecera compacta con íconos blancos, ?v= sincronizados y caché vigente', () => {
  const shellCss = read('campo-shell.css');
  assert.match(shellCss, /min-height:54px!important/);
  assert.match(shellCss, /brand-icon[\s\S]*?brand-mark[\s\S]*?color:#fff!important/);

  for (const page of ['index.html', 'lectura.html', 'lectura-residencial.html', 'notificaciones.html', 'mapa.html', 'backup.html']) {
    const html = read(page);
    assert.match(html, /campo-shell\.css\?v=2026122[89]-[a-z0-9-]+/, page + ' campo-shell.css');
  }
  for (const page of ['index.html', 'lectura.html', 'lectura-residencial.html', 'notificaciones.html', 'mapa.html']) {
    const html = read(page);
    assert.match(html, /operational-timer-ui\.js\?v=2026122[89]-[a-z0-9-]+/, page + ' operational-timer-ui.js');
  }
  const indexHtml = read('index.html');
  assert.match(indexHtml, /style\.css\?v=2026122[89]-[a-z0-9-]+/);
  assert.match(indexHtml, /app\.js\?v=2026122[89]-[a-z0-9-]+/);

  const sw = read('sw.js');
  const m = sw.match(/const CACHE_NAME = 'cnfl-campo-v(\d+)';/);
  assert.ok(m && Number(m[1]) >= 80, 'CACHE_NAME debe ser >= v80');
});
