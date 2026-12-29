const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(ROOT, name), 'utf8');

function extractFunc(src, name) {
  const start = src.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `No se encontró function ${name}`);
  let depth = 0;
  let inBrace = false;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (ch === '{') {
      depth++;
      inBrace = true;
    } else if (ch === '}') {
      depth--;
      if (inBrace && depth === 0) return src.slice(start, i + 1);
    }
  }
  throw new Error(`No cerró function ${name}`);
}

test('etapa D2: index.html oculta bloques repetidos arriba conservando sus IDs y quita chips GIS', () => {
  const html = read('index.html');
  assert.match(html, /<div class="quick-stats-bar" hidden>/);
  assert.match(html, /<div class="route-summary-banner" id="routeSummaryBanner" hidden>/);
  for (const id of ['statPending', 'statDone', 'statFailed', 'statTotal', 'routeStatusTitle', 'routeDistanceSubtitle']) {
    assert.ok(html.includes(`id="${id}"`), `Debe conservar #${id}`);
  }
  assert.match(html, /style\.css\?v=2026122[89]-[a-z0-9-]+/);
  assert.ok(html.includes('app.js?v=20261228-d2'));

  const appJs = read('app.js');
  assert.ok(!appJs.includes('GIS: Poste reubicado'));
  assert.ok(!appJs.includes('GIS: Coord. en sitio'));
  assert.ok(appJs.includes('openPaymentShare'));
  for (const chip of ['Aviso entregado', 'Aviso bajo puerta', 'Sinpe verificado', 'Portón con candado', 'Perro peligroso', 'Ya cortado', 'Medidor directo', 'No permite corte', 'Display dañado', 'Sello violentado']) {
    assert.ok(appJs.includes(`>${chip}</button>`), `Debe conservar chip ${chip}`);
  }
});

test('etapa D2: Cortes muestra solo la primera pendiente abierta y las demás compactas en 1 fila', () => {
  const appJs = read('app.js');
  const snippet = [
    'let workOrders = [];',
    'let activeFilter = "pending";',
    'let searchQuery = "";',
    'const expandedFields = {};',
    'let activeOpenCardId = null;',
    'let firstCardCollapsed = false;',
    'let cnflPdfBatchStale = false;',
    extractFunc(appJs, 'renderOrders'),
    extractFunc(appJs, 'toggleOrderCard')
  ].join('\n');

  const container = { innerHTML: '' };
  const ctx = {
    document: { getElementById: id => (id === 'ordersListContainer' ? container : null) },
    cnflManualPlan: () => ({ orders: ctx.workOrders, chosen: 0, pending: ctx.workOrders.filter(o => o.status === 'pending').length }),
    updateStats: () => {},
    calculateRouteDistance: () => {},
    cnflEscapeHtml: s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'),
    cnflFormatAmount: v => String(v),
    haversineDistance: () => 0.5,
    getStatusLabel: s => String(s || '').toUpperCase()
  };

  vm.createContext(ctx);
  vm.runInContext(snippet, ctx);
  ctx.setOrders = rows => { vm.runInContext(`workOrders = ${JSON.stringify(rows)};`, ctx); };
  ctx.setOrders([
    { id: 'c1', orden: '101', localizacion: '2010000001', nis: '111', medidor: '800001', cliente: 'Prueba Uno', direccion: 'Dir 1', monto: '5000', status: 'pending' },
    { id: 'c2', orden: '102', localizacion: '2010000002', nis: '222', medidor: '800002', cliente: 'Prueba Dos', direccion: 'Dir 2', monto: '6000', status: 'pending' },
    { id: 'c3', orden: '103', localizacion: '2010000003', nis: '333', medidor: '800003', cliente: 'Prueba Tres', direccion: 'Dir 3', monto: '7000', status: 'pending' }
  ]);
  ctx.cnflManualPlan = () => {
    const orders = vm.runInContext('workOrders', ctx);
    return { orders, chosen: 0, pending: orders.filter(o => o.status === 'pending').length };
  };

  // Por defecto: #1 abierta (con resultados visibles a 1 toque), #2 y #3 compactas.
  ctx.renderOrders();
  assert.equal((container.innerHTML.match(/order-card-compact/g) || []).length, 2);
  assert.match(container.innerHTML, /PARADA #1/);
  assert.match(container.innerHTML, /<details class="order-status-details" open>/);
  assert.match(container.innerHTML, /data-card-id="c2"[\s\S]*order-compact-btn/);

  // Tocar #2: se abre #2 y se pliega #1.
  ctx.toggleOrderCard('c2', false);
  assert.equal((container.innerHTML.match(/order-card-compact/g) || []).length, 2);
  assert.match(container.innerHTML, /PARADA #2/);
  assert.match(container.innerHTML, /data-card-id="c1"[\s\S]*order-compact-btn/);

  // Marcar #1 y #2 como cortadas mientras #2 sigue abierta: #3 queda abierta automáticamente.
  vm.runInContext('workOrders[0].status = "cortado"; workOrders[1].status = "cortado";', ctx);
  ctx.renderOrders();
  assert.equal((container.innerHTML.match(/order-card-compact/g) || []).length, 0);
  assert.match(container.innerHTML, /PARADA #1[\s\S]*Prueba Tres/);
  assert.match(container.innerHTML, /<details class="order-status-details" open>/);
});

test('etapa D3: Demanda y Residencial ponen la tarjeta actual primero y compactan el encabezado', () => {
  for (const page of ['lectura.html', 'lectura-residencial.html']) {
    const html = read(page);
    assert.match(html, /lectura\.css\?v=2026122[89]-[a-z0-9-]+/, page);
    assert.match(html, /<div class="route-toolbar" hidden>/, page);
    const curIdx = html.indexOf('id="currentReadingCard"');
    const helpersIdx = html.indexOf('class="route-helpers"');
    const nearbyIdx = html.indexOf('id="nearbyReadingPanel"');
    assert.ok(curIdx > 0 && helpersIdx > curIdx && nearbyIdx > helpersIdx, `${page}: #currentReadingCard debe ir antes de .route-helpers`);
  }
  const css = read('lectura.css');
  assert.match(css, /\.route-head \.eyebrow,#activeRouteSubtitle,#activeRouteDate\{display:none!important\}/);
});

test('etapa D4: Notificaciones oculta el desplegable repetido y elimina el texto fijo', () => {
  const html = read('notificaciones.html');
  assert.match(html, /<div class="panel" hidden>\s*<div class="label"[^>]*>ELEGIR PARADA/);
  assert.ok(!html.includes('El avance y el orden de la ruta quedan guardados en este navegador.'));
  for (const id of ['pendingCount', 'doneCount', 'waze', 'maps', 'undoLast']) {
    assert.ok(html.includes(`id="${id}"`), `Debe conservar #${id}`);
  }
  assert.ok(html.includes('if(jump){'));
});

test('etapa D5: Mapa oculta textos fijos y evaluación/OSRM conservando IDs y agranda el mapa', () => {
  const html = read('mapa.html');
  assert.match(html, /mapa\.css\?v=2026122[89]-[a-z0-9-]+/);
  assert.match(html, /<div class="intro" hidden>/);
  assert.match(html, /<p class="map-gesture-hint" hidden>/);
  assert.match(html, /<details class="preview-panel" aria-labelledby="previewTitle" hidden>/);
  assert.match(html, /<div class="map-note" hidden>/);
  for (const id of ['previewFromMe', 'saveRouteReview', 'routeNote', 'fieldMap']) {
    assert.ok(html.includes(`id="${id}"`), `Debe conservar #${id}`);
  }
  const css = read('mapa.css');
  assert.match(css, /#fieldMap\{height:68dvh;min-height:430px;max-height:760px\}/);
});

test('etapas D2-D5: service worker sube CACHE_NAME a >= cnfl-campo-v80', () => {
  const m = read('sw.js').match(/const CACHE_NAME = 'cnfl-campo-v(\d+)';/);
  assert.ok(m && Number(m[1]) >= 80, 'CACHE_NAME debe ser >= v80');
});
